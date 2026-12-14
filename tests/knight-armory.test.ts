import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equipWeapon, MOVES, RUNE_IDS, RUNES, toggleRune, WEAPON_IDS, WEAPONS, type Loadout, type RuneId, type WeaponId } from '../src/lib/knight/armory.ts';
import { controls } from '../src/lib/knight/controls.ts';
import { keepOf, MISSIONS } from '../src/lib/knight/missions.ts';
import { attackBox, NO_INPUT, STEP, stroke, type Attack, type Input } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor, parseCampaign } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { BESTIARY, newFoe, newWorld, type Cue, type Foe, type World } from '../src/lib/knight/world.ts';

type Enemy = Foe['kind'];

function arena(weapon: WeaponId, runes: RuneId[] = []): World {
	const m = MISSIONS[0];
	const w = newWorld(m, outfitFor({ ...beginning(), loadout: { weapon, runes } }, m));
	step(w, 30);
	w.foes = [];
	return w;
}
/** Steps the world and returns every cue it raised. */
function step(w: World, frames: number, buttons: Partial<Input> = {}): Cue[] {
	const cues: Cue[] = [];
	for (let i = 0; i < frames; i++) {
		stepWorld(w, { ...NO_INPUT, ...buttons });
		cues.push(...w.events.map((e) => e.cue));
	}
	return cues;
}
/** Stands a resting foe a given gap ahead of the knight, or behind for a negative gap. */
function stand(w: World, gap: number, kind: Enemy = 'sentry', hp = 60): Foe {
	const k = w.knight;
	const f = newFoe({ kind, x: 0, y: k.y + k.h, face: -1 } as Parameters<typeof newFoe>[0], 900 + w.foes.length);
	f.x = gap >= 0 ? k.x + k.w + gap : k.x + gap - f.w;
	f.hp = hp;
	f.phase = 'rest';
	f.clock = 9;
	w.foes.push(f);
	return f;
}
/** Readies the third cut of a chain, then swings. */
function finish(w: World, frames: number) {
	w.knight.combo = 1;
	w.knight.comboT = 0.5;
	return [...step(w, 1, { attack: true }), ...step(w, frames)];
}

test('every weapon and rune is named and any of them can be chosen', () => {
	let loadout: Loadout = { weapon: 'sword', runes: [] };
	for (const id of WEAPON_IDS) {
		assert.ok(WEAPONS[id].name && WEAPONS[id].line);
		loadout = equipWeapon(loadout, id);
		assert.equal(loadout.weapon, id);
	}
	for (const id of RUNE_IDS) assert.ok(RUNES[id].name && RUNES[id].line && RUNES[id].color);
});

test('two runes fit, a third is refused and both survive a change of weapon', () => {
	const bare: Loadout = { weapon: 'sword', runes: [] };
	const full = toggleRune(toggleRune(bare, 'void'), 'ember');
	assert.deepEqual(full.runes, ['void', 'ember']);
	assert.deepEqual(toggleRune(full, 'storm'), full);
	assert.deepEqual(toggleRune(full, 'void').runes, ['ember']);
	assert.deepEqual(equipWeapon(equipWeapon(full, 'hammer'), 'sword'), full);
	assert.deepEqual(bare.runes, []);
});

test('a loadout survives a reload, and old or damaged saves fall back to the plain sword', () => {
	const save = { ...beginning(), loadout: { weapon: 'scythe', runes: ['void', 'ember'] } as Loadout };
	assert.deepEqual(parseCampaign(JSON.parse(JSON.stringify(save))).loadout, save.loadout);
	assert.deepEqual(outfitFor(save, keepOf(0)).gear.loadout, save.loadout);
	const { loadout: _, ...old } = beginning();
	assert.deepEqual(parseCampaign(old).loadout, { weapon: 'sword', runes: [] });
	const read = (loadout: unknown) => parseCampaign({ ...beginning(), loadout }).loadout;
	assert.deepEqual(read({ weapon: 'spoon', runes: ['frost', 'frost', 'mud', 'storm', 'void'] }), { weapon: 'sword', runes: ['frost', 'storm'] });
	assert.deepEqual(read('junk'), { weapon: 'sword', runes: [] });
});

