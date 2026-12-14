import assert from 'node:assert/strict';
import test from 'node:test';
import { equipGun, GUN_IDS, MOD_IDS, toggleMod, type Arsenal, type GunId, type ModId } from '../src/lib/knight/armory.ts';
import { stepBolts } from '../src/lib/knight/bolts.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { NO_INPUT, T, TILE } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor, parseCampaign } from '../src/lib/knight/progress.ts';
import { empower } from '../src/lib/knight/rift-combat.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { newFoe, newWorld, type World } from '../src/lib/knight/world.ts';

function arena(gun: GunId, ...mods: ModId[]) {
	const save = beginning();
	save.loadout.arsenal = { gun, mods: { [gun]: mods } };
	const w = newWorld(MISSIONS[0], outfitFor(save, MISSIONS[0]));
	for (let i = 0; i < 30; i++) stepWorld(w, NO_INPUT);
	w.foes = [];
	return w;
}

function target(w: World, ahead: number, rise = 0) {
	const k = w.knight;
	const f = newFoe({ kind: 'sentry', x: k.x + ahead, y: k.y + k.h - rise, face: -1, vertical: false }, w.nextId++);
	f.hp = 60;
	f.phase = 'rest';
	f.clock = 9;
	w.foes.push(f);
	return f;
}

const fire = { ...NO_INPUT, fire: true };
function fly(w: World, frames: number) {
	for (let i = 0; i < frames; i++) stepBolts(w);
}

test('sockets are independent, capped, removable and saved in insertion order', () => {
	const save = beginning();
	assert.deepEqual(parseCampaign(save).loadout, { weapon: 'sword', runes: [] });
	let a: Arsenal = { gun: 'disc', mods: {} };
	a = toggleMod(toggleMod(a, 'seek'), 'ember');
	assert.deepEqual(toggleMod(a, 'echo').mods.disc, ['seek', 'ember']);
	a = toggleMod(equipGun(a, 'rail'), 'echo');
	a = equipGun(a, 'disc');
	save.loadout.arsenal = a;
	assert.deepEqual(parseCampaign(JSON.parse(JSON.stringify(save))).loadout.arsenal, {
		gun: 'disc', mods: { disc: ['seek', 'ember'], rail: ['echo'] }
	});
	assert.deepEqual(toggleMod(a, 'seek').mods.disc, ['ember']);
	const arsenal = { gun: 'rail', mods: { rail: ['echo', 'bad', 'echo', 'seek', 'ember'], disc: 1, other: ['seek'] } };
	assert.deepEqual(parseCampaign({ ...save, loadout: { arsenal } }).loadout.arsenal, { gun: 'rail', mods: { rail: ['echo', 'seek'] } });
});

test('rail crosses two targets, scatter overlaps up close and falls short at range', () => {
	for (const gun of ['rail', 'scatter', 'bolter'] as const) {
		const w = arena(gun);
		const first = target(w, 28);
		const second = target(w, 70);
		stepWorld(w, fire);
		fly(w, 24);
		assert.equal(first.hp, gun === 'scatter' ? 56 : 58);
		assert.equal(second.hp, gun === 'rail' ? 58 : 60);
	}
	const w = arena('scatter');
	stepWorld(w, fire);
	fly(w, 32);
	assert.equal(w.bolts.length, 0);
});

test('a disc cuts once each way and disappears at the knight', () => {
	const w = arena('disc');
	const f = target(w, 46);
	stepWorld(w, fire);
	fly(w, 12);
	assert.equal(f.hp, 58);
	fly(w, 70);
	assert.equal(f.hp, 56);
	assert.equal(w.bolts.length, 0);
});

test('seeking bends bolts and lets wisps catch a steeper target', () => {
	function height(gun: GunId, ...mods: ModId[]) {
		const w = arena(gun, ...mods);
		target(w, 38, 42);
		stepWorld(w, fire);
		fly(w, 5);
		return w.bolts[0].y;
	}
	assert.ok(height('bolter', 'seek') < height('bolter'));
	assert.ok(height('wisp', 'seek') < height('wisp'));
	const w = arena('wisp');
	const f = target(w, 90, 34);
	stepWorld(w, fire);
	fly(w, 36);
	assert.equal(f.hp, 58);
});

for (const gun of GUN_IDS) {
	test(gun + ' spends one cell per volley for every mod pair', () => {
		for (const [i, a] of MOD_IDS.entries()) for (const b of MOD_IDS.slice(i + 1)) {
			const w = arena(gun, a, b);
			const f = target(w, 32);
			stepWorld(w, fire);
			assert.equal(w.knight.cells, 2);
			assert.ok(w.bolts.every((bolt) => bolt.gun === gun));
			fly(w, 12);
			const mods = [a, b];
			assert.equal(!!f.burn, mods.includes('ember'));
			assert.equal(!!f.chill, mods.includes('frost'));
			assert.equal(60 - f.hp, (gun === 'scatter' ? 4 : 2) + Number(mods.includes('echo')));
		}
	});

	test(gun + ' opens a reactor plate on charged release only', () => {
		const w = arena(gun);
		w.knight.gear.arc = true;
		const t = w.terrain;
		const index = Math.floor((w.knight.y + 12) / TILE) * t.w + Math.floor((w.knight.x + 70) / TILE);
		t.tiles = t.tiles.slice();
		t.tiles[index] = T.PLATE;
		for (let i = 0; i < 40; i++) stepWorld(w, fire);
		assert.equal(t.gone[index], 0);
		stepWorld(w, NO_INPUT);
		assert.equal(w.knight.cells, 1);
		fly(w, 30);
		assert.equal(t.gone[index], 1);
	});
}

test('Rift fork, prism and frost combine with a burning Echo volley', () => {
	const w = arena('bolter', 'ember', 'echo');
	empower(w, { depth: 1, mutations: ['fork', 'prism', 'frost'], elite: false });
	const first = target(w, 36);
	const second = target(w, 80);
	stepWorld(w, fire);
	assert.equal(w.bolts.length, 4);
	fly(w, 28);
	for (const f of [first, second]) assert.ok(f.burn && f.chill && f.hp <= 57);
});

test('every gun can light a relay even with a seeker and an off-axis foe', () => {
	for (const gun of GUN_IDS) {
		const w = arena(gun, 'seek');
		w.task = { kind: 'relays', lit: [] };
		w.level = { ...w.level, relays: [{ x: w.knight.x + 104, y: w.knight.y + 23 }] };
		target(w, 50, 32);
		stepWorld(w, fire);
		fly(w, 40);
		assert.deepEqual(w.task.lit, [0], gun);
	}
});

test('the bolter recovers a spent cell before each specialty gun', () => {
	const ticks = GUN_IDS.map(gun => {
		const w = arena(gun);
		stepWorld(w, fire);
		let elapsed = 0;
		while (w.knight.cells < w.knight.gear.cells && elapsed < 150) {
			stepWorld(w, NO_INPUT);
			elapsed++;
		}
		assert.equal(w.knight.cells, w.knight.gear.cells);
		return elapsed;
	});
	assert.ok(ticks.slice(1).every(time => time > ticks[0]));
});

test('a gun never inherits the sword’s elemental runes', () => {
	const w = arena('rail', 'echo');
	w.knight.gear.loadout!.runes = ['ember', 'frost'];
	const f = target(w, 40);
	stepWorld(w, fire);
	fly(w, 20);
	assert.ok(f.hp < 60);
	assert.ok(!f.burn && !f.chill);
});
