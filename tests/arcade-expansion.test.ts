import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGNS, WAVE_COUNT } from '../src/lib/arcade/campaigns.ts';
import { campaignLegs, dailyLegs, deepLegs } from '../src/lib/arcade/missions.ts';
import { FOES, hatch, kill, places, wound } from '../src/lib/arcade/foes.ts';
import { createGame, stepGame, choose } from '../src/lib/arcade/sim.ts';
import { pool } from '../src/lib/arcade/progress.ts';
import { IDLE } from '../src/lib/arcade/pilot.ts';
import { flyMission } from './arcade-bot.ts';

const starter = pool({ dust: 0, unlocked: [], persistent: true });

test('each sector introduces its own guardian and nine named waves with playable formations', () => {
	assert.equal(CAMPAIGNS.length, 10);
	assert.equal(WAVE_COUNT, 90);
	assert.equal(new Set(CAMPAIGNS.map(c => c.boss)).size, 10);
	const waves = CAMPAIGNS.flatMap(c => c.waves);
	assert.equal(new Set(waves.map(w => w.name)).size, 90);
	assert.equal(new Set(waves.map(w => w.goal.k)).size, 10);
	for (const w of waves) {
		assert.ok(w.brief.length && w.par > 0);
		for (const squad of w.squads ?? []) {
			const spots = places(squad);
			assert.equal(spots.length, squad.map.replace(/[./]/g, '').length, w.name);
			for (const { kind, slot } of spots) {
				assert(FOES[kind]);
				assert(slot.x > 0 && slot.x < 240 && slot.y > 0 && slot.y < 320);
			}
		}
	}
});

for (const c of CAMPAIGNS) test(c.name + ' can be flown end to end with the starter ship and assist', () => {
	const result = flyMission({ mission: { kind: 'campaign', campaign: c.id, from: 0, overdrive: false }, ship: 'basic', pool: starter, assist: true, seed: 1234 });
	assert.equal(result.outcome, 'victory', result.game.wave.name + ' ' + result.why.join(', '));
	assert.deepEqual(result.legs.map(l => l.name), [...c.waves, c.lair].map(w => w.name));
	assert(result.game.medals.every(m => m & 1));
	assert.equal(result.game.fitted.length, 4);
	assert(result.game.score > 5000);
});

test('daily waves repeat on the same date, span eight sectors and share one twist', () => {
	const today = dailyLegs('2026-12-12');
	assert.deepEqual(today, dailyLegs('2026-12-12'));
	assert.notDeepEqual(today, dailyLegs('2026-12-13'));
	assert.equal(today.length, 9);
	assert.equal(new Set(today.map(l => l.campaign)).size, 9);
	assert.equal(today[8].wave, 'boss');
	assert.equal(new Set(today.flatMap(l => l.twists)).size, 1);
});

test('a deep run flies every encounter once and adds a twist every twenty stages', () => {
	const legs = deepLegs(45);
	assert.deepEqual(legs, deepLegs(45));
	assert.notDeepEqual(legs, deepLegs(19));
	const key = (l: typeof legs[number]) => l.campaign + '/' + l.wave;
	assert.deepEqual(legs.map(key).sort(), CAMPAIGNS.flatMap(c => campaignLegs(c.id)).map(key).sort());
	for (const [i, leg] of legs.entries()) {
		assert.equal(leg.twists.length, Math.floor(i / 20));
		assert.equal(leg.wave === 'boss', i % 10 === 9);
	}
});

for (const from of [3, 6, 9] as const) test('checkpoint ' + from + ' offers skipped upgrades before flying', () => {
	const g = createGame({ mission: { kind: 'campaign', campaign: 'edge', from, overdrive: false }, ship: 'basic', seed: 1, pool: starter });
	for (let i = 0; i < Math.floor(from / 2); i++) {
		const s = g.stage;
		assert(s.kind === 'offer');
		stepGame(g, IDLE);
		assert.equal(g.t, 0);
		choose(g, 'arc');
		assert.equal(g.fitted.length, i);
		assert.equal(new Set(s.picks).size, 3);
		choose(g, s.picks[0]);
	}
	assert.equal(g.stage.kind, 'brief');
	assert.equal(g.legs[0].wave, from === 9 ? 'boss' : from);
	assert.equal(g.fitted.length, Math.floor(from / 2));
});

function sample(overdrive = false) {
	return createGame({ mission: { kind: 'campaign', campaign: 'salvage', from: 0, overdrive }, ship: 'basic', seed: 24, pool: starter });
}

test('overdrive changes the terrain and pays half again for kills', () => {
	for (const overdrive of [false, true]) {
		const g = sample(overdrive);
		assert.equal(g.terrain.some(t => t.k === 'current'), overdrive);
		kill(g, hatch(g, 'drone', { x: 40, y: 42 }, { k: 'hold' }));
		assert.equal(g.score, overdrive ? 75 : 50);
	}
});

test('a closed aegis blocks damage and a broken prism scatters three shards', () => {
	const g = sample();
	const at = { x: 40, y: 50 };
	const guard = hatch(g, 'aegis', at, { k: 'hold' });
	assert.equal(wound(g, guard, 100), 'blocked');
	assert.equal(guard.hp, guard.max);
	guard.gauge = 1;
	assert.equal(wound(g, guard, 100), 'dead');
	wound(g, hatch(g, 'prism', at, { k: 'hold' }), 100);
	assert.equal(g.foes.filter(f => f.kind === 'shard').length, 3);
});

test('idle play ends in defeat and stops awarding points', () => {
	const g = sample();
	for (let i = 0; i < 60 * 180 && g.stage.kind !== 'ended'; i++) stepGame(g, IDLE);
	assert(g.stage.kind === 'ended' && g.stage.outcome === 'defeat');
	assert.equal(g.lives, 0);
	const final = g.score;
	stepGame(g, { ...IDLE, fire: true });
	assert.equal(g.score, final);
	assert.equal(g.events.filter(e => e.kind === 'ended').length, 1);
});

test('the last campaign can be finished from wave seven without assist', () => {
	const result = flyMission({ mission: { kind: 'campaign', campaign: 'edge', from: 6, overdrive: false }, ship: 'basic', pool: starter, seed: 4321 });
	assert.equal(result.outcome, 'victory');
	assert.equal(result.legs.length, 4);
	assert.equal(result.legs.at(-1)?.name, 'The Unwritten');
});
