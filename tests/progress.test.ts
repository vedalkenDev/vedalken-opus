import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, baseMods, STEP, ZONE_BOTTOM, POWER_TIME, W, type Enemy, type Game, type GameEvent } from '../src/lib/arcade/sim.ts';
import {
	STARTER,
	TREE,
	UPGRADES,
	earned,
	loadProgress,
	offer,
	parseProgress,
	pool,
	refund,
	saveProgress,
	skillState,
	take,
	unlock,
	type Progress,
	type UpgradeId
} from '../src/lib/arcade/progress.ts';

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

const ALL = TREE.map((s) => s.id);

/** A quiet wave: no dives, the given enemies held where they are. */
function quiet(enemies: Enemy[] = []): Game {
	const g = createGame(1);
	g.events.length = 0;
	g.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: Infinity };
	g.enemies = enemies;
	return g;
}

const drone = (id: number, x: number, y: number): Enemy => ({ id, kind: 'drone', hp: 1, slot: null, x, y, flash: 0, motion: { kind: 'formation' } });

function play(g: Game, steps: number, input = { x: 0, y: 0, fire: false }) {
	const events: GameEvent[] = [];
	for (let i = 0; i < steps; i++) {
		step(g, input, STEP);
		events.push(...g.events);
		g.events.length = 0;
	}
	return events;
}

test('a new run offers three distinct starter upgrades and nothing from the tree', () => {
	const random = seeded(4);
	for (let i = 0; i < 50; i++) {
		const choices = offer([], {}, random);
		assert.equal(choices.length, 3);
		assert.equal(new Set(choices).size, 3);
		for (const id of choices) assert.ok(STARTER.includes(id), id);
	}
});

test('unlocked nodes join the pool, and maxed upgrades leave it', () => {
	const seen = new Set<UpgradeId>();
	const random = seeded(9);
	for (let i = 0; i < 400; i++) for (const id of offer(ALL, {}, random)) seen.add(id);
	assert.deepEqual([...seen].sort(), [...STARTER, ...ALL].sort());

	const starterCaps = Object.fromEntries(STARTER.filter((id) => id !== 'magazine').map((id) => [id, UPGRADES[id].max]));
	const remaining = offer([], starterCaps, random);
	assert.equal(remaining[0], 'magazine');
	assert.equal(new Set(remaining).size, 3);
	assert.ok(remaining.slice(1).every((id) => UPGRADES[id].max === null));
	const maxed = Object.fromEntries([...STARTER, ...ALL].map((id) => [id, UPGRADES[id].max]));
	assert.deepEqual(pool(ALL, maxed), []);
	const fallback = offer(ALL, maxed, random);
	assert.equal(new Set(fallback).size, 3);
	assert.ok(fallback.every((id) => UPGRADES[id].max === null));
	assert.ok(!pool(['twin'], { twin: 1 }).includes('twin'));
});

test('every run starts as the basic ship, whatever the last run picked', () => {
	const first = createGame(1);
	let picks = {};
	for (const id of [...STARTER, ...ALL]) picks = take(first, picks, id);
	assert.notDeepEqual(first.mods, baseMods());
	assert.equal(first.lives, 4);

	const next = createGame(2);
	assert.deepEqual(next.mods, baseMods());
	assert.equal(next.lives, 3);
	assert.equal(next.shield, 0);
});

test('picks stack per run up to their cap and change the ship', () => {
	const g = quiet();
	let picks = take(g, {}, 'thrusters');
	picks = take(g, picks, 'thrusters');
	assert.equal(picks.thrusters, 2);
	assert.ok(Math.abs(g.mods.speed - 1.24) < 1e-9);

	const x0 = g.ship.x;
	play(g, 30, { x: 1, y: 0, fire: false });
	const flown = g.ship.x - x0;
	const plain = quiet();
	play(plain, 30, { x: 1, y: 0, fire: false });
	assert.ok(flown > (plain.ship.x - W / 2) * 1.2, `${flown}`);
});

test('twin cannons fire a pair per lane', () => {
	const g = quiet();
	take(g, {}, 'twin');
	g.ship = { kind: 'alive', x: W / 2, y: ZONE_BOTTOM - 6, invuln: 9, cooldown: 0 };
	play(g, 1, { x: 0, y: 0, fire: true });
	assert.equal(g.bullets.filter((b) => b.from === 'player').length, 2);

	const h = quiet();
	take(h, {}, 'twin');
	h.powers.spread = { level: 1, remaining: 40 };
	h.ship = { kind: 'alive', x: W / 2, y: ZONE_BOTTOM - 6, invuln: 9, cooldown: 0 };
	play(h, 1, { x: 0, y: 0, fire: true });
	assert.equal(h.bullets.filter((b) => b.from === 'player').length, 6);
});

