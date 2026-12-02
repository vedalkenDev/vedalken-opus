import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	baseMods, BOSS_HP, createGame, newcomers, ROUNDS, SHIP_EDGE, STEP, step, W,
	type Bullet, type Enemy, type Game, type Input, type Round
} from '../src/lib/arcade/sim.ts';
import { hazardPlan, SAFE_GAP, safeLanes, sectorBegins, wakeBands } from '../src/lib/arcade/hazards.ts';
import { ROUND_MODIFIERS, roundModifier, type RoundModifier } from '../src/lib/arcade/rounds.ts';
import {
	parseProgress, PROGRESS_KEY, loadProgress, purchaseShip, refund, saveProgress, selectShip
} from '../src/lib/arcade/progress.ts';
import { EVADE_COOLDOWN, SHIPS, SHIP_IDS, SPLIT_OFFSET, type ShipId } from '../src/lib/arcade/ships.ts';
import { HULL_ART } from '../src/lib/arcade/art.ts';

const idle = { x: 0, y: 0, fire: false };
const fire = { ...idle, fire: true };
const dot = (x: number, y: number, from: Bullet['from']): Bullet => ({ x, y, vx: 0, vy: 0, from, spent: false });
const foe = (overrides: Partial<Enemy> = {}): Enemy => ({
	id: 100, kind: 'drone', x: 80, y: 68, slot: null, hp: 2, flash: 0, motion: { kind: 'formation' }, ...overrides
});
const round = (wave: Round['wave'], formation: Round['formation'] = 1): Round => ({ wave, formation });

function fly(g: Game, seconds: number, input: Input = idle) {
	for (let elapsed = 0; elapsed < seconds; elapsed += STEP) step(g, input, STEP);
}

function quiet(id: ShipId = 'basic', seed = 1) {
	const g = createGame(seed, baseMods(), id);
	g.stage = { kind: 'wave', ...round(1), diveIn: Infinity };
	g.events.length = 0;
	g.enemies = [foe()];
	return g;
}

function rolled(next: Round, id: RoundModifier) {
	for (let seed = 1; seed < 1000; seed++) {
		const game = createGame(seed);
		if (roundModifier(game.encounters, next) === id) return game;
	}
	throw new Error(`No seed produced ${id} in wave ${next.wave}.${next.formation}`);
}

test('every seed plans all 18 formations and three distinct guardian pickups, with safe sector and introduction gates', () => {
	const plans = new Set<string>();
	const seen = new Set<RoundModifier>();
	const guardianPowers = new Set<string>();
	for (let seed = 0; seed < 128; seed++) {
		const game = createGame(seed);
		assert.deepEqual(game.encounters, createGame(seed).encounters);
		plans.add(JSON.stringify(game.encounters));
		const powers = Object.values(game.encounters.guardians);
		assert.deepEqual(powers.toSorted(), ['dash', 'rapid', 'spread']);
		guardianPowers.add(powers[0]);
		assert.equal(game.encounters.formations.length, 18);
		let previous: RoundModifier | undefined;
		for (const next of ROUNDS) {
			const id = roundModifier(game.encounters, next);
			seen.add(id);
			assert.notEqual(id, previous);
			previous = id;
			if (next.wave === 1 || newcomers(next).length || sectorBegins(next)) assert.ok(id === 'drift' || id === 'lock');
			if (id === 'debris') assert.ok(next.wave >= 4 && next.wave <= 6);
			if (id === 'comet') assert.ok(next.wave >= 7);
			if (id === 'clear') assert.ok(next.wave >= 4);
		}
	}
	assert.deepEqual([...seen].toSorted(), Object.keys(ROUND_MODIFIERS).toSorted());
	assert.equal(guardianPowers.size, 3);
	assert.ok(plans.size > 100, 'seeds produce varied plans');
	const g = createGame(18);
	fly(g, 12, fire);
	assert.deepEqual(g.encounters, createGame(18).encounters, 'combat randomness cannot change the plan');
});

