import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, STEP, W, ZONE_TOP, ZONE_BOTTOM, SHIP_EDGE, SHIP_SPEED, type Game, type Vec } from '../src/lib/arcade/sim.ts';
import {
	createHazards,
	enterWave,
	stepHazards,
	hazardPlan,
	sectorOf,
	sectorBegins,
	chipRock,
	touchHazard,
	wakeBands,
	safeLanes,
	freeSpans,
	widestGap,
	wakeAge,
	cometHeadY,
	cometBand,
	CLEARANCE,
	COMET_WARN,
	COMET_SPEED,
	WAKE_BURN,
	ROCK_LIMIT,
	ROCK_R,
	ROCK_POINTS,
	SAFE_GAP,
	type Hazards,
	type HazardPlan,
	type Rock,
	type RockSize
} from '../src/lib/arcade/hazards.ts';
import { ROCK_LARGE, ROCK_MEDIUM, ROCK_SMALL, STREAK } from '../src/lib/arcade/art.ts';
import { take } from '../src/lib/arcade/progress.ts';

const rock = (size: RockSize, x: number, y: number, id = 0): Rock => ({ id, size, x, y, vx: 0, vy: 0, hp: size === 'large' ? 2 : 1, flash: 0, spin: 0 });
const live = (h: Hazards) => h.rocks.filter((r) => r.hp > 0);
const ship = (): Vec => ({ x: W / 2, y: ZONE_BOTTOM - 6 });

test('open space for waves 1 to 3, the belt for 4 to 6, the comet wake for 7 to 9', () => {
	assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(sectorOf), ['open', 'open', 'open', 'belt', 'belt', 'belt', 'wake', 'wake', 'wake']);
	for (const wave of [1, 2, 3]) {
		assert.equal(hazardPlan(wave, false), null);
		assert.equal(hazardPlan(wave, true), null);
	}
	assert.deepEqual(
		[1, 4, 7].map((wave) => sectorBegins({ wave, formation: 1 })),
		[null, 'belt', 'wake']
	);
	assert.equal(sectorBegins({ wave: 4, formation: 2 }), null);
	assert.equal(sectorBegins({ wave: 5, formation: 1 }), null);
});

test('hazards ramp within a sector, and a boss gets a lighter dose of the last sector', () => {
	for (const wave of [4, 5, 6, 7, 8, 9]) {
		const plan = hazardPlan(wave, false)!;
		const boss = hazardPlan(wave, true)!;
		assert.equal(boss.sector, plan.sector);
		assert.ok(boss.every > plan.every, `wave ${wave} boss spawns less often`);
		assert.ok(boss.cap < plan.cap || boss.cap === 1, `wave ${wave} boss caps lower`);
		if (wave > 4 && wave !== 7) assert.ok(plan.every < hazardPlan(wave - 1, false)!.every, `wave ${wave} spawns faster`);
	}
	assert.deepEqual(hazardPlan(12, false), hazardPlan(9, false));
});

/** Steps a hazard field for a while with a still ship at `at`, returning every field state observed. */
function fly(h: Hazards, plan: HazardPlan, seconds: number, at = ship(), watch?: (h: Hazards) => void) {
	enterWave(h, 6);
	for (let t = 0; t < seconds; t += STEP) {
		stepHazards(h, plan, at, STEP);
		watch?.(h);
	}
}

test('hazards come from their own seeded stream', () => {
	const run = (seed: number) => {
		const h = createHazards(seed);
		fly(h, hazardPlan(6, false)!, 30);
		return h.rocks.map((r) => [r.x.toFixed(3), r.y.toFixed(3), r.size]);
	};
	assert.deepEqual(run(11), run(11));
	assert.notDeepEqual(run(11), run(12));
});

/** The narrowest lane left in any zone row over a flight, and the most rocks seen at once. */
function beltFlight(plan: HazardPlan, seed: number, seconds: number) {
	const h = createHazards(seed);
	let worst = Infinity;
	let most = 0;
	const seen = new Set<number>();
	fly(h, plan, seconds, ship(), (field) => {
		most = Math.max(most, live(field).length);
		for (const r of field.rocks) seen.add(r.id);
		for (let y = ZONE_TOP; y <= ZONE_BOTTOM; y += 2) {
			const row = live(field)
				.filter((r) => Math.abs(r.y - y) < ROCK_R[r.size])
				.map((r): [number, number] => [r.x - ROCK_R[r.size], r.x + ROCK_R[r.size]]);
			worst = Math.min(worst, widestGap(row));
		}
	});
	return { worst, most, rocks: seen.size };
}

