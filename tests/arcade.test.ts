import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	createGame,
	enemyArmor,
	POWER_TIME,
	checkpoint,
	step,
	slotPos,
	newcomers,
	bannerLength,
	formationSpec,
	ROUNDS,
	RUN,
	BOSS_HP,
	LIVES,
	SENTINEL_Y,
	RING_R,
	BRACE,
	AIM,
	LANCE,
	LANCE_HALF,
	MARK,
	BROOD,
	SWEEP_HALF,
	sentinelOpen,
	mantaLane,
	POISE,
	DODGE_SHIFT,
	DODGE_REST,
	WARD_WARN,
	WARD_SHUT,
	STEP,
	ZONE_TOP,
	ZONE_BOTTOM,
	SHIP_EDGE,
	W,
	type BossId,
	type Enemy,
	type EnemyKind,
	type Game,
	type GameEvent,
	type Round,
	type Reached,
	type Manta,
	type Sentinel,
	type Vec
} from '../src/lib/arcade/sim.ts';
import { SHIP, DRONE, WISP, WARDEN, COMET, MOTH, PRISM, RAPID, SPREAD, DASH, BOSS, SENTINEL, MANTA, FRY } from '../src/lib/arcade/art.ts';
import {
	parseScores,
	qualifies,
	insert,
	loadBoard,
	saveBoard,
	toInitials,
	reachLabel,
	ANONYMOUS,
	MAX_SCORES,
	SCORES_KEY,
	type ScoreEntry
} from '../src/lib/arcade/scores.ts';
import { isPlanetWave } from '../src/lib/arcade/planets.ts';
import { offer, take, type Picks } from '../src/lib/arcade/progress.ts';
import { drawDash } from '../src/lib/arcade/render.ts';

/** Steers under the nearest target and holds fire. */
function aim(g: Game) {
	const s = g.ship;
	let tx = W / 2;
	if (g.stage.kind === 'boss') {
		const boss = g.stage.boss;
		tx = boss.x;
		if (boss.id === 'sentinel') {
			// Line up under whichever opening faces down, so shots go through the ring instead of off it.
			const down = Math.sin(boss.spin) >= 0 ? boss.spin : boss.spin + Math.PI;
			tx = boss.x + Math.cos(down) * RING_R * 0.8;
		}
	} else {
		let best = Infinity;
		for (const e of g.enemies) {
			const d = Math.abs(e.x - s.x) + (e.y < 0 ? 999 : 0);
			if (d < best) {
				best = d;
				tx = e.x;
			}
		}
	}
	return { x: Math.max(-1, Math.min(1, (tx - s.x) / 6)), y: 0, fire: true };
}

function run(g: Game, seconds: number, shielded: boolean, idle = false) {
	const events: GameEvent[] = [];
	for (let t = 0; t < seconds && g.stage.kind !== 'ended'; t += STEP) {
		if (shielded && g.ship.kind === 'alive') g.ship.invuln = 1;
		step(g, idle ? { x: 0, y: 0, fire: false } : aim(g), STEP);
		events.push(...g.events);
		g.events.length = 0;
	}
	return events;
}

