import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAST_KEEP, KEEPS, UPGRADES } from '../src/lib/knight/keeps.ts';
import { attackBox, NO_INPUT, type Input } from '../src/lib/knight/physics.ts';
import {
	bank,
	beginning,
	equipment,
	forge,
	isOpen,
	loadCampaign,
	marksOf,
	outfitFor,
	parseCampaign,
	purse,
	SAVE_KEY,
	settle,
	storeCampaign,
	wear
} from '../src/lib/knight/progress.ts';
import { wake } from '../src/lib/knight/bosses.ts';
import { middle, newWorld, shoot, type World } from '../src/lib/knight/world.ts';
import { keepOf, MISSIONS, missionsIn } from '../src/lib/knight/missions.ts';
import { PARS } from '../src/lib/knight/pars.ts';
import { fromTape } from './support/knight-pilot.ts';
import { readTapes } from './support/record-knight.ts';
import { featMet } from '../src/lib/knight/tasks.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';

function advance(w: World, frames: number, buttons: Partial<Input> = {}) {
	for (let i = 0; i < frames; i++) stepWorld(w, { ...NO_INPUT, ...buttons });
}

test('running stops at masonry, a held jump clears it and dash has a cooldown', () => {
	const w = newWorld(keepOf(0), outfitFor(beginning(), keepOf(0)));
	advance(w, 140, { x: 1 });
	const wall = w.knight.x;
	advance(w, 20, { x: 1 });
	assert.equal(w.knight.x, wall);
	advance(w, 35, { x: 1, jump: true });
	assert.ok(w.knight.x > wall + 24);
	const start = w.knight.x;
	advance(w, 8, { x: 1, dash: true });
	assert.ok(w.knight.x > start + 28);
	assert.ok(w.knight.dashCool > 0);
	advance(w, 1);
	advance(w, 1, { dash: true });
	assert.equal(w.knight.dashed, false);
});

test('sword damages once per swing and blaster cells recharge between shots', () => {
	const w = newWorld(keepOf(0), outfitFor(beginning(), keepOf(0)));
	advance(w, 30);
	const f = w.foes.find((f) => f.kind === 'sentry')!;
	f.x = w.knight.x + 22;
	f.y = w.knight.y;
	f.clock = 3;
	const original = f.hp;
	advance(w, 1, { attack: true });
	advance(w, 4);
	assert.ok(attackBox(w.knight));
	assert.equal(f.hp, original - w.knight.gear.blade);
	advance(w, 4);
	assert.equal(f.hp, original - w.knight.gear.blade);
	const ammo = w.knight.cells;
	advance(w, 1, { fire: true });
	assert.equal(w.knight.cells, ammo - 1);
	advance(w, 120);
	assert.equal(w.knight.cells, ammo);
});

test('falling returns to the last activated beacon with the equipment recovered there', () => {
	const w = newWorld(keepOf(0), outfitFor(beginning(), keepOf(0))),
		p = w.level.beacons[0];
	w.knight.x = p.x - 5;
	w.knight.y = p.y - w.knight.h;
	advance(w, 1);
	assert.equal(w.keep.beacon, 0);
	assert.ok(w.saved);
	w.hp = 1;
	w.knight.y = w.level.h * 16 + 32;
	advance(w, 1);
	assert.equal(w.mode, 'play');
	assert.equal(w.hp, 1);
	advance(w, 155);
	assert.equal(w.immune, 0);
	w.knight.y = w.level.h * 16 + 32;
	advance(w, 1);
	assert.equal(w.mode, 'fallen');
	const retry = newWorld(keepOf(0), outfitFor(bank(beginning(), w), keepOf(0)));
	assert.equal(retry.knight.x, p.x - 5);
	assert.equal(retry.knight.y, p.y - retry.knight.h);
	assert.equal(retry.hp, retry.knight.gear.hearts);
});

test('invalid, duplicated and out-of-campaign save values are normalized', () => {
	assert.deepEqual(parseCampaign(null), beginning());
	assert.deepEqual(parseCampaign({ stage: 88 }), beginning());
	const save = parseCampaign({
		stage: 1,
		beacon: 999,
		upgrades: ['heart-1', 'heart-1', 'heart-5', 'bogus'],
		cleared: true
	});
	assert.deepEqual(save.upgrades, ['heart-1']);
	assert.equal(save.beacon, -1);
	assert.equal(save.cleared, false);
	assert.ok(isOpen(save, keepOf(1)));
	assert.equal(isOpen(save, keepOf(2)), false);
	assert.deepEqual(parseCampaign(save), save);
	assert.equal(equipment(save).hearts, 6);
	assert.ok(equipment(save).plunge);
	assert.equal(equipment(save).thrust, false);
});

