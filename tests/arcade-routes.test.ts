import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, stepGame, takeCourse } from '../src/lib/arcade/sim.ts';
import { courses, redirect, remix, vaultWave } from '../src/lib/arcade/routes.ts';
import { IDLE } from '../src/lib/arcade/pilot.ts';
import { parseProgress, purchaseShip, selectShip, recordClear, type Progress } from '../src/lib/arcade/progress.ts';
import { outfitted, train, tune } from '../src/lib/arcade/mastery.ts';
import { CAMPAIGNS } from '../src/lib/arcade/campaigns.ts';
import { createBot } from './arcade-bot.ts';

const fresh = (seed = 4) => createGame({ mission: { kind: 'deep', seed }, seed, ship: 'basic', assist: true, pool: ['shield'] });
const empty: Progress = { unlocked: [], dust: 0, persistent: false };

test('every fork preserves all 100 encounters, guardian order and twist boundaries', () => {
	for (let seed = 0; seed < 10; seed++) {
		const g = fresh(seed);
		const names = () => g.legs.map(l => l.campaign + '/' + l.wave);
		const start = names();
		for (let at = 0; at < 100; at += at % 10 === 6 ? 4 : 3) {
			const options = courses(g, at);
			assert.deepEqual(options, courses(g, at));
			for (const option of options) {
				const legs = redirect(g.legs, at, option);
				assert.equal(legs[at].campaign, g.legs[option.index].campaign);
				assert.equal(legs[at].wave, g.legs[option.index].wave);
				for (let i = at; i < at + 3; i++) assert.equal(legs[i].twists.length, Math.floor(i / 20) + Number(option.kind === 'pact'));
			}
			g.legs = redirect(g.legs, at, options[(at + seed) % options.length]);
		}
		assert.deepEqual(names().filter(s => s.endsWith('boss')), start.filter(s => s.endsWith('boss')));
		assert.deepEqual(names().sort(), start.sort());
	}
});

test('a cursed module is granted exactly once and waits for a route choice', () => {
	const g = fresh();
	const route = courses(g, 0)[1];
	assert.ok(route.kind === 'pact');
	stepGame(g, IDLE);
	takeCourse(g, -1);
	assert.equal(g.t, 0);
	takeCourse(g, 1);
	takeCourse(g, 1);
	assert.deepEqual(g.fitted, [route.mod]);
	assert.ok(g.legs[2].twists.includes(route.twist));
	assert.ok(!g.legs[3].twists.includes(route.twist));
});

test('a clean crossing offers a playable secret encounter before the next regular wave', () => {
	for (const seed of [1, 2, 3]) {
		const g = fresh(seed);
		g.medals[2] = 3;
		const options = courses(g, 3);
		assert.equal(options[2].kind, 'vault');
		g.stage = { kind: 'route', t: 0, options, at: 3 };
		takeCourse(g, 2);
		assert.deepEqual(g.wave, vaultWave(seed, 3));
		const bot = createBot();
		let save = empty;
		for (let i = 0; i < 7200 && g.inVault; i++) {
			stepGame(g, bot(g));
			if (g.events.some(e => e.kind === 'won')) save = recordClear(save, g);
			g.events.length = 0;
		}
		assert.ok(save.plans);
		assert.equal(save.records, undefined);
		assert.equal(g.inVault, false);
		assert.equal(g.leg, 3);
		assert.equal(g.fitted.length, 1);
	}
});

test('mastery follows the pilot hull, survives reload and stays out of daily runs', () => {
	const g = fresh();
	takeCourse(g, 0);
	let p = recordClear(recordClear(empty, g), g);
	p = train(p, 'basic', 0, 'shield');
	p = train(p, 'basic', 0, 'thrusters');
	assert.deepEqual(outfitted(p, 'basic'), ['thrusters']);
	assert.deepEqual(outfitted(p, 'heavy'), []);
	assert.deepEqual(parseProgress(p).logbook, p.logbook);
	const starter = outfitted(p, 'basic');
	const day = createGame({ mission: { kind: 'daily', day: '2026-12-14' }, ship: 'basic', seed: 2, starter, pool: [] });
	assert.equal(day.mods.speed, 1);
	assert.equal(parseProgress({logbook:{basic:{clears:2,choices:['arc','boost','wing']}}}).logbook?.basic?.choices.every(m => !m), true);
});

test('remixing flights keeps objective slots and squad composition intact across the chart', () => {
	let varied = false;
	for (const sector of CAMPAIGNS) for (const wave of sector.waves) {
		const original = structuredClone(wave);
		const mix = remix(wave, 11, 2);
		assert.deepEqual(mix, remix(wave, 11, 2));
		if (wave.goal.k !== 'clear') assert.equal(mix, wave);
		if (JSON.stringify(mix) !== JSON.stringify(remix(wave, 23, 2))) varied = true;
		for (const [i, squad] of (mix.squads ?? []).entries()) {
			const map = original.squads![i].map;
			assert.deepEqual([...squad.map].sort(), [...map].sort());
			assert.equal(squad.map.replace(/[dsglbpe]/g, '*'), map.replace(/[dsglbpe]/g, '*'));
		}
		assert.deepEqual(wave, original);
	}
	assert.ok(varied);
});

test('earned hulls require their own discovery and can be claimed and flown after reload', () => {
	for (const id of ['rook', 'moth'] as const) {
		assert.equal(purchaseShip(empty, id), empty);
		assert.equal(selectShip(empty, id), empty);
		const records = { salvage: { cleared: true, medals: [], from: 0 } };
		const save = { ...empty, ...parseProgress(id === 'rook' ? { records } : { plans: true }) };
		assert.equal(purchaseShip(save, id === 'rook' ? 'moth' : 'rook'), save);
		const claimed = purchaseShip(save, id);
		assert.equal(purchaseShip(claimed, id), claimed);
		assert.equal(parseProgress(selectShip(claimed, id)).fleet?.selected, id);
	}
});

test('hull circuits enforce links and budgets, survive wave clears and refund on swaps', () => {
	const g = fresh();
	takeCourse(g, 0);
	let p = train(recordClear(recordClear(empty, g), g), 'basic', 0, 'shield');
	assert.equal(tune(p, 'basic', 'shield', 1), p);
	assert.equal(tune(p, 'basic', 'shield', 18), p);
	for (const n of [0,1,6,12]) p = tune(p, 'basic', 'shield', n);
	assert.equal(tune(p, 'basic', 'shield', 7), p);
	assert.equal(tune(p, 'basic', 'shield', 0), p);
	const build = { shield: [0,1,6,12] };
	assert.deepEqual(parseProgress(recordClear(p, g)).logbook?.basic?.build, build);
	assert.deepEqual(parseProgress({ logbook: { basic: { clears: 2, choices: ['shield'], build: {
		shield: [0,0,1,5,6,12,13,18], thrusters: [0]
	} } } }).logbook?.basic?.build, build);
	assert.equal(train(p, 'basic', 0, 'thrusters').logbook?.basic?.build, undefined);
	const day = createGame({ mission: { kind: 'daily', day: '2026-12-14' }, ship: 'basic', seed: 2, build, pool: [] });
	assert.equal(day.build, undefined);
});
