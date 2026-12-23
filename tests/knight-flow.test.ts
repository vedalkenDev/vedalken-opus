import assert from 'node:assert/strict';
import test from 'node:test';
import { stepBolts } from '../src/lib/knight/bolts.ts';
import { harmFoe } from '../src/lib/knight/foes.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { boxBlocked, NO_INPUT, T, TILE } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { hurt, middle, newWorld, shoot } from '../src/lib/knight/world.ts';

function run() {
	const w = newWorld(MISSIONS[0], outfitFor(beginning(), MISSIONS[0]));
	stepWorld(w, NO_INPUT);
	w.immune = 0;
	return w;
}

test('a dash into an incoming shot returns it and leaves the blaster loaded', () => {
	const w = run();
	const { x, y } = middle(w.knight);
	const cells = w.knight.cells;
	shoot(w, 'foe', 'star', { x: x + 8, y }, { vx: -120, vy: 0 });
	stepWorld(w, { ...NO_INPUT, dash: true, x: 1 });
	assert.equal(w.hp, w.knight.gear.hearts);
	assert.equal(w.knight.cells, cells);
	assert.equal(w.bolts.length, 1);
	assert.equal(w.bolts[0].owner, 'knight');
	assert.ok(w.bolts[0].vx > 0);
	assert.ok(w.events.some(e => e.cue === 'counter'));
	shoot(w, 'foe', 'spore', middle(w.knight), { vx: -80, vy: 0 });
	stepWorld(w, NO_INPUT);
	assert.equal(w.bolts.length, 1);
	assert.ok(!w.events.some(e => e.cue === 'counter'));
	const target = w.foes[0];
	target.x = x + 22;
	target.y = y - 5;
	const hp = target.hp;
	for (let i = 0; i < 6; i++) stepBolts(w);
	assert.ok(target.hp < hp);
});

test('the fourth dash step can still return a shot from the left', () => {
	const w = run();
	w.knight.x += 40;
	stepWorld(w, { ...NO_INPUT, dash: true, x: -1 });
	stepWorld(w, NO_INPUT);
	stepWorld(w, NO_INPUT);
	const { x, y } = middle(w.knight);
	shoot(w, 'foe', 'star', { x: x - 5, y }, { vx: 100, vy: 0 });
	stepWorld(w, NO_INPUT);
	assert.ok(w.bolts.some(b => b.owner === 'knight' && b.vx < 0));
});

test('late dodges, retreats, mines and bombs never return a shot', () => {
	for (const [delay, vx, shape] of [[3, -100, 'star'], [0, 100, 'star'], [0, 0, 'mine'], [0, -90, 'bomb']] as const) {
		const w = run();
		stepWorld(w, { ...NO_INPUT, dash: true, x: 1 });
		for (let i = 0; i < delay; i++) stepWorld(w, NO_INPUT);
		const { x, y } = middle(w.knight);
		shoot(w, 'foe', shape, { x: x + 3, y }, { vx, vy: 0 });
		stepWorld(w, NO_INPUT);
		assert.equal(w.hp, w.knight.gear.hearts);
		assert.ok(w.bolts.every(b => b.owner === 'foe'));
	}
});

test('a streak rewards connected hits, ignores burn ticks and ends on damage or a long gap', () => {
	const w = run();
	const f = w.foes[0];
	f.hp = 30;
	const hit = () => harmFoe(w, f, 1, middle(w.knight));
	w.knight.cells = 0;
	for (let i = 0; i < 4; i++) hit();
	harmFoe(w, f, 1, middle(w.knight), true, 'burn');
	assert.equal(w.knight.cells, 0);
	hit();
	assert.equal(w.knight.cells, 1);
	assert.equal(w.chain.hits, 5);
	hurt(w);
	assert.equal(w.chain.hits, 0);
	hit();
	for (let i = 0; i < 150; i++) stepWorld(w, NO_INPUT);
	assert.equal(w.chain.hits, 0);
	assert.equal(w.chain.best, 5);
});

test('Bone Stair allows a range of jump-dash timings from one tile back, but a ground dash hits the spikes', () => {
	const mission = MISSIONS.find(m => m.id === 'bone-stair')!;
	for (const delay of [0, 9, 12, 15, 18]) {
		const w = newWorld(mission, outfitFor({ ...beginning(), stage: mission.sector }, mission));
		const k = w.knight;
		w.immune = 0; // Test the crossing after spawn protection expires.
		k.x = 19.5 * TILE - k.w / 2;
		k.y = 9 * TILE - k.h;
		stepWorld(w, NO_INPUT);
		const hp = w.hp;
		for (let frame = 0; frame < 60; frame++) {
			stepWorld(w, { ...NO_INPUT, x: -1, jump: delay > 0 && frame < 16, dash: frame === delay });
			if (k.landed || w.hp < hp) break;
		}
		if (delay === 0) assert.equal(w.hp, hp - 1);
		else {
			assert.equal(w.hp, hp, `dash after ${delay} frames`);
			assert.ok(k.landed && k.y + k.h === 8 * TILE);
		}
	}
});