test('a shielded pilot clears nine waves, fells both guardians, and beats the Unwritten', () => {
	const g = createGame(7);
	const events = run(g, 3000, true);
	const cleared = events.filter((e) => e.kind === 'cleared').map((e) => (e.kind === 'cleared' ? e.wave : 0));
	assert.deepEqual(cleared, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
	const guardians = events.flatMap((e) => (e.kind === 'banner' && typeof e.next === 'string' ? [e.next] : []));
	const worlds = g.encounters.worlds;
	const opponents = [worlds[2], 'sentinel', worlds[5], 'manta', worlds[8], 'unwritten'];
	assert.deepEqual(guardians, opponents);
	assert.deepEqual(
		events.flatMap((e) => (e.kind === 'bossPhase' ? [e.boss] : [])),
		opponents
	);
	assert.deepEqual(
		events.flatMap((e) => (e.kind === 'felled' ? [e.boss] : [])),
		['sentinel', 'manta']
	);
	assert.equal(g.stage.kind, 'ended');
	assert.equal(g.stage.kind === 'ended' && g.stage.outcome, 'victory');
	assert.equal(g.reached, 'unwritten');
	assert.equal(checkpoint(g.reached), RUN.length);
	assert.ok(g.score > 5000 + 3 * 1000, `score ${g.score}`);
});

test('an idle pilot loses three lives and the game ends in defeat', () => {
	const g = createGame(3);
	const events = run(g, 600, false, true);
	const downs = events.filter((e) => e.kind === 'down');
	assert.equal(downs.length, 3);
	assert.equal(g.lives, 0);
	assert.equal(g.stage.kind === 'ended' && g.stage.outcome, 'defeat');
});

test('the ship stays in the lower playfield and diagonals are not faster', () => {
	const g = createGame(1);
	for (let i = 0; i < 400; i++) step(g, { x: -1, y: -1, fire: false }, STEP);
	assert.equal(g.ship.kind, 'alive');
	assert.equal(g.ship.y, ZONE_TOP);
	assert.equal(g.ship.x, SHIP_EDGE);
	const h = createGame(1);
	const d = createGame(1);
	step(h, { x: 1, y: 0, fire: false }, 0.1);
	step(d, { x: 1, y: 1, fire: false }, 0.1);
	const dh = h.ship.x - W / 2;
	const dd = Math.hypot(d.ship.x - W / 2, d.ship.y - (ZONE_BOTTOM - 6));
	assert.ok(dd <= dh + 1e-9, `diagonal ${dd} vs straight ${dh}`);
});

test('respawn grants invulnerability', () => {
	const h = createGame(3);
	let sawShield = false;
	for (let t = 0; t < 600 && h.lives === 3; t += STEP) step(h, { x: 0, y: 0, fire: false }, STEP);
	for (let t = 0; t < 3; t += STEP) {
		step(h, { x: 0, y: 0, fire: false }, STEP);
		if (h.ship.kind === 'alive' && h.ship.invuln > 0) sawShield = true;
	}
	assert.ok(sawShield);
});

test('repeat pickups stack to three on the original timer and restart at level one after expiry', () => {
	const g = createGame(1);
	arrive(g, { wave: 1, formation: 1 });
	const atShip = (power: keyof Game['powers']) => ({ x: g.ship.x, y: g.ship.y, power });
	const pickup = () => {
		g.drops.push(atShip('rapid'));
		return tick(g);
	};
	pickup();
	assert.deepEqual(g.powers.rapid, { level: 1, remaining: POWER_TIME });
	for (const level of [2, 3, 3]) {
		const remaining = g.powers.rapid.remaining - STEP;
		assert.ok(pickup().some((event) => event.kind === 'power' && event.level === level && event.seconds === remaining));
		assert.deepEqual(g.powers.rapid, { level, remaining });
	}
	g.powers.rapid.remaining = STEP * 2;
	g.drops.push(atShip('spread'), atShip('rapid'));
	tick(g);
	assert.deepEqual(g.powers.rapid, { level: 3, remaining: STEP });
	assert.deepEqual(g.powers.spread, { level: 1, remaining: POWER_TIME });
	assert.deepEqual(pickup(), [
		{ kind: 'faded', power: 'rapid' },
		{ kind: 'power', power: 'rapid', level: 1, seconds: POWER_TIME }
	]);
	assert.deepEqual(g.powers.rapid, { level: 1, remaining: POWER_TIME });
	g.powers.rapid.remaining = STEP;
	assert.deepEqual(tick(g), [{ kind: 'faded', power: 'rapid' }]);
	assert.deepEqual(g.powers.rapid, { level: 0, remaining: 0 });
});

test('spread adds projectiles and dash requires its power and respects cooldown', () => {
	const g = createGame(1);
	const x = g.ship.x;
	step(g, { x: 0, y: 0, fire: false, dash: { x: 1, y: 0 } }, STEP);
	assert.equal(g.ship.x, x);
	g.powers.dash = { level: 1, remaining: 40 };
	g.powers.spread = { level: 2, remaining: 40 };
	step(g, { x: 0, y: 0, fire: true, dash: { x: 1, y: 0 } }, STEP);
	assert.ok(g.ship.x > x);
	assert.equal(g.bullets.filter((bullet) => bullet.from === 'player').length, 5);
	const cooldown = g.dash.cooldown;
	step(g, { x: 0, y: 0, fire: false, dash: { x: -1, y: 0 } }, STEP);
	assert.ok(g.dash.cooldown < cooldown);
	assert.equal(g.dash.direction.x, 1);
});

test('reduced motion keeps the dash cues and suppresses the moving trail', () => {
	const g = createGame(1);
	arrive(g, { wave: 1, formation: 1 });
	const paint = (reduced: boolean) => {
		const marks: [string, number, number][] = [];
		drawDash({ font: '', fillStyle: '', fillText: (glyph, x, y) => marks.push([glyph, x, y]) }, g, reduced);
		return marks;
	};
	assert.deepEqual(paint(false), []);
	assert.deepEqual(paint(true), []);
	g.drops.push({ x: g.ship.x, y: g.ship.y, power: 'dash' });
	tick(g);
	const steady = paint(true);
	const animated = paint(false);
	assert.equal(steady.length, 2, 'the power has a visible indicator');
	g.time += 0.15;
	assert.deepEqual(paint(true), steady);
	assert.notDeepEqual(paint(false), animated);
	tick(g, { ...idle, dash: { x: 1, y: 0 } });
	const active = paint(true);
	assert.equal(active.length, 3, 'the direction cue is visible during the dash');
	assert.ok(active[2][1] > g.ship.x, 'the cue appears in the direction of travel');
	assert.ok(paint(false).some(([, x]) => x < g.ship.x - 18), 'the normal rendering draws a trail behind the ship');
	g.time += 0.15;
	assert.deepEqual(paint(true), active);
});

test('power timers keep running while the ship respawns', () => {
	const g = createGame(1);
	g.powers.dash = { level: 2, remaining: 20 };
	g.ship = { kind: 'down', x: W / 2, y: ZONE_BOTTOM, t: 0 };
	step(g, { x: 0, y: 0, fire: false }, 1.5);
	assert.equal(g.ship.kind, 'alive');
	assert.equal(g.powers.dash.level, 2);
	assert.equal(g.powers.dash.remaining, 18.5);
});

test('eligible carriers drop their own pickup approximately 10% of the time', () => {
	let drops = 0;
	for (let seed = 1; seed <= 1000; seed++) {
		const g = createGame(seed);
		g.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: 10 };
		g.enemies = [{ id: 1, kind: 'drone', hp: 1, slot: null, x: 100, y: 100, flash: 0, power: 'spread', motion: { kind: 'formation' } }];
		g.bullets.push({ x: 100, y: 100, vx: 0, vy: 0, from: 'player', spent: false });
		step(g, { x: 0, y: 0, fire: false }, STEP);
		if (g.drops.length) {
			assert.equal(g.drops[0].power, 'spread');
			drops++;
		}
	}
	assert.ok(drops > 75 && drops < 125, `drops: ${drops}`);
});

const idle = { x: 0, y: 0, fire: false };

/** Steps once with the ship shielded and returns the events of that step. */
function tick(g: Game, input = idle) {
	if (g.ship.kind === 'alive') g.ship.invuln = 1;
	step(g, input, STEP);
	const events = [...g.events];
	g.events.length = 0;
	return events;
}

/** Plays a single enemy in a quiet formation that never orders dives. */
function alone(enemy: Enemy, seed = 1) {
	const g = createGame(seed);
	g.events.length = 0;
	g.stage = { kind: 'wave', wave: 3, formation: 1, diveIn: Infinity };
	g.enemies = [enemy];
	slotPos(g, enemy.slot!, enemy);
	return g;
}

const base = { id: 1, hp: 1, slot: { x: 0, y: 0 }, x: 0, y: 0, flash: 0, motion: { kind: 'formation' } } as const;
const moth = (): Enemy => ({ ...base, motion: { kind: 'formation' }, kind: 'moth', dodge: { kind: 'ready' } });
const prism = (ward: Extract<Enemy, { kind: 'prism' }>['ward']): Enemy => ({ ...base, motion: { kind: 'formation' }, kind: 'prism', ward });
const pellet = (at: Vec) => ({ x: at.x, y: at.y, vx: 0, vy: 0, from: 'player' as const, spent: false });

/** Plays on, ordering no dives, until a formation is up and every enemy holds its slot. */
function settle(g: Game) {
	const events: GameEvent[] = [];
	for (let i = 0; i < 1200 && (g.stage.kind !== 'wave' || !g.enemies.length || g.enemies.some((e) => e.motion.kind !== 'formation')); i++) {
		if (g.stage.kind === 'wave') g.stage.diveIn = Infinity;
		events.push(...tick(g));
	}
	assert.equal(g.stage.kind, 'wave');
	return events;
}

