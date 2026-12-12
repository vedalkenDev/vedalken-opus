import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../src/lib/arcade/sim.ts';
import { IDLE, stepShip, stepShots, struck, type Input } from '../src/lib/arcade/pilot.ts';
import { SHIP_IDS, type ShipId } from '../src/lib/arcade/ships.ts';
import { FOE_ART, MODULE_ART, SHIP_ART } from '../src/lib/arcade/sprites.ts';
import { sky } from '../src/lib/arcade/skies.ts';
import { PALETTE } from '../src/lib/arcade/pixel.ts';
import { CAMPAIGN_IDS } from '../src/lib/arcade/campaigns.ts';
import { H, W, CEILING, FLOOR, fire } from '../src/lib/arcade/world.ts';
import { hatch } from '../src/lib/arcade/foes.ts';

function game(ship: ShipId = 'basic') {
	const g = createGame({ mission: { kind: 'single', campaign: 'salvage', wave: 0 }, ship, seed: 8, pool: [] });
	g.stage = { kind: 'play', t: 0 };
	g.ship.safe = 0;
	return g;
}

function move(input: Partial<Input>, frames: number, ship: ShipId = 'basic') {
	const g = game(ship);
	for (let i = 0; i < frames; i++) stepShip(g, { ...IDLE, ...input });
	return g;
}

test('diagonal movement is normalized and the pilot stays in the arena', () => {
	const straight = move({ y: -1 }, 15).ship;
	const diagonal = move({ x: 1, y: -1 }, 15).ship;
	const origin = game().ship;
	assert(Math.abs(origin.y - straight.y - Math.hypot(diagonal.x - origin.x, diagonal.y - origin.y)) < 0.01);
	assert.equal(move({ y: -1 }, 300).ship.y, CEILING);
	assert.equal(move({ y: 1 }, 300).ship.y, FLOOR);
	assert(move({ x: 1 }, 300).ship.x < W);
	assert(move({ x: -1 }, 300).ship.x > 0);
});

test('dragging to a point takes time and does not overshoot', () => {
	const to = { x: 210, y: 190 };
	const a = move({ to }, 1).ship;
	assert(a.x > 120 && a.x < 130 && a.y < 278);
	const b = move({ to }, 90).ship;
	assert.deepEqual({ x: b.x, y: b.y }, to);
});

test('swift trades fire cadence for speed, heavy trades speed for damage', () => {
	const input = { y: -1, fire: true };
	const basic = move(input, 80);
	const fast = move(input, 80, 'swift');
	const heavy = move(input, 80, 'heavy');
	assert(fast.ship.y < basic.ship.y && basic.ship.y < heavy.ship.y);
	assert(move({ fire: true }, 180, 'swift').ship.volley < move({ fire: true }, 180).ship.volley);
	assert(heavy.shots[0].damage > basic.shots[0].damage);
});

test('respawn grants temporary invulnerability and a shield takes one hit', () => {
	const g = game();
	g.ship.shield = 1;
	struck(g);
	assert.equal(g.lives, 3);
	assert.equal(g.ship.shield, 0);
	struck(g);
	assert.equal(g.lives, 3);
	for (let i = 0; i < 100; i++) stepShip(g, IDLE);
	struck(g);
	assert.equal(g.lives, 2);
	assert(g.ship.gone > 0);
	for (let i = 0; i < 90; i++) stepShip(g, IDLE);
	assert.equal(g.ship.gone, 0);
	struck(g);
	assert.equal(g.lives, 2);
});

for (const id of SHIP_IDS) test(id + ' spends a full charge once on its own special', () => {
	const g = game(id);
	const { x, y } = g.ship;
	const press = { ...IDLE, special: true, fire: true };
	g.ship.charge = 0.99;
	stepShip(g, press);
	assert.equal(g.ship.special, 0);
	g.ship.cool = 0;
	g.shots = [];
	g.ship.charge = 1;
	fire(g, x, y - 20, Math.PI / 2, 40);
	stepShip(g, press);
	assert.equal(g.ship.charge, 0);
	assert(g.ship.special > 0);
	switch (id) {
		case 'basic': assert.equal(g.bolts.length, 0); break;
		case 'heavy': assert.equal(g.bolts.length, 0); assert(g.shots.some(s => s.look === 'side')); break;
		case 'twin': assert.equal(g.shots.length, 4); break;
		case 'swift': assert(g.ship.y < y - 5); assert.equal(g.shots.length, 0); break;
		case 'dodger': assert.deepEqual(g.ship.decoy, { x, y }); assert(g.ship.safe > 2); break;
	}
	stepShip(g, press);
	assert.equal(g.events.filter(e => e.kind === 'special').length, 1);
});

test('piercing shots pass through their first target without damaging it twice', () => {
	const g = game();
	g.mods.pierce = 1;
	const a = hatch(g, 'gunner', { x: 120, y: 230 }, { k: 'hold' });
	const b = hatch(g, 'gunner', { x: 120, y: 195 }, { k: 'hold' });
	stepShip(g, { ...IDLE, fire: true });
	for (let i = 0; i < 20; i++) stepShots(g);
	assert.equal(a.hp, a.max - 1);
	assert.equal(b.hp, b.max - 1);
	assert.equal(g.shots.length, 0);
});

test('a replay with the same seed and steering reaches the same visible state', () => {
	const replay = () => {
		const g = game();
		for (let i = 0; i < 600; i++) stepGame(g, { ...IDLE, x: i % 120 < 60 ? 1 : -1, fire: true });
		return g;
	};
	const g = replay();
	assert(g.score > 0);
	assert.deepEqual(replay(), g);
});

test('all sprites have visible pixels and each sector has a distinct full-size sky', () => {
	for (const p of [...Object.values(SHIP_ART), ...Object.values(FOE_ART).flat(), ...Object.values(MODULE_ART)]) {
		assert.equal(p.data.length, p.w * p.h);
		assert(p.data.some(i => i >= 2));
		assert(p.data.every(i => i < PALETTE.length));
	}
	const skies = CAMPAIGN_IDS.map(id => sky(id));
	assert(skies.every(p => p.w === W && p.h === H));
	assert.equal(new Set(skies.map(p => Buffer.from(p.data).toString('base64'))).size, 10);
});
