import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	baseMods, BOSS_HP, createGame, FRONT_LINE, newcomers, POWER_TIME, ROUNDS, SHIP_EDGE, STEP, step, W, ZONE_BOTTOM,
	type Bullet, type Enemy, type Game, type Input, type Round
} from '../src/lib/arcade/sim.ts';
import { hazardPlan, SAFE_GAP, safeLanes, sectorBegins, wakeBands } from '../src/lib/arcade/hazards.ts';
import { ROUND_MODIFIERS, roundModifier, type RoundModifier } from '../src/lib/arcade/rounds.ts';
import {
	BRANCHES, offer, parseProgress, PROGRESS_KEY, loadProgress, purchaseShip, refund, saveProgress, selectShip, take, TREE,
	unlock, type Progress, type UpgradeId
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

test('a guardian drops its announced cache once on phase change', () => {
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
	assert.ok(g.events.some((e) => e.kind === 'cache' && e.power === power));
	assert.deepEqual(g.drops.map((drop) => ({ x: drop.x, power: drop.power })), [{ x: W / 2, power }]);
	fly(g, 2);
	assert.equal(g.events.filter((e) => e.kind === 'cache').length, 1);
});

test('24 nodes unlock and refund through four branches, and every unlock appears in run offers', () => {
	const all = TREE.map(({ id }) => id);
	assert.equal(new Set(all).size, 24);
	assert.equal(BRANCHES.length, 4);
	for (const branch of BRANCHES) assert.equal(TREE.filter((s) => s.branch === branch).length, 6);
	const initial: Progress = { dust: 10_000, unlocked: [], persistent: true };
	for (const skill of TREE) if (skill.needs) assert.equal(unlock(initial, skill.id), initial);
	const complete = all.reduce(unlock, initial);
	assert.deepEqual(complete.unlocked, all);
	assert.deepEqual(refund(complete), initial);
	const seen = new Set<UpgradeId>();
	for (const _ of ROUNDS) {
		const cards = offer(complete.unlocked, {}, () => 0.87, seen);
		assert.equal(new Set(cards).size, 3);
		for (const id of cards) seen.add(id);
	}
	for (const id of all) assert.ok(seen.has(id), id);
	const g = quiet();
	const once = take(g, {}, 'rail');
	assert.equal(take(g, once, 'rail'), once);
});

test('new weapon upgrades speed up, widen or improve a bolt against specific targets', () => {
	const plain = quiet();
	const rail = quiet();
	take(rail, {}, 'rail');
	step(plain, fire, STEP);
	step(rail, fire, STEP);
	assert.equal(rail.bullets[0].vy / plain.bullets[0].vy, 1.3);

	function hit(id: UpgradeId | null, e: Enemy, offset = 0) {
		const g = quiet();
		g.enemies = [e];
		if (id) take(g, {}, id);
		if (offset) {
			g.enemies[0].x = g.ship.x + offset;
			g.enemies[0].y = g.ship.y - 14 - 290 * STEP;
			step(g, fire, STEP);
		} else {
			g.bullets.push(dot(e.x, e.y, 'player'));
			step(g, idle, STEP);
		}
		return g.enemies[0]?.hp ?? 0;
	}
	assert.equal(hit(null, foe(), 11), 2);
	assert.equal(hit('caliber', foe(), 11), 1);
	assert.equal(hit('pursuit', foe({ motion: { kind: 'returning' }, slot: { x: 0, y: 0 } })), 0.5);
	assert.equal(hit('pursuit', foe()), 1, 'stationary targets get the normal hit');
	assert.ok(hit('sunder', foe({ kind: 'warden' })) < hit(null, foe({ kind: 'warden' })));
});

test('point defence intercepts one bullet per wave, narrow profile avoids grazes, and reboot shortens downtime', () => {
	const g = quiet();
	g.stage = { kind: 'wave', ...round(1, 2), diveIn: Infinity };
	take(g, {}, 'intercept');
	const shoot = () => g.bullets.push(dot(g.ship.x, g.ship.y, 'enemy'));
	shoot();
	step(g, idle, STEP);
	assert.equal(g.lives, 3);
	assert.ok(g.events.some((e) => e.kind === 'intercepted'));
	fly(g, 0.4);
	shoot();
	step(g, idle, STEP);
	assert.equal(g.lives, 2);
	g.enemies = [];
	step(g, idle, STEP);
	assert.equal(g.intercept, true);

	for (const id of [null, 'profile'] as const) {
		const pilot = quiet();
		if (id) take(pilot, {}, id);
		pilot.bullets.push(dot(pilot.ship.x + 5, pilot.ship.y, 'enemy'));
		step(pilot, idle, STEP);
		assert.equal(pilot.lives, id ? 3 : 2);
	}
	const reboot = quiet();
	take(reboot, {}, 'reboot');
	reboot.ship = { kind: 'down', x: 100, y: 260, t: 0 };
	fly(reboot, 1);
	assert.equal(reboot.ship.kind, 'alive');
});

test('salvage upgrades gain reach, time to intercept a falling pickup or a bullet vent', () => {
	const scoop = quiet();
	take(scoop, {}, 'scoop');
	scoop.drops.push({ x: scoop.ship.x + 20, y: scoop.ship.y, power: 'dash' });
	step(scoop, idle, STEP);
	assert.equal(scoop.powers.dash.remaining, POWER_TIME);

	const brake = quiet();
	take(brake, {}, 'brake');
	brake.drops.push({ x: 40, y: 0, power: 'dash' });
	fly(brake, 1);
	assert.ok(brake.drops[0].y >= 26 && brake.drops[0].y < 28);

	const vent = quiet();
	take(vent, {}, 'vent');
	vent.drops.push({ x: vent.ship.x, y: vent.ship.y, power: 'rapid' });
	vent.bullets.push(dot(vent.ship.x, vent.ship.y, 'enemy'), dot(vent.ship.x - 45, vent.ship.y, 'enemy'));
	step(vent, idle, STEP);
	assert.equal(vent.lives, 3);
	assert.equal(vent.bullets.length, 1, 'distant bullets still fly');
});

test('flight upgrades improve vertical motion, forward movement and escape, and add bounded dash abilities', () => {
	function travel(id: UpgradeId | null, x: number, y: number, invuln = 0, at = ZONE_BOTTOM - 6) {
		const g = quiet();
		if (id) take(g, {}, id);
		assert.ok(g.ship.kind === 'alive');
		g.ship.invuln = invuln;
		g.ship.y = at;
		step(g, { x, y, fire: false }, STEP);
		return Math.hypot(g.ship.x - W / 2, g.ship.y - at);
	}
	assert.ok(travel('climb', 0, -1) > travel(null, 0, -1) * 1.17);
	assert.equal(travel('climb', 1, 0), travel(null, 1, 0));
	assert.ok(travel('skim', 1, 0, 0, FRONT_LINE - 5) > travel(null, 1, 0, 0, FRONT_LINE - 5) * 1.17);
	assert.equal(travel('skim', 1, 0), travel(null, 1, 0));
	assert.ok(travel('breakaway', 1, 0, 1) > travel(null, 1, 0, 1) * 1.21);
	const boost = quiet();
	take(boost, {}, 'boost');
	const dash = { ...idle, dash: { x: 1, y: 0 } };
	step(boost, dash, STEP);
	assert.ok(boost.dash.remaining > 0);
	assert.equal(boost.dash.cooldown, 1.6);
	const long = quiet();
	take(long, {}, 'boost');
	take(long, {}, 'longdash');
	step(long, dash, STEP);
	assert.ok(long.dash.remaining - boost.dash.remaining > 0.039);
	const phase = quiet();
	take(phase, {}, 'boost');
	take(phase, {}, 'phase');
	phase.bullets.push(dot(phase.ship.x + 4, phase.ship.y, 'enemy'));
	step(phase, dash, STEP);
	assert.equal(phase.lives, 3);
	assert.equal(phase.bullets.length, 1);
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
		assert.deepEqual(p, { ...legacy, persistent: true });
		assert.equal(selectShip(p, 'heavy'), p);
		const purchased = purchaseShip(p, 'twin');
		assert.equal(purchased.dust, 100);
		assert.equal(purchaseShip(purchased, 'twin'), purchased);
		assert.equal(purchaseShip({ ...p, dust: 84 }, 'heavy').fleet, undefined);
		saveProgress(selectShip(purchased, 'twin'));
		assert.deepEqual(loadProgress(), {
			dust: 100, unlocked: legacy.unlocked, fleet: { unlocked: ['twin'], selected: 'twin' }, persistent: true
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