const arrive = (g: Game, round: Round) => {
	g.stage = { kind: 'banner', next: round, t: 0 };
	return settle(g);
};

/** Still bullets on every enemy, enough to remove its hull through any armour in one step. */
function wipe(g: Game) {
	for (const e of g.enemies) {
		if (e.kind === 'prism') e.ward = { kind: 'open', t: 1 };
		const hits = Math.ceil(e.hp / (1 - enemyArmor(e, g.reached)));
		for (let i = 0; i < hits; i++) g.bullets.push(pellet(e));
	}
	return tick(g);
}

test('eighteen encounters offer upgrades, planet bosses take three second slots, and guardians follow every third wave', () => {
	const g = createGame(7);
	const flown: { round: Round; kinds: string[]; reached: Reached }[] = [];
	const offered: Round[] = [];
	let picks: Picks = {};
	const events: GameEvent[] = [];
	for (let t = 0; t < 3000 && g.stage.kind !== 'ended'; t += STEP) {
		const before = g.stage.kind;
		const frame = tick(g, aim(g));
		events.push(...frame);
		for (const event of frame) {
			if (event.kind !== 'formationCleared') continue;
			const choices = offer([], picks, () => 0);
			assert.equal(new Set(choices).size, 3);
			assert.equal(g.stage.kind, 'banner');
			assert.equal(g.reached, event.round.wave);
			offered.push(event.round);
			picks = take(g, picks, choices[0]);
		}
		if (before === 'banner' && g.stage.kind === 'wave') {
			flown.push({
				round: { wave: g.stage.wave, formation: g.stage.formation },
				kinds: g.enemies.map((e) => e.kind).sort(),
				reached: g.reached
			});
		}
	}
	assert.deepEqual(flown.map((f) => f.round), ROUNDS.filter((round) => round.formation === 1 || !isPlanetWave(round.wave)));
	assert.deepEqual(offered, ROUNDS);
	assert.equal(Object.values(picks).reduce((sum, level) => sum + level, 0), 18);
	for (const { round, kinds, reached } of flown) {
		const spec = formationSpec(round);
		const expected = spec.rows.flatMap((kind) => Array<string>(spec.cols).fill(kind)).sort();
		assert.deepEqual(kinds, expected, `${round.wave}.${round.formation}`);
		assert.equal(reached, round.wave);
	}
	const banners = events.flatMap((e) => (e.kind === 'banner' ? [e.next] : []));
	assert.equal(flown.length, 15);
	for (const wave of [2, 5, 8] as const) {
		const at = banners.indexOf(g.encounters.worlds[wave]);
		assert.deepEqual(banners.slice(at - 1, at + 2), [
			{ wave, formation: 1 }, g.encounters.worlds[wave], { wave: wave + 1, formation: 1 }
		]);
	}
	assert.deepEqual(banners.slice(-2), [{ wave: 9, formation: 2 }, 'unwritten']);
	for (const [wave, id] of [[3, 'sentinel'], [6, 'manta'], [9, 'unwritten']] as const) {
		const at = banners.indexOf(id);
		assert.deepEqual(banners[at - 1], { wave, formation: 2 }, `${id} follows wave ${wave}`);
		if (id !== 'unwritten') assert.deepEqual(banners[at + 1], { wave: wave + 1, formation: 1 }, `the run goes on after ${id}`);
	}
	const cleared = events.flatMap((e) => (e.kind === 'cleared' ? [[e.wave, e.bonus]] : []));
	assert.deepEqual(cleared, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((wave) => [wave, 250 * wave]));
	assert.equal(g.stage.kind === 'ended' && g.stage.outcome, 'victory');
});

test('a formation wiped in one step regroups once, pays the wave bonus once, and keeps powers and drops', () => {
	const g = createGame(5);
	arrive(g, { wave: 1, formation: 1 });
	g.powers.rapid = { level: 2, remaining: 30 };
	const carried = { x: 40, y: 20, power: 'dash' } as const;
	g.drops.push({ ...carried });
	const start = g.time;
	const score = g.score;
	let events = wipe(g);
	assert.equal(events.filter((e) => e.kind === 'kill').length, 10);
	events.push(...tick(g));
	assert.equal(g.stage.kind, 'banner');
	const waiting = g.drops.map((drop) => ({ ...drop }));
	events.push(...tick(g));
	assert.deepEqual(g.drops, waiting, 'pickups wait until the round card leaves');
	events.push(...settle(g));
	assert.equal(g.score - score, 10 * 50, 'formation one pays no wave bonus');
	assert.deepEqual(
		events.filter((e) => e.kind === 'banner' || e.kind === 'cleared' || e.kind === 'formationCleared'),
		[
			{ kind: 'formationCleared', round: { wave: 1, formation: 1 } },
			{ kind: 'banner', next: { wave: 1, formation: 2 } }
		]
	);
	const regroup = g.stage;
	assert.ok(regroup.kind === 'wave' && regroup.formation === 2);
	assert.equal(g.powers.rapid.level, 2);
	assert.ok(Math.abs(g.powers.rapid.remaining - (30 - (g.time - start))) < 1e-6);
	assert.ok(g.drops.some(({ x, y, power }) => x === carried.x && y > carried.y && power === carried.power));

	events = wipe(g);
	for (let i = 0; i < 4; i++) events.push(...tick(g));
	assert.deepEqual(
		events.filter((e) => e.kind === 'banner' || e.kind === 'cleared' || e.kind === 'formationCleared'),
		[
			{ kind: 'formationCleared', round: { wave: 1, formation: 2 } },
			{ kind: 'cleared', wave: 1, bonus: 250 },
			{ kind: 'banner', next: { wave: 2, formation: 1 } }
		]
	);
	assert.equal(g.score - score, 20 * 50 + 5 * 100 + 250);
	assert.equal(g.reached, 1);
});

