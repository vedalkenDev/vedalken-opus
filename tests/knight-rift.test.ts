import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from '../src/lib/knight/controls.ts';
import { blocks, STEP, stroke, TILE } from '../src/lib/knight/physics.ts';
import {
	begin,
	choices,
	enter,
	blankLegacy,
	resolve,
	parseLegacy,
	recordScore,
	seedCode,
	type Run
} from '../src/lib/knight/rift.ts';
import { MUTATIONS, type Mutation } from '../src/lib/knight/rift-combat.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { middle, type World } from '../src/lib/knight/world.ts';

const start = () => begin(blankLegacy(), 'sword', 2);

test('daily rooms, weapons and drafts ignore legacy bonuses, time of play and weapon selection', () => {
	const veteran = { ...blankLegacy(), echoes: 90 };
	const day = '2026-12-14';
	const a = begin(veteran, 'hammer', 1, day),
		b = begin(blankLegacy(), 'twins', 31, day);
	assert.deepEqual(a, b);
	assert.deepEqual(choices(a), choices(b));
	assert.deepEqual(enter(choices(a)[1].next).level, enter(choices(b)[1].next).level);
	assert.notEqual(a.seed, begin(veteran, 'hammer', 1, '2026-12-15').seed);
	assert.equal(seedCode(2), '00000002');
	assert.ok(begin(veteran, 'hammer', 1).hp > a.hp);
	assert.equal(recordScore({ ...veteran, day, dailyBest: 100 }, { ...a, score: 1 }).dailyBest, 100);
	assert.equal(recordScore({ ...veteran, day: '2026-12-13', dailyBest: 100 }, { ...a, score: 1 }).dailyBest, 1);
	assert.deepEqual(parseLegacy('{'), blankLegacy());
	assert.deepEqual(parseLegacy('{"echoes":-1,"best":"bad"}'), blankLegacy());
});

test('an elite pact spends a heart, death ends the run and unbanked powers disappear', () => {
	const r = { ...start(), hp: 2, mutations: ['ember' as Mutation] };
	const pact = choices(r)[2].next;
	const w = enter(pact);
	assert.equal(w.hp, 1);
	assert.ok(w.astral?.affix);
	assert.ok(w.astral?.powers.has('ember'));
	assert.equal(choices({ ...r, hp: 1 })[2].disabled, true);
	w.mode = 'fallen';
	w.cause = 'Fell in the Rift.';
	const loss = resolve(pact, w, blankLegacy());
	assert.equal(loss.run.stage.kind, 'lost');
	assert.equal(loss.legacy.echoes, 0);
	assert.equal(choices(loss.run).length, 0);
	assert.equal(begin(loss.legacy, r.weapon, r.seed).mutations.length, 0);
});

test('optional duels restore up to two missing hearts before combat, wardens do not', () => {
	const r = { ...start(), depth: 2 };
	for (const missing of [0, 1, 2, 3]) {
		const injured = { ...r, hp: r.hearts - missing };
		const duel = choices(injured)[0];
		assert.equal(enter(duel.next).hp, injured.hp + Math.min(missing, 2));
		assert.equal(enter(choices({ ...injured, depth: 3 })[0].next).hp, injured.hp);
	}
});

test('shops, shrines and treasure have distinct costs and cannot strand a broke knight', () => {
	const r = { ...start(), depth: 2, hp: 1, gold: 0 };
	const shop = choices({ ...r, stage: { kind: 'merchant' } });
	assert.equal(shop.filter((c) => !c.disabled).length, 1);
	assert.equal(shop.at(-1)?.next.depth, 3);
	const buy = choices({ ...r, gold: 32, stage: { kind: 'merchant' } });
	assert.equal(buy[0].next.gold, 2);
	assert.equal(buy[0].next.mutations.length, 1);
	assert.notEqual(buy[1].next.weapon, r.weapon);
	assert.equal(buy[2].next.hp, 5);
	const shrine = choices({ ...r, stage: { kind: 'shrine' } });
	assert.equal(shrine[0].next.hp, r.hearts);
	assert.equal(shrine[1].disabled, true);
	const full = choices({
		...r,
		depth: 92,
		stage: { kind: 'treasure' },
		mutations: Object.keys(MUTATIONS) as Mutation[],
		hearts: 12,
		hp: 12,
		cells: 5,
		reach: 12,
		blade: 16
	});
	assert.equal(new Set(full.map((c) => c.name)).size, 3);
});