test('a corrupt knight save recovers, and saving leaves the shooter storage untouched', () => {
	const data = new Map([
		[SAVE_KEY, '{'],
		['cosmic-arcade:progress:v1', 'original shooter save']
	]);
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (key: string) => data.get(key) ?? null,
			setItem: (key: string, value: string) => data.set(key, value)
		}
	});
	try {
		assert.deepEqual(loadCampaign(), beginning());
		const save = { ...beginning(), beacon: 0, ward: true };
		assert.equal(storeCampaign(save), true);
		assert.deepEqual(loadCampaign(), save);
		assert.equal(data.get('cosmic-arcade:progress:v1'), 'original shooter save');
	} finally {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	}
});


test('every mission can earn all three marks using only the starting kit of its sector', () => {
	const tapes = new Map(readTapes().map((t) => [t.id, t]));
	assert.equal(MISSIONS.length, 66);
	assert.equal(tapes.size, 66);
	assert.equal(new Set(MISSIONS.map((m) => m.name)).size, 66);
	const layouts = new Set<string>();
	let save = beginning();
	for (const m of MISSIONS) {
		const recording = tapes.get(m.id)!;
		assert.ok(recording, m.id);
		assert.ok(isOpen(save, m), m.id);
		const level = m.level();
		layouts.add(JSON.stringify([level.w, level.tiles, level.start, level.spawns, level.exit]));
		const w = newWorld(m, outfitFor({ ...beginning(), stage: m.sector }, m));
		for (const input of fromTape(recording.tape)) stepWorld(w, input);
		assert.equal(w.mode, 'clear', m.id);
		assert.ok(featMet(w), m.id);
		assert.ok(w.time <= PARS[m.id], m.id);
		const first = settle(save, w);
		assert.deepEqual(first.gained, { clear: true, par: true, feat: true }, m.id);
		save = parseCampaign(first.save);
		assert.deepEqual(settle(save, w).gained, { clear: false, par: false, feat: false }, m.id);
	}
	assert.equal(layouts.size, 66);
	assert.equal(marksOf(save), 198);
	assert.ok(save.cleared);
});

test('a continuous campaign finds all ten upgrades and defeats each warden and the Astral King', () => {
	const tapes = readFileSync(new URL('./fixtures/knight-campaign.txt', import.meta.url), 'utf8').trim().split(/\n\n/);
	assert.equal(tapes.length, KEEPS.length);
	let save = beginning();
	for (const [index, tape] of tapes.entries()) {
		const m = keepOf(index);
		const w = newWorld(m, outfitFor(save, m));
		assert.equal(save.stage, index);
		const patterns = new Set<string>();
		for (const input of fromTape(tape)) {
			stepWorld(w, input);
			if (w.boss) patterns.add(w.boss.pattern);
			if (w.saved) save = parseCampaign(bank(save, w));
		}
		assert.equal(w.mode, 'clear', m.id);
		assert.ok(w.keep.ward && patterns.size >= (index === LAST_KEEP ? 2 : 1), m.id);
		save = parseCampaign(settle(save, w).save);
	}
	assert.ok(save.cleared);
	assert.deepEqual(save.upgrades.toSorted(), Object.keys(UPGRADES).toSorted());
});

test('five distinct sorties open the keep and forging spends marks only once', () => {
	const missions = missionsIn(0);
	const tapes = readTapes();
	let save = beginning();
	assert.equal(missions.filter((m) => isOpen(save, m)).length, 3);
	assert.equal(forge(save, 'magnet'), save);
	for (const m of missions.slice(0, 5)) {
		assert.equal(isOpen(save, keepOf(0)), false);
		const w = newWorld(m, outfitFor(save, m));
		for (const input of fromTape(tapes.find((t) => t.id === m.id)!.tape)) stepWorld(w, input);
		assert.equal(w.mode, 'clear');
		save = settle(save, w).save;
	}
	assert.ok(isOpen(save, keepOf(0)));
	assert.equal(isOpen(save, keepOf(1)), false);
	save = parseCampaign(forge(save, 'magnet'));
	assert.equal(purse(save), 12);
	assert.deepEqual(save.worn, ['magnet']);
	assert.equal(forge(save, 'magnet'), save);
	assert.deepEqual(wear(save, 'magnet').worn, []);
	save = forge(forge(save, 'reach'), 'feather');
	assert.equal(purse(save), 0);
	assert.deepEqual(save.worn, ['magnet', 'reach']);
	assert.equal(outfitFor(save, missions[0]).gear.reach, 8);
	assert.equal(wear(save, 'feather'), save);
});