for (const [wave, id] of [[3, 'sentinel'], [6, 'manta'], [9, 'unwritten']] as const) {
	test(`wiping formation ${wave}.2 in one step summons ${id} once, with no stall`, () => {
		const g = createGame(9);
		arrive(g, { wave, formation: 2 });
		const events = wipe(g);
		let steps = 0;
		while (g.stage.kind !== 'boss' && steps++ < 600) events.push(...tick(g));
		assert.equal(g.stage.kind === 'boss' && g.stage.boss.id, id);
		assert.ok(steps * STEP <= bannerLength(id) + 2 * STEP, `stalled ${steps * STEP}s`);
		assert.deepEqual(
			events.filter((e) => e.kind === 'banner' || e.kind === 'cleared'),
			[
				{ kind: 'cleared', wave, bonus: 250 * wave },
				{ kind: 'banner', next: id }
			]
		);
		assert.equal(g.reached, id);
	});
}

test('new kinds arrive one per round, each with a longer introduction', () => {
	const intro = ROUNDS.map((round) => [`${round.wave}.${round.formation}`, newcomers(round)]).filter(([, kinds]) => kinds.length);
	assert.deepEqual(intro, [
		['1.2', ['comet']],
		['2.1', ['wisp']],
		['3.1', ['moth']],
		['4.1', ['warden']],
		['4.2', ['prism']]
	]);
	assert.ok(bannerLength({ wave: 1, formation: 2 }) > bannerLength({ wave: 1, formation: 1 }));
	assert.ok(bannerLength({ wave: 3, formation: 2 }) < bannerLength({ wave: 3, formation: 1 }), 'a plain regroup is brief');
});

test('a comet flares in its slot for a fixed beat, then dives faster than a drone', () => {
	const flight = (kind: 'comet' | 'drone', power?: 'dash', wave: 1 | 5 = 1) => {
		const g = createGame(4);
		g.events.length = 0;
		g.stage = { kind: 'wave', wave, formation: 2, diveIn: 0 };
		g.enemies = [{ ...base, motion: { kind: 'formation' }, kind, power }];
		const e = g.enemies[0];
		const slot: Vec = { x: 0, y: 0 };
		const warnedAt = g.ship.x;
		let held = 0;
		while (e.motion.kind !== 'diving' && held < 600) {
			tick(g, { ...idle, x: held > 0 ? 1 : 0 });
			if (e.motion.kind !== 'poised') continue;
			assert.equal(e.motion.targetX, warnedAt, 'the warning commits the dive to its original target');
			held++;
			slotPos(g, e.slot!, slot);
			assert.deepEqual({ x: e.x, y: e.y }, slot, 'a poised comet holds its slot');
		}
		assert.equal(e.motion.kind, 'diving');
		assert.equal(Math.abs(e.motion.path.c.x - warnedAt), 60, 'the ship can move away without the dive retargeting');
		return { held: held * STEP, motion: e.motion };
	};
	const comet = flight('comet');
	const drone = flight('drone');
	assert.ok(drone.held >= 0.3 && drone.held < comet.held, 'drones give a shorter warning before they dive');
	assert.ok(comet.held >= POISE - 1e-9 && comet.held <= POISE + 2 * STEP, `poised ${comet.held}`);
	assert.ok(comet.motion.kind === 'diving' && drone.motion.kind === 'diving');
	assert.ok(comet.motion.path.dur < drone.motion.path.dur * 0.75, `${comet.motion.path.dur} vs ${drone.motion.path.dur}`);
	assert.equal(comet.motion.shots, drone.motion.shots - 1, 'speed costs the comet a shot');
	const fastest = flight('comet', 'dash', 5);
	assert.ok(fastest.motion.kind === 'diving' && fastest.motion.path.dur >= 1.1, 'even a dash comet in wave 5 gives a second to react');
});

test('divers launch shots far enough above the ship zone to give the pilot reaction time', () => {
	const shoot = (y: number) => {
		const e: Enemy = {
			...base, kind: 'drone', slot: null, x: 60, y,
			motion: {
				kind: 'diving', t: 0.5, shots: 1, nextShot: 0.49, speed: 1,
				path: { a: { x: 60, y }, b: { x: 60, y }, c: { x: 60, y }, d: { x: 60, y }, dur: 1 }
			}
		};
		const g = createGame(1);
		g.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: Infinity };
		g.enemies = [e];
		tick(g);
		return g.bullets.filter(({ from }) => from === 'enemy');
	};
	assert.equal(shoot(ZONE_TOP - 40).length, 1);
	assert.equal(shoot(ZONE_TOP - 5).length, 0);
});

test('a moth sidesteps the first shot, then rests long enough for the next shot to land', () => {
	const g = alone(moth());
	const m = g.enemies[0] as Extract<Enemy, { kind: 'moth' }>;
	const slot: Vec = { x: 0, y: 0 };
	g.ship.x = m.x;
	tick(g, { x: 0, y: 0, fire: true });
	let widest = 0;
	while (g.bullets.some((b) => b.from === 'player')) {
		tick(g);
		slotPos(g, m.slot!, slot);
		widest = Math.max(widest, Math.abs(m.x - slot.x));
	}
	assert.equal(g.enemies.length, 1, 'the first shot misses');
	assert.ok(Math.abs(widest - DODGE_SHIFT) < 0.01, `sidestep ${widest}`);
	while (m.dodge.kind === 'evading') tick(g);
	assert.equal(m.dodge.kind, 'resting');
	slotPos(g, m.slot!, slot);
	assert.ok(Math.abs(m.x - slot.x) < 1e-9, 'it returns to its slot');

	g.ship.x = m.x;
	tick(g, { x: 0, y: 0, fire: true });
	const events: GameEvent[] = [];
	for (let i = 0; i < 90 && g.enemies.length; i++) {
		assert.notEqual(m.dodge.kind, 'evading');
		events.push(...tick(g));
	}
	assert.equal(g.enemies.length, 0, 'a resting moth is hit');
	assert.ok(events.some((e) => e.kind === 'kill'));
});

test('a moth rests for DODGE_REST between sidesteps and never dodges near the ship', () => {
	const g = alone(moth());
	const m = g.enemies[0] as Extract<Enemy, { kind: 'moth' }>;
	m.dodge = { kind: 'evading', t: 0, dir: 1 };
	while (m.dodge.kind === 'evading') tick(g);
	let rest = 0;
	while (m.dodge.kind === 'resting') {
		g.bullets.push({ x: m.x, y: m.y + 30, vx: 0, vy: -1, from: 'player', spent: false });
		tick(g);
		g.bullets.length = 0;
		rest += STEP;
	}
	assert.ok(Math.abs(rest - DODGE_REST) <= STEP + 1e-9, `rested ${rest}`);
	assert.equal(m.dodge.kind, 'ready');

	const low = alone(moth());
	const n = low.enemies[0];
	const at = { x: W / 2, y: ZONE_TOP - 20 };
	n.motion = { kind: 'diving', t: 0, shots: 0, nextShot: 1, speed: 1, path: { a: at, b: at, c: at, d: at, dur: 10 } };
	n.x = at.x;
	n.y = at.y;
	low.ship.x = at.x;
	tick(low, { x: 0, y: 0, fire: true });
	for (let i = 0; i < 60 && low.enemies.length; i++) tick(low);
	assert.equal(low.enemies.length, 0, 'a low moth cannot dodge');
});

