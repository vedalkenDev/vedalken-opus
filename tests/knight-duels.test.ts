import assert from 'node:assert/strict';
import test from 'node:test';
import { controls, type Control } from '../src/lib/knight/controls.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { T, TILE } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { middle, newFoe, newWorld, type Foe } from '../src/lib/knight/world.ts';

function duel(kind: Foe['kind']) {
	const world = newWorld(MISSIONS[0], outfitFor(beginning(), MISSIONS[0]));
	const k = world.knight;
	const foe = newFoe({ kind, x: middle(k).x + 64, y: k.y + k.h, face: -1, vertical: false }, 0);
	world.foes = [foe];
	const pad = controls();
	function hold(ticks: number, ...buttons: Control[]) {
		for (const [source, button] of pad.held) if (!buttons.includes(button)) pad.set(source);
		for (const button of buttons) pad.set(button, button);
		for (let i = 0; i < ticks; i++) stepWorld(world, pad.sample(k));
	}
	return { world, k, foe, hold };
}

test('a third cut interrupts a duelist wind-up and creates breathing room', () => {
	const { world, foe, hold } = duel('duelist');
	hold(20, 'right');
	hold(1, 'attack');
	hold(9);
	hold(1, 'attack');
	hold(9);
	hold(1, 'attack');
	assert.equal(foe.phase, 'tell');
	const before = foe.x;
	hold(4, 'attack');
	assert.equal(foe.hp, 5);
	assert.equal(foe.phase, 'stagger');
	hold(23);
	assert.ok(foe.x > before);
	assert.equal(world.tally.hurts, 0);
	assert.equal(foe.phase, 'patrol');
});

test('a frontal combo cannot stun through a raised shield', () => {
	const { foe, hold } = duel('bulwark');
	hold(20, 'right');
	hold(1, 'attack');
	hold(9);
	hold(1, 'attack');
	hold(9);
	hold(5, 'attack');
	assert.equal(foe.hp, 10);
	assert.equal(foe.phase, 'tell');
});

test('a turret waits for a clear lane, then reacquires after a gate opens', () => {
	const { world, foe, hold } = duel('turret');
	const t = world.terrain;
	const gate = Math.floor(middle(foe).y / TILE) * t.w + 3;
	t.tiles[gate] = t.tiles[gate - t.w] = T.GATE;
	hold(45);
	assert.equal(foe.phase, 'patrol');
	t.gone[gate] = t.gone[gate - t.w] = 1;
	hold(10);
	assert.equal(foe.phase, 'tell');
	hold(32);
	assert.ok(world.bolts.some(b => b.owner === 'foe'));
});

test('a turret tracks early movement but commits before the dodge', () => {
	const { k, foe, hold } = duel('turret');
	hold(32);
	hold(10, 'right');
	assert.equal(foe.target.x, middle(k).x);
	hold(5);
	const lock = { ...foe.target };
	hold(12, 'jump');
	assert.equal(foe.phase, 'tell');
	assert.notEqual(middle(k).y, lock.y);
	assert.deepEqual(foe.target, lock);
});

test('a lunging duelist brakes at a gap instead of falling in', () => {
	const { world, foe, hold } = duel('duelist');
	const feet = foe.y + foe.h;
	const row = feet / TILE * world.terrain.w;
	for (let i = row; i < world.terrain.tiles.length; i += world.terrain.w) {
		world.terrain.tiles.fill(T.EMPTY, i + 2, i + 5);
	}
	hold(95);
	assert.equal(foe.y + foe.h, feet);
	assert.ok(middle(foe).x >= 5 * TILE);
});

test('an airborne reversal preserves some momentum but turns within three ticks', () => {
	const { k, hold } = duel('sentry');
	hold(10, 'right');
	hold(5, 'right', 'jump');
	hold(1, 'left');
	assert.ok(k.vx > 0);
	hold(2, 'left');
	assert.ok(k.vx < 0);
});

test('a duelist can still pursue over a step down', () => {
	const { world, foe, hold } = duel('duelist');
	const feet = foe.y + foe.h;
	const row = feet / TILE * world.terrain.w;
	world.terrain.tiles.fill(T.EMPTY, row + 2, row + 5);
	world.terrain.tiles.fill(T.SOLID, row + world.terrain.w + 2, row + world.terrain.w + 5);
	hold(95);
	assert.equal(foe.y + foe.h, feet + TILE);
});

test('a turret can pick up an exposed head over low cover', () => {
	const { world, foe, hold } = duel('turret');
	world.terrain.tiles[Math.floor(middle(foe).y / TILE) * world.terrain.w + 3] = T.SOLID;
	hold(35);
	assert.equal(foe.phase, 'tell');
});
