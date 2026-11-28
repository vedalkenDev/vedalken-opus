import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	createGame,
	step,
	slotPos,
	newcomers,
	bannerLength,
	formationSpec,
	ROUNDS,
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
	type Enemy,
	type EnemyKind,
	type Game,
	type GameEvent,
	type Round,
	type Vec
} from '../src/lib/arcade/sim.ts';
import { SHIP, DRONE, WISP, WARDEN, COMET, MOTH, PRISM, RAPID, SPREAD, DASH, BOSS } from '../src/lib/arcade/art.ts';
import { parseScores, qualifies, insert, toInitials, ANONYMOUS, MAX_SCORES, type ScoreEntry } from '../src/lib/arcade/scores.ts';

/** Steers under the nearest target and holds fire. */
function aim(g: Game) {
	const s = g.ship;
	let tx = W / 2;
	if (g.stage.kind === 'boss') tx = g.stage.boss.x;
	else {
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

test('a shielded pilot clears five waves, both boss phases, and wins', () => {
	const g = createGame(7);
	const events = run(g, 900, true);
	const cleared = events.filter((e) => e.kind === 'cleared').map((e) => (e.kind === 'cleared' ? e.wave : 0));
	assert.deepEqual(cleared, [1, 2, 3, 4, 5]);
	assert.ok(events.some((e) => e.kind === 'banner' && e.next === 'boss'));
	assert.ok(events.some((e) => e.kind === 'bossPhase'));
	assert.ok(events.some((e) => e.kind === 'bossDown'));
	assert.equal(g.stage.kind, 'ended');
	assert.equal(g.stage.kind === 'ended' && g.stage.outcome, 'victory');
	assert.equal(g.reached, 6);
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

test('power pickups stack to three, refresh and expire during active play', () => {
	const g = createGame(1);
	for (let i = 0; i < 4; i++) {
		g.drops.push({ x: g.ship.x, y: g.ship.y, power: 'rapid' });
		step(g, { x: 0, y: 0, fire: false }, STEP);
	}
	assert.equal(g.powers.rapid.level, 3);
	assert.equal(g.powers.rapid.remaining, 40);
	step(g, { x: 0, y: 0, fire: false }, 20);
	g.drops.push({ x: g.ship.x, y: g.ship.y, power: 'rapid' });
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.powers.rapid.remaining, 40);
	step(g, { x: 0, y: 0, fire: false }, 40);
	assert.equal(g.powers.rapid.level, 0);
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

test('power timers keep running while the ship respawns', () => {
	const g = createGame(1);
	g.powers.dash = { level: 2, remaining: 20 };
	g.ship = { kind: 'down', x: W / 2, y: ZONE_BOTTOM, t: 0 };
	step(g, { x: 0, y: 0, fire: false }, 1.5);
	assert.equal(g.ship.kind, 'alive');
	assert.equal(g.powers.dash.level, 2);
	assert.equal(g.powers.dash.remaining, 18.5);
});

test('powered enemies produce seeded drops at a roughly even rate', () => {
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
	assert.ok(drops > 450 && drops < 550, `drops: ${drops}`);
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

/** Still bullets on every enemy, one per hit point, so the whole formation dies in one step. */
function wipe(g: Game) {
	for (const e of g.enemies) {
		if (e.kind === 'prism') e.ward = { kind: 'open', t: 1 };
		for (let i = 0; i < e.hp; i++) g.bullets.push(pellet(e));
	}
	return tick(g);
}

test('all ten formations fly in order with their own enemies and the boss follows the fifth wave', () => {
	const g = createGame(7);
	const flown: { round: Round; kinds: string[]; reached: number }[] = [];
	const events: GameEvent[] = [];
	for (let t = 0; t < 900 && g.stage.kind !== 'ended'; t += STEP) {
		const before = g.stage.kind;
		events.push(...tick(g, aim(g)));
		if (before === 'banner' && g.stage.kind === 'wave') {
			flown.push({
				round: { wave: g.stage.wave, formation: g.stage.formation },
				kinds: g.enemies.map((e) => e.kind).sort(),
				reached: g.reached
			});
		}
	}
	assert.deepEqual(flown.map((f) => f.round), ROUNDS);
	for (const { round, kinds, reached } of flown) {
		const spec = formationSpec(round);
		const expected = spec.rows.flatMap((kind) => Array<string>(spec.cols).fill(kind)).sort();
		assert.deepEqual(kinds, expected, `${round.wave}.${round.formation}`);
		assert.equal(reached, round.wave);
	}
	const banners = events.flatMap((e) => (e.kind === 'banner' ? [e.next] : []));
	assert.deepEqual(banners.slice(-2), [{ wave: 5, formation: 2 }, 'boss']);
	const cleared = events.flatMap((e) => (e.kind === 'cleared' ? [[e.wave, e.bonus]] : []));
	assert.deepEqual(cleared, [1, 2, 3, 4, 5].map((wave) => [wave, 250 * wave]));
	assert.equal(g.stage.kind === 'ended' && g.stage.outcome, 'victory');
});

test('a formation wiped in one step regroups once, pays the wave bonus once, and keeps powers and drops', () => {
	const g = createGame(5);
	arrive(g, { wave: 1, formation: 1 });
	g.powers.rapid = { level: 2, remaining: 30 };
	g.drops.push({ x: 40, y: 20, power: 'dash' });
	const start = g.time;
	const score = g.score;
	let events = wipe(g);
	assert.equal(events.filter((e) => e.kind === 'kill').length, 10);
	events.push(...settle(g));
	assert.equal(g.score - score, 10 * 50, 'formation one pays no wave bonus');
	assert.deepEqual(
		events.filter((e) => e.kind === 'banner' || e.kind === 'cleared'),
		[{ kind: 'banner', next: { wave: 1, formation: 2 } }]
	);
	const regroup = g.stage;
	assert.ok(regroup.kind === 'wave' && regroup.formation === 2);
	assert.equal(g.powers.rapid.level, 2);
	assert.ok(Math.abs(g.powers.rapid.remaining - (30 - (g.time - start))) < 1e-6);
	assert.equal(g.drops.length, 1);
	assert.equal(g.drops[0].power, 'dash');

	events = wipe(g);
	for (let i = 0; i < 4; i++) events.push(...tick(g));
	assert.deepEqual(
		events.filter((e) => e.kind === 'banner' || e.kind === 'cleared'),
		[
			{ kind: 'cleared', wave: 1, bonus: 250 },
			{ kind: 'banner', next: { wave: 2, formation: 1 } }
		]
	);
	assert.equal(g.score - score, 10 * 50 + 5 * 100 + 5 * 50 + 250);
	assert.equal(g.reached, 1);
});

test('wiping formation 5.2 in one step summons the boss once, with no stall', () => {
	const g = createGame(9);
	arrive(g, { wave: 5, formation: 2 });
	const events = wipe(g);
	let steps = 0;
	while (g.stage.kind !== 'boss' && steps++ < 600) events.push(...tick(g));
	assert.equal(g.stage.kind, 'boss');
	assert.ok(steps * STEP <= bannerLength('boss') + 2 * STEP, `stalled ${steps * STEP}s`);
	assert.deepEqual(
		events.filter((e) => e.kind === 'banner' || e.kind === 'cleared'),
		[
			{ kind: 'cleared', wave: 5, bonus: 1250 },
			{ kind: 'banner', next: 'boss' }
		]
	);
	assert.equal(g.reached, 6);
});

test('new kinds arrive one per round, each with a longer introduction', () => {
	const intro = ROUNDS.map((round) => [`${round.wave}.${round.formation}`, newcomers(round)]).filter(([, kinds]) => kinds.length);
	assert.deepEqual(intro, [
		['1.2', ['comet']],
		['2.2', ['moth']],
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
		let held = 0;
		while (e.motion.kind !== 'diving' && held < 600) {
			tick(g);
			if (e.motion.kind !== 'poised') continue;
			held++;
			slotPos(g, e.slot!, slot);
			assert.deepEqual({ x: e.x, y: e.y }, slot, 'a poised comet holds its slot');
		}
		assert.equal(e.motion.kind, 'diving');
		return { held: held * STEP, motion: e.motion };
	};
	const comet = flight('comet');
	const drone = flight('drone');
	assert.equal(drone.held, 0, 'drones dive without a tell');
	assert.ok(comet.held >= POISE - 1e-9 && comet.held <= POISE + 2 * STEP, `poised ${comet.held}`);
	assert.ok(comet.motion.kind === 'diving' && drone.motion.kind === 'diving');
	assert.ok(comet.motion.path.dur < drone.motion.path.dur * 0.75, `${comet.motion.path.dur} vs ${drone.motion.path.dur}`);
	assert.equal(comet.motion.shots, drone.motion.shots - 1, 'speed costs the comet a shot');
	const fastest = flight('comet', 'dash', 5);
	assert.ok(fastest.motion.kind === 'diving' && fastest.motion.path.dur >= 1.1, 'even a dash comet in wave 5 gives a second to react');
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
		assert.ok(drops > 70 && drops < 130, `${kind} drops ${drops}`);
	}
});

const entry = (score: number, at: number, initials = 'ABC'): ScoreEntry => ({
	initials: toInitials(initials) ?? ANONYMOUS,
	score,
	reached: 3,
	victory: false,
	at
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
	const sheets = { SHIP, DRONE, WISP, WARDEN, COMET, MOTH, PRISM, RAPID, SPREAD, DASH, BOSS };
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
