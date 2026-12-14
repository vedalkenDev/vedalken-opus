import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSSES, executable, finalForm, harmBoss, stepBoss, wake } from '../src/lib/knight/bosses.ts';
import { hitSeal, sealBox } from '../src/lib/knight/finales.ts';
import { stepBolts } from '../src/lib/knight/bolts.ts';
import { keepOf } from '../src/lib/knight/missions.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { connect, middle, newWorld, shoot } from '../src/lib/knight/world.ts';
import type { BossId } from '../src/lib/knight/atlas.ts';
import { cloneWorld } from './support/knight-pilot.ts';

function arena(id: BossId) {
	const mission = keepOf(0);
	const w = newWorld(mission, outfitFor(beginning(), mission));
	const room = w.level.lair!;
	w.knight.x = room.x0 + 86;
	w.knight.y = room.floor - w.knight.h;
	w.immune = 20;
	wake(w, id, room);
	return w;
}

test('all twelve transformations telegraph distinct volleys and release every marked shot once', () => {
	const patterns = new Set<string>();
	for (const id of Object.keys(BOSSES) as BossId[]) {
		const w = arena(id),
			b = w.boss!;
		harmBoss(w, b.hp / 2, true);
		assert.ok(b.furious);
		for (let i = 0; i < 240 && !b.ultimate; i++) stepBoss(w);
		const cast = b.ultimate!;
		assert.ok(cast, id);
		assert.equal(b.phase, 'tell');
		assert.ok(w.events.some((e) => e.text?.includes(cast.dodge)));
		patterns.add(JSON.stringify(cast.shots));
		w.bolts = [];
		for (let i = 0; i < 300 && b.ultimate; i++) stepBoss(w);
		assert.equal(b.phase, 'recover');
		assert.equal(w.bolts.length, cast.shots.length, id);
		for (const shot of cast.shots) {
			assert.ok(shot.x >= b.x0 && shot.x <= b.x1, id);
			assert.ok(
				w.bolts.some(
					(bolt) => middle(bolt).x === shot.x && Math.abs(middle(bolt).y - shot.y) <= 0.5 && bolt.shape === shot.shape
				),
				id
			);
		}
	}
	assert.equal(patterns.size, 12);
});

test('the King breaks his rotation twice, then rises as the Unbound Sun', () => {
	const w = arena('king'),
		b = w.boss!;
	harmBoss(w, b.max / 2, true);
	assert.equal(b.ultimate?.name, 'Crownfall');
	harmBoss(w, b.max / 4, true);
	assert.ok(finalForm(b));
	assert.equal(b.ultimate?.name, 'Total eclipse');
	stepBoss(w);
	assert.ok(b.y < b.floor - b.h);
	assert.ok(harmBoss(w, 1));
});

test('cover absorbs shots until it crumbles and shattering it by hand builds stagger', () => {
	const w = arena('marshal'),
		b = w.boss!,
		box = sealBox(b, 0);
	for (let i = 0; i < 4; i++) {
		shoot(w, 'foe', 'star', middle(box), { vx: 0, vy: 0 });
		stepBolts(w);
		assert.equal(w.bolts.length, i === 3 ? 1 : 0);
	}
	assert.equal(b.pressure, 0);
	assert.equal(hitSeal(w, sealBox(b, 1), 3), true);
	assert.ok(b.pressure > 0);
	assert.equal(hitSeal(w, sealBox(b, 1), 3), false);
});

test('guard pressure creates a vulnerable window, and a third cut executes a wounded staggered boss', () => {
	const w = arena('marshal'),
		b = w.boss!;
	b.furious = true;
	b.hp = 12;
	for (let i = 0; i < 4; i++) assert.equal(harmBoss(w, 1, false, 'finisher'), false);
	assert.ok(executable(b));
	assert.ok(harmBoss(w, 1, false, 'melee'));
	assert.equal(b.hp, 11);
	assert.ok(harmBoss(w, 1, false, 'finisher'));
	assert.equal(w.boss, null);
	assert.ok(w.events.some((e) => e.cue === 'execute'));
	assert.equal(w.keep.ward, true);
});

test('a warden reads sustained close pressure, then commits to its tell', () => {
	const w = arena('kiln'),
		b = w.boss!;
	w.knight.x = b.x - 20;
	b.phase = 'recover';
	b.clock = 0;
	b.pattern = 'comet';
	harmBoss(w, 1, false, 'melee');
	harmBoss(w, 1, false, 'melee');
	stepBoss(w);
	assert.equal(b.pattern, 'quake');
	w.knight.x = b.x0 + 5;
	stepBoss(w);
	assert.equal(b.pattern, 'quake');
});

test('search branches earn their own recharge and cannot break cover in sibling runs', () => {
	const w = arena('king');
	w.chain.hits = 4;
	w.knight.cells = 0;
	const fork = cloneWorld(w);
	connect(fork);
	hitSeal(fork, sealBox(fork.boss!, 0), 3);
	assert.equal(fork.knight.cells, 1);
	assert.equal(w.chain.hits, 4);
	assert.equal(w.boss!.seals[0], 3);
});