test('locked salvo warns the pilot and shoots at the original mark after the pilot moves', () => {
	const next = round(1);
	const g = rolled(next, 'lock');
	g.stage = { kind: 'wave', ...next, diveIn: 0 };
	g.enemies = [foe()];
	const { x: mark, y } = g.ship;
	step(g, idle, STEP);
	assert.ok(g.events.some(({ kind }) => kind === 'lockedAim'));
	assert.ok(g.enemies.some(({ motion }) => motion.kind === 'poised'));
	for (let t = 0; t < 2 && !g.bullets.length; t += STEP) step(g, { ...idle, x: 1 }, STEP);
	const bolt = g.bullets.find(({ from }) => from === 'enemy');
	assert.ok(bolt);
	assert.ok(g.ship.x - mark > 50);
	assert.ok(Math.abs(bolt.x + bolt.vx * (y - bolt.y) / bolt.vy - mark) < 1e-7);
	fly(g, 1);
	assert.equal(g.lives, 3);
});

test('opposing drift moves adjacent formation rows in opposite directions', () => {
	const next = round(1);
	const g = rolled(next, 'drift');
	g.stage = { kind: 'wave', ...next, diveIn: Infinity };
	g.enemies = [foe({ slot: { x: 0, y: 0 } }), foe({ id: 101, slot: { x: 0, y: 1 } })];
	fly(g, 0.8);
	assert.ok(g.enemies[0].x > W / 2 + 9);
	assert.ok(g.enemies[1].x < W / 2 - 9);
});

test('dive relay cycles several attackers but never winds up a second while one is in flight', () => {
	const next = round(3, 2);
	const g = rolled(next, 'relay');
	g.stage = { kind: 'wave', ...next, diveIn: 0 };
	g.enemies = [0, 1, 2, 3].map((i) => foe({ id: i + 1, slot: { x: i - 1.5, y: 0 } }));
	const launched = new Set<number>();
	for (let t = 0; t < 16; t += STEP) {
		if (g.ship.kind === 'alive') g.ship.invuln = 1;
		step(g, idle, STEP);
		const busy = g.enemies.filter(({ motion }) => motion.kind === 'diving' || motion.kind === 'poised');
		assert.ok(busy.length <= 1);
		if (busy[0]) launched.add(busy[0].id);
	}
	assert.ok(launched.size >= 2);
});

test('sector mutations retire old hazards and retain reachable openings in a basic ship', () => {
	const beltRound = round(6, 2);
	const debris = rolled(beltRound, 'debris');
	debris.stage = { kind: 'banner', next: beltRound, t: 10 };
	step(debris, idle, STEP);
	debris.hazards.spawnIn = 0;
	step(debris, idle, STEP);
	assert.ok(debris.hazards.rocks.length >= 1 && debris.hazards.rocks.length <= 2);
	assert.ok(debris.hazards.rocks.every(({ size }) => size === 'medium'));
	const spans = debris.hazards.rocks.map(({ x }): [number, number] => [x - 6.5, x + 6.5]);
	assert.ok(safeLanes(spans, [SHIP_EDGE, W - SHIP_EDGE]).some(([a, b]) => b - a >= SAFE_GAP));

	const wakeRound = round(9, 2);
	const comet = rolled(wakeRound, 'comet');
	comet.stage = { kind: 'banner', next: wakeRound, t: 10 };
	step(comet, idle, STEP);
	comet.hazards.spawnIn = 0;
	step(comet, idle, STEP);
	const [band] = wakeBands(comet.hazards);
	assert.ok(band && comet.ship.x >= band[0] - 8 && comet.ship.x <= band[1] + 8);
	assert.ok(comet.events.some(({ kind }) => kind === 'cometMarked'));
	assert.equal(comet.lives, 3, 'the mark gives time to move');

	const clear = rolled(wakeRound, 'clear');
	clear.hazards.comets.push(...comet.hazards.comets);
	clear.stage = { kind: 'wave', ...round(9), diveIn: Infinity };
	step(clear, idle, STEP);
	assert.equal(clear.stage.kind, 'banner');
	assert.equal(clear.hazards.comets.length, 0);
	clear.hazards.spawnIn = 0;
	fly(clear, 5);
	assert.deepEqual(clear.hazards.comets, []);
	assert.deepEqual(hazardPlan(9, true, 'clear'), hazardPlan(9, true), 'guardian hazard budgets stay fixed');
});