function fight(w: World) {
	const k = w.knight,
		pad = controls();

	for (let i = 0; i < 5400 && w.mode === 'play'; i++) {
		const target = w.boss ?? w.foes.toSorted((a, b) => a.x - b.x)[0];
		const dx = (target ? middle(target).x : w.level.exit!.x) - middle(k).x;
		const drop = target && !w.boss && Math.abs(dx) < 24 && k.ground && target.y > k.y + k.h;
		const x = middle(k).x + Math.sign(dx) * (k.w / 2 + 3);
		const jump =
			(w.level.theme === 'foundry' && k.x < 190 && i % 60 < 28) ||
			drop ||
			k.rising ||
			(k.ground && blocks(w.terrain, Math.floor(x / TILE), Math.floor((k.y + k.h - 1) / TILE))) ||
			(w.boss && i % 72 < 22);
		const projectile = w.bolts.find(
			(b) => b.owner === 'foe' && Math.abs(b.x - k.x) < 26 && Math.abs(b.y - k.y) < 18 && (b.x - k.x) * b.vx <= 0
		);
		const evade = projectile && k.dashCool <= 0 && w.boss;
		pad.set('dash', evade ? 'dash' : undefined);
		const walk = (!w.boss || Math.abs(dx) > 24 || Math.sign(dx) !== k.face) && !drop;
		pad.set('y', drop ? 'down' : target && target.y < k.y - 16 && Math.abs(dx) < 20 ? 'up' : undefined);
		pad.set('walk', walk ? (dx > 0 ? 'right' : 'left') : undefined);
		pad.set('sword', (!k.attack || k.attack.t + STEP >= stroke(k.attack).gap) && target && Math.abs(dx) < 45 ? 'attack' : undefined);
		pad.set('leap', jump ? 'jump' : undefined);
		pad.set('gun', target && i % 25 < 21 ? 'fire' : undefined);
		stepWorld(w, pad.sample(k));
	}
}

// Replay one seed through normal controls. Each pair selects a branch and then a reward or purchase.
test('a fresh sword run earns a crown and carries its build into a harder nineteenth room', () => {
	let r: Run = start(),
		legacy = blankLegacy();
	const path = [
		[0, 1],
		[2, 0],
		[0, 0],
		[0, 2],
		[1, 2],
		[0, 0],
		[0, 0],
		[2, 1],
		[0, 0],
		[0, 0],
		[1, 2],
		[0, 0],
		[0, 1],
		[1, 3],
		[0, 0],
		[0, 0],
		[1, 0],
		[0, 0],
		[0, 1]
	];
	const bosses = new Set<string>();
	let firstHP = 0;
	for (const [index, [branch, pick]] of path.entries()) {
		assert.equal(r.depth, index + 1);
		const route = choices(r)[branch];
		assert.ok(!route.disabled);
		r = route.next;
		if (r.stage.kind === 'combat') {
			if (r.stage.room.boss) bosses.add(r.stage.room.boss);
			const w = enter(r);
			if (index === 0) firstHP = w.foes[0].hp;
			if (index === 18) {
				assert.ok(w.foes[0].hp > firstHP);
				assert.ok(w.astral!.powers.size >= 8);
				assert.ok(w.knight.gear.thrust);
			}
			fight(w);
			assert.equal(w.mode, 'clear', w.mission.id);
			const outcome = resolve(r, w, legacy);
			r = outcome.run;
			legacy = outcome.legacy;
			assert.equal(choices(r).length, 3);
			assert.equal(r.hp, w.hp);
		}
		const reward = choices(r)[pick];
		assert.ok(!reward.disabled);
		r = reward.next;
		if (index === 17) {
			assert.equal(r.stage.kind, 'crown');
			assert.equal(choices(r)[1].next.stage.kind, 'retired');
			r = choices(r)[0].next;
		}
	}
	assert.equal(bosses.size, 6);
	assert.ok(bosses.has('king'));
	assert.equal(r.depth, 20);
	assert.equal(legacy.crowns, 1);
	assert.equal(legacy.echoes, 25);
	assert.deepEqual(parseLegacy(JSON.stringify(legacy)), legacy);
});

test('Rift rooms keep fitted gun sigils while the daily challenge fixes its own gun', () => {
	const legacy = blankLegacy();
	const run = begin(legacy, 'twins', 42, '', { gun: 'disc', mods: { disc: ['frost', 'echo'] } });
	const first = enter(choices(run)[0].next);
	assert.deepEqual(first.knight.gear.loadout?.arsenal, run.arsenal);
	const shop = choices({ ...run, depth: 2, gold: 50, stage: { kind: 'merchant' } });
	const swapped = shop[1].next;
	assert.notEqual(swapped.weapon, run.weapon);
	assert.deepEqual(enter(choices(swapped)[0].next).knight.gear.loadout?.arsenal, run.arsenal);
	const date = '2026-12-15';
	const daily = begin(legacy, run.weapon, run.seed, date, run.arsenal);
	assert.deepEqual(daily, begin(legacy, 'sword', 7, date));
	assert.deepEqual(daily.arsenal.mods, {});
});
