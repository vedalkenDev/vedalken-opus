import assert from 'node:assert/strict';
import test from 'node:test';
import { harmBoss, stepBoss, wake, wallOrigin } from '../src/lib/knight/bosses.ts';
import { controls, direction } from '../src/lib/knight/controls.ts';
import { stepFoes } from '../src/lib/knight/foes.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { NO_INPUT } from '../src/lib/knight/physics.ts';
import { beginning, forge, outfitFor, parseCampaign, rankOf, train, toggleStar, unspent } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { constellation, hurt, shoot, middle, newFoe, newWorld } from '../src/lib/knight/world.ts';

function ranked(count = 30) {
	const save = beginning();
	for (const m of MISSIONS.slice(0, count)) save.log[m.id] = { best: 10, feat: true, par: true };
	return save;
}
const arena = (save = beginning()) => newWorld(MISSIONS[0], outfitFor(save, MISSIONS[0]));

test('older logs grant mastery, forge purchases preserve it and a refund survives reload', () => {
	const legacy = parseCampaign({ ...ranked(3), mastery: undefined });
	assert.equal(rankOf(legacy), 3);
	let save = forge(legacy, 'reach');
	for (let i = 0; i < 3; i++) save = train(save, 'edge', 1);
	assert.equal(unspent(save), 0);
	assert.equal(train(save, 'flux', 1), save);
	assert.equal(arena(save).knight.gear.reach, 12);
	save = train(train(save, 'edge', -1), 'flux', 1);
	assert.deepEqual(parseCampaign(JSON.parse(JSON.stringify(save))), save);
	assert.equal(arena(save).knight.cells, 4);
});

test('overspending, negative and malformed ranks are rejected on load', () => {
	const save = parseCampaign({ ...ranked(), mastery: { edge: 4, aegis: 4, flux: 4 } });
	assert.equal(unspent(save), 0);
	assert.equal(save.mastery.flux, 0);
	assert.deepEqual(parseCampaign({ ...save, mastery: { edge: 5, aegis: -2, flux: 1.5 } }).mastery, beginning().mastery);
});

test('Aegis restores movement on damage and Flux converts the final cell to an arc', () => {
	const w = arena({ ...ranked(), mastery: { edge: 0, aegis: 4, flux: 4 } });
	const k = w.knight;
	w.immune = 0;
	k.airDashes = 0;
	k.dashCool = .2;
	assert.ok(hurt(w));
	assert.equal(k.airDashes, k.gear.dashes);
	assert.equal(k.dashCool, 0);
	assert.equal(w.immune, 1.5);
	k.cells = 1;
	stepWorld(w, { ...NO_INPUT, fire: true });
	assert.ok(w.bolts.some(b => b.owner === 'knight' && b.shape === 'arc' && b.damage === 6));
});

test('touch direction and stick share a dead zone, diagonals and quick releases', () => {
	const pad = controls(), k = arena().knight;
	assert.deepEqual(direction(.1, -.05), { x: undefined, y: undefined });
	assert.deepEqual(direction(-.9, -.7), { x: 'left', y: 'up' });
	const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0, touched: false, value: 0 }));
	pad.gamepad({ axes: [-.9, -.7], buttons });
	const input = pad.sample(k);
	assert.deepEqual([input.x, input.y, input.jump], [-1, -1, true]);
	pad.gamepad();
	assert.equal(pad.sample(k).x, 0);
	pad.set('p1', 'attack');
	pad.set('p1');
	assert.ok(pad.sample(k).attack);
	assert.equal(pad.sample(k).attack, false);
});

test('a sentry leads while a duelist waits and a moth takes the far side', () => {
	const w = arena(), hero = middle(w.knight);
	w.foes = (['sentry', 'duelist', 'moth'] as const).map((kind, id) => {
		const f = newFoe({ kind, x: hero.x + 26, y: w.knight.y + w.knight.h - (id === 2 ? 32 : 0), face: -1, vertical: false }, id);
		f.clock = 0;
		return f;
	});
	stepFoes(w);
	assert.deepEqual(w.foes.map(f => f.phase), ['tell', 'patrol', 'patrol']);
	assert.ok(w.foes[2].flank!.x < hero.x);
	assert.equal(w.foes[1].vx, 0);
});

test('Orchid finishes recovery before signalling the second-phase wall and fires at marked rows', () => {
	const w = arena();
	wake(w, 'orchid', { x0: 0, x1: 260, floor: 160 });
	const b = w.boss!;
	b.phase = 'recover';
	b.clock = 0;
	b.turn = 1;
	harmBoss(w, b.max / 2);
	assert.equal(b.phase, 'recover');
	stepBoss(w);
	assert.equal(b.pattern, 'wall');
	const marks = Array.from({ length: 8 }, (_, i) => wallOrigin(b, middle(w.knight).x, i)).filter(p => p !== null);
	b.clock = 0;
	stepBoss(w);
	assert.deepEqual(w.bolts.map(p => middle(p).y), marks.map(p => p.y));
});