test('a guardian drops its pickup once on phase change', () => {
	const g = createGame(62);
	g.stage = { kind: 'banner', next: 'unwritten', t: 10 };
	fly(g, 3);
	assert.ok(g.stage.kind === 'boss' && g.stage.boss.id === 'unwritten');
	const boss = g.stage.boss;
	boss.hp = BOSS_HP.unwritten / 2 + 0.1;
	g.bullets.push(dot(boss.x, boss.y, 'player'));
	step(g, idle, STEP);
	assert.equal(boss.mood.kind, 'shifting');
	const power = g.encounters.guardians.unwritten;
	assert.deepEqual(g.drops.map((drop) => ({ x: drop.x, power: drop.power })), [{ x: W / 2, power }]);
	fly(g, 2);
	assert.equal(g.events.filter((e) => e.kind === 'bossPhase').length, 1);
	assert.equal(g.drops.length + g.events.filter((e) => e.kind === 'power').length, 1);
});

test('old progression loads, and ship purchases and selection persist alongside skill unlocks', () => {
	const legacy = { dust: 200, unlocked: ['twin', 'pierce', 'shield', 'afterimage', 'reserve', 'magnet', 'linger', 'lucky'] };
	const data = new Map([[PROGRESS_KEY, JSON.stringify(legacy)]]);
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) }
	});
	try {
		const p = loadProgress();
		assert.deepEqual(p, { dust: 660, unlocked: ['pierce'], persistent: true });
		assert.deepEqual(loadProgress(), p, 'refund is written back only once');
		assert.equal(selectShip(p, 'heavy'), p);
		const purchased = purchaseShip(p, 'twin');
		assert.equal(purchased.dust, 560);
		assert.equal(purchaseShip(purchased, 'twin'), purchased);
		assert.equal(purchaseShip({ ...p, dust: 84 }, 'heavy').fleet, undefined);
		saveProgress(selectShip(purchased, 'twin'));
		assert.deepEqual(loadProgress(), {
			dust: 560, unlocked: ['pierce'], fleet: { unlocked: ['twin'], selected: 'twin' }, persistent: true
		});
		assert.deepEqual(refund(loadProgress()).fleet, { unlocked: ['twin'], selected: 'twin' });
		assert.deepEqual(parseProgress({ ...legacy, fleet: { unlocked: ['basic', 'swift', 'swift', 'invalid'], selected: 'heavy' } }).fleet,
			{ unlocked: ['swift'], selected: 'basic' });
		assert.equal(createGame().frame.id, 'basic');
	} finally {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	}
});

test('heavy and swift ships trade flight, fire cadence and damage', () => {
	const [heavy, basic, swift] = [quiet('heavy'), quiet(), quiet('swift')];
	for (const g of [heavy, basic, swift]) step(g, { ...fire, x: 1 }, STEP);
	assert.ok(heavy.ship.x < basic.ship.x && basic.ship.x < swift.ship.x);
	assert.ok(heavy.ship.kind === 'alive' && basic.ship.kind === 'alive' && swift.ship.kind === 'alive');
	assert.ok(heavy.ship.cooldown > basic.ship.cooldown && swift.ship.cooldown > basic.ship.cooldown);
	for (const g of [heavy, basic, swift]) {
		const [bolt] = g.bullets;
		bolt.x = g.enemies[0].x;
		bolt.y = g.enemies[0].y;
		bolt.vy = 0;
		step(g, idle, STEP);
	}
	assert.ok(heavy.enemies[0].hp < basic.enemies[0].hp);
	assert.equal(swift.enemies[0].hp, basic.enemies[0].hp);
});

