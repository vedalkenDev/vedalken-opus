import assert from 'node:assert/strict';
import test from 'node:test';
import { GUN_IDS, MOD_IDS, RUNE_IDS, type GunId, type ModId, type RuneId } from '../src/lib/knight/armory.ts';
import { stepBolts } from '../src/lib/knight/bolts.ts';
import { wake } from '../src/lib/knight/bosses.ts';
import { fireGun } from '../src/lib/knight/guns.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { NO_INPUT, T, TILE } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { synergy } from '../src/lib/knight/synergy.ts';
import { middle, newFoe, newWorld, type World } from '../src/lib/knight/world.ts';

function arena(runes: RuneId[] = [], gun: GunId = 'bolter', mods: ModId[] = []) {
	const save = beginning();
	save.loadout = { weapon: 'sword', runes, arsenal: { gun, mods: { [gun]: mods } } };
	const w = newWorld(MISSIONS[0], outfitFor(save, MISSIONS[0]));
	for (let i = 0; i < 30; i++) stepWorld(w, NO_INPUT);
	w.foes = [];
	return w;
}

function foe(w: World, distance: number, rise = 0) {
	const k = w.knight;
	const f = newFoe({ kind: 'sentry', x: k.x + distance, y: k.y + k.h - rise, face: -1, vertical: false }, w.nextId++);
	f.hp = 60;
	f.phase = 'rest';
	f.clock = 9;
	w.foes.push(f);
	return f;
}

function volley(w: World) {
	fireGun(w, middle(w.knight));
	for (let i = 0; i < 14; i++) stepBolts(w);
}

function finish(w: World, frames = 6) {
	w.knight.combo = 1;
	w.knight.comboT = .5;
	stepWorld(w, { ...NO_INPUT, attack: true });
	for (let i = 0; i < frames; i++) stepWorld(w, NO_INPUT);
}

test('each socket pair has a name and instruction in either order', () => {
	for (const ids of [MOD_IDS, RUNE_IDS]) {
		for (const [i, a] of ids.entries()) {
			assert.equal(synergy([a]), undefined);
			for (const b of ids.slice(i + 1)) {
				const pair = synergy([a, b]);
				assert.ok(pair?.name && pair.line);
				assert.deepEqual(pair, synergy([b, a]));
			}
		}
	}
	assert.equal(synergy(['ember', 'frost'])?.name, 'Thermal Shock');
	assert.equal(synergy(['void', 'echo']), undefined);
});

for (const gun of GUN_IDS) {
	test(gun + ' triggers Thermal Shock once per follow-up volley', () => {
		const w = arena([], gun, ['frost', 'ember']);
		const f = foe(w, 28);
		volley(w);
		const damage = 60 - f.hp;
		volley(w);
		assert.equal(60 - f.hp, 2 * damage + 1);
		assert.ok(w.fx.some(fx => fx.style === 'spark' && fx.weapon === gun));
	});
	test(gun + ' echoes extend only the socketed element', () => {
		for (const element of ['ember', 'frost'] as const) {
			const w = arena([], gun, ['echo', element]);
			const f = foe(w, 28);
			volley(w);
			if (element === 'ember') assert.ok(f.burn && f.burn > 1.6 && !f.chill);
			else assert.ok(f.chill === 3 && !f.burn);
		}
	});
	test(gun + ' seeker spreads fire once, ice twice or one echo hit', () => {
		for (const mod of ['ember', 'frost', 'echo'] as const) {
			const w = arena([], gun, [mod, 'seek']);
			foe(w, 28);
			const others = [foe(w, 28, 24), foe(w, 28, 40), foe(w, 28, 55)];
			volley(w);
			assert.deepEqual(others.map(f => !!f.burn), [mod === 'ember', false, false]);
			assert.deepEqual(others.map(f => !!f.chill), [mod === 'frost', mod === 'frost', false]);
			assert.deepEqual(others.map(f => f.hp), [mod === 'echo' ? 59 : 60, 60, 60]);
		}
	});
}