test('a prism always warns before it shuts, shuts for exactly WARD_SHUT, and is open most of the time', () => {
	const g = alone(prism({ kind: 'open', t: 0.3 }));
	const p = g.enemies[0] as Extract<Enemy, { kind: 'prism' }>;
	/** Each completed state and how long it held. */
	const spans: { kind: string; length: number }[] = [];
	let current = { kind: p.ward.kind as string, length: 0 };
	for (let i = 0; i < 60 / STEP; i++) {
		tick(g);
		if (p.ward.kind !== current.kind) {
			spans.push(current);
			current = { kind: p.ward.kind, length: 0 };
		}
		current.length += STEP;
	}
	const of = (kind: string) => spans.slice(1).filter((s) => s.kind === kind);
	assert.ok(of('shut').length >= 15);
	spans.forEach((s, i) => {
		if (s.kind === 'shut' && i > 0) assert.equal(spans[i - 1].kind, 'warning');
	});
	for (const s of of('shut')) assert.ok(Math.abs(s.length - WARD_SHUT) <= STEP + 1e-9, `shut ${s.length}`);
	for (const s of of('warning')) assert.ok(Math.abs(s.length - WARD_WARN) <= STEP + 1e-9, `warning ${s.length}`);
	const total = spans.reduce((sum, s) => sum + s.length, 0);
	const open = of('open').reduce((sum, s) => sum + s.length, 0);
	assert.ok(open / total > 0.65, `open ${open / total}`);
});

test('a shut prism spends the shot without damage, and a warning prism can still be hit', () => {
	const g = alone(prism({ kind: 'shut', t: WARD_SHUT }));
	g.powers.spread = { level: 2, remaining: 40 };
	g.bullets.push(pellet(g.enemies[0]));
	const events = tick(g);
	assert.deepEqual(events.filter((e) => e.kind === 'blocked' || e.kind === 'kill' || e.kind === 'hit'), [{ kind: 'blocked' }]);
	assert.equal(g.enemies[0].hp, 1);
	assert.equal(g.bullets.length, 0, 'the shot is spent, not passed through');

	const h = alone(prism({ kind: 'warning', t: WARD_WARN }));
	h.bullets.push(pellet(h.enemies[0]));
	assert.ok(tick(h).some((e) => e.kind === 'kill'));
});

test('stacked rapid and spread fire beats a moth and a prism without breaking their rules', () => {
	for (const enemy of [moth(), prism({ kind: 'open', t: 0.2 })]) {
		const g = alone(enemy);
		g.powers.rapid = { level: 3, remaining: 40 };
		g.powers.spread = { level: 2, remaining: 40 };
		g.powers.dash = { level: 1, remaining: 40 };
		const events: GameEvent[] = [];
		for (let i = 0; i < 6 / STEP && g.enemies.length; i++) {
			g.ship.x = enemy.x;
			events.push(...tick(g, { x: 0, y: 0, fire: true, dash: { x: 0, y: -1 } }));
		}
		assert.equal(g.enemies.length, 0, `${enemy.kind} survived`);
		assert.equal(events.filter((e) => e.kind === 'kill').length, 1, 'one kill, no double award');
	}
});

test('every enemy kind can carry a power and drop it', () => {
	const kinds: EnemyKind[] = ['drone', 'wisp', 'warden', 'comet', 'moth', 'prism'];
	for (const kind of kinds) {
		let drops = 0;
		for (let seed = 1; seed <= 200; seed++) {
			const e: Enemy =
				kind === 'moth' ? moth() : kind === 'prism' ? prism({ kind: 'open', t: 1 }) : { ...base, motion: { kind: 'formation' }, kind, hp: kind === 'warden' ? 2 : 1 };
			e.power = 'rapid';
			const g = alone(e, seed);
			wipe(g);
			assert.equal(g.enemies.length, 0, kind);
			drops += g.drops.length;
		}
		assert.ok(drops > 15 && drops < 45, `${kind} drops ${drops}`);
	}
});

test('late wardens have more hull and armour, and returning wardens take full damage', () => {
	const shoot = (wave: 4 | 9) => {
		const g = createGame(11);
		arrive(g, { wave, formation: 1 });
		const e = g.enemies.find(({ kind }) => kind === 'warden');
		assert.ok(e);
		const startingHp = e.hp;
		g.bullets.push(pellet(e));
		assert.ok(tick(g).some((event) => event.kind === 'hit'));
		const guardedHit = startingHp - e.hp;
		e.motion = { kind: 'returning' };
		e.y -= 6;
		const before = e.hp;
		g.bullets.push(pellet(e));
		assert.ok(tick(g).some((event) => event.kind === 'hit'));
		assert.ok(Math.abs(before - e.hp - 1) < 1e-8);
		return { startingHp, guardedHit };
	};
	const early = shoot(4);
	const late = shoot(9);
	assert.equal(early.startingHp, 4);
	assert.equal(late.startingHp, 6);
	assert.ok(Math.abs(early.guardedHit - 0.62) < 1e-8);
	assert.ok(Math.abs(late.guardedHit - 0.56) < 1e-8);
});

/** Plays a guardian's banner and arrival through, shielded, until it is ready to fight. */
function guardian<T extends BossId>(id: T, seed = 1) {
	const g = createGame(seed);
	g.events.length = 0;
	g.stage = { kind: 'banner', next: id, t: 0 };
	for (let i = 0; i < 1200 && !(g.stage.kind === 'boss' && g.stage.boss.mood.kind === 'fighting'); i++) tick(g);
	assert.ok(g.stage.kind === 'boss' && g.stage.boss.id === id && g.stage.boss.mood.kind === 'fighting');
	return { g, boss: g.stage.boss as Extract<typeof g.stage.boss, { id: T }> };
}