test('a still pilot always has a lane through the belt, and the field stays under its cap', () => {
	for (const wave of [4, 5, 6]) {
		const plan = hazardPlan(wave, false)!;
		assert.equal(plan.sector, 'belt');
		const { worst, most, rocks } = beltFlight(plan, wave, 120);
		assert.ok(rocks > 30, `wave ${wave}: the belt is busy, ${rocks} rocks in two minutes`);
		assert.ok(most <= plan.cap, `wave ${wave}: at most ${plan.cap} rocks at once, saw ${most}`);
		assert.ok(worst >= SAFE_GAP, `wave ${wave}: every zone row keeps a ${SAFE_GAP}px lane, worst ${worst.toFixed(1)}`);
	}
});

test('even a wall of large rocks is placed with a lane left open', () => {
	const wall: HazardPlan = { sector: 'belt', every: 1.5, volley: [7, 7], large: 1, fall: 40, cap: ROCK_LIMIT };
	for (const seed of [1, 2, 3]) {
		const { worst, rocks } = beltFlight(wall, seed, 60);
		assert.ok(rocks > 60, `seed ${seed}: dense walls, ${rocks} rocks`);
		assert.ok(worst >= SAFE_GAP, `seed ${seed}: worst lane ${worst.toFixed(1)}`);
	}
});

test('nothing spawns without a plan or a living ship, and a new wave holds its first volley', () => {
	const h = createHazards(3);
	for (let t = 0; t < 10; t += STEP) stepHazards(h, null, ship(), STEP);
	for (let t = 0; t < 10; t += STEP) stepHazards(h, hazardPlan(4, false), null, STEP);
	assert.equal(h.rocks.length + h.comets.length, 0);
	enterWave(h, 4);
	for (let t = 0; t < 1.9; t += STEP) stepHazards(h, hazardPlan(4, false), ship(), STEP);
	assert.equal(h.rocks.length, 0, 'nothing before the wave has two seconds to arrive');
	for (let t = 0; t < 0.2; t += STEP) stepHazards(h, hazardPlan(4, false), ship(), STEP);
	assert.ok(h.rocks.length > 0);
});

test('large rocks split into mediums, mediums into smalls, smalls into dust, each paying out', () => {
	const h = createHazards(1);
	const big = rock('large', 120, 100);
	h.rocks.push(big);
	assert.equal(chipRock(h, big), 0, 'a large rock takes two hits');
	assert.equal(chipRock(h, big), ROCK_POINTS.large);
	const mediums = live(h);
	assert.deepEqual(
		mediums.map((r) => r.size),
		['medium', 'medium']
	);
	assert.ok(mediums[0].vx < 0 && mediums[1].vx > 0, 'fragments fly apart');
	assert.equal(chipRock(h, mediums[0]), ROCK_POINTS.medium);
	const smalls = live(h).filter((r) => r.size === 'small');
	assert.equal(smalls.length, 2);
	assert.equal(chipRock(h, smalls[0]), ROCK_POINTS.small);
	assert.equal(live(h).length, 2, 'a small rock leaves nothing behind');
});

test('splitting never pushes the field past ROCK_LIMIT', () => {
	const h = createHazards(1);
	for (let i = 0; i < ROCK_LIMIT; i++) h.rocks.push(rock('large', 10 + i * 15, 50));
	chipRock(h, h.rocks[0]);
	chipRock(h, h.rocks[0]);
	assert.equal(live(h).length, ROCK_LIMIT);
});

test('a comet is harmless while marked, burns once its head passes, then cools', () => {
	const h = createHazards(1);
	const c = { id: 1, x0: 120, x1: 120, t: 0 };
	h.comets.push(c);
	const at = ship();
	const arrives = COMET_WARN + (at.y + 14) / COMET_SPEED;
	const touch = (t: number) => {
		c.t = t;
		return touchHazard(h, at, 4.5)?.kind ?? null;
	};
	for (const t of [0, COMET_WARN * 0.5, COMET_WARN, arrives - 0.1]) assert.equal(touch(t), null, `safe at ${t.toFixed(2)}s`);
	assert.equal(touch(arrives + 0.05), 'comet');
	assert.equal(touch(arrives + WAKE_BURN - 0.05), 'comet');
	assert.equal(touch(arrives + WAKE_BURN + 0.05), null, 'the cooled wake is harmless');
	assert.ok(cometHeadY({ ...c, t: COMET_WARN * 0.9 }) < 0, 'the head waits off screen while marked');
	assert.ok(Math.abs(wakeAge(c, at.y) - (c.t - arrives)) < 1e-9);
	assert.equal(touchHazard(h, { x: 120 + 14, y: at.y }, 4.5), null, 'beside the wake is safe');
});

