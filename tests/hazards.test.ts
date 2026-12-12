import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, stepGame } from '../src/lib/arcade/sim.ts';
import { IDLE } from '../src/lib/arcade/pilot.ts';
import { fire } from '../src/lib/arcade/world.ts';
import { blocks, drag, harms, raise, reflect, stepTerrain, ventState, voidState, wreck } from '../src/lib/arcade/terrain.ts';
import { bossHarms, stepBoss, strikeBoss, summon } from '../src/lib/arcade/bosses.ts';

function arena() {
	return createGame({ mission: { kind: 'single', campaign: 'salvage', wave: 0 }, ship: 'basic', seed: 123, pool: [] });
}

test('a marked vent is safe until the heat arrives, and leaves space at either side', () => {
	const g = arena();
	g.terrain = raise(g, [{ k: 'vents', at: [80], every: 4, hot: 1 }]);
	const vent = g.terrain[0];
	assert(vent.k === 'vent');
	vent.t = 2.8;
	assert(ventState(vent).warn > 0);
	assert(!harms(g, 80, 250, 3));
	vent.t = 3.2;
	assert(harms(g, 80, 250, 3));
	assert(!harms(g, 105, 250, 3));
});

test('lightning marks its lane before striking, then dissipates', () => {
	const g = arena();
	g.terrain = raise(g, [{ k: 'storm', every: 4, cols: 1 }]);
	const storm = g.terrain[0];
	assert(storm.k === 'storm');
	for (let i = 0; i < 243; i++) stepTerrain(g);
	const x = storm.strikes[0].at;
	assert(!harms(g, x, 150, 3));
	for (let i = 0; i < 60; i++) stepTerrain(g);
	assert(harms(g, x, 150, 3));
	for (let i = 0; i < 15; i++) stepTerrain(g);
	assert(!harms(g, x, 150, 3));
});

test('the void gives advance warning and erases only the announced half', () => {
	const g = arena();
	g.terrain = raise(g, [{ k: 'void', every: 6, plan: 'halves' }]);
	const v = g.terrain[0];
	assert(v.k === 'void');
	v.t = 3.6;
	assert(voidState(v).warn > 0 && !harms(g, 60, 170, 3));
	v.t = 4.2;
	assert(harms(g, 60, 170, 3) && !harms(g, 180, 170, 3));
	v.t += 6;
	assert(!harms(g, 60, 170, 3) && harms(g, 180, 170, 3));
});

test('moving walls allow both ships and bolts through the gap', () => {
	const g = arena();
	g.terrain = [{ k: 'wall', y: 190, vy: 23, gap: 50, gapX: 100, slide: 20, t: 0 }];
	for (const testAt of [blocks, harms]) {
		assert(testAt(g, 70, 190, 3));
		assert(!testAt(g, 100, 190, 3));
		assert(!testAt(g, 70, 220, 3));
	}
});

test('wreckage stops a bolt and a well changes the direction of flight', () => {
	const g = arena();
	g.terrain = [wreck(g, 120, 150, 0, 0), ...raise(g, [{ k: 'well', x: 55, y: 160, pull: 25 }])];
	assert(drag(g, 30, 160).x > 0 && drag(g, 90, 160).x < 0);
	fire(g, 120, 150, 0, 30);
	stepGame(g, IDLE);
	assert.equal(g.bolts.length, 0);
});

test('a mirror reflects only projectiles crossing its surface', () => {
	const g = arena();
	g.terrain = raise(g, [{ k: 'mirror', x: 100, y: 150, len: 66, angle: 0 }]);
	const ray = { x: 100, y: 151, vx: 0, vy: 120 };
	assert(!reflect(g, { ...ray, x: 160 }));
	assert(reflect(g, ray));
	assert.equal(ray.vy, -120);
});

test('spores burst into a ring if not intercepted', () => {
	const g = arena();
	g.terrain = [{ k: 'pod', x: 80, y: 120, hp: 2, swell: 5.19, vy: 22, flash: 0 }];
	stepTerrain(g);
	assert.equal(g.terrain.length, 0);
	assert.equal(g.bolts.length, 8);
});

test('the Wreckwright blocks core hits until both claws break', () => {
	const g = arena();
	const b = g.boss = summon(g, 'wreckwright');
	for (let i = 0; i < 150; i++) stepBoss(g);
	assert.equal(strikeBoss(g, b.x, b.y, 1, 10), 'blocked');
	for (const claw of b.parts.filter(p => p.key === 'claw')) {
		assert.equal(strikeBoss(g, claw.x, claw.y, 1, 20), 'hurt');
		stepBoss(g);
	}
	assert.equal(strikeBoss(g, b.x, b.y, 1, 10), 'hurt');
	assert.equal(strikeBoss(g, b.x, b.y, 1, 99), 'dead');
});

test('Crucible warns before pouring on the original lane and opens in recovery', () => {
	const g = arena();
	const b = g.boss = summon(g, 'crucible');
	for (let i = 0; i < 145; i++) stepBoss(g);
	assert.equal(b.lanes[0].x, 120);
	assert(!bossHarms(g, 120, 270, 3));
	g.ship.x = 160;
	for (let i = 0; i < 60; i++) stepBoss(g);
	assert(bossHarms(g, 120, 270, 3));
	assert(!bossHarms(g, 160, 270, 3));
	for (let i = 0; i < 80; i++) stepBoss(g);
	assert.equal(strikeBoss(g, b.x, b.y + 13, 2, 1), 'hurt');
});

test('the Leviathan trails a chain of coils behind the head', () => {
	const g = arena();
	const b = g.boss = summon(g, 'leviathan');
	for (let i = 0; i < 400; i++) stepBoss(g);
	const [head, ...coils] = b.parts;
	assert.equal(new Set(coils.map(p => p.x)).size, 9);
	assert(Math.hypot(head.x - coils[0].x, head.y - coils[0].y) > 10);
	assert(coils.some(p => Math.hypot(head.x - p.x, head.y - p.y) > 70));
});