/** A still player shot on the Sentinel's ring at `angle` from its core. */
const onRing = (boss: Sentinel, angle: number) => pellet({ x: boss.x + Math.cos(angle) * RING_R * 0.9, y: boss.y + Math.sin(angle) * RING_R * 0.9 });

/** Steps once unshielded, holding the ship where it is put, with every enemy shot cleared. Returns that step's events. */
function exposed(g: Game, at: Partial<Vec>) {
	if (g.ship.kind !== 'alive') return [];
	g.ship.invuln = 0;
	Object.assign(g.ship, at);
	for (const b of g.bullets) if (b.from === 'enemy') b.spent = true;
	g.enemies.length = 0;
	step(g, idle, STEP);
	const events = [...g.events];
	g.events.length = 0;
	return events;
}

test('the Sentinel turns shots on its plates and only takes damage through an opening', () => {
	const { g, boss } = guardian('sentinel');
	assert.equal(boss.y > SENTINEL_Y - 5 && boss.y < SENTINEL_Y + 5, true);
	const hp = boss.hp;
	g.bullets.push(onRing(boss, boss.spin + Math.PI / 2));
	assert.deepEqual(tick(g).filter((e) => e.kind === 'blocked' || e.kind === 'hit'), [{ kind: 'blocked' }]);
	assert.equal(boss.hp, hp);
	assert.equal(g.bullets.filter((b) => b.from === 'player').length, 0, 'a blocked shot is spent');

	for (const side of [0, Math.PI]) {
		const angle = boss.spin + side;
		assert.ok(sentinelOpen(boss, angle));
		g.bullets.push(onRing(boss, angle));
		assert.ok(tick(g).some((e) => e.kind === 'hit'));
	}
	assert.equal(boss.hp, hp - 2);
});

test('the Sentinel only reverses its ring in phase two, and always braces first', () => {
	const { g, boss } = guardian('sentinel', 2);
	let last = boss.spin;
	for (let i = 0; i < 15 / STEP; i++) {
		tick(g);
		assert.ok(boss.spin > last, 'phase one turns one way only');
		last = boss.spin;
	}
	boss.hp = BOSS_HP.sentinel / 2 + 0.5;
	g.bullets.push(onRing(boss, boss.spin));
	assert.ok(tick(g).some((e) => e.kind === 'bossPhase' && e.boss === 'sentinel'));
	while (boss.mood.kind !== 'fighting') tick(g);
	assert.equal(boss.phase, 2);

	let still = 0;
	let reversals = 0;
	let dir = Math.sign(boss.turn);
	last = boss.spin;
	for (let i = 0; i < 30 / STEP; i++) {
		tick(g);
		const d = boss.spin - last;
		last = boss.spin;
		if (d === 0) {
			still += STEP;
			continue;
		}
		if (Math.sign(d) !== dir) {
			reversals++;
			assert.ok(Math.abs(still - BRACE) <= 2 * STEP, `braced ${still}s before reversing`);
			dir = Math.sign(d);
		} else assert.equal(still, 0, 'it only stops to reverse');
		still = 0;
	}
	assert.ok(reversals >= 4, `reversals ${reversals}`);
});

test('a guardian mitigates damage during its attack and opens up during recovery', () => {
	const { g, boss } = guardian('manta');
	boss.move = { kind: 'sting', t: 0 };
	const full = boss.hp;
	g.bullets.push(pellet(boss));
	tick(g);
	assert.ok(Math.abs(full - boss.hp - 0.7) < 1e-8);
	boss.move = { kind: 'glide', t: 1 };
	const guarded = boss.hp;
	g.bullets.push(pellet(boss));
	tick(g);
	assert.equal(guarded - boss.hp, 1);
});

test('stacked spread and twin cannons share one guardian damage allowance per volley', () => {
	const { g, boss } = guardian('manta');
	boss.move = { kind: 'glide', t: 10 };
	g.ship.y = ZONE_TOP;
	g.powers.spread = { level: 3, remaining: POWER_TIME };
	g.powers.rapid = { level: 3, remaining: POWER_TIME };
	take(g, {}, 'twin');
	const full = boss.hp;
	for (let volley = 1; volley <= 2; volley++) {
		g.ship.x = boss.x;
		tick(g, { x: 0, y: 0, fire: true });
		assert.equal(g.bullets.filter(({ from }) => from === 'player').length, 14);
		for (let i = 0; i < 60; i++) tick(g);
		assert.equal(full - boss.hp, 1.5 * volley);
	}
});

test('the Sentinel marks its lance for AIM, and the lance only burns inside its column', () => {
	const watch = () => {
		const { g, boss } = guardian('sentinel', 3);
		let aimed = 0;
		for (let i = 0; i < 20 / STEP && boss.move.kind !== 'aim'; i++) tick(g);
		assert.equal(boss.move.kind, 'aim');
		const lanes = (boss.move as Extract<Sentinel['move'], { kind: 'aim' }>).lanes;
		while (boss.move.kind === 'aim') {
			// Sitting right in the marked column is safe until the lance falls, which it does on the last step of the aim.
			if (boss.move.t + STEP < AIM - 1e-9) assert.deepEqual(exposed(g, { x: lanes[0] }).filter((e) => e.kind === 'down'), []);
			else tick(g);
			aimed += STEP;
		}
		assert.equal(boss.move.kind, 'lance');
		assert.ok(Math.abs(aimed - AIM) <= 2 * STEP, `aimed ${aimed}s`);
		return { g, boss, lanes };
	};
	const near = watch();
	const lane = near.lanes[0];
	const beside = lane + (lane < W / 2 ? 1 : -1) * (LANCE_HALF + 8);
	let burned = 0;
	while (near.boss.move.kind === 'lance') {
		assert.deepEqual(exposed(near.g, { x: beside }).filter((e) => e.kind === 'down'), [], 'a ship beside the column is safe');
		burned += STEP;
	}
	assert.ok(Math.abs(burned - LANCE) <= 2 * STEP, `burned ${burned}s`);

	const inside = watch();
	assert.deepEqual(inside.lanes, near.lanes, 'the run is seeded');
	assert.ok(exposed(inside.g, { x: lane }).some((e) => e.kind === 'down'), 'a ship in the column is hit');
});