/**
 * An escape bot that only reads what the screen shows. It stays put while it is clear of every
 * lane by CLEARANCE. Otherwise it heads for the nearest clear spot at the ship's real speed,
 * crossing only lanes it is already in or lanes still marked, never one already burning elsewhere.
 */
function escape(h: Hazards, at: Vec, dt: number) {
	const near = ([a, b]: readonly [number, number]) => a - CLEARANCE < at.x && at.x < b + CLEARANCE;
	const lanes = h.comets.map((c) => ({ band: cometBand(c), marked: c.t < COMET_WARN })).filter((l) => l.band !== null);
	if (!lanes.some((l) => near(l.band!))) return;
	const clear = freeSpans(
		lanes.map((l): [number, number] => [l.band![0] - CLEARANCE, l.band![1] + CLEARANCE]),
		SHIP_EDGE,
		W - SHIP_EDGE
	);
	let best: number | null = null;
	for (const [a, b] of clear) {
		const target = at.x < a ? a + 0.5 : b - 0.5;
		const lo = Math.min(at.x, target);
		const hi = Math.max(at.x, target);
		const blocked = lanes.some((l) => !l.marked && !near(l.band!) && l.band![0] < hi && l.band![1] > lo);
		if (!blocked && (best === null || Math.abs(target - at.x) < Math.abs(best - at.x))) best = target;
	}
	if (best === null) return;
	at.x += Math.max(-SHIP_SPEED * dt, Math.min(SHIP_SPEED * dt, best - at.x));
}

test('in the comet wake a pilot who reads the marks always escapes', () => {
	for (const seed of [1, 2, 3, 4]) {
		const plan = hazardPlan(9, false)!;
		const h = createHazards(seed);
		const at = ship();
		const comets = new Set<number>();
		let aimed = 0;
		let hits = 0;
		enterWave(h, 9);
		for (let t = 0; t < 120; t += STEP) {
			const before = h.comets.length;
			stepHazards(h, plan, at, STEP);
			for (const c of h.comets.slice(before)) {
				comets.add(c.id);
				const band = wakeBands({ ...h, comets: [c] })[0];
				if (band[0] <= at.x && at.x <= band[1]) aimed++;
			}
			escape(h, at, STEP);
			if (touchHazard(h, at, 4.5)) hits++;
		}
		assert.equal(hits, 0, `seed ${seed}: the pilot was never burned`);
		assert.ok(comets.size >= 40, `seed ${seed}: ${comets.size} comets in two minutes`);
		assert.ok(aimed >= 10, `seed ${seed}: ${aimed} comets were marked across the ship, so it had to move`);
	}
});

test('a new comet never leaves the ship without a reachable lane', () => {
	const h = createHazards(9);
	const plan = hazardPlan(8, false)!;
	const at = ship();
	enterWave(h, 8);
	let checked = 0;
	for (let t = 0; t < 120; t += STEP) {
		const before = h.comets.length;
		stepHazards(h, plan, at, STEP);
		if (h.comets.length > before) {
			checked++;
			const older = wakeBands({ ...h, comets: h.comets.slice(0, before) });
			const region = freeSpans(older).find(([a, b]) => a <= at.x && at.x <= b);
			assert.ok(region, 'only spawns while the ship is in the clear');
			const lanes = safeLanes(wakeBands(h), region);
			assert.ok(lanes.some(([a, b]) => Math.abs(Math.max(a, Math.min(b, at.x)) - at.x) <= SHIP_SPEED * COMET_WARN));
		}
		escape(h, at, STEP);
	}
	assert.ok(checked > 30);
});

test('a rock that meets the ship takes a life and breaks', () => {
	const g = createGame(1);
	const s = g.ship;
	g.hazards.rocks.push(rock('medium', s.x, s.y, 99));
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.lives, 2);
	assert.ok(g.events.some((e) => e.kind === 'down'));
	assert.equal(live(g.hazards).length, 0);
});

