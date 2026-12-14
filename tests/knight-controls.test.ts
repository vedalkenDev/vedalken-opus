import assert from 'node:assert/strict';
import test from 'node:test';
import { controls, steerThumb, slideAction, type Control } from '../src/lib/knight/controls.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { attackBox, TILE } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { hurt, newWorld } from '../src/lib/knight/world.ts';

function practice() {
	const pad = controls();
	const world = newWorld(MISSIONS[0], outfitFor(beginning(), MISSIONS[0]));
	const k = world.knight;
	function hold(ticks: number, ...buttons: Control[]) {
		for (const [source, action] of pad.held) if (!buttons.includes(action)) pad.set(source);
		for (const button of buttons) pad.set(button, button);
		for (let i = 0; i < ticks; i++) stepWorld(world, pad.sample(k));
	}
	hold(2);
	return { k, world, hold, pad };
}

test('a quick reverse slash queued during a dash hits behind the dash', () => {
	const { k, hold } = practice();
	hold(2, 'right', 'dash');
	hold(1, 'left', 'attack');
	hold(10);
	assert.equal(k.face, -1);
	assert.ok(attackBox(k)!.x < k.x);
});

test('a reverse combo keeps the active swing facing forward and chains on time', () => {
	const { k, hold, world } = practice();
	hold(1, 'attack');
	hold(3);
	hold(1, 'left', 'attack');
	assert.ok(attackBox(k)!.x > k.x);
	hold(6, 'left');
	assert.equal(world.tally.strokes, 2);
	assert.equal(k.attack?.combo, 1);
	assert.equal(k.face, -1);
});

test('a later direction overrides queued aim, without losing a tapped upward strike', () => {
	const { k, hold } = practice();
	hold(1, 'dash');
	hold(1, 'left', 'up', 'attack');
	hold(9, 'right');
	assert.equal(k.face, 1);
	assert.equal(k.attack?.kind, 'up');
});

test('releasing controls on pause drops the pending follow-up', () => {
	const { pad, k, hold, world } = practice();
	hold(1, 'attack');
	hold(1);
	hold(1, 'left', 'attack');
	pad.clear(k);
	hold(20);
	assert.equal(world.tally.strokes, 1);
	assert.equal(k.attack?.kind, undefined);
});

test('reversing a grounded run changes direction on the first tick', () => {
	const { hold, k } = practice();
	hold(10, 'right');
	const x = k.x;
	hold(1, 'left');
	assert.ok(k.x < x);
	assert.equal(k.face, -1);
});

test('a buffered jump and strike leave a full dash together as an air attack', () => {
	const { hold, k } = practice();
	const x = k.x;
	hold(1, 'right', 'dash', 'jump', 'attack');
	hold(9);
	assert.equal(k.x - x, 45);
	assert.equal(k.dash, 0);
	assert.equal(k.attack?.kind, undefined);
	hold(1);
	assert.ok(k.vy < 0);
	assert.equal(k.attack?.kind, 'air');
});

test('a reverse shot tapped during a dash fires once in the tapped direction', () => {
	const { hold, world, k } = practice();
	hold(2, 'right', 'dash');
	hold(1, 'left', 'fire');
	hold(8);
	assert.equal(k.cells, 2);
	assert.equal(world.bolts.length, 1);
	assert.ok(world.bolts[0].vx < 0);
});

test('a strike buffered through a dash charges without repeating either move', () => {
	const { hold, world } = practice();
	hold(24, 'right', 'dash', 'attack');
	assert.equal(world.tally.dashes, 1);
	assert.equal(world.tally.strokes, 1);
	hold(30, 'attack');
	hold(1);
	assert.equal(world.tally.strokes, 2);
	assert.ok(world.knight.attack?.heavy);
});

test('holding back through a dash turns the jump on the first free step', () => {
	const { hold, k } = practice();
	const start = k.x;
	hold(8, 'right', 'dash');
	hold(2, 'left', 'jump', 'attack');
	assert.equal(k.x - start, 45);
	const exit = k.x;
	hold(1, 'left', 'jump');
	assert.ok(k.x < exit);
	assert.ok(k.vy < 0);
	assert.equal(k.attack?.kind, 'air');
	assert.equal(k.face, -1);
});

test('thumb steering resists diagonal jitter and releases at centre', () => {
	assert.deepEqual(steerThumb(.9, -.43), { x: 'right', y: undefined });
	assert.deepEqual(steerThumb(.9, -.47, 'right'), { x: 'right', y: 'up' });
	assert.deepEqual(steerThumb(.9, -.35, 'right', 'up'), { x: 'right', y: 'up' });
	assert.deepEqual(steerThumb(.03, -.07, 'right', 'up'), { x: undefined, y: undefined });
	assert.equal(steerThumb(-.8, 0, 'right').x, 'left');
});

test('sliding across the action gutter does not release or retrigger a move', () => {
	assert.equal(slideAction(.51, .8, 'attack'), 'attack');
	assert.equal(slideAction(.59, .8, 'attack'), 'jump');
	assert.equal(slideAction(.49, .8, 'jump'), 'jump');
	assert.equal(slideAction(.9, .42, 'jump'), 'jump');
	assert.equal(slideAction(.9, .2, 'jump'), 'fire');
	assert.equal(slideAction(.2, .2, 'fire'), 'dash');
	assert.equal(slideAction(-.2, .3, 'dash'), undefined);
});