test('the Manta marks its lane for MARK before it sweeps, and the sweep only hits ships in that lane', () => {
	const watch = () => {
		const { g, boss } = guardian('manta', 4);
		for (let i = 0; i < 20 / STEP && boss.move.kind !== 'mark'; i++) tick(g);
		assert.equal(boss.move.kind, 'mark');
		const lane = (boss.move as Extract<Manta['move'], { kind: 'mark' }>).lane;
		assert.equal(lane, mantaLane(g.ship.y));
		let warned = 0;
		while (boss.move.kind === 'mark' || boss.move.kind === 'dive') {
			// The lane is marked and empty: nothing is in it yet.
			assert.deepEqual(exposed(g, { x: boss.x < W / 2 ? 20 : W - 20, y: lane }).filter((e) => e.kind === 'down'), []);
			warned += STEP;
		}
		assert.equal(boss.move.kind, 'sweep');
		assert.ok(warned >= MARK, `warned ${warned}s`);
		return { g, boss, lane };
	};
	const above = watch();
	const clear = above.lane - SWEEP_HALF - 4;
	assert.ok(clear >= ZONE_TOP);
	while (above.boss.move.kind === 'sweep') {
		assert.deepEqual(exposed(above.g, { x: Math.max(SHIP_EDGE, Math.min(W - SHIP_EDGE, above.boss.x)), y: clear }).filter((e) => e.kind === 'down'), []);
	}

	const inLane = watch();
	assert.equal(inLane.lane, above.lane, 'the run is seeded');
	let hit = false;
	while (inLane.boss.move.kind === 'sweep' && !hit) {
		hit = exposed(inLane.g, { x: W / 2, y: inLane.lane }).some((e) => e.kind === 'down');
	}
	assert.ok(hit, 'a ship in the lane is hit');
});

test('the Manta marks a fresh return lane after its late sweep and both vulnerable hulls can fly clear', () => {
	for (const frame of [{ id: 'heavy' }, { id: 'twin', split: true, cooldown: 0 }] as const) {
		const { g, boss } = guardian('manta', 4);
		g.frame = { ...frame };
		assert.ok(g.ship.kind === 'alive');
		g.ship.invuln = 0;
		boss.phase = 2;
		const marks: number[] = [];
		let y = g.ship.y;
		for (let i = 0; i < 900; i++) {
			const move = boss.move;
			if (move.kind === 'mark' && move.t === 0) {
				marks.push(move.lane);
				y = move.lane < (ZONE_TOP + ZONE_BOTTOM) / 2 ? ZONE_BOTTOM : ZONE_TOP;
			}
			step(g, { ...idle, y: Math.sign(y - g.ship.y) }, STEP);
			if (boss.move.kind === 'rise') break;
		}
		assert.equal(boss.move.kind, 'rise');
		assert.equal(marks.length, 2);
		assert.ok(Math.abs(marks[0] - marks[1]) > SWEEP_HALF * 2);
		assert.equal(g.lives, LIVES);
	}
});

test('the Unwritten commits to its opening fan before firing at a moving pilot', () => {
	const { g, boss } = guardian('unwritten');
	while (boss.volleyAim === null) step(g, idle, STEP);
	const angle = boss.volleyAim;
	const x = g.ship.x;
	while (boss.volleyAim !== null) step(g, { ...idle, x: -1 }, STEP);
	assert.ok(g.ship.x < x - 30);
	const shots = g.bullets.filter((b) => b.from === 'enemy');
	assert.equal(shots.length, 5);
	assert.ok(Math.abs(Math.atan2(shots[2].vy, shots[2].vx) - angle) < 1e-9);
});

test('deflector charges absorb the Sentinel lance, Manta sweep, and Unwritten lash', () => {
	const sentinel = guardian('sentinel');
	sentinel.boss.move = { kind: 'lance', t: 0, lanes: [W / 2] };
	const manta = guardian('manta');
	manta.boss.move = { kind: 'sweep', t: 0.75, returnPass: false, lane: manta.g.ship.y, dir: 1 };
	const unwritten = guardian('unwritten');
	unwritten.boss.tentacles[0].lash = { kind: 'strike', t: 0.25, targetX: W / 2 };

	for (const { g, boss } of [sentinel, manta, unwritten]) {
		take(g, {}, 'shield');
		const events = exposed(g, { x: W / 2 });
		assert.deepEqual(events.filter((e) => e.kind === 'shielded' || e.kind === 'down'), [{ kind: 'shielded', left: 0 }], boss.id);
		assert.equal(g.lives, LIVES, boss.id);
		assert.equal(g.ship.kind, 'alive', boss.id);
	}
});

test('the Manta glows for BROOD, then deploys fry that each fly one dive', () => {
	const { g, boss } = guardian('manta', 5);
	for (let i = 0; i < 30 / STEP && boss.move.kind !== 'brood'; i++) tick(g);
	assert.equal(boss.move.kind, 'brood');
	g.enemies.length = 0;
	let glow = 0;
	while (boss.move.kind === 'brood') {
		assert.equal(g.enemies.length, 0, 'nothing leaves before the glow ends');
		tick(g);
		glow += STEP;
	}
	assert.ok(Math.abs(glow - BROOD) <= 2 * STEP, `glowed ${glow}s`);
	assert.equal(g.enemies.length, 2);
	for (const e of g.enemies) {
		assert.equal(e.kind, 'fry');
		assert.equal(e.slot, null);
		assert.equal(e.motion.kind, 'diving');
	}
	for (let i = 0; i < 10 / STEP && g.enemies.some((e) => e.kind === 'fry'); i++) tick(g);
	assert.ok(!g.enemies.some((e) => e.kind === 'fry'), 'fry leave after their dive');
});

for (const [id, lives, wave, expectedLives] of [['sentinel', 1, 4, 2], ['manta', 3, 7, 3], ['manta', 4, 7, 4]] as const) {
	test(`felling the ${id} with ${lives} lives pays its bonus and enters wave ${wave} with ${expectedLives} lives`, () => {
		const { g, boss } = guardian(id, 6);
		if (lives > LIVES) take(g, {}, 'reserve');
		else g.lives = lives;
		boss.hp = 1;
		const score = g.score;
		g.bullets.push(boss.id === 'sentinel' ? onRing(boss, boss.spin) : pellet(boss));
		const events = tick(g);
		assert.ok(events.some((e) => e.kind === 'bossDown' && e.boss === id));
		let steps = 0;
		while (g.stage.kind === 'boss' && steps++ < 600) {
			if (g.ship.kind === 'alive') g.ship.invuln = 0;
			events.push(...tick(g));
		}
		assert.ok(!events.some((e) => e.kind === 'down'), 'a burning guardian strikes nothing');
		const felled = events.find((e) => e.kind === 'felled');
		const bonus = (id === 'sentinel' ? 2000 : 3000) + lives * 500;
		assert.deepEqual(felled, { kind: 'felled', boss: id, bonus, lives: expectedLives });
		assert.equal(g.lives, expectedLives);
		assert.equal(g.score - score, 10 + bonus);
		assert.deepEqual(g.stage, { kind: 'banner', next: { wave, formation: 1 }, t: 0 });
		assert.ok(events.some((e) => e.kind === 'banner' && typeof e.next === 'object' && e.next.wave === wave));
		assert.equal(g.reached, id, 'the board counts the guardian until the next wave flies');
	});
}

