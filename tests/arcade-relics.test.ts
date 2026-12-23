import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hatch } from '../src/lib/arcade/foes.ts';
import { graze, IDLE, stepShip, stepShots } from '../src/lib/arcade/pilot.ts';
import { parseProgress, recordClear } from '../src/lib/arcade/progress.ts';
import { collection, type Collection } from '../src/lib/arcade/relics.ts';
import { SHIP_IDS, type ShipId } from '../src/lib/arcade/ships.ts';
import { createGame, stepGame } from '../src/lib/arcade/sim.ts';
import { wreck } from '../src/lib/arcade/terrain.ts';
import { fire } from '../src/lib/arcade/world.ts';

const kit = collection({ slots:['phase','fire'], ranks:{phase:3,fire:3} },12);
function launch(relics: Collection, ship: ShipId = 'basic') {
	const g = createGame({ mission:{kind:'single',campaign:'salvage',wave:0}, ship, seed:1, pool:[], relics });
	g.stage = { kind:'play', t:0 };
	g.ship.safe = 0;
	return g;
}

test('fleet clears pool across hulls, save both slots and reject locked or overspent relics', () => {
	const p = parseProgress({logbook:{basic:{clears:5},swift:{clears:7}},relics:kit});
	assert.deepEqual(p.relics,kit);
	assert.deepEqual(recordClear({...p,persistent:true},launch(kit,'swift')).relics,kit);
	assert.deepEqual(collection({slots:['phase','phase','storm','fire','prism'],ranks:{phase:2,fire:3}},3),
		{ slots:['phase','fire'], ranks:{phase:2,fire:0,prism:0,storm:0}, mutations:[] });
	assert.equal(createGame({mission:{kind:'daily',day:'2026-12-23'},ship:'basic',pool:[],seed:1,relics:kit}).relics,undefined);
});

test('all seven hulls inherit Inferno and pass through wrecks', () => {
	for (const ship of SHIP_IDS) {
		const g = launch(kit,ship), bare = launch(collection(null,0),ship);
		g.terrain = [wreck(g,g.ship.x,g.ship.y,0,0)];
		for (const sim of [g,bare]) stepShip(sim,{...IDLE,fire:true});
		assert.equal(g.tally.hits,0);
		assert.equal(g.relics!.charges,20);
		assert.deepEqual(g.shots.map(s=>s.damage),bare.shots.map(s=>s.damage*1.5));
	}
});

test('Flash intercepts twenty separate hits before shield loss. Ghostwalk trades charges for time', () => {
	const g = launch(kit);
	g.ship.shield = 1;
	const hit = () => { fire(g,g.ship.x,g.ship.y,0,0); stepGame(g,IDLE); };
	for (let i=0;i<20;i++) {
		hit();
		for (let j=0;j<19;j++) stepShip(g,IDLE);
	}
	assert.equal(g.ship.shield,1);
	assert.equal(g.relics!.charges,0);
	hit();
	assert.equal(g.ship.shield,0);
	const ghost = launch({...kit,mutations:['phase']});
	fire(ghost,ghost.ship.x,ghost.ship.y,0,0);
	stepGame(ghost,IDLE);
	assert.equal(ghost.relics!.ghost,4);
	assert.equal(ghost.relics!.charges,2);
});

test('Lava burns after the shot and expires. Prism and Storm can combine on one ship', () => {
	const g = launch({...kit,mutations:['fire']});
	const f = hatch(g,'drone',{x:g.ship.x,y:g.ship.y-24},{k:'hold'},{hp:50});
	stepShip(g,{...IDLE,fire:true});
	for (let i=0;i<10;i++) stepShots(g);
	assert.equal(g.relics!.pools.length,1);
	const before = f.hp;
	for (let i=0;i<60;i++) stepShots(g);
	assert.ok(Math.abs(before-f.hp-5)<.001);
	for (let i=0;i<60;i++) stepShots(g);
	assert.equal(g.relics!.pools.length,0);
	const pair = launch(collection({slots:['prism','storm'],mutations:['storm','prism']},6));
	pair.ship.volley = 5;
	stepShip(pair,{...IDLE,fire:true});
	graze(pair,0,0);
	assert.equal(pair.shots.filter(s=>s.look==='seeker').length,2);
});

test('anchor banks one counter while firing, travels and spends before a phase', () => {
	const g = launch(kit);
	const firing = { ...IDLE, fire: true };
	for (let i = 0; i < 30; i++) stepShip(g, firing);
	stepShip(g, { ...firing, x: 1 });
	assert.equal(g.ship.anchor, 0);
	for (let i = 0; i < 49; i++) stepShip(g, firing);
	stepShip(g, { ...firing, x: -1 });
	assert.equal(g.ship.anchor, 1);
	fire(g, g.ship.x, g.ship.y, 0, 0);
	stepGame(g, IDLE);
	assert.equal(g.ship.anchor, 0);
	assert.equal(g.relics!.charges, 20);
	assert.ok(g.shots.some(s => s.look === 'seeker'));
});