test('an old first-sector save with a hidden upgrade can return to the keep before its first beacon', () => {
	const migrated = parseCampaign({ stage: 0, beacon: -1, upgrades: ['sigil-1'], cleared: false, ward: false });
	assert.ok(isOpen(migrated, keepOf(0)));
	assert.equal(equipment(migrated).blade, 3);
	assert.equal(isOpen(beginning(), keepOf(0)), false);
});

test('a killing blow cancels enemy projectiles still in flight on the same frame', () => {
	const m = keepOf(0);
	const w = newWorld(m, outfitFor(beginning(), m));
	wake(w, 'marshal', w.level.lair!);
	const still = { vx: 0, vy: 0 };
	shoot(w, 'knight', 'arc', middle(w.boss!), still, { damage: 100 });
	shoot(w, 'foe', 'bolt', middle(w.knight), still);
	w.immune = 0;
	stepWorld(w, NO_INPUT);
	assert.equal(w.boss, null);
	assert.ok(w.keep.ward);
	assert.equal(w.hp, w.knight.gear.hearts);
	assert.deepEqual(w.bolts, []);
});

test('every beacon has a safe retry and an entrance route without losing saved equipment', () => {
	for (const sector of KEEPS.keys()) {
		const mission = keepOf(sector);
		const level = mission.level();
		for (const [beacon, point] of level.beacons.entries()) {
			const save = { ...beginning(), stage: sector, beacon, upgrades: [...KEEPS[sector].upgrades] };
			for (const route of ['resume', 'entrance'] as const) {
				const w = newWorld(mission, outfitFor(save, mission), route);
				const spawn = route === 'resume' ? point : level.start;
				assert.equal(middle(w.knight).x, spawn.x, mission.id);
				assert.equal(w.knight.y + w.knight.h, spawn.y, mission.id);
				assert.equal(w.resumed, route === 'resume');
				assert.deepEqual(bank(save, w), save);
				advance(w, 60);
				assert.equal(w.mode, 'play', mission.id);
				assert.equal(w.tally.hurts, 0, mission.id);
			}
		}
	}
});

test('any two difficult missions can be skipped on the way to each keep', () => {
	for (const stage of KEEPS.keys()) {
		const keep = keepOf(stage);
		const missions = missionsIn(stage).filter(m => m.id !== keep.id);
		for (const [index, first] of missions.entries()) {
			for (const second of missions.slice(index + 1)) {
				const save = { ...beginning(), stage };
				for (const m of missions) {
					if (m === first || m === second || !isOpen(save, m)) continue;
					save.log[m.id] = { best: null, par: false, feat: false };
					if (isOpen(save, keep)) break;
				}
				assert.ok(isOpen(save, keep), `${keep.id} without ${first.id} or ${second.id}`);
			}
		}
	}
});

test('Grave Lamps opens the first door with three ordinary jumps and no attack', () => {
	const mission = MISSIONS.find(m => m.id === 'grave-lamps')!;
	for (const hold of [31, 34, 37]) {
		const w = newWorld(mission, outfitFor({ ...beginning(), stage: mission.sector }, mission));
		advance(w, 4);
		const door = w.level.doors[0].tiles;
		assert.ok(door.length && door.every(tile => !w.terrain.gone[tile]));
		for (let jump = 0; jump < 3; jump++) {
			advance(w, hold, { x: 1, jump: true });
			advance(w, 20);
			assert.ok(w.knight.ground);
		}
		// A shorter jump lands at the edge of the platform. Walk up to the switch.
		advance(w, 10, { x: 1 });
		assert.ok(door.every(tile => w.terrain.gone[tile]));
		assert.equal(w.tally.hurts, 0);
	}
});

test('a jump on the first lit Grave Lamps switch gives a second lift and settles safely', () => {
	const mission = MISSIONS.find(m => m.id === 'grave-lamps')!;
	for (const hold of [35, 37, 39]) {
		const w = newWorld(mission, outfitFor({ ...beginning(), stage: mission.sector }, mission));
		advance(w, 5);
		for (let i = 0; i < 3; i++) {
			advance(w, hold, { x: 1, jump: true });
			advance(w, 20);
		}
		assert.ok(w.task.kind === 'relays' && w.task.lit.length === 1);
		const floor = w.knight.y;
		advance(w, 30, { jump: true });
		assert.ok(w.knight.vy > 0);
		advance(w, 15);
		assert.ok(w.knight.vy < 0);
		advance(w, 40);
		assert.ok(w.knight.ground);
		assert.equal(w.knight.y, floor);
		assert.equal(w.tally.hurts, 0);
		assert.deepEqual(w.task.lit, [0]);
	}
});