test('dash breaks a rock during its burst, but a rock at the end of cooldown can still hit', () => {
	const g = createGame(3);
	g.powers.dash = { level: 1, remaining: 8 };
	g.hazards.rocks.push(rock('large', g.ship.x + 10, g.ship.y));
	step(g, { x: 0, y: 0, fire: false, dash: { x: 1, y: 0 } }, STEP);
	assert.equal(g.lives, 3);
	assert.equal(live(g.hazards).length, 0, 'the burst cleared the rock without spawning fragments');
	assert.equal(g.score, 0, 'ramming is for escape');
	while (g.dash.remaining > 0) step(g, { x: 0, y: 0, fire: false }, STEP);
	g.hazards.rocks.push(rock('medium', g.ship.x, g.ship.y));
	step(g, { x: 0, y: 0, fire: false, dash: { x: 1, y: 0 } }, STEP);
	assert.equal(g.lives, 2, 'trying to dash again before cooldown ends leaves the pilot exposed');
});

test('a shield absorbs an asteroid impact', () => {
	const g = createGame(1);
	take(g, {}, 'shield');
	g.hazards.rocks.push(rock('medium', g.ship.x, g.ship.y, 99));
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.lives, 3);
	assert.equal(g.shield, 0);
	assert.ok(g.events.some((e) => e.kind === 'shielded'));
});

test('a burning wake takes a life; a marked one does not', () => {
	const g = createGame(1);
	const s = g.ship;
	g.hazards.comets.push({ id: 1, x0: s.x, x1: s.x, t: 0 });
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.lives, 3);
	g.hazards.comets[0].t = COMET_WARN + (s.y + 14) / COMET_SPEED + 0.1;
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.lives, 2);
});

test('a deflector charge absorbs a burning wake', () => {
	const g = createGame(1);
	const s = g.ship;
	take(g, {}, 'shield');
	g.hazards.comets.push({ id: 1, x0: s.x, x1: s.x, t: COMET_WARN + (s.y + 14) / COMET_SPEED + 0.1 });
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.lives, 3);
	assert.equal(g.shield, 0);
	assert.ok(g.events.some((e) => e.kind === 'shielded'));
});

test('player shots chip and split rocks for points; enemy shots stop on them', () => {
	const g = createGame(1);
	const shoot = () => {
		g.bullets.push({ x: 60, y: 120, vx: 0, vy: 0, from: 'player', spent: false });
		g.events.length = 0;
		step(g, { x: 0, y: 0, fire: false }, STEP);
	};
	g.hazards.rocks.push(rock('large', 60, 120, 99));
	shoot();
	assert.ok(g.events.some((e) => e.kind === 'hit'));
	assert.equal(g.bullets.length, 0, 'the shot is spent on the rock');
	const before = g.score;
	shoot();
	assert.ok(g.events.some((e) => e.kind === 'kill' && e.points === ROCK_POINTS.large));
	assert.equal(g.score - before, ROCK_POINTS.large);
	assert.deepEqual(
		live(g.hazards).map((r) => r.size),
		['medium', 'medium']
	);

	g.hazards.rocks = [rock('large', 180, 200, 100)];
	g.bullets.push({ x: 180, y: 200, vx: 0, vy: 0, from: 'enemy', spent: false });
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.equal(g.bullets.length, 0);
	assert.equal(g.hazards.rocks[0].hp, 2, 'cover is not damaged by enemy fire');
});

for (const [wave, id, rocks, comets] of [[3, 'sentinel', 0, 0], [6, 'manta', 4, 0], [9, 'unwritten', 0, 1]] as const) {
	test(`wave ${wave} hands off to ${id} with its lighter sector hazards and active pickups`, () => {
		const g: Game = createGame(7);
		g.stage = { kind: 'banner', next: { wave, formation: 2 }, t: 0 };
		const idle = { x: 0, y: 0, fire: false };
		const advance = () => {
			if (g.ship.kind === 'alive') g.ship.invuln = 1;
			step(g, idle, STEP);
		};
		for (let i = 0; i < 5 / STEP; i++) advance();
		assert.equal(g.stage.kind, 'wave');
		assert.equal(g.hazards.rocks.length > 0, rocks > 0);
		assert.equal(g.hazards.comets.length > 0, comets > 0);
		g.enemies = [];
		g.events = [];
		take(g, {}, 'linger');
		g.drops.push({ x: g.ship.x, y: g.ship.y, power: 'spread' });
		advance();
		assert.ok(g.events.some((e) => e.kind === 'formationCleared'));
		assert.ok(g.events.some((e) => e.kind === 'power' && e.power === 'spread' && e.seconds === 55));

		for (let i = 0; i < 4 / STEP && g.stage.kind !== 'boss'; i++) advance();
		assert.ok(g.stage.kind === 'boss' && g.stage.boss.id === id);
		assert.equal(g.hazards.rocks.length + g.hazards.comets.length, 0, 'the guardian arrives with a clear field');
		const boss = g.stage.boss;
		let peakRocks = 0;
		let peakComets = 0;
		for (let i = 0; i < 14 / STEP; i++) {
			advance();
			peakRocks = Math.max(peakRocks, g.hazards.rocks.length);
			peakComets = Math.max(peakComets, g.hazards.comets.length);
		}
		assert.equal(peakRocks > 0, rocks > 0);
		assert.equal(peakComets > 0, comets > 0);
		assert.ok(peakRocks <= rocks);
		assert.ok(peakComets <= comets);
		assert.equal(boss.mood.kind, 'fighting');
		assert.equal(g.powers.spread.level, 1);
	});
}