test('cancelling one touch leaves movement held and drops that touch’s pending attack', () => {
	const pad = controls();
	const k = newWorld(MISSIONS[0], outfitFor(beginning(), MISSIONS[0])).knight;
	pad.set('x1', 'right');
	pad.set('p2', 'attack');
	pad.cancel('p2');
	const input = pad.sample(k);
	assert.equal(input.x, 1);
	assert.equal(input.attack, false);
	pad.clear(k);
	assert.equal(pad.sample(k).x, 0);
});

test('holding jump through a dash does not spend the double jump on exit', () => {
	const { hold, k } = practice();
	k.gear.thrust = true;
	hold(1);
	hold(6, 'jump');
	hold(10, 'jump', 'dash');
	hold(1, 'jump');
	assert.equal(k.airJumps, 1);
	assert.ok(k.vy >= 0);
	hold(1);
	hold(1, 'jump');
	assert.equal(k.airJumps, 0);
	assert.ok(k.vy < 0);
});

test('holding fire through a dash does not spend a second cell', () => {
	const { hold, k } = practice();
	hold(1, 'fire');
	hold(11, 'fire', 'dash');
	assert.equal(k.cells, 2);
	hold(1);
	hold(1, 'fire');
	assert.equal(k.cells, 1);
});

test('gamepad X chains three distinct taps, then a hold releases one heavy', () => {
	const { k, world, pad } = practice();
	const buttons = Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 }));
	function play(pressed: boolean, ticks: number) {
		buttons[2].pressed = pressed;
		for (let i = 0; i < ticks; i++) {
			pad.gamepad({ axes: [0, 0], buttons });
			stepWorld(world, pad.sample(k));
		}
	}
	for (const combo of [0, 1, 2]) {
		play(true, 1);
		assert.equal(k.attack?.combo, combo);
		assert.ok(!k.attack?.heavy);
		play(false, 11);
	}
	play(true, 50);
	assert.equal(world.tally.strokes, 4);
	play(false, 1);
	assert.ok(k.attack?.heavy);
	assert.equal(world.tally.strokes, 5);
});

test('two quick presses of the same movement key dash once in that direction', () => {
	for (const [key, direction] of [['ArrowLeft', 'left'], ['KeyA', 'left'], ['ArrowRight', 'right'], ['KeyD', 'right']] as const) {
		const { pad, k, world } = practice();
		pad.set(key, direction, 100);
		stepWorld(world, pad.sample(k));
		assert.equal(world.tally.dashes, 0);
		pad.set(key);
		pad.set(key, direction, 280);
		pad.set(key);
		stepWorld(world, pad.sample(k));
		assert.equal(world.tally.dashes, 1);
		assert.equal(k.dashDir, direction === 'left' ? -1 : 1);
	}
});

test('holding, reversing, pausing or tapping slowly never starts a dash', () => {
	for (const action of ['hold', 'reverse', 'pause', 'slow', 'alias']) {
		const { pad, k, world } = practice();
		pad.set('KeyD', 'right', 0);
		stepWorld(world, pad.sample(k));
		if (action !== 'hold') pad.set('KeyD');
		if (action === 'pause') pad.clear(k);
		if (action === 'reverse') {
			pad.set('KeyA', 'left', 60);
			pad.set('KeyA');
		}
		pad.set(action === 'alias' ? 'ArrowRight' : 'KeyD', 'right', action === 'slow' ? 400 : 120);
		for (let i = 0; i < 12; i++) stepWorld(world, pad.sample(k));
		assert.equal(world.tally.dashes, 0, action);
	}
});

test('fall recovery drops held controls and queued actions until each source changes', () => {
	const { k, pad, world } = practice();
	world.immune = 0;
	const hp = world.hp;
	const fall = () => {
		k.y = world.level.h * TILE + 32;
		stepWorld(world, pad.sample(k));
	};
	pad.set('ArrowRight', 'right', 100);
	pad.set('finger', 'jump');
	pad.set('padXButton', 'attack');
	pad.set('ShiftLeft', 'dash');
	pad.set('KeyC', 'fire');
	fall();
	assert.equal(world.hp, hp - 1);
	assert.ok(world.immune >= 2);
	assert.ok(k.ground && k.groundTile >= 0);
	assert.ok(world.fx.some(fx => fx.style === 'return' && fx.from.y > world.level.h * TILE));
	pad.recover(k);
	const x = k.x;
	for (let frame = 0; frame < 60; frame++) {
		pad.set('padXButton', 'attack');
		stepWorld(world, pad.sample(k));
		assert.equal(k.x, x);
		assert.ok(!k.jumped && !k.attack && !k.fired && !k.dashed && !k.meleeCharge);
	}
	assert.equal(hurt(world), false);
	fall();
	assert.equal(world.hp, hp - 1);
	pad.recover(k);
	pad.set('ArrowRight');
	pad.set('ArrowRight', 'right', 200);
	stepWorld(world, pad.sample(k));
	assert.ok(k.x > x && !k.dashed && !k.jumped);
	pad.set('finger');
	pad.set('finger', 'jump');
	stepWorld(world, pad.sample(k));
	assert.ok(k.jumped);
	pad.clear(k);
	for (let frame = 0; frame < 160; frame++) stepWorld(world, pad.sample(k));
	assert.equal(hurt(world), true);
});