test('the sword keeps its original timing and boxes', () => {
	const w = arena('sword');
	const k = w.knight;
	const box = (a: Partial<Attack>) => {
		k.attack = { kind: 'slash', t: 0.05, combo: 0, hits: [], ...a };
		const b = attackBox(k)!;
		return [b.x - k.x, b.y - k.y, b.w, b.h];
	};
	k.face = 1;
	assert.deepEqual(box({}), [7, 1, 27, 19]);
	assert.deepEqual(box({ combo: 2 }), [7, 1, 32, 19]);
	assert.deepEqual(box({ kind: 'up' }), [-7, -22, 24, 26]);
	assert.deepEqual(box({ kind: 'plunge' }), [-4, 16, 18, 20]);
	k.face = -1;
	assert.deepEqual(box({ kind: 'air' }), [-24, 1, 27, 19]);
	const { start, end, duration, gap } = stroke({ kind: 'slash', t: 0, combo: 0, hits: [] });
	assert.deepEqual([start, end, duration, gap], [0.035, 0.14, 0.26, 0.16]);
});

test('each weapon swings with its own cue, box and recovery, in every direction', () => {
	const cues = { sword: 'slash', lance: 'thrust', hammer: 'heave', twins: 'flurry', scythe: 'reap' } as const;
	const shapes = new Set<string>();
	for (const id of WEAPON_IDS) {
		const w = arena(id);
		const k = w.knight;
		assert.ok(step(w, 1, { attack: true }).includes(cues[id]));
		assert.equal(k.attack?.weapon, id);
		const { cut } = MOVES[id];
		while (!attackBox(k)) step(w, 1);
		assert.ok(Math.abs(k.attack!.t - cut.start) <= STEP + 1e-9);
		const b = attackBox(k)!;
		shapes.add([b.w, b.h, cut.start, cut.duration].join());
		let t = k.attack!.t;
		while (k.attack) {
			t = k.attack.t;
			step(w, 1);
		}
		assert.ok(Math.abs(t + STEP - cut.duration) <= STEP + 1e-9);
		step(w, 10);
		step(w, 1, { attack: true, y: -1 });
		assert.equal(k.attack!.kind, 'up');
		while (!attackBox(k)) step(w, 1);
		assert.ok(attackBox(k)!.y < k.y - 10);
		// A dash cancels any stroke, and the weapon still works in the air.
		step(w, 1, { dash: true, x: 1 });
		assert.equal(k.attack, null);
		step(w, 40);
		step(w, 8, { jump: true });
		step(w, 1, { attack: true, jump: true });
		assert.equal(k.attack!.kind, 'air');
		k.gear.plunge = true;
		k.attack = null;
		k.attackCool = 0;
		step(w, 1);
		step(w, 1, { attack: true, y: 1 });
		assert.equal(k.attack!.kind, 'plunge');
	}
	assert.equal(shapes.size, WEAPON_IDS.length);
});

test('a buffered press waits for the weapon in hand', () => {
	for (const id of WEAPON_IDS) {
		const w = arena(id);
		const pad = controls();
		const tap = () => {
			pad.set('key', 'attack');
			pad.set('key');
		};
		tap();
		stepWorld(w, pad.sample(w.knight));
		const { gap } = stroke(w.knight.attack!);
		while (w.knight.attack!.t < gap - 0.05) stepWorld(w, pad.sample(w.knight));
		tap();
		let last = 0;
		for (let i = 0; i < 8 && w.knight.combo === 0; i++) {
			last = w.knight.attack!.t;
			stepWorld(w, pad.sample(w.knight));
		}
		assert.equal(w.knight.combo, 1, id);
		assert.ok(last + STEP >= gap - 1e-9, id);
	}
});

