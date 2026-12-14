import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPON_IDS, type WeaponId } from '../src/lib/knight/armory.ts';
import { BOSSES, wake } from '../src/lib/knight/bosses.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { NO_INPUT, type Input } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { empower, type Affix } from '../src/lib/knight/rift-combat.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { middle, newFoe, newWorld, shoot, type World } from '../src/lib/knight/world.ts';

function step(w: World, frames: number, input: Partial<Input> = {}) {
	for (let i = 0; i < frames; i++) stepWorld(w, { ...NO_INPUT, ...input });
}

function arena(weapon: WeaponId = 'sword') {
	const m = MISSIONS[0];
	const w = newWorld(m, outfitFor({ ...beginning(), loadout: { weapon, runes: [] } }, m));
	step(w, 30);
	w.foes = [];
	return w;
}

function dummy(w: World, gap: number) {
	const k = w.knight;
	const f = newFoe({ kind: 'sentry', x: k.x + k.w + gap + 7, y: k.y + k.h, face: -1, vertical: false }, w.nextId++);
	f.hp = 60;
	f.phase = 'rest';
	f.clock = 20;
	w.foes.push(f);
	return f;
}

for (const weapon of WEAPON_IDS) {
	test(weapon + ' finishers spread fire and ice and pull nearby targets', () => {
		const w = arena(weapon);
		const f = dummy(w, 4);
		const other = dummy(w, 65);
		empower(w, { depth: 1, mutations: ['ember', 'frost', 'storm', 'void'], elite: false });
		w.knight.combo = 1;
		w.knight.comboT = .5;
		step(w, 1, { attack: true });
		step(w, 14);
		assert.ok(f.burn && f.chill && other.burn && other.chill);
		assert.ok(w.rift && other.hp < 60);
	});
}

test('projectiles stack thermal shock, piercing and a fifth-hit surge', () => {
	const w = arena('hammer');
	const a = dummy(w, 12), b = dummy(w, 40);
	empower(w, { depth: 1, mutations: ['prism', 'ember', 'frost', 'surge'], elite: false });
	for (let i = 0; i < 3; i++) shoot(w, 'knight', 'bolt', middle(w.knight), { vx: 240, vy: 0 });
	step(w, 15);
	assert.equal(w.chain.hits, 6);
	assert.equal(a.hp, 53);
	assert.equal(b.hp, 48);
});

test('a dash cuts each foe once and replenishes a cell', () => {
	const w = arena();
	const f = dummy(w, 28);
	w.knight.cells = 0;
	w.knight.recharge = 1;
	empower(w, { depth: 1, mutations: ['flux', 'comet'], elite: false });
	step(w, 1, { dash: true });
	assert.equal(w.knight.cells, 1);
	step(w, 8);
	assert.equal(f.hp, 60 - w.knight.gear.blade - 1);
});

test('a dash launches a ring of eight shards', () => {
	const w = arena();
	empower(w, { depth: 1, mutations: ['salvo'], elite: false });
	step(w, 1, { dash: true });
	assert.equal(w.bolts.length, 8);
	assert.equal(new Set(w.bolts.map(b => Math.atan2(b.vy, b.vx))).size, 8);
});

test('mirror sends a hostile shot back at its owner', () => {
	const w = arena();
	empower(w, { depth: 1, mutations: ['mirror'], elite: false });
	const c = middle(w.knight);
	shoot(w, 'foe', 'star', { x: c.x + 20, y: c.y }, { vx: -20, vy: 0 });
	step(w, 1, { attack: true });
	step(w, 6);
	assert.equal(w.bolts[0].owner, 'knight');
	assert.ok(w.bolts[0].vx > 0);
});

test('a flying blade joins the three-shot fan', () => {
	const w = arena('scythe');
	empower(w, { depth: 1, mutations: ['fork', 'crescent'], elite: false });
	step(w, 1, { attack: true, fire: true });
	assert.deepEqual(w.bolts.map(b => b.shape).sort(), ['blade', 'bolt', 'bolt', 'bolt']);
});

for (const [affix, count] of Object.entries({ shower: 3, nova: 8, hunter: 1, mine: 1 })) {
	test(affix + ' warns before firing at fixed positions', () => {
		const w = arena();
		const elite = dummy(w, 60), guard = dummy(w, 88);
		empower(w, { depth: 6, mutations: [], elite: true, affix: affix as Affix });
		assert.ok(elite.hp > guard.hp && guard.hp > 60);
		step(w, 80);
		const marks = w.astral!.shots;
		assert.equal(marks.length, count);
		assert.equal(w.bolts.length, 0);
		w.knight.x += 25;
		for (let i = 0; i < 50 && !w.bolts.length; i++) step(w, 1);
		assert.deepEqual(w.bolts.map(b => ({ ...middle(b), vx: b.vx, vy: b.vy })), marks);
	});
}

test('late boss spawns grow across cycles and inherit room affixes', () => {
	let previous = BOSSES.king.hp;
	for (const depth of [18, 36, 54]) {
		const w = arena();
		const k = w.knight;
		empower(w, { depth, mutations: [], affix: 'nova', elite: false });
		wake(w, 'king', { x0: k.x - 20, x1: k.x + 150, floor: k.y + k.h });
		assert.ok(w.boss!.hp > previous);
		assert.equal(w.boss!.hp, w.boss!.max);
		previous = w.boss!.hp;
		step(w, 80);
		assert.equal(w.astral!.shots.length, 8);
	}
});

test('killing an elite cancels the marked volley', () => {
	const w = arena();
	const elite = dummy(w, 60);
	empower(w, { depth: 1, elite: true, affix: 'nova', mutations: [] });
	step(w, 80);
	assert.equal(w.astral!.shots.length, 8);
	shoot(w, 'knight', 'bolt', middle(elite), { vx: 0, vy: 0 }, { damage: elite.hp });
	step(w, 45);
	assert.equal(w.tally.kills, 1);
	assert.equal(w.astral!.shots.length, 0);
	assert.equal(w.bolts.length, 0);
});