test('a piercing shot passes through one enemy into the next', () => {
	const shoot = (pierce: number) => {
		const g = quiet([drone(1, 120, 100), drone(2, 120, 82)]);
		g.mods.pierce = pierce;
		g.bullets.push({ x: 120, y: 106, vx: 0, vy: -290, from: 'player', spent: false, pierce });
		return play(g, 20).filter((e) => e.kind === 'kill').length;
	};
	assert.equal(shoot(0), 1);
	assert.equal(shoot(1), 2);
});

test('two levels of piercing cannot hit the same warden again while it overlaps another', () => {
	const at = { x: 120, y: 100 };
	const g = quiet([1, 2].map((id): Enemy => ({ ...drone(id, at.x, at.y), kind: 'warden', hp: 2 })));
	const picks = take(g, {}, 'pierce');
	take(g, picks, 'pierce');
	g.bullets.push({ ...at, vx: 0, vy: 0, from: 'player', spent: false, pierce: g.mods.pierce });
	assert.deepEqual(play(g, 4), [{ kind: 'hit' }, { kind: 'hit' }]);
	assert.equal(g.enemies.length, 2);
	assert.ok(g.enemies.every((enemy) => Math.abs(enemy.hp - 1.32) < 1e-8), 'both hits respect armour');
});

test('a deflector charge takes one hit, then recharges when the wave is cleared', () => {
	const g = quiet([drone(1, 30, 40)]);
	take(g, {}, 'shield');
	assert.equal(g.shield, 1);
	const s = g.ship;
	assert.equal(s.kind, 'alive');
	s.invuln = 0;
	g.bullets.push({ x: s.x, y: s.y, vx: 0, vy: 0, from: 'enemy', spent: false });
	const events = play(g, 1);
	assert.deepEqual(events.filter((e) => e.kind === 'shielded' || e.kind === 'down'), [{ kind: 'shielded', left: 0 }]);
	assert.equal(g.lives, 3);
	assert.equal(g.ship.kind, 'alive');
	assert.ok(g.ship.kind === 'alive' && g.ship.invuln > 1);

	if (g.ship.kind === 'alive') g.ship.invuln = 0;
	g.bullets.push({ x: g.ship.x, y: g.ship.y, vx: 0, vy: 0, from: 'enemy', spent: false });
	assert.ok(play(g, 1).some((e) => e.kind === 'down'), 'no charge left, so the ship goes down');

	g.stage = { kind: 'wave', wave: 1, formation: 2, diveIn: Infinity };
	g.enemies = [];
	assert.ok(play(g, 1).some((e) => e.kind === 'cleared'));
	assert.equal(g.shield, 1);
});

test('a reserve hull adds a life, and afterimage lengthens respawn cover', () => {
	const g = quiet();
	take(g, {}, 'reserve');
	assert.equal(g.lives, 4);
	take(g, {}, 'afterimage');
	g.ship = { kind: 'down', x: 120, y: 290, t: 10 };
	play(g, 1);
	assert.ok(g.ship.kind === 'alive' && g.ship.invuln > 2.4 + 0.7);
});

test('a tractor beam pulls a passing pickup in, and slow burn makes it last longer', () => {
	const catchDrop = (magnet: boolean) => {
		const g = quiet();
		if (magnet) {
			take(g, {}, 'magnet');
			take(g, {}, 'magnet');
			take(g, {}, 'linger');
		}
		g.ship = { kind: 'alive', x: W / 2, y: ZONE_BOTTOM - 6, invuln: 9, cooldown: 0 };
		g.drops.push({ x: W / 2 + 45, y: ZONE_BOTTOM - 40, power: 'rapid' });
		return { g, events: play(g, 120) };
	};
	const plain = catchDrop(false);
	assert.ok(!plain.events.some((e) => e.kind === 'power'));
	const pulled = catchDrop(true);
	const power = pulled.events.find((e) => e.kind === 'power');
	assert.ok(power && power.kind === 'power');
	assert.equal(power.seconds, POWER_TIME + 15);
	assert.ok(pulled.g.powers.rapid.remaining > POWER_TIME);
});