test('the lance outreaches the sword, hits harder at the tip and pierces a shield on its third thrust', () => {
	const far = (id: WeaponId) => {
		const w = arena(id);
		const f = stand(w, 34);
		step(w, 1, { attack: true });
		step(w, 14);
		return 60 - f.hp;
	};
	assert.equal(far('sword'), 0);
	const tip = far('lance');
	const w = arena('lance');
	const near = stand(w, 4);
	step(w, 1, { attack: true });
	step(w, 14);
	assert.equal(tip, 60 - near.hp + 1);
	for (const [id, pierced] of [['sword', false], ['lance', true]] as const) {
		const w = arena(id);
		const shield = stand(w, 10, 'bulwark');
		shield.phase = 'tell';
		finish(w, 8);
		assert.equal(shield.hp < 60, pierced, id);
	}
});

test('the hammer staggers armor through its guard and its quake lands on both sides', () => {
	const w = arena('hammer');
	const shield = stand(w, 10, 'bulwark');
	shield.phase = 'tell';
	step(w, 1, { attack: true });
	step(w, 10);
	assert.equal(shield.hp, 60);
	assert.equal(shield.phase, 'stagger');
	const q = arena('hammer');
	const front = stand(q, 12);
	const back = stand(q, -12);
	assert.ok(finish(q, 12).includes('quake'));
	assert.ok(front.hp < 60 && back.hp < 60);
	const s = arena('sword');
	const hit = stand(s, 12);
	finish(s, 12);
	assert.ok(60 - front.hp > 60 - hit.hp);
});

test('the twin blades chain fastest, strike twice on the third cut and hasten the dash', () => {
	for (const id of WEAPON_IDS) if (id !== 'twins') assert.ok(MOVES.twins.cut.gap < MOVES[id].cut.gap);
	const w = arena('twins');
	const f = stand(w, 4);
	w.knight.dashCool = 0.5;
	finish(w, 3);
	const once = 60 - f.hp;
	assert.ok(once > 0);
	step(w, 8);
	assert.equal(60 - f.hp, once * 2);
	assert.ok(Math.abs(w.knight.dashCool - (0.5 - 12 * STEP - 0.12)) < 0.02);
});

test('the scythe reaps behind, hits wounded foes harder and turns a kill into a cell', () => {
	const w = arena('scythe');
	const front = stand(w, 8);
	const back = stand(w, -4);
	step(w, 1, { attack: true });
	step(w, 10);
	assert.ok(front.hp < 60 && back.hp < 60);
	const hale = 60 - front.hp;
	const half = BESTIARY.golem.hp / 2;
	const r = arena('scythe');
	const weak = stand(r, 8, 'golem', half);
	step(r, 1, { attack: true });
	step(r, 10);
	assert.equal(half - weak.hp, hale + 1);
	const c = arena('scythe');
	stand(c, 8, 'sentry', 1);
	c.knight.cells = 0;
	c.knight.recharge = 9;
	step(c, 1, { attack: true });
	step(c, 10);
	assert.ok(c.knight.cells >= 1);
});

test('ember burns after the cut and can finish a foe', () => {
	const w = arena('sword', ['ember']);
	const f = stand(w, 6);
	step(w, 1, { attack: true });
	step(w, 4);
	const cut = f.hp;
	assert.ok(step(w, 100).includes('burn'));
	assert.ok(cut - f.hp >= 3 && cut - f.hp <= 4);
	const k = arena('sword', ['ember']);
	stand(k, 6, 'sentry', k.knight.gear.blade + 1);
	step(k, 1, { attack: true });
	step(k, 60);
	assert.equal(k.tally.kills, 1);
});

