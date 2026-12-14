import assert from 'node:assert/strict';
import test from 'node:test';
import { GUN_IDS, WEAPON_IDS, type Loadout } from '../src/lib/knight/armory.ts';
import { practice } from '../src/lib/knight/practice.ts';

function perform(kit: Loadout, ranged: boolean) {
	const before = structuredClone(kit);
	const demo = practice(kit, ranged);
	const { world } = demo;
	const actions = [];
	const impacts = new Set();
	while (!demo.done) {
		demo.advance();
		const k = world.knight;
		if (k.struck && k.attack) actions.push(k.attack.heavy ? 'heavy' : k.attack.combo);
		if (k.fired) actions.push(k.fired);
		for (const fx of world.fx) if (fx.style !== 'arc' && fx.weapon) impacts.add(fx.weapon);
	}
	assert.equal(world.mode, 'play');
	assert.equal(world.tally.hurts, 0);
	assert.deepEqual(kit, before);
	assert.ok(impacts.has(ranged ? kit.arsenal?.gun : kit.weapon));
	assert.ok(world.foes.length && world.foes.every(f => f.hp < f.max!));
	return actions;
}

for (const weapon of WEAPON_IDS) test('Armory chains and releases ' + weapon, () => {
	assert.deepEqual(perform({ weapon, runes: [] }, false), [0, 1, 2, 0, 'heavy']);
});
for (const gun of GUN_IDS) test('Armory fires and charges ' + gun, () => {
	assert.deepEqual(perform({ weapon: 'sword', runes: [], arsenal: { gun, mods: {} } }, true), ['shot', 'shot', 'charged']);
});
test('Thunder Snow has three more targets to arc to', () => {
	const demo = practice({ weapon: 'sword', runes: ['storm', 'frost'] }, false);
	assert.equal(demo.world.foes.length, 4);
	while (!demo.done) {
		demo.advance();
		if (demo.world.fx.filter(fx => fx.style === 'arc').length === 3) return;
	}
	assert.fail('The third cut did not reach all three targets');
});
