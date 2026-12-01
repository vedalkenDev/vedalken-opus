import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseMods, createGame, LIVES, POWER_TIME, ROUNDS, STEP, step, type Bullet, type Enemy, type Game, type Input, type Round } from '../src/lib/arcade/sim.ts';
import { BRANCHES, offer, parseProgress, pool, STARTER, take, TREE, UPGRADES, type Picks, type UpgradeId } from '../src/lib/arcade/progress.ts';
import { SPLIT_OFFSET, type ShipId } from '../src/lib/arcade/ships.ts';

const idle: Input = { x: 0, y: 0, fire: false };

/** mulberry32, so offers are repeatable. */
function seeded(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = seed;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function quiet(id: ShipId = 'basic', seed = 1): Game {
	const g = createGame(seed, baseMods(), id);
	g.stage = { kind: 'wave', wave: 1, formation: 2, diveIn: Infinity };
	g.events.length = 0;
	g.enemies = [foe({ id: 1, x: 20, y: 40 })];
	return g;
}

const foe = (overrides: Partial<Enemy> = {}): Enemy => ({
	id: 100, kind: 'drone', x: 80, y: 68, slot: null, hp: 1, flash: 0, motion: { kind: 'formation' }, ...overrides
});

/** A diver parked at one point, so it stays where the test puts it. */
const diver = (x: number, y: number, overrides: Partial<Enemy> = {}): Enemy => {
	const at = { x, y };
	return foe({ x, y, motion: { kind: 'diving', t: 0, shots: 0, nextShot: Infinity, speed: 1, path: { a: at, b: at, c: at, d: at, dur: 10 } }, ...overrides });
};

const enemyShot = (x: number, y: number, vy = 0): Bullet => ({ x, y, vx: 0, vy, from: 'enemy', spent: false });

function fly(g: Game, seconds: number, input: Input = idle) {
	for (let elapsed = 0; elapsed < seconds; elapsed += STEP) step(g, input, STEP);
}

/** The player bolts of each volley fired over `count` volleys. */
function volleys(g: Game, count: number) {
	const seen = new Set<Bullet>();
	const out: Bullet[][] = [];
	for (let i = 0; i < 1200 && out.length < count; i++) {
		step(g, { ...idle, fire: true }, STEP);
		const fresh = g.bullets.filter((b) => b.from === 'player' && !seen.has(b));
		for (const b of fresh) seen.add(b);
		if (fresh.length) out.push(fresh);
	}
	assert.equal(out.length, count);
	return out;
}

test('Hammer cycle doubles every fourth volley against ordinary enemies, sooner per level, and leaves boss damage alone', () => {
	for (const [level, cycle] of [[1, 4], [2, 3], [3, 2]] as const) {
		const g = quiet();
		let picks: Picks = {};
		for (let i = 0; i < level; i++) picks = take(g, picks, 'hammer');
		volleys(g, 12).forEach((bolts, i) => {
			for (const b of bolts) {
				assert.equal(b.formationDamage, (i + 1) % cycle === 0 ? 2 : undefined, `level ${level}, volley ${i + 1}`);
				assert.equal(b.damage, 1, 'boss damage stays the hull damage');
			}
		});
	}
	assert.equal(UPGRADES.hammer.max, 3);

	const plain = quiet();
	fly(plain, 2, { ...idle, fire: true });
	assert.ok(plain.bullets.every((b) => b.formationDamage === undefined));
});

test('Ram plate destroys one diver per wave without a hit, then recharges when the wave clears', () => {
	const g = quiet();
	take(g, {}, 'ram');
	g.enemies.push(diver(g.ship.x, g.ship.y));
	step(g, idle, STEP);
	assert.equal(g.lives, 3);
	assert.equal(g.ship.kind, 'alive');
	assert.ok(g.events.some((e) => e.kind === 'rammed'));
	assert.equal(g.refits.ram, 0);

	fly(g, 0.6);
	g.enemies.push(diver(g.ship.x, g.ship.y, { id: 101 }));
	step(g, idle, STEP);
	assert.equal(g.lives, 2, 'the plate is spent for the rest of the wave');

	g.enemies = [];
	step(g, idle, STEP);
	assert.equal(g.refits.ram, 1);

	const plated = quiet();
	take(plated, take(plated, {}, 'ram'), 'ram');
	for (const id of [101, 102, 103]) {
		plated.enemies.push(diver(plated.ship.x, plated.ship.y, { id }));
		step(plated, idle, STEP);
		fly(plated, 0.6);
	}
	assert.equal(plated.lives, 2, 'level two stops two divers in a wave, not three');

	const bare = quiet();
	bare.enemies.push(diver(bare.ship.x, bare.ship.y));
	step(bare, idle, STEP);
	assert.equal(bare.lives, 2, 'without the plate a diver still costs a life');

	const twin = quiet('twin');
	twin.frame = { id: 'twin', split: true, cooldown: 0 };
	take(twin, {}, 'ram');
	twin.enemies.push(diver(twin.ship.x + SPLIT_OFFSET, twin.ship.y));
	step(twin, idle, STEP);
	assert.equal(twin.lives, 3);
	assert.ok(twin.events.some((e) => e.kind === 'rammed'), 'either split hull can ram');
});

test('Bounty makes a carrier killed mid-dive drop its pickup without shifting the random stream', () => {
	const kill = (seed: number, bounty: boolean, diving: boolean) => {
		const g = quiet('basic', seed);
		if (bounty) take(g, {}, 'bounty');
		const target = diving ? diver(80, 68, { power: 'rapid' }) : foe({ power: 'rapid' });
		g.enemies.push(target);
		g.bullets.push({ x: 80, y: 68, vx: 0, vy: 0, from: 'player', spent: false, damage: 1 });
		step(g, idle, STEP);
		assert.ok(target.hp <= 0);
		return { drops: g.drops.length, seed: g.seed };
	};
	// A seed where the ordinary drop roll fails, so only Bounty can explain a drop.
	const seed = [...Array(200).keys()].map((n) => n + 1).find((n) => kill(n, false, true).drops === 0);
	assert.ok(seed);
	const without = kill(seed, false, true);
	const withBounty = kill(seed, true, true);
	assert.equal(withBounty.drops, 1);
	assert.equal(withBounty.seed, without.seed, 'the drop roll is still consumed');
	assert.equal(kill(seed, true, false).drops, kill(seed, false, false).drops, 'a carrier still in formation rolls as usual');
});

test('Near miss scores once when an enemy bullet skims past and leaves without hitting', () => {
	const pass = (g: Game, dx: number) => {
		const start = g.score;
		g.bullets.push(enemyShot(g.ship.x + dx, g.ship.y - 20, 120));
		fly(g, 0.5);
		return g.score - start;
	};
	const skim = quiet();
	take(skim, {}, 'graze');
	assert.equal(pass(skim, 9), 20);
	assert.equal(skim.lives, 3);

	const wide = quiet();
	take(wide, {}, 'graze');
	assert.equal(pass(wide, 30), 0, 'a bullet outside the ring is not a near miss');

	const struck = quiet();
	take(struck, {}, 'graze');
	assert.equal(pass(struck, 0), 0, 'a bullet that hits never scores');
	assert.equal(struck.lives, 2);

	const covered = quiet();
	take(covered, {}, 'graze');
	covered.ship.invuln = 5;
	assert.equal(pass(covered, 9), 0, 'no score while the hull cannot be hit');

	assert.equal(pass(quiet(), 9), 0, 'nothing without the upgrade');

	const twin = quiet('twin');
	twin.frame = { id: 'twin', split: true, cooldown: 0 };
	take(twin, {}, 'graze');
	assert.equal(pass(twin, SPLIT_OFFSET + 9), 20, 'the outer edge of a split hull counts');
});

test('every branch owns six tree nodes and an always-available upgrade, and offers mix branches', () => {
	for (const branch of BRANCHES) {
		assert.equal(TREE.filter((s) => s.branch === branch).length, 6);
		assert.ok(STARTER.some((id) => UPGRADES[id].branch === branch), `${branch} has a starter upgrade`);
	}
	const random = seeded(9);
	const seen = new Set<UpgradeId>();
	for (let i = 0; i < 200; i++) {
		const choices = offer([], {}, random, i % 2 ? seen : undefined);
		for (const id of choices) seen.add(id);
		assert.equal(new Set(choices).size, 3);
		assert.equal(new Set(choices.map((id) => UPGRADES[id].branch)).size, 3, choices.join());
	}
	for (const id of ['hammer', 'ram', 'bounty', 'graze'] as const) assert.ok(seen.has(id));
});

test('offers respect caps and eligibility, fall back safely when exhausted, and repeat for one seed', () => {
	const maxed = Object.fromEntries(pool([], {}).map((id) => [id, UPGRADES[id].max ?? 0])) as Partial<Record<UpgradeId, number>>;
	const random = seeded(3);
	const supplies = ['rapidcache', 'spreadcache', 'dashcache', 'patch'];
	for (let i = 0; i < 20; i++) {
		const choices = offer([], maxed, random);
		assert.equal(new Set(choices).size, 3);
		assert.ok(choices.every((id) => supplies.includes(id)), choices.join());
		const healthy = offer([], maxed, random, undefined, (id) => id !== 'patch');
		assert.deepEqual([...healthy].sort(), ['dashcache', 'rapidcache', 'spreadcache'], 'a full-health ship still gets three supplies');
	}

	const lone = { ...maxed, graze: 0 };
	for (let i = 0; i < 20; i++) {
		const choices = offer([], lone, random);
		assert.equal(choices[0], 'graze');
		assert.equal(new Set(choices).size, 3);
	}

	const late = (id: UpgradeId) => id !== 'hammer' && id !== 'bounty';
	for (let i = 0; i < 100; i++) {
		const choices = offer(TREE.map((s) => s.id), { hammer: 0, ram: 2 }, random, undefined, late);
		assert.ok(!choices.includes('hammer') && !choices.includes('bounty') && !choices.includes('ram'));
	}

	const weaponsOnly = (id: UpgradeId) => UPGRADES[id].branch === 'weapons';
	assert.equal(new Set(offer([], {}, random, undefined, weaponsOnly)).size, 3, 'one branch left still fills three distinct cards');

	const a = seeded(11);
	const b = seeded(11);
	for (let i = 0; i < 20; i++) assert.deepEqual(offer([], {}, a), offer([], {}, b));
});

test('saves from before the new upgrades load unchanged', () => {
	const legacy = { dust: 320, unlocked: ['twin', 'pierce', 'shield', 'magnet', 'climb'] };
	assert.deepEqual(parseProgress(legacy), legacy);
	assert.deepEqual(parseProgress({ dust: 5, unlocked: ['hammer', 'graze', 'twin'] }), { dust: 5, unlocked: ['twin'] }, 'new upgrades are not tree nodes');
});

test('supplies act at once: a cache collects its pickup and refills the timer, a patch regains a life', () => {
	const g = quiet();
	take(g, {}, 'spreadcache');
	assert.deepEqual(g.powers.spread, { level: 1, remaining: POWER_TIME });
	fly(g, 10);
	for (let i = 0; i < 4; i++) take(g, {}, 'spreadcache');
	assert.deepEqual(g.powers.spread, { level: 3, remaining: POWER_TIME }, 'at the top level it still refills the timer');
	take(g, {}, 'rapidcache');
	take(g, {}, 'dashcache');
	assert.equal(g.powers.rapid.level, 1);
	assert.equal(g.powers.dash.level, 1);

	g.lives = 1;
	take(g, {}, 'patch');
	assert.equal(g.lives, 2);
	assert.ok(UPGRADES.patch.text.includes(String(LIVES)));
});

/** What a pick can change: if none of it moves, the choice was dead. */
const state = (g: Game) => JSON.stringify([g.mods, g.lives, g.powers, g.refits, g.shield, g.intercept]);

test('seeded full runs keep every late offer distinct, mixed, eligible and live after the starter pool caps', () => {
	const supplies = new Set<UpgradeId>(['rapidcache', 'spreadcache', 'dashcache', 'patch']);
	const finale = ROUNDS[ROUNDS.length - 1];
	let supplyOffers = 0;
	let tierPicks = 0;
	for (let run = 1; run <= 60; run++) {
		const random = seeded(run);
		const g = createGame(run);
		const seen = new Set<UpgradeId>();
		let picks: Picks = {};
		ROUNDS.forEach((round: Round, i) => {
			// A formation takes time and sometimes a life, as a real run would.
			for (const effect of Object.values(g.powers)) {
				effect.remaining = Math.max(0, effect.remaining - 25);
				if (effect.remaining === 0) effect.level = 0;
			}
			if (i % 5 === 4 && g.lives > 1) g.lives--;
			const planetAhead = round.wave < 8 || (round.wave === 8 && round.formation === 1);
			const ahead = round.wave !== finale.wave || round.formation !== finale.formation;
			const situational: Partial<Record<UpgradeId, boolean>> = {
				grounding: planetAhead, quarry: round.wave < 6 || planetAhead, hammer: ahead, bounty: ahead, patch: g.lives < LIVES
			};
			const eligible = (id: UpgradeId) => situational[id] ?? true;
			const choices = offer([], picks, random, seen, eligible);
			for (const id of choices) seen.add(id);
			assert.equal(new Set(choices).size, 3, choices.join());
			assert.ok(new Set(choices.map((id) => UPGRADES[id].branch)).size >= 2, `run ${run} offer ${i + 1}: ${choices.join()}`);
			for (const id of choices) {
				assert.ok(eligible(id), `${id} offered when it cannot act`);
				const max = UPGRADES[id].max;
				assert.ok(max === null || (picks[id] ?? 0) < max, `${id} offered past its cap`);
				const trial = structuredClone(g);
				take(trial, picks, id);
				assert.notEqual(state(trial), state(g), `${id} changed nothing`);
			}
			if (i >= 12 && choices.some((id) => supplies.has(id))) supplyOffers++;
			const id = choices[Math.floor(random() * choices.length)];
			if ((id === 'hammer' || id === 'ram') && (picks[id] ?? 0) > 0) tierPicks++;
			picks = take(g, picks, id);
		});
	}
	assert.ok(supplyOffers > 0, 'late offers reach supplies once the starter pool runs dry');
	assert.ok(tierPicks > 0, 'Hammer and Ram can deepen past their first level');
});