const entry = (score: number, at: number, initials = 'ABC'): ScoreEntry => ({
	initials: toInitials(initials) ?? ANONYMOUS,
	score,
	reached: 3,
	victory: false,
	at,
	run: 9
});

test('scores reject malformed storage and keep the best entries', () => {
	assert.deepEqual(parseScores('nope'), []);
	assert.deepEqual(parseScores(null), []);
	const raw = [
		entry(10, 1),
		{ initials: 'abc', score: 5, reached: 1, victory: false, at: 1 },
		{ initials: 'TOOLONG', score: 5, reached: 1, victory: false, at: 1 },
		{ initials: 'XYZ', score: -1, reached: 1, victory: false, at: 1 },
		{ initials: 'XYZ', score: 1.5, reached: 1, victory: false, at: 1 },
		{ initials: 'XYZ', score: 9, reached: 9, victory: false, at: 1 },
		{ initials: '---', score: 40, reached: 6, victory: true, at: 2 },
		7
	];
	const parsed = parseScores(raw);
	assert.deepEqual(
		parsed.map((e) => [e.initials, e.score]),
		[
			['---', 40],
			['ABC', 10]
		]
	);
});

test('classic five-wave scores still load beside nine-wave ones, and each says how far it got', () => {
	const legacy = (reached: number, victory = false) => ({ initials: 'OLD', score: 100 + reached + (victory ? 50 : 0), reached, victory, at: reached });
	const parsed = parseScores([
		legacy(3),
		legacy(6),
		legacy(6, true),
		legacy(7),
		{ ...legacy(2), run: 5 },
		{ initials: 'NEW', score: 900, reached: RUN.length, victory: true, at: 1, run: 9 },
		{ initials: 'NEW', score: 800, reached: checkpoint('sentinel'), victory: false, at: 2, run: 9 },
		{ initials: 'NEW', score: 700, reached: checkpoint(5), victory: false, at: 3, run: 9 },
		{ initials: 'BAD', score: 600, reached: RUN.length + 1, victory: false, at: 4, run: 9 },
		{ initials: 'BAD', score: 600, reached: 2, victory: false, at: 4, run: 7 },
		{ initials: 'BAD', score: 600, reached: 2, victory: false, at: 4, run: '9' }
	]);
	assert.deepEqual(
		parsed.map((e) => [e.initials, e.run, reachLabel(e)]),
		[
			['NEW', 9, '★'],
			['NEW', 9, 'sentinel'],
			['NEW', 9, 'wave 5'],
			['OLD', 5, '★ classic'],
			['OLD', 5, 'classic boss'],
			['OLD', 5, 'classic w3'],
			['OLD', 5, 'classic w2']
		]
	);
	assert.deepEqual(
		RUN.map((at) => checkpoint(at)),
		RUN.map((_, i) => i + 1)
	);
	assert.deepEqual(RUN, [1, 2, 3, 'sentinel', 4, 5, 6, 'manta', 7, 8, 9, 'unwritten']);
});

test('saving a nine-wave score preserves an existing five-wave entry under the same storage key', () => {
	const legacy = { initials: 'OLD', score: 15000, reached: 6, victory: true, at: 1 };
	let stored = JSON.stringify([legacy]);
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem(key: string) {
				assert.equal(key, SCORES_KEY);
				return stored;
			},
			setItem(key: string, value: string) {
				assert.equal(key, SCORES_KEY);
				stored = value;
			}
		}
	});
	try {
		const latest = { ...entry(20000, 2, 'NEW'), reached: checkpoint('manta') };
		const { entries } = insert(loadBoard().entries, latest);
		assert.equal(saveBoard(entries).persistent, true);
		assert.deepEqual(loadBoard().entries, [latest, { ...legacy, run: 5 }]);
	} finally {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	}
});

test('initials accept three letters or digits only', () => {
	assert.equal(toInitials(' a1z '), 'A1Z');
	assert.equal(toInitials('ab'), null);
	assert.equal(toInitials('a-b'), null);
	assert.equal(toInitials('abcd'), null);
});

test('a full board only admits a better score', () => {
	let board: ScoreEntry[] = [];
	for (let i = 0; i < MAX_SCORES; i++) board = insert(board, entry(100 * (i + 1), i)).entries;
	assert.equal(board.length, MAX_SCORES);
	assert.equal(qualifies(board, 100), false);
	assert.equal(qualifies(board, 101), true);
	assert.equal(qualifies([], 0), false);
	const { entries, place } = insert(board, entry(450, 99));
	assert.equal(entries.length, MAX_SCORES);
	assert.equal(place, MAX_SCORES - 4);
});

test('every art frame is a rectangle with paint that only marks drawn cells', () => {
	const sheets = { SHIP, DRONE, WISP, WARDEN, COMET, MOTH, PRISM, RAPID, SPREAD, DASH, BOSS, SENTINEL, MANTA, FRY };
	for (const [name, sheet] of Object.entries(sheets)) {
		const cols = [...sheet[0].glyphs[0]].length;
		sheet.forEach((frame, f) => {
			assert.equal(frame.glyphs.length, frame.paint.length, `${name}[${f}] rows`);
			frame.glyphs.forEach((row, y) => {
				const glyphs = [...row];
				const paint = [...frame.paint[y]];
				assert.equal(glyphs.length, cols, `${name}[${f}] glyph row ${y}`);
				assert.equal(paint.length, cols, `${name}[${f}] paint row ${y}`);
				paint.forEach((p, x) => assert.ok(p === ' ' || glyphs[x] !== ' ', `${name}[${f}] paint on empty cell ${x},${y}`));
			});
		});
	}
});