test('Thermal Shock rewards a second sword cut before the burn wears off', () => {
	const w = arena(['ember', 'frost']);
	const f = foe(w, 25);
	stepWorld(w, { ...NO_INPUT, attack: true });
	for (let i = 0; i < 19; i++) stepWorld(w, NO_INPUT);
	assert.ok(f.burn && f.chill);
	const hp = f.hp;
	stepWorld(w, { ...NO_INPUT, attack: true });
	for (let i = 0; i < 5; i++) stepWorld(w, NO_INPUT);
	assert.equal(hp - f.hp, w.knight.gear.blade + 1);
});

test('storm finishers gain fire damage or one more chilled target', () => {
	for (const rune of ['ember', 'frost'] as const) {
		const w = arena([rune, 'storm']);
		foe(w, 24);
		const others = [50, 65, 80, 95].map(x => foe(w, x));
		finish(w);
		const hit = w.knight.gear.blade + Number(rune === 'ember');
		assert.deepEqual(others.map(f => 60 - f.hp), [hit, hit, rune === 'frost' ? hit : 0, 0]);
	}
});

test('void gains a wider blast, a longer pull or a single bolt on collapse', () => {
	for (const rune of ['ember', 'frost', 'storm'] as const) {
		const w = arena(['void', rune]);
		const f = foe(w, 110);
		finish(w);
		assert.ok(w.rift);
		f.x = w.rift.x + (rune === 'ember' ? 36 : 68);
		if (rune === 'ember') f.kind = 'turret';
		const x = f.x;
		for (let i = 0; i < 25; i++) stepWorld(w, NO_INPUT);
		assert.equal(w.rift, null);
		assert.equal(f.x < x - 40, rune === 'frost');
		assert.equal(60 - f.hp, w.knight.gear.blade);
	}
});

test('lethal melee and gun impacts retain their weapon after boss removal', () => {
	for (const weapon of ['sword', 'rail'] as const) {
		const w = arena([], 'rail');
		const k = w.knight;
		wake(w, 'marshal', { x0: 0, x1: 260, floor: k.y + k.h });
		const boss = w.boss!;
		boss.x = k.x + 18;
		boss.hp = 1;
		boss.phase = 'recover';
		boss.clock = 1;
		let tagged = false;
		for (let i = 0; i < 8; i++) {
			stepWorld(w, { ...NO_INPUT, attack: weapon === 'sword', fire: weapon === 'rail' });
			tagged ||= w.fx.some(fx => fx.style === 'spark' && fx.weapon === weapon);
		}
		assert.equal(w.boss, null);
		assert.ok(tagged);
	}
});

test('a bouncing disc leaves an impact at the wall', () => {
	const w = arena([], 'disc');
	const c = middle(w.knight);
	const t = w.terrain;
	t.tiles = t.tiles.slice();
	t.tiles[Math.floor(c.y / TILE) * t.w + Math.floor((c.x + 40) / TILE)] = T.SOLID;
	volley(w);
	assert.ok(w.fx.some(fx => fx.style === 'spark' && fx.weapon === 'disc'));
});

test('a disc cannot trigger Thermal Shock again on the way back', () => {
	const w = arena([], 'disc', ['ember', 'frost']);
	const f = foe(w, 40);
	volley(w);
	for (let i = 0; i < 65; i++) stepBolts(w);
	assert.equal(f.hp, 56);
	assert.ok(f.burn && f.chill);
});

test('a piercing echo ricochets once and credits both direct and secondary kills', () => {
	const w = arena([], 'rail', ['seek', 'echo']);
	const first = foe(w, 28);
	first.hp = 3;
	foe(w, 28, 24).hp = 1;
	foe(w, 80);
	const last = foe(w, 80, 24);
	volley(w);
	assert.equal(w.tally.kills, 2);
	assert.equal(last.hp, 60);
	assert.ok(w.fx.some(fx => fx.style === 'spark' && fx.weapon === 'rail' && fx.x === middle(first).x));
});