test('the twin ship splits on command, shoots from both hulls and shares one life across both hitboxes', () => {
	const g = quiet('twin');
	const center = g.ship.x;
	g.bullets.push(dot(center, g.ship.y, 'enemy'));
	step(g, { ...fire, special: true }, STEP);
	assert.ok(g.frame.id === 'twin' && g.frame.split);
	assert.equal(g.lives, 3, 'a bullet through the gap misses both hulls');
	assert.deepEqual(g.bullets.filter((b) => b.from === 'player').map((b) => b.x), [center - SPLIT_OFFSET, center + SPLIT_OFFSET]);
	g.bullets.push(dot(center - SPLIT_OFFSET, g.ship.y, 'enemy'), dot(center + SPLIT_OFFSET, g.ship.y, 'enemy'));
	step(g, idle, STEP);
	assert.equal(g.lives, 2);
	assert.equal(g.frame.split, false);

	const edge = quiet('twin');
	fly(edge, 2, { ...idle, x: 1 });
	step(edge, { ...idle, special: true }, STEP);
	assert.equal(edge.ship.x + SPLIT_OFFSET, W - SHIP_EDGE);
	step(edge, { ...idle, special: true }, STEP);
	assert.ok(edge.frame.id === 'twin' && !edge.frame.split);
	step(edge, { ...idle, special: true }, STEP);
	assert.equal(edge.frame.split, false, 'fusing sets a brief re-arm delay');
	fly(edge, 0.7);
	step(edge, { ...idle, special: true }, STEP);
	assert.equal(edge.frame.split, true);
});

test('Wraith evades on demand for a beat, recharges, and stays vulnerable to rocks', () => {
	const g = quiet('dodger');
	const fast = quiet('swift');
	const dodge = { ...idle, x: 1, special: true };
	g.bullets.push(dot(g.ship.x + 3, g.ship.y, 'enemy'));
	fast.bullets.push(dot(fast.ship.x + 3, fast.ship.y, 'enemy'));
	step(g, dodge, STEP);
	step(fast, dodge, STEP);
	assert.ok(g.ship.x > fast.ship.x, 'the dodge briefly lunges farther than the Swift');
	assert.equal(g.lives, 3);
	assert.equal(fast.lives, 2);
	assert.ok(g.frame.id === 'dodger' && g.frame.cooldown === EVADE_COOLDOWN);
	g.bullets = [];
	fly(g, 0.25);
	g.bullets.push(dot(g.ship.x, g.ship.y, 'enemy'));
	step(g, { ...idle, special: true }, STEP);
	assert.equal(g.lives, 2, 'a second dodge during recharge fails');

	const rock = quiet('dodger');
	rock.hazards.rocks.push({ id: 1, size: 'medium', x: rock.ship.x, y: rock.ship.y, vx: 0, vy: 0, hp: 1, flash: 0, spin: 0 });
	step(rock, { ...idle, special: true }, STEP);
	assert.equal(rock.lives, 2);
});

test('all starting hulls and the separated craft have distinctive rectangular ASCII art', () => {
	assert.equal(SHIP_IDS.filter((id) => SHIPS[id].cost === 0).length, 1);
	const signatures = new Set<string>();
	for (const sheet of Object.values(HULL_ART)) {
		for (const frame of sheet) {
			signatures.add(frame.glyphs.join('\n'));
			assert.equal(frame.glyphs.length, frame.paint.length);
			assert.ok(frame.glyphs.every((row) => row.length === frame.glyphs[0].length));
			for (const [i, row] of frame.paint.entries()) {
				assert.equal(row.length, frame.glyphs[i].length);
				for (const [j, pin] of Array.from(row).entries()) if (pin !== ' ') assert.notEqual(frame.glyphs[i][j], ' ');
			}
		}
	}
	assert.equal(signatures.size, SHIP_IDS.length + 1);
});