function mantaFight() {
	const g = createGame(7);
	g.stage = { kind: 'banner', next: 'manta', t: 0 };
	const idle = { x: 0, y: 0, fire: false };
	for (let i = 0; i < 10 / STEP; i++) {
		step(g, idle, STEP);
		if (g.stage.kind === 'boss' && g.stage.boss.mood.kind === 'fighting') break;
	}
	assert.ok(g.stage.kind === 'boss' && g.stage.boss.id === 'manta');
	return { g, boss: g.stage.boss };
}

test('a piercing shot can hit the Manta through a fry unless an asteroid absorbs it', () => {
	const shoot = (piercing: boolean, cover: boolean) => {
		const { g, boss } = mantaFight();
		if (piercing) take(g, {}, 'pierce');
		const at = { x: boss.x, y: boss.y + 5 };
		g.enemies.push({ ...at, id: g.nextId++, hp: 1, slot: null, flash: 0, kind: 'fry', motion: { kind: 'formation' } });
		if (cover) g.hazards.rocks.push(rock('large', at.x, at.y));
		g.bullets.push({ ...at, vx: 0, vy: 0, from: 'player', spent: false, pierce: g.mods.pierce });
		const hp = boss.hp;
		step(g, { x: 0, y: 0, fire: false }, STEP);
		assert.equal(g.enemies.length, 0, 'the shot hit the fry');
		if (cover) assert.equal(g.hazards.rocks[0].hp, 1);
		return hp - boss.hp;
	};
	assert.equal(shoot(false, false), 0);
	assert.equal(shoot(true, false), 1);
	assert.equal(shoot(true, true), 0);
});

test('a fatal shot on the Manta clears an asteroid before it can take the pilot’s last life', () => {
	const { g, boss } = mantaFight();
	boss.hp = 1;
	g.events = [];
	g.lives = 1;
	g.hazards.rocks.push(rock('large', g.ship.x, g.ship.y));
	g.bullets.push({ x: boss.x, y: boss.y, vx: 0, vy: 0, from: 'player', spent: false });
	step(g, { x: 0, y: 0, fire: false }, STEP);
	assert.ok(g.events.some((e) => e.kind === 'bossDown' && e.boss === 'manta'));
	assert.equal(g.hazards.rocks.length, 0);
	assert.equal(g.lives, 1);
	assert.equal(g.ship.kind, 'alive');
});

test('rock and comet art frames are rectangles with paint only on drawn cells', () => {
	for (const [name, sheet] of Object.entries({ ROCK_LARGE, ROCK_MEDIUM, ROCK_SMALL, STREAK })) {
		assert.equal(sheet.length, 2, `${name} tumbles or flickers between two frames`);
		const cols = [...sheet[0].glyphs[0]].length;
		sheet.forEach((frame, f) => {
			assert.equal(frame.glyphs.length, sheet[0].glyphs.length, `${name}[${f}] height`);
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
	// Two cells wide and three tall per glyph: each rock's drawing is about the size of its body.
	assert.ok(Math.abs([...ROCK_LARGE[0].glyphs[0]].length * 2 - ROCK_R.large * 2) <= 3);
	assert.ok(Math.abs([...ROCK_MEDIUM[0].glyphs[0]].length * 2 - ROCK_R.medium * 2) <= 3);
	assert.ok(Math.abs([...ROCK_SMALL[0].glyphs[0]].length * 2 - ROCK_R.small * 2) <= 3);
});