test('low Catacomb tunnels and Ring Drill have reachable landings with room for dash timing', () => {
	for (const [id, x, y, landing, delay, direction] of [
		['keep-catacombs', 61, 21, 20, 9, 1],
		['keep-catacombs', 67, 20, 21, 4, 1],
		['keep-catacombs', 67, 20, 21, 4, -1],
		['keep-catacombs', 83, 45, 44, 14, 1],
		['keep-catacombs', 90, 44, 45, 10, 1],
		['keep-catacombs', 90, 44, 45, 10, -1],
		['ring-drill', 24, 6, 8, 16, 1]
	] as const) {
		const m = MISSIONS.find(m => m.id === id)!;
		for (let dash = delay; dash <= delay + 5; dash++) {
			const w = newWorld(m, outfitFor({ ...beginning(), stage: m.sector }, m));
			const k = w.knight;
			k.x = (x + 0.5) * TILE - k.w / 2;
			k.y = y * TILE - k.h;
			stepWorld(w, NO_INPUT);
			for (let frame = 0; frame < 60; frame++) {
				stepWorld(w, { ...NO_INPUT, x: direction, jump: frame < 16, dash: frame === dash });
				if (k.landed || w.tally.hurts) break;
			}
			assert.equal(w.tally.hurts, 0, `${id} at ${x}, dash ${dash}`);
			assert.ok(k.landed && Math.floor(k.groundTile / w.level.w) === landing, `${id} at ${x}, dash ${dash}`);
		}
	}
});

test('every relay lights automatically on an adjacent foothold', () => {
	for (const m of MISSIONS.filter(m => m.goal.kind === 'relays')) {
		const level = m.level();
		for (const [index, relay] of level.relays.entries()) {
			const reachable = [-1, 1].some(side => {
				const w = newWorld(m, outfitFor({ ...beginning(), stage: m.sector }, m));
				const k = w.knight;
				k.x = relay.x + side * TILE - k.w / 2;
				k.y = relay.y - k.h;
				k.face = side < 0 ? 1 : -1;
				if (boxBlocked(w.terrain, k) || w.task.kind !== 'relays') return false;
				for (let frame = 0; frame < 20; frame++) {
					stepWorld(w, NO_INPUT);
					if (!k.ground || w.tally.hurts) return false;
					if (w.task.lit.includes(index)) return w.level.doors[0].tiles.every(tile => w.terrain.gone[tile]);
				}
				return false;
			});
			assert.ok(reachable, `${m.name}, relay ${index + 1}`);
		}
	}
});

test('Grave Lamps bounces on gold, lit and cyan targets without trapping a stationary player', () => {
	const m = MISSIONS.find(m => m.id === 'grave-lamps')!;
	for (const target of ['gold', 'lit', 'cyan', 'plunge']) {
		const w = newWorld(m, outfitFor({ ...beginning(), stage: m.sector }, m));
		const k = w.knight;
		assert.ok(w.task.kind === 'relays');
		const relay = w.level.relays[0];
		const bulb = w.terrain.tiles.indexOf(T.BULB);
		assert.ok(bulb >= 0);
		const cyan = target === 'cyan';
		const top = cyan ? Math.floor(bulb / w.terrain.w) * TILE + 6 : relay.y - 22;
		k.x = (cyan ? bulb % w.terrain.w * TILE + 8 : relay.x) - k.w / 2;
		k.y = top - k.h - 12;
		k.vy = 65;
		if (target === 'lit') w.task.lit.push(0);
		let count = 0;
		for (let frame = 0; frame < 75; frame++) {
			stepWorld(w, target === 'plunge' && !frame ? { ...NO_INPUT, attack: true, y: 1 } : NO_INPUT);
			if (!k.bounced) continue;
			count++;
			assert.ok(k.vy < 0 && !k.ground);
			assert.ok(w.events.some(e => e.cue === 'bounce'));
			if (target === 'plunge') assert.ok(k.y + k.h < top);
		}
		assert.equal(count, 1, target);
		assert.deepEqual(w.task.lit, cyan ? [] : [0]);
		if (!cyan) assert.ok(k.ground);
	}
});

test('running off the Spike Reliquary ledge catches the first cyan pad without attacking', () => {
	const m = MISSIONS.find(m => m.id === 'pogo-reliquary')!;
	const w = newWorld(m, outfitFor({ ...beginning(), stage: m.sector }, m));
	let launches = 0;
	for (let frame = 0; frame < 75; frame++) {
		stepWorld(w, { ...NO_INPUT, x: 1 });
		if (w.knight.bounced) {
			launches++;
			assert.ok(w.knight.vy < 0);
			assert.ok(w.events.some(e => e.cue === 'bounce'));
		}
	}
	assert.equal(launches, 1);
	assert.equal(w.tally.hurts, 0);
});

test('a normal forward swing can spring from the first cyan pad before body contact', () => {
	const m = MISSIONS.find(m => m.id === 'pogo-reliquary')!;
	const w = newWorld(m, outfitFor({ ...beginning(), stage: m.sector }, m));
	for (let frame = 0; frame < 61; frame++) {
		stepWorld(w, { ...NO_INPUT, x: 1, attack: frame === 52 });
		if (w.knight.bounced) {
			assert.ok(w.knight.x + w.knight.w < 8 * TILE);
			assert.ok(w.knight.vy < 0);
			return;
		}
	}
	assert.fail('the forward swing passed through the pad');
});

test('a planted guard reflects one shot and breaks on movement', () => {
	const w = run();
	const brace = { ...NO_INPUT, y: 1 } as const;
	for (let i = 0; i < 22; i++) stepWorld(w, brace);
	assert.equal(w.brace, 1);
	stepWorld(w, { ...brace, x: 1 });
	assert.equal(w.brace, 0);
	for (let i = 0; i < 22; i++) stepWorld(w, brace);
	shoot(w, 'foe', 'star', middle(w.knight), { vx: -120, vy: 0 });
	stepWorld(w, brace);
	assert.equal(w.brace, 0);
	assert.ok(w.bolts.some(b => b.reflected && b.vx > 0));
	assert.equal(w.hp, w.knight.gear.hearts);
});
