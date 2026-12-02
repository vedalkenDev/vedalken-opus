import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOSS_STAGE, STAGES, UPGRADES } from '../src/lib/knight/levels.ts';
import { attackBox, NO_INPUT, STEP, type Input } from '../src/lib/knight/physics.ts';
import {
	beginning,
	equipment,
	loadCampaign,
	parseCampaign,
	SAVE_KEY,
	storeCampaign
} from '../src/lib/knight/progress.ts';
import { newWorld, nextStage, stepWorld, type World } from '../src/lib/knight/sim.ts';

function advance(w: World, frames: number, buttons: Partial<Input> = {}) {
	for (let i = 0; i < frames; i++) stepWorld(w, { ...NO_INPUT, ...buttons });
}

test('running stops at masonry, a held jump clears it and dash has a cooldown', () => {
	const w = newWorld(beginning());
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
	const w = newWorld(beginning());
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
	const w = newWorld(beginning()),
		p = w.level.beacons[0];
	w.knight.x = p.x - 5;
	w.knight.y = p.y - w.knight.h;
	advance(w, 1);
	assert.equal(w.save.beacon, 0);
	assert.ok(w.events.some((e) => e.save));
	w.knight.y = w.level.h * 16 + 32;
	advance(w, 1);
	assert.equal(w.mode, 'fallen');
	const retry = newWorld(w.save);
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
	assert.deepEqual(save, { stage: 1, beacon: -1, upgrades: ['heart-1'], cleared: false, ward: false });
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

/**
 * Recorded controller inputs. L/R move, U/V aim, J jumps, S swings, D dashes and B fires.
 * The trailing count is measured in 60 Hz frames. Each paragraph is a stage.
 * The replay exercises live combat, gates and traversal from the actual campaign entry.
 */
test('a continuous campaign reaches all ten hidden upgrades and defeats the Astral King', () => {
	const stages = readFileSync(new URL('./fixtures/knight-campaign.txt', import.meta.url), 'utf8')
		.trim()
		.split(/\n\n/);
	assert.equal(stages.length, STAGES.length);
	let save = beginning();
	for (const [index, tape] of stages.entries()) {
		const w = newWorld(save);
		assert.equal(w.level.index, index);
		let metWarden = false,
			metKing = false,
			patterns = new Set<string>();
		for (const word of tape.split(/\s+/)) {
			const [, keys, frames] = /^([LRUVJSDB-]+)(\d+)$/.exec(word)!;
			const input: Input = {
				x: keys.includes('L') ? -1 : keys.includes('R') ? 1 : 0,
				y: keys.includes('U') ? -1 : keys.includes('V') ? 1 : 0,
				jump: keys.includes('J'),
				attack: keys.includes('S'),
				dash: keys.includes('D'),
				fire: keys.includes('B')
			};
			for (let f = 0; f < Number(frames); f++) {
				stepWorld(w, input);
				if (w.king?.guise === 'king') {
					metKing = true;
					patterns.add(w.king.pattern);
				} else if (w.king) metWarden = true;
				w.events.length = 0;
			}
		}
		assert.equal(w.mode, index === BOSS_STAGE ? 'victory' : 'clear', w.level.stage.name);
		assert.ok(index === BOSS_STAGE ? metKing && patterns.size >= 2 : metWarden);
		save = parseCampaign(nextStage(w));
	}
	assert.equal(save.cleared, true);
	assert.deepEqual(save.upgrades.toSorted(), Object.keys(UPGRADES).toSorted());
});