test('salvager raises carrier drop odds without exceeding 15%', () => {
	const samples = 4000;
	const rate = (levels: number, eligible = true, extraLuck = 0) => {
		let drops = 0;
		for (let seed = 1; seed <= samples; seed++) {
			const g = quiet([{ ...drone(1, 100, 100), power: eligible ? 'spread' : undefined }]);
			g.seed = seed;
			let picks = {};
			for (let i = 0; i < levels; i++) picks = take(g, picks, 'lucky');
			g.mods.luck += extraLuck;
			g.bullets.push({ x: 100, y: 100, vx: 0, vy: 0, from: 'player', spent: false });
			step(g, { x: 0, y: 0, fire: false }, STEP);
			drops += g.drops.length;
		}
		return drops / samples;
	};
	assert.ok(Math.abs(rate(1) - 0.125) < 0.025);
	assert.ok(Math.abs(rate(2) - 0.15) < 0.025);
	assert.equal(rate(2, true, 1), rate(2));
	assert.equal(rate(0, true, -1), rate(0));
	assert.equal(rate(2, false), 0);
});

test('the tree charges stardust, honours prerequisites, and refunds in full', () => {
	let p: Progress = { dust: 100, unlocked: [], persistent: true };
	assert.equal(skillState(p, 'pierce'), 'locked');
	assert.equal(unlock(p, 'pierce'), p);
	p = unlock(p, 'twin');
	assert.deepEqual([p.dust, p.unlocked], [60, ['twin']]);
	assert.equal(skillState(p, 'twin'), 'owned');
	assert.equal(skillState(p, 'pierce'), 'short');
	assert.equal(unlock(p, 'pierce'), p);
	assert.equal(unlock(p, 'twin'), p, 'an owned node cannot be bought twice');
	p = unlock(unlock({ ...p, dust: 500 }, 'pierce'), 'magnet');
	assert.deepEqual(p.unlocked, ['twin', 'pierce', 'magnet']);
	const back = refund(p);
	assert.deepEqual([back.dust, back.unlocked], [540, []]);
});

test('every tree node is reachable and costs more deeper in its branch', () => {
	for (const s of TREE) {
		assert.ok(UPGRADES[s.id], s.id);
		if (!s.needs) continue;
		const parent = TREE.find((t) => t.id === s.needs);
		assert.ok(parent && parent.branch === s.branch && parent.cost < s.cost && TREE.indexOf(parent) < TREE.indexOf(s));
	}
	assert.ok(STARTER.every((id) => !TREE.some((s) => s.id === id)));
});

test('a finished run earns stardust from score, depth and victory', () => {
	assert.equal(earned({ score: 0, reached: 1, outcome: 'defeat' }), 0);
	assert.equal(earned({ score: 1234, reached: 3, outcome: 'defeat' }), 32);
	assert.equal(earned({ score: 1234, reached: 'sentinel', outcome: 'defeat' }), 42);
	assert.equal(earned({ score: 1234, reached: 'manta', outcome: 'defeat' }), 82);
	assert.equal(earned({ score: 20000, reached: 'unwritten', outcome: 'victory' }), 360);
});

test('progress rejects malformed storage and drops nodes whose prerequisite is missing', () => {
	for (const junk of [null, 3, 'x', [], { dust: -5 }, { dust: 1.5 }, { dust: '9' }]) assert.deepEqual(parseProgress(junk), { dust: 0, unlocked: [] });
	assert.deepEqual(parseProgress({ dust: 70, unlocked: ['pierce'] }), { dust: 70, unlocked: [] });
	assert.deepEqual(parseProgress({ dust: 1, unlocked: ['lucky', 'magnet', 'linger', 'bogus', 'thrusters', 7] }), { dust: 1, unlocked: ['magnet', 'linger', 'lucky'] });
	assert.equal(parseProgress({ dust: 1e12, unlocked: [] }).dust, 1e7);
});

test('progress survives a reload and falls back to memory when storage breaks', () => {
	const data = new Map<string, string>();
	let fail = false;
	const store = {
		getItem: (k: string) => {
			if (fail) throw new Error('blocked');
			return data.get(k) ?? null;
		},
		setItem: (k: string, v: string) => void data.set(k, v)
	};
	const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true });
	try {
		assert.deepEqual(loadProgress(), { dust: 0, unlocked: [], persistent: true });
		saveProgress({ dust: 75, unlocked: ['magnet'], persistent: true });
		assert.deepEqual(loadProgress(), { dust: 75, unlocked: ['magnet'], persistent: true });
		fail = true;
		assert.deepEqual(loadProgress(), { dust: 75, unlocked: ['magnet'], persistent: false });
	} finally {
		if (had) Object.defineProperty(globalThis, 'localStorage', had);
		else delete (globalThis as { localStorage?: unknown }).localStorage;
	}
});
