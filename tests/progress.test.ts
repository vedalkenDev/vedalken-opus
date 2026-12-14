import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadProgress, parseProgress, pool, purchaseShip, recordClear, refund, saveProgress, selectShip, unlock, type Progress } from '../src/lib/arcade/progress.ts';
import { MODULES, SHOP } from '../src/lib/arcade/modules.ts';
import { createGame } from '../src/lib/arcade/sim.ts';

const wallet: Progress = { dust: 200, unlocked: [], persistent: true };
for (const id of SHOP) test(id + ' is added to the pool once and refunds its purchase price', () => {
	const { cost } = MODULES[id];
	assert(!pool(wallet).includes(id));
	assert(!pool(unlock({ ...wallet, dust: cost - 1 }, id)).includes(id));
	const bought = unlock(wallet, id);
	assert.equal(bought.dust, 200 - cost);
	assert(pool(bought).includes(id));
	assert.equal(unlock(bought, id), bought);
	assert.deepEqual(refund(bought), wallet);
});

test('only owned ships can be selected and purchases persist', () => {
	assert.equal(selectShip(wallet, 'heavy'), wallet);
	const bought = purchaseShip(wallet, 'heavy');
	assert.equal(bought.dust, 115);
	assert.equal(purchaseShip(bought, 'heavy'), bought);
	assert.deepEqual(parseProgress(selectShip(bought, 'heavy')).fleet, { selected: 'heavy', unlocked: ['heavy'] });
	assert.deepEqual(parseProgress({ fleet: { unlocked: ['basic', 'fake', 'swift', 'swift'], selected: 'twin' } }).fleet, { selected: 'basic', unlocked: ['swift'] });
});

test('campaign checkpoints advance at waves 3, 6 and 9, and replay merges medals', () => {
	const game = createGame({ ship: 'basic', seed: 1, mission: { kind: 'campaign', campaign: 'tides', from: 0, overdrive: false }, pool: [] });
	let p = wallet;
	for (let i = 0; i < 10; i++) {
		game.leg = i;
		game.medals[i] = 3;
		p = recordClear(p, game);
		assert.equal(p.records?.tides?.from, [0,0,3,3,3,6,6,6,9,9][i]);
		assert.equal(p.records?.tides?.cleared, i === 9);
	}
	game.leg = 0;
	game.medals[0] = 5;
	const again = parseProgress(recordClear(p, game)).records?.tides;
	assert.equal(again?.medals[0], 7);
	assert.equal(again?.from, 9);
	assert.equal(again?.cleared, true);
});

test('solo guardians award medals without unlocking a campaign checkpoint', () => {
	const g = createGame({ ship: 'basic', seed: 1, mission: { kind: 'single', campaign: 'dark', wave: 'boss' }, pool: [] });
	g.medals[0] = 7;
	const saved = recordClear(wallet, g).records?.dark;
	assert.equal(saved?.medals[9], 7);
	assert.equal(saved?.from, 0);
	assert.equal(saved?.cleared, false);
});

test('invalid checkpoints and medal values are discarded on load', () => {
	const saved = parseProgress({ records: { salvage: { from: 7, medals: [-1, 9, '3', 3], cleared: 'yes' }, bogus: {} } }).records;
	assert.deepEqual(Object.keys(saved ?? {}), ['salvage']);
	assert.equal(saved?.salvage?.from, 0);
	assert.equal(saved?.salvage?.cleared, false);
	assert.deepEqual(saved?.salvage?.medals, [0, 0, 0, 3, 0, 0, 0, 0, 0, 0]);
});

test('migration keeps paid current upgrades and refunds retired purchases once per ID', () => {
	for (const junk of [null, 3, 'x', [], { dust: -5 }, { dust: 1.5 }, { dust: '9' }]) assert.equal(parseProgress(junk).dust, 0);
	const paid = ['twin', 'pierce', 'rail', 'caliber', 'pursuit', 'sunder', 'shield', 'afterimage', 'reserve',
		'intercept', 'profile', 'reboot', 'magnet', 'linger', 'lucky', 'scoop', 'brake', 'vent', 'climb', 'skim',
		'breakaway', 'boost', 'longdash', 'phase'];
	const oldCosts = [40, 90, 135, 35, 75, 115, 40, 70, 120, 45, 85, 125, 30, 60, 100, 30, 65, 110, 35, 70, 110, 50, 90, 135];
	const fleet = { unlocked: ['heavy', 'twin'], selected: 'twin' };
	const migrated = parseProgress({ dust: 73, unlocked: [...paid, ...paid, 'bogus', '__proto__', 'graze'], fleet });
	assert.deepEqual(migrated, { dust: 73 + oldCosts.reduce((a, b) => a + b) - 140, unlocked: ['boost', 'pierce'], records: {}, logbook: {}, plans: false, fleet });
	assert.deepEqual(parseProgress(migrated), migrated);
	assert.equal(parseProgress({ dust: 1e12, unlocked: ['lucky'] }).dust, 1e7);
});

test('progress survives a reload and falls back to memory when storage breaks', () => {
	const data = new Map<string, string>();
	let fail = false;
	const store = {
		getItem: (k: string) => {
			if (fail) throw new Error('blocked');
			return data.get(k) ?? null;
		},
		setItem: (k: string, v: string) => void data.set(k, v)
	};
	const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true });
	try {
		assert.deepEqual(loadProgress(), { dust: 0, unlocked: [], persistent: true });
		saveProgress(unlock({ dust: 135, unlocked: ['boost'], persistent: true }, 'magnet'));
		assert.deepEqual(loadProgress(), { dust: 75, records: {}, logbook: {}, plans: false, unlocked: ['boost', 'magnet'], persistent: true });
		fail = true;
		assert.deepEqual(loadProgress(), { dust: 75, records: {}, logbook: {}, plans: false, unlocked: ['boost', 'magnet'], persistent: false });
	} finally {
		if (had) Object.defineProperty(globalThis, 'localStorage', had);
		else delete (globalThis as { localStorage?: unknown }).localStorage;
	}
});