test('Edge grants one cell across a multi-target finishing cut and refreshes dash on kill', () => {
	const w = arena({ ...ranked(), mastery: { edge: 4, aegis: 0, flux: 0 } });
	const k = w.knight;
	k.cells = 1;
	k.recharge = 1;
	k.dashCool = .2;
	k.attack = { kind: 'slash', combo: 2, t: .06, hits: [] };
	w.foes = [0, 1].map(id => newFoe({ kind: 'duelist', face: -1, x: middle(k).x + 20, y: k.y + k.h, vertical: false }, id));
	w.foes[0].hp = 4;
	stepWorld(w, NO_INPUT);
	assert.equal(w.tally.kills, 1);
	assert.equal(k.cells, 2);
	assert.equal(k.dashCool, 0);
	assert.ok(w.events.some(e => e.cue === 'finish'));
});

test('stars require trained roots, branch order and a lifetime mark each', () => {
	let save = ranked(1);
	assert.equal(toggleStar(save, 'edge', 1, 0), save);
	save = train(save, 'edge', 1);
	assert.equal(toggleStar(save, 'edge', 1, 1), save);
	for (const n of [0, 1, 6]) save = toggleStar(save, 'edge', 1, n);
	assert.equal(toggleStar(save, 'edge', 1, 12), save);
	assert.equal(toggleStar(save, 'edge', 1, 0), save);
	assert.deepEqual(parseCampaign({ ...save, stars: { edge1: [0,0,1,4,6,12,18], flux2: [0] } }).stars, { edge1: [0,1,6] });
	assert.deepEqual(train(save, 'edge', -1).stars, {});
});

test('Eclipse requires two finished branches and fires the equipped Aegis volley on damage', () => {
	let save = ranked();
	for (let i = 0; i < 3; i++) save = train(save, 'aegis', 1);
	for (let i = 0; i < 11; i++) save = toggleStar(save, 'aegis', 3, i);
	assert.equal(toggleStar(save, 'aegis', 3, 18), save);
	save = toggleStar(toggleStar(save, 'aegis', 3, 11), 'aegis', 3, 18);
	assert.equal(toggleStar(save, 'aegis', 3, 11), save);
	const w = arena(parseCampaign(JSON.parse(JSON.stringify(save))));
	w.immune = 0;
	shoot(w, 'foe', 'bolt', middle(w.knight), { vx: 0, vy: 0 });
	assert.ok(hurt(w));
	assert.equal(w.bolts[0].life, 0);
	assert.equal(w.bolts.filter(b => b.shape === 'arc' && b.damage === 2).length, 5);
	assert.equal(w.bolts.filter(b => b.gun === 'wisp').length, 3);
});

test('Edge mirrors its fan and Flux turns the same fan into hunting shots', () => {
	for (const path of ['edge', 'flux'] as const) {
		let save = train(ranked(), path, 1);
		for (const n of [0,1,2,3,4,5,6,7,8,9,10,11,18]) save = toggleStar(save, path, 1, n);
		const w = arena(save);
		w.knight.ground = true;
		stepWorld(w, { ...NO_INPUT, attack: path === 'edge', fire: path === 'flux' });
		const rays = w.bolts.filter(b => b.shape === 'arc');
		if (path === 'edge') {
			assert.equal(rays.filter(b => b.vx < 0).length, 5);
			assert.equal(rays.filter(b => b.vx > 0).length, 5);
		} else {
			assert.equal(rays.filter(b => b.gun === 'wisp').length, 5);
		}
	}
});

test('Sunbrand and Cold snap give the same branch different elemental effects', () => {
	let save = train(train(ranked(), 'edge', 1), 'flux', 1);
	for (const path of ['edge', 'flux'] as const) {
		for (const n of [6,7,8]) save = toggleStar(save, path, 1, n);
	}
	const w = arena(save);
	constellation(w, 'edge1');
	constellation(w, 'flux1');
	assert.deepEqual(w.bolts.map(b => b.mods), [['ember'],['ember'],['frost'],['frost']]);
});

test('Reversal reflects nearby live fire before Eclipse clears the area', () => {
	const w = arena();
	w.knight.gear.stars = { aegis4: [0,1,2,3,4,5,6,7,8,9,10,11,18] };
	shoot(w, 'foe', 'bolt', middle(w.knight), { vx: -100, vy: 5 });
	constellation(w, 'aegis4');
	const b = w.bolts[0];
	assert.deepEqual([b.owner, b.reflected, b.vx, b.vy], ['knight', true, 100, -5]);
	assert.ok(b.life > 0);
});
