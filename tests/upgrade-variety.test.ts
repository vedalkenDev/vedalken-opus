import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, LIVES, POWER_TIME, ROUNDS } from '../src/lib/arcade/sim.ts';
import { offer, pool, SUPPLIES, take, TREE, UPGRADES, type Picks, type UpgradeId } from '../src/lib/arcade/progress.ts';

function seeded(seed: number) {
	return () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 2 ** 32;
	};
}

test('eight effects cover all 18 offers and each choice improves the current run', () => {
	const seen = new Set<UpgradeId>();
	for (const unlocked of [[], TREE.map(({ id }) => id)]) {
		for (let seed = 1; seed <= 32; seed++) {
			const random = seeded(seed);
			const g = createGame(seed);
			let picks: Picks = {};
			for (const round of ROUNDS) {
				if (round.formation === 1 && round.wave % 3 === 0) g.lives = 2;
				for (const effect of Object.values(g.powers)) effect.remaining = Math.max(0, effect.remaining - 20);
				const cards = offer(unlocked, picks, random, g.lives < LIVES);
				assert.equal(new Set(cards).size, 3);
				if (g.lives < LIVES) assert.ok(cards.includes('reserve'));
				for (const id of cards) {
					seen.add(id);
					assert.ok(SUPPLIES.includes(id) || pool(unlocked, picks).includes(id), id);
					const trial = structuredClone(g);
					take(trial, picks, id);
					assert.notDeepEqual([trial.mods, trial.powers, trial.lives], [g.mods, g.powers, g.lives], id);
				}
				picks = take(g, picks, cards[Math.floor(random() * cards.length)]);
			}
		}
	}
	assert.equal(seen.size, 8);
	assert.deepEqual([...seen].sort(), Object.keys(UPGRADES).sort());
});

test('opening offers span offense, defense and movement and stay within purchased unlocks', () => {
	const random = seeded(1);
	for (let i = 0; i < 100; i++) {
		const cards = offer([], {}, random);
		assert.deepEqual(cards.map((id) => UPGRADES[id].role).sort(), ['attack', 'defense', 'mobility']);
		assert.ok(cards.every((id) => !TREE.some((skill) => skill.id === id)));
	}
});

test('a capped build gets a spare life or either weapon supply, even when healthy', () => {
	const g = createGame(8);
	const unlocked = TREE.map(({ id }) => id);
	let picks: Picks = {};
	for (const id of pool(unlocked, {})) {
		for (let i = 0; i < UPGRADES[id].max!; i++) picks = take(g, picks, id);
		assert.equal(take(g, picks, id), picks);
	}
	assert.deepEqual(offer(unlocked, picks, seeded(2)).sort(), [...SUPPLIES].sort());
	for (const [id, power] of [['rapidcache', 'rapid'], ['spreadcache', 'spread']] as const) {
		g.powers[power] = { level: 3, remaining: 1 };
		take(g, picks, id);
		assert.deepEqual(g.powers[power], { level: 3, remaining: POWER_TIME });
		assert.deepEqual(g.events.at(-1), { kind: 'power', power, level: 3, seconds: POWER_TIME });
	}
	take(g, picks, 'reserve');
	assert.equal(g.lives, LIVES + 1);
});
