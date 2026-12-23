import { TREES } from '../src/lib/arcade/mastery.ts';
import { fire as hostile } from '../src/lib/arcade/world.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modsOf, type ModuleId } from '../src/lib/arcade/modules.ts';
import { IDLE, stepShip, struck } from '../src/lib/arcade/pilot.ts';
import { SHIP_IDS, type ShipId } from '../src/lib/arcade/ships.ts';
import { createGame } from '../src/lib/arcade/sim.ts';
import { evolved, WEAPONS } from '../src/lib/arcade/weapons.ts';

function game(ship: ShipId, fitted: ModuleId[] = []) {
	const g = createGame({ mission: { kind: 'single', campaign: 'salvage', wave: 0 }, ship, seed: 1, pool: [] });
	g.stage = { kind: 'play', t: 0 };
	g.fitted = fitted;
	g.mods = modsOf(fitted);
	return g;
}

const fire = { ...IDLE, fire: true };
const hold = { ...IDLE, alt: true };

test('each hull fires a distinct primary pattern', () => {
	const patterns = SHIP_IDS.map(id => {
		const g = game(id);
		stepShip(g, fire);
		return g.shots.map(s => s.look);
	});
	assert.deepEqual(patterns, [['bolt'], ['needle'], ['slug'], ['bolt', 'side'], ['bolt', 'bolt'], ['slug','needle','needle'], ['seeker']]);
});

for (const id of SHIP_IDS) {
	test(id + ' fires once on release while the primary and special remain available', () => {
		const g = game(id);
		g.ship.charge = 1;
		for (let i = 0; i < 60; i++) stepShip(g, { ...hold, fire: true });
		assert.equal(g.ship.focus, 1);
		assert(g.ship.volley > 1);
		assert(g.shots.every(s => !s.power));
		assert.equal(g.events.filter(e => e.kind === 'focused').length, 1);
		stepShip(g, { ...fire, special: true });
		assert(g.ship.special > 0);
		assert.equal(g.ship.focus, 0);
		stepShip(g, IDLE);
		assert.equal(g.events.filter(e => e.kind === 'chargedShot').length, 1);
		const charged = g.shots.filter(s => s.power === 'charged');
		const quick = game(id);
		stepShip(quick, hold);
		stepShip(quick, IDLE);
		assert(quick.shots.length > 0 && quick.shots.every(s => s.power === 'alt'));
		assert(charged.length > quick.shots.length);
		switch (id) {
			case 'basic': assert(charged.some(s => s.vx < 0) && charged.some(s => s.vx > 0)); break;
			case 'swift': assert.equal(new Set(charged.map(s => s.y)).size, charged.length); break;
			case 'heavy': assert(charged.every(s => s.pierce > 1 && s.look === 'slug')); break;
			case 'dodger': assert(charged.every(s => s.look === 'seeker')); break;
			case 'twin': assert.equal(new Set(charged.map(s => s.x)).size, 2); break;
		}
		assert(charged[0].damage > quick.shots[0].damage);
	});

	test(id + ' gains signature fire only with both matching modules', () => {
		const [a, b] = WEAPONS[id].pair;
		for (const fitted of [[a], [b], [b, a]]) {
			const g = game(id, fitted);
			stepShip(g, fire);
			assert.equal(evolved(g), fitted.length === 2);
			assert.equal(g.shots.some(s => s.power === 'evolved'), fitted.length === 2);
		}
	});
}

test('losing a hull cancels focus and an unarmed wave disables both guns', () => {
	const g = game('heavy');
	g.ship.safe = 0;
	stepShip(g, hold);
	struck(g);
	assert.equal(g.ship.focus, 0);
	for (let i = 0; i < 90; i++) stepShip(g, IDLE);
	assert.equal(g.ship.gone, 0);
	g.wave = { ...g.wave, goal: { k: 'survive', unarmed: true, time: 20 } };
	stepShip(g, { ...hold, fire: true });
	stepShip(g, IDLE);
	assert.equal(g.shots.length, 0);
});

test('Sanctuary continuously clears nearby fire and leaves distant bolts alone', () => {
	const g = game('rook');
	const { x, y } = g.ship;
	g.ship.charge = 1;
	stepShip(g, { ...IDLE, special: true });
	const far = hostile(g, x + 50, y, 0, 1);
	for (let i = 0; i < 60; i++) {
		hostile(g, x + 10, y, 0, 1);
		stepShip(g, IDLE);
		assert.deepEqual(g.bolts, [far]);
	}
});

test('Night bloom releases twelve four-shot flights and then stops', () => {
	const g = game('moth');
	g.ship.charge = 1;
	stepShip(g, { ...IDLE, special: true });
	for (let i = 0; i < 300; i++) stepShip(g, IDLE);
	assert.equal(g.shots.length, 48);
	assert.equal(g.ship.special, 0);
});

test('all hulls fire their circuits on volley eight and gain a distinct capstone', () => {
	for (const id of SHIP_IDS) {
		const g = game(id);
		const nodes = Array.from({ length: 19 }, (_, i) => i);
		g.build = { [TREES[id][0][0]]: nodes };
		g.ship.volley = 7;
		g.ship.safe = 0;
		hostile(g, g.ship.x, g.ship.y - 40, 0, 0);
		stepShip(g, fire);
		assert.equal(g.bolts.length, 0);
		assert.equal(g.shots.filter(s => s.power === 'evolved').length, id === 'twin' ? 20 : 10);
		assert.equal(g.shots.filter(s => s.power === 'charged').length,
			{ basic: 16, heavy: 9, swift: 5, dodger: 6, twin: 0, rook: 0, moth: 8 }[id]);
		assert.equal(g.ship.safe > 0, id === 'rook');
	}
});

test('fully charged shots and specials fire independent circuits, including charge recovery', () => {
	const g = game('basic');
	g.build = { boost: [6], wing: [0,12,13,14] };
	g.ship.focus = 1;
	stepShip(g, IDLE);
	assert.equal(g.shots.filter(s => s.look === 'seeker').length, 1);
	g.ship.charge = 1;
	stepShip(g, { ...IDLE, special: true });
	assert.equal(g.ship.charge, .02);
	assert.equal(g.shots.filter(s => s.look === 'needle').length, 2);
});

test('Shield rewards protecting the hull, and refunding level three removes Riposte', () => {
	function darts(shield: number, nodes: number[]) {
		const g = game('basic', ['shield']);
		g.ship.shield = shield;
		g.build = { shield: nodes };
		g.ship.volley = 7;
		stepShip(g, fire);
		return g.shots.filter(s => s.power === 'evolved').map(s => s.damage);
	}
	assert.deepEqual(darts(1, [0,1,2]), [1,1,1]);
	assert.deepEqual(darts(0, [0,1,2]), [.5,.5,.5]);
	assert.deepEqual(darts(1, [0,1]), [.5,.5,.5]);
});

test('Overclock on Pulse shortens the cooldown of charged shots', () => {
	const g = game('basic', ['boost']);
	g.ship.focus = 1;
	g.build = { boost: [12,13,14] };
	stepShip(g, IDLE);
	assert.equal(g.ship.altCool, .16);
});
