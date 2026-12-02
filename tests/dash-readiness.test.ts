import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseMods, createGame, dashReadiness, POWER_TIME, STEP, step, type Game, type Input } from '../src/lib/arcade/sim.ts';
import { take } from '../src/lib/arcade/progress.ts';
import type { ShipId } from '../src/lib/arcade/ships.ts';

const idle: Input = { x: 0, y: 0, fire: false };

function quiet(id: ShipId = 'basic') {
	const g = createGame(1, baseMods(), id);
	while (g.stage.kind === 'banner') step(g, idle, STEP);
	assert.ok(g.stage.kind === 'wave');
	g.stage.diveIn = Infinity;
	g.events.length = 0;
	return g;
}

/** Steps until readiness leaves `kind`, returning every charge seen on the way. */
function until(g: Game, kind: string, input: Input = idle) {
	const charges: number[] = [];
	for (let i = 0; i < 600 && dashReadiness(g).kind === kind; i++) {
		const r = dashReadiness(g);
		if (r.kind === 'cooling') charges.push(r.charge);
		step(g, input, STEP);
	}
	return charges;
}

test('bumpers stay dim until a dash pickup, then a press dashes that side and recharges to ready', () => {
	const g = quiet();
	assert.deepEqual(dashReadiness(g), { kind: 'unavailable' });
	step(g, { ...idle, dash: { x: 1, y: 0 } }, STEP);
	assert.equal(g.dash.remaining, 0, 'an unavailable bumper press does nothing');
	assert.ok(g.ship.kind === 'alive');
	g.drops.push({ x: g.ship.x, y: g.ship.y, power: 'dash' });
	step(g, idle, STEP);
	assert.equal(g.powers.dash.remaining, POWER_TIME);
	assert.deepEqual(dashReadiness(g), { kind: 'ready' });

	const x = g.ship.x;
	step(g, { ...idle, dash: { x: -1, y: 0 } }, STEP);
	assert.ok(g.ship.x < x, 'the left bumper moves the ship left');
	assert.deepEqual(dashReadiness(g), { kind: 'dashing', side: -1 });
	until(g, 'dashing');
	const charges = until(g, 'cooling');
	assert.ok(charges.length > 10, 'the recharge is visible across many frames');
	assert.ok(charges.every((c, i) => c >= 0 && c <= 1 && (i === 0 || c >= charges[i - 1])), 'the charge only fills');
	assert.deepEqual(dashReadiness(g), { kind: 'ready' });

	step(g, { ...idle, dash: { x: 1, y: 0 } }, STEP);
	assert.deepEqual(dashReadiness(g), { kind: 'dashing', side: 1 });
});

test('the dash power fading dims the bumpers, unless Dash drive keeps dash available', () => {
	const g = quiet();
	g.powers.dash = { level: 1, remaining: STEP };
	assert.equal(dashReadiness(g).kind, 'ready');
	step(g, idle, STEP);
	assert.deepEqual(dashReadiness(g), { kind: 'unavailable' });

	const boosted = quiet();
	take(boosted, {}, 'boost');
	assert.equal(dashReadiness(boosted).kind, 'ready', 'Dash drive lights the bumpers without a pickup');
	boosted.powers.dash = { level: 1, remaining: STEP };
	step(boosted, idle, STEP);
	assert.equal(dashReadiness(boosted).kind, 'ready');
	step(boosted, { ...idle, dash: { x: 1, y: 0 } }, STEP);
	assert.equal(boosted.dash.period, 1.6);
	until(boosted, 'dashing');
	assert.equal(dashReadiness(boosted).kind, 'cooling');
});

test('a downed ship or a Wraith evade is never shown as ready', () => {
	const g = quiet();
	g.powers.dash = { level: 1, remaining: 40 };
	assert.ok(g.ship.kind === 'alive');
	g.ship = { kind: 'down', x: g.ship.x, y: g.ship.y, t: 0 };
	assert.equal(dashReadiness(g).kind, 'cooling');
	step(g, { ...idle, dash: { x: 1, y: 0 } }, STEP);
	assert.equal(g.dash.remaining, 0, 'a press while down does not queue a later dash');

	const wraith = quiet('dodger');
	wraith.powers.dash = { level: 1, remaining: 40 };
	step(wraith, { ...idle, special: true }, STEP);
	assert.equal(dashReadiness(wraith).kind, 'cooling');
	until(wraith, 'cooling');
	assert.equal(dashReadiness(wraith).kind, 'ready');
});
