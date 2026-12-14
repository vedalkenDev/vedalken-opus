import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_IDS, bossHarms, stepBoss, strikeBoss, summon } from '../src/lib/arcade/bosses.ts';
import { drawGuardianEffects, guardianPose } from '../src/lib/arcade/guardian-effects.ts';
import { sendSquad, stepFoes, strike } from '../src/lib/arcade/foes.ts';
import { strike as hit } from '../src/lib/arcade/pilot.ts';
import { createGame } from '../src/lib/arcade/sim.ts';
import type { Mission } from '../src/lib/arcade/missions.ts';
import { STEP, type Foe } from '../src/lib/arcade/world.ts';

const game = (mission: Mission = { kind: 'single', campaign: 'salvage', wave: 'boss' }) =>
	createGame({ mission, ship: 'basic', pool: [], seed: 8 });

for (const id of BOSS_IDS) test(id + ' arrives harmlessly and leaves a clear route through its last stand', () => {
	const g = game();
	const b = g.boss = summon(g, id);
	const landing = structuredClone(b);
	assert.notDeepEqual(guardianPose({ ...b, t: -1 }, 1), { ...b, t: -1 });
	assert.deepEqual(guardianPose(b, 0), landing);
	assert.deepEqual(b, landing);
	assert.equal(bossHarms(g, b.parts[0].x, b.parts[0].y, 3), false);
	assert.equal(strikeBoss(g, b.parts[0].x, b.parts[0].y, 3, 10), null);
	for (let i = 0; i < 140 && b.t < 0; i++) stepBoss(g);
	assert(b.t >= 0);
	for (const p of b.parts) if (p.vital) p.hp = p.max * 0.3;
	stepBoss(g);
	assert.equal(b.phase, 3);
	const lanes = [...b.lanes];
	assert(lanes.length >= 2);
	let route = Array.from({ length: 221 }, (_, i) => i + 10);
	const fired = new Set<number>();
	const firstWarning = new Map<number, number>();
	for (let i = 0; i < 180 && b.lanes.length; i++) {
		for (const lane of lanes) {
			if (lane.t >= 0 && !firstWarning.has(lane.x)) firstWarning.set(lane.x, i);
			if (!bossHarms(g, lane.x, 284, 3)) continue;
			assert((i - firstWarning.get(lane.x)!) * STEP >= 1 - STEP, 'a beam hit before the warning elapsed');
			fired.add(lane.x);
		}
		route = route.filter(x => !bossHarms(g, x, 284, 3));
		stepBoss(g);
	}
	assert.deepEqual(fired, new Set(lanes.map(l => l.x)));
	assert.equal(b.lanes.length, 0);
	assert(route.some(x => route.includes(x + 12) && route.includes(x + 6)));
});

test('the killing blow leaves a short-lived silhouette after the boss is removed', () => {
	const g = game();
	const b = g.boss = summon(g, 'lamplighter');
	g.t = 4;
	b.t = 0;
	stepBoss(g);
	assert.equal(hit(g, b.x, b.y, 2, 999), 'dead');
	assert.equal(g.boss, null);
	let pixels = 0;
	const ctx = {
		save() {}, restore() {}, beginPath() {}, arc() {}, stroke() {},
		fillRect() { pixels++; }
	} as unknown as CanvasRenderingContext2D;
	drawGuardianEffects(ctx, g, 0);
	assert.equal(pixels, 0);
	drawGuardianEffects(ctx, g, g.t);
	assert(pixels > 20);
	pixels = 0;
	g.t += 1.2;
	drawGuardianEffects(ctx, g, g.t);
	assert.equal(pixels, 0);
});

test('only Deep Run and overdrive promote a leader with a paired aimed shot', () => {
	for (const mission of [
		{ kind: 'campaign', campaign: 'salvage', from: 0, overdrive: false },
		{ kind: 'campaign', campaign: 'salvage', from: 0, overdrive: true },
		{ kind: 'deep', seed: 14 }
	] as const) {
		const g = game(mission);
		sendSquad(g, { map: 'ddd', enter: 'drop', drill: 'hover' });
		const promoted = mission.kind === 'deep' || mission.overdrive;
		assert.equal(g.foes.filter((f: Foe & { elite?: boolean }) => f.elite).length, Number(promoted));
		const [leader, wing] = g.foes;
		assert.equal(leader.hp > wing.hp, promoted);
		leader.mode = { k: 'hold' };
		leader.x = leader.slot.x;
		leader.y = leader.slot.y;
		leader.cool = 0;
		stepFoes(g);
		assert.equal(g.bolts.length, promoted ? 2 : 1);
	}
});

test('a paired dive commits to two separate lanes even after the ship moves', () => {
	const g = game();
	sendSquad(g, { map: 'dddddd', enter: 'drop', drill: 'hover' });
	for (const f of g.foes) { Object.assign(f, f.slot); f.mode = { k: 'hold' }; }
	g.ship.x = 120;
	g.dice = 2;
	strike(g);
	g.ship.x = 20;
	const lanes = g.foes.flatMap(f => f.mode.k === 'dive' ? [f.mode.path[4].x] : []);
	assert.equal(lanes.length, 2);
	assert(lanes.includes(120));
	assert.equal(Math.abs(lanes[0] - lanes[1]), 64);
});