test('frost halves the pace of a foe', () => {
	const left = (runes: RuneId[]) => {
		const w = arena('sword', runes);
		const f = stand(w, 6);
		step(w, 1, { attack: true });
		step(w, 60);
		return 9 - f.clock;
	};
	assert.ok(left(['frost']) < left([]) * 0.6);
});

test('storm arcs from the third cut to two foes beyond the blade', () => {
	const w = arena('sword', ['storm']);
	stand(w, 6);
	const others = [stand(w, 45), stand(w, 60), stand(w, 75)];
	step(w, 1, { attack: true });
	step(w, 20);
	assert.ok(others.every((f) => f.hp === 60));
	assert.ok(finish(w, 5).includes('storm'));
	assert.deepEqual(others.map((f) => f.hp < 60), [true, true, false]);
});

test('void gathers foes to the third cut, then bursts', () => {
	const w = arena('sword', ['void']);
	const f = stand(w, 50);
	const x = f.x;
	assert.ok(finish(w, 4).includes('rift'));
	assert.ok(w.rift);
	step(w, 30);
	assert.equal(w.rift, null);
	assert.ok(f.x < x - 10);
	assert.equal(f.hp, 60 - w.knight.gear.blade);
});

test('two runes combine, and both sleep while another weapon is in hand', () => {
	const w = arena('sword', ['storm', 'frost']);
	stand(w, 6);
	const other = stand(w, 45);
	finish(w, 5);
	assert.ok(other.hp < 60 && other.chill);
	for (const id of WEAPON_IDS.filter((id) => id !== 'sword')) {
		const w = arena(id, ['ember', 'void']);
		const f = stand(w, 6);
		finish(w, 14);
		assert.ok(f.hp < 60);
		assert.ok(!f.burn && !w.rift);
	}
});

test('holding each weapon gives one immediate light and a stronger finisher only on release', () => {
	for (const id of WEAPON_IDS) {
		const w = arena(id), pad = controls();
		const tick = () => stepWorld(w, pad.sample(w.knight));
		const f = stand(w, 7);
		pad.set('key', 'attack');
		tick();
		assert.equal(w.tally.strokes, 1, id);
		for (let i = 0; i < 75; i++) tick();
		assert.equal(w.tally.strokes, 1, id);
		const light = 60 - f.hp;
		assert.ok(light > 0, id);
		const target = stand(w, 9);
		pad.set('key');
		tick();
		assert.ok(w.knight.attack?.heavy, id);
		assert.equal(w.knight.attack.combo, 2);
		for (let i = 0; i < 50; i++) tick();
		assert.ok(60 - target.hp > light, id);
		assert.equal(w.tally.strokes, 2, id);
	}
});

test('a second tap can become a held upward finisher, while early release gives only the light', () => {
	const w = arena('sword');
	step(w, 8, { attack: true });
	step(w, 4);
	assert.equal(w.tally.strokes, 1);
	step(w, 1, { attack: true });
	assert.equal(w.knight.attack?.combo, 1);
	step(w, 30, { attack: true });
	step(w, 1, { y: -1 });
	assert.equal(w.knight.attack?.kind, 'up');
	assert.ok(w.knight.attack?.heavy);
	assert.equal(w.tally.strokes, 3);
});

test('pause, interrupted touch and dash discard a full charge', () => {
	for (const interrupt of ['pause', 'cancel', 'dash']) {
		const w = arena('hammer'), pad = controls();
		const tick = () => stepWorld(w, pad.sample(w.knight));
		pad.set('finger', 'attack');
		for (let i = 0; i < 60; i++) tick();
		if (interrupt === 'pause') pad.clear(w.knight);
		if (interrupt === 'cancel') pad.cancel('finger', w.knight);
		if (interrupt === 'dash') {
			pad.set('key', 'dash');
			tick();
			pad.set('finger');
		}
		for (let i = 0; i < 30; i++) tick();
		assert.equal(w.tally.strokes, 1, interrupt);
		assert.equal(w.knight.meleeCharge, 0);
	}
});
