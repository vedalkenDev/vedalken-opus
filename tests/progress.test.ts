import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, baseMods, STEP, ZONE_BOTTOM, W, type Enemy, type Game, type GameEvent } from '../src/lib/arcade/sim.ts';
import {
	TREE,
	earned,
	loadProgress,
	parseProgress,
	refund,
	saveProgress,
	skillState,
	take,
	unlock,
	type Progress,
} from '../src/lib/arcade/progress.ts';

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

test('a new run starts with an empty build', () => {
	const first = createGame(1);
	take(first, {}, 'twin');
	take(first, {}, 'reserve');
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

test('each shop unlock can be bought independently and refunded at its original price', () => {
	const wallet: Progress = { dust: 200, unlocked: [], persistent: true };
	for (const { id, cost } of TREE) {
		assert.equal(skillState({ ...wallet, dust: cost - 1 }, id), 'short');
		assert.equal(skillState(wallet, id), 'open');
		const bought = unlock(wallet, id);
		assert.equal(bought.dust, wallet.dust - cost);
		assert.equal(skillState(bought, id), 'owned');
		assert.equal(unlock(bought, id), bought);
		assert.deepEqual(refund(bought), wallet);
	}
});

test('a finished run earns stardust from score, depth and victory', () => {
	assert.equal(earned({ score: 0, reached: 1, outcome: 'defeat' }), 0);
	assert.equal(earned({ score: 1234, reached: 3, outcome: 'defeat' }), 32);
	assert.equal(earned({ score: 1234, reached: 'sentinel', outcome: 'defeat' }), 42);
	assert.equal(earned({ score: 1234, reached: 'manta', outcome: 'defeat' }), 82);
	assert.equal(earned({ score: 20000, reached: 'unwritten', outcome: 'victory' }), 360);
});

test('migration keeps paid current upgrades and refunds retired purchases once per ID', () => {
	for (const junk of [null, 3, 'x', [], { dust: -5 }, { dust: 1.5 }, { dust: '9' }]) assert.deepEqual(parseProgress(junk), { dust: 0, unlocked: [] });
	const paid = ['twin', 'pierce', 'rail', 'caliber', 'pursuit', 'sunder', 'shield', 'afterimage', 'reserve',
		'intercept', 'profile', 'reboot', 'magnet', 'linger', 'lucky', 'scoop', 'brake', 'vent', 'climb', 'skim',
		'breakaway', 'boost', 'longdash', 'phase'];
	const oldCosts = [40, 90, 135, 35, 75, 115, 40, 70, 120, 45, 85, 125, 30, 60, 100, 30, 65, 110, 35, 70, 110, 50, 90, 135];
	const fleet = { unlocked: ['heavy', 'twin'], selected: 'twin' };
	const migrated = parseProgress({ dust: 73, unlocked: [...paid, ...paid, 'bogus', '__proto__', 'graze'], fleet });
	assert.deepEqual(migrated, { dust: 73 + oldCosts.reduce((a, b) => a + b) - 140, unlocked: ['boost', 'pierce'], fleet });
	assert.deepEqual(parseProgress(migrated), migrated);
	assert.equal(parseProgress({ dust: 1e12, unlocked: ['lucky'] }).dust, 1e7);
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
		saveProgress({ dust: 75, unlocked: ['boost'], persistent: true });
		assert.deepEqual(loadProgress(), { dust: 75, unlocked: ['boost'], persistent: true });
		fail = true;
		assert.deepEqual(loadProgress(), { dust: 75, unlocked: ['boost'], persistent: false });
	} finally {
		if (had) Object.defineProperty(globalThis, 'localStorage', had);
		else delete (globalThis as { localStorage?: unknown }).localStorage;
	}
});
