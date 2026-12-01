import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	activePlanet, checkpoint, createGame, isPlanetBoss, SHIP_R, SHIP_SPEED, STEP, step, ZONE_BOTTOM, ZONE_MID, ZONE_TOP,
	type Bullet, type Enemy, type Game, type Input, type PlanetBoss, type Vec
} from '../src/lib/arcade/sim.ts';
import {
	ANOMALY_WARN, ATTACK_WARN, DAYSIDE_TIME, PLANET_IDS, PLANET_WAVES, SLEET_TIME, planetAttackTouches, sleetX,
	type PlanetId
} from '../src/lib/arcade/planets.ts';
import { SHIPS, SPLIT_OFFSET, shipFrame } from '../src/lib/arcade/ships.ts';
import { offer, pool, take, type UpgradeId } from '../src/lib/arcade/progress.ts';
import { parseScores, reachLabel } from '../src/lib/arcade/scores.ts';

const idle = { x: 0, y: 0, fire: false };

function fly(g: Game, seconds: number, input: Input = idle) {
	for (let i = 0; i < Math.ceil(seconds / STEP); i++) step(g, input, STEP);
}

function bullet(x: number, y: number, from: Bullet['from'] = 'player'): Bullet {
	return { x, y, vx: 0, vy: 0, spent: false, from };
}

function enemy(id = 1, x = 65, y = 65): Enemy {
	return { id, x, y, kind: 'drone', flash: 0, slot: null, hp: 1, motion: { kind: 'formation' } };
}

function descent(id: PlanetId): Game {
	let seed = 0;
	let g = createGame(seed);
	while (g.encounters.worlds[2] !== id) g = createGame(++seed);
	g.stage = { kind: 'banner', next: { wave: 2, formation: 1 }, t: 10 };
	step(g, idle, STEP);
	assert.equal(activePlanet(g), id);
	g.enemies = [enemy()];
	assert.equal(g.stage.kind, 'wave');
	g.stage.diveIn = Infinity;
	g.atmosphere.nextIn = 0;
	return g;
}

function warn(g: Game) {
	step(g, idle, STEP);
	assert.ok(g.atmosphere.anomaly);
	assert.equal(g.atmosphere.anomaly.t, 0);
	assert.equal(g.events.filter((e) => e.kind === 'anomaly').length, 1);
	assert.deepEqual(g.hazards.rocks, []);
	assert.deepEqual(g.hazards.comets, []);
}

function bossFight(id: PlanetId): { g: Game; boss: PlanetBoss } {
	const g = descent(id);
	g.enemies = [];
	step(g, idle, STEP);
	assert.deepEqual(g.stage, { kind: 'banner', next: id, t: 0 });
	fly(g, 5.25);
	assert.ok(g.stage.kind === 'boss' && isPlanetBoss(g.stage.boss));
	return { g, boss: g.stage.boss };
}

/** Waits for the boss to tell its next attack; `beat` counts the attacks already made. */
function bossWarning(id: PlanetId, phase: 1 | 2 = 1, beat = 0): { g: Game; boss: PlanetBoss } {
	const { g, boss } = bossFight(id);
	boss.phase = phase;
	boss.beat = beat;
	for (let i = 0; i < 150 && boss.move.kind === 'rest'; i++) step(g, idle, STEP);
	assert.equal(boss.id, id);
	assert.ok(boss.move.kind === 'warning');
	assert.equal(g.lives, 3);
	assert.equal(g.reached, 2);
	assert.deepEqual(g.events.filter((e) => e.kind === 'planetAttack'), [{ kind: 'planetAttack', planet: id, attack: boss.move.attack.kind }]);
	return { g, boss };
}

/** Stick input toward `to`: full deflection while far, easing in over the last step like a careful player. */
function steer(g: Game, to: Vec): Input {
	const reach = SHIP_SPEED * SHIPS[g.frame.id].speed * g.mods.speed * STEP;
	const axis = (d: number) => Math.max(-1, Math.min(1, d / reach));
	return { ...idle, x: axis(to.x - g.ship.x), y: axis(to.y - g.ship.y) };
}

function flyToward(g: Game, seconds: number, to: (g: Game) => Vec) {
	for (let i = 0; i < Math.ceil(seconds / STEP); i++) step(g, steer(g, to(g)), STEP);
}

const split = (g: Game) => { g.frame = { id: 'twin', split: true, cooldown: 0 }; };

test('each seed fixes its route before the fight and all six world orders occur', () => {
	const orders = new Set<string>();
	for (let seed = 0; seed < 128; seed++) {
		const g = createGame(seed);
		const route = PLANET_WAVES.map((wave) => g.encounters.worlds[wave]);
		assert.deepEqual(route.toSorted(), [...PLANET_IDS].sort());
		orders.add(route.join('/'));
		fly(g, 4, { x: 1, y: 0, fire: true });
		assert.deepEqual(g.encounters.worlds, createGame(seed).encounters.worlds);
	}
	assert.equal(orders.size, 6);
});

test('crosswind only pushes after its arrows, reverses, and can be sidestepped vertically', () => {
	const g = descent('glass');
	warn(g);
	const x = g.ship.x;
	fly(g, ANOMALY_WARN - 0.1);
	assert.equal(g.ship.x, x);
	fly(g, 0.3);
	assert.ok(g.ship.x > x + 5);
	fly(g, 0.45, { ...idle, y: -1 });
	const clearX = g.ship.x;
	fly(g, 0.35);
	assert.equal(g.ship.x, clearX);
	assert.equal(g.lives, 3);
	fly(g, 5);
	assert.ok(g.atmosphere.anomaly?.kind === 'wind' && g.atmosphere.anomaly.dir === -1);
});

test('fissures lock a ring, damage a hovering hull after the tell, and leave room at the side wall', () => {
	for (const dodge of [false, true]) {
		const g = descent('cinder');
		g.ship.x = 15;
		warn(g);
		fly(g, ANOMALY_WARN - 0.2, { ...idle, x: dodge ? 1 : 0 });
		assert.equal(g.lives, 3);
		fly(g, 0.6);
		assert.equal(g.lives, dodge ? 3 : 2);
	}
});

test('condensate becomes bidirectional cover only when its outline solidifies', () => {
	const g = descent('haze');
	warn(g);
	const mark = g.atmosphere.anomaly;
	assert.ok(mark?.kind === 'condensate');
	const { x, y, radius } = mark.ring;
	g.bullets.push(bullet(x, y), bullet(x, y, 'enemy'));
	step(g, idle, STEP);
	assert.equal(g.bullets.length, 2);
	fly(g, ANOMALY_WARN);
	assert.equal(g.bullets.length, 0);
	g.bullets.push(bullet(x + radius + 1, y));
	step(g, idle, STEP);
	assert.equal(g.bullets.length, 1, 'bolts pass around the cover');
	assert.equal(g.lives, 3);
});

test('Glass Widow sweeps a safe gap through both hulls and recovers after the rake', () => {
	for (const dodge of [false, true]) {
		const { g, boss } = bossWarning('glass', 2);
		assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'rake');
		const { gap } = boss.move.attack;
		g.frame = { id: 'twin', split: true, cooldown: 0 };
		if (dodge) fly(g, Math.abs(gap - g.ship.y) / 111, { ...idle, y: Math.sign(gap - g.ship.y) });
		fly(g, ATTACK_WARN - 0.75);
		assert.equal(g.lives, 3);
		fly(g, 1.6);
		assert.equal(g.lives, dodge ? 3 : 2);
		fly(g, 0.7);
		assert.equal(boss.move.kind, 'rest');
	}
});

test('Cinder Maw adds a second locked crater in phase two, leaving an exit between them', () => {
	for (const dodge of [false, true]) {
		const { g, boss } = bossWarning('cinder', 2);
		assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'craters');
		const [first, second] = boss.move.attack.rings;
		assert.ok(second && Math.abs(second.x - first.x) > (first.radius + SHIP_R) * 2);
		if (dodge) fly(g, 0.3, { ...idle, x: Math.sign(second.x - first.x) });
		fly(g, ATTACK_WARN - 0.35);
		assert.equal(g.lives, 3);
		fly(g, 0.6);
		assert.equal(g.lives, dodge ? 3 : 2);
		fly(g, 0.8);
		assert.equal(boss.move.kind, 'rest');
	}
});

test('Pale Bell pods travel through marked lanes, can be shot, and leave a safe gap', () => {
	for (const defense of ['none', 'gap', 'quarry'] as const) {
		const { g, boss } = bossWarning('haze', 2);
		assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'pods');
		assert.equal(boss.move.attack.pods.length, 4);
		const pod = boss.move.attack.pods[1];
		g.ship.x = defense === 'gap' ? 74 : pod.x;
		fly(g, ATTACK_WARN + 0.1);
		assert.equal(g.lives, 3);
		if (defense === 'quarry') {
			take(g, {}, 'quarry');
			g.bullets.push(bullet(pod.x, pod.y));
			step(g, idle, STEP);
			assert.equal(pod.hp, 0);
			assert.equal(g.bullets.length, 0);
		}
		fly(g, 2);
		assert.equal(g.lives, defense === 'none' ? 2 : 3);
	}
});

test('planet bosses keep their signature in phase one and alternate it with a world attack in phase two', () => {
	const signature = { glass: 'rake', cinder: 'craters', haze: 'pods' } as const;
	const world = { glass: 'sleet', cinder: 'dayside', haze: 'toll' } as const;
	for (const id of PLANET_IDS) {
		for (const [phase, beat, kind] of [[1, 1, signature[id]], [2, 1, world[id]], [2, 2, signature[id]]] as const) {
			const { boss } = bossWarning(id, phase, beat);
			assert.ok(boss.move.kind === 'warning');
			assert.equal(boss.move.attack.kind, kind, `${id} phase ${phase} beat ${beat}`);
		}
	}
});

test('Glass Widow sleet leans with its wind and leaves one lull that fits split hulls', () => {
	// Beats 1 and 3 blow opposite ways; from the centre both put the lull beside the left wall.
	for (const beat of [1, 3]) {
		for (const route of ['lull', 'plumb', 'lane'] as const) {
			const { g, boss } = bossWarning('glass', 2, beat);
			assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'sleet');
			const { lanes, lull, dir } = boss.move.attack;
			assert.ok(!lanes.includes(lull));
			if (route !== 'lane') split(g);
			const lane = lanes.reduce((a, b) => (Math.abs(a - g.ship.x) < Math.abs(b - g.ship.x) ? a : b));
			// 'plumb' reads the lull's position but not its lean, standing low where the lean is widest.
			const target = (g: Game): Vec => {
				if (route === 'lull') return { x: sleetX(lull, dir, ZONE_MID + 20), y: ZONE_MID + 20 };
				if (route === 'plumb') return { x: lull, y: g.ship.y };
				return { x: sleetX(lane, dir, g.ship.y), y: g.ship.y };
			};
			flyToward(g, ATTACK_WARN - 0.05, target);
			assert.equal(g.lives, 3, 'the falling lines are only a tell');
			flyToward(g, SLEET_TIME + 0.1, target);
			assert.equal(g.lives, route === 'lull' ? 3 : 2, `beat ${beat} ${route}`);
			assert.equal(boss.move.kind, 'rest');
		}
	}
});

test('Cinder Maw turns its dayside on the player, and the slowest hulls can cross to night', () => {
	for (const hull of ['heavy', 'twin'] as const) {
		for (const cross of [false, true]) {
			const { g, boss } = bossWarning('cinder', 2, 1);
			assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'dayside');
			const attack = boss.move.attack;
			assert.ok(planetAttackTouches({ kind: 'strike', t: 0, attack }, g.ship), 'the dayside covers where the player stands');
			if (hull === 'twin') split(g);
			else g.frame = shipFrame('heavy');
			const night = attack.edge - attack.side * (SHIP_R + 2 + (hull === 'twin' ? SPLIT_OFFSET : 0));
			const target = (g: Game): Vec => ({ x: cross ? night : g.ship.x, y: g.ship.y });
			flyToward(g, ATTACK_WARN - 0.05, target);
			assert.equal(g.lives, 3);
			flyToward(g, DAYSIDE_TIME + 0.1, target);
			assert.equal(g.lives, cross ? 3 : 2, `${hull} ${cross ? 'crossed' : 'stayed'}`);
			assert.equal(boss.move.kind, 'rest');
		}
	}
});

test('Pale Bell hangs still to toll, and its cloud shades split hulls and blocks fire only while it rings', () => {
	for (const route of ['shade', 'stay'] as const) {
		const { g, boss } = bossWarning('haze', 2, 1);
		assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'toll');
		const { origin, cloud } = boss.move.attack;
		const hang = boss.x;
		assert.equal(origin.x, hang, 'the toll starts where the bell hangs');
		split(g);
		// The shade the telegraph labels: the line from the clapper through the cloud, at mid-zone.
		const shade = { x: origin.x + ((cloud.x - origin.x) * (ZONE_MID - origin.y)) / (cloud.y - origin.y), y: ZONE_MID };
		const target = (g: Game): Vec => (route === 'shade' ? shade : { x: g.ship.x, y: g.ship.y });
		flyToward(g, ATTACK_WARN - 0.05, target);
		assert.equal(g.lives, 3);
		const early = bullet(cloud.x, cloud.y);
		g.bullets.push(early);
		step(g, steer(g, target(g)), STEP);
		assert.ok(g.bullets.includes(early), 'the cloud is only a tell before the toll');
		g.bullets = [];
		flyToward(g, 0.05, target);
		assert.equal(boss.move.kind, 'strike');
		const blocked = [bullet(cloud.x, cloud.y), bullet(cloud.x, cloud.y, 'enemy')];
		g.bullets.push(...blocked);
		step(g, steer(g, target(g)), STEP);
		assert.ok(blocked.every((b) => !g.bullets.includes(b)), 'the ringing cloud stops fire from both sides');
		for (let i = 0; i < 180 && boss.move.kind === 'strike'; i++) {
			assert.equal(boss.x, hang);
			step(g, steer(g, target(g)), STEP);
		}
		assert.equal(boss.move.kind, 'rest');
		assert.equal(g.lives, route === 'shade' ? 3 : 2, route);
		fly(g, 0.5);
		assert.notEqual(boss.x, hang, 'the bell swings again between tolls');
	}
});

test('planet bosses sway as their worlds move and carry their hit area with them', () => {
	const spread = { glass: 0, cinder: 0, haze: 0 };
	for (const id of PLANET_IDS) {
		const { g, boss } = bossFight(id);
		let low = boss.x;
		let high = boss.x;
		// The opening rest is the shortest one; stay inside it.
		for (let i = 0; i < 70; i++) {
			step(g, idle, STEP);
			low = Math.min(low, boss.x);
			high = Math.max(high, boss.x);
		}
		assert.equal(boss.move.kind, 'rest');
		spread[id] = high - low;
		const hp = boss.hp;
		g.bullets.push(bullet(boss.x, boss.y));
		step(g, idle, STEP);
		assert.ok(boss.hp < hp, `${id} takes a hit where it is drawn`);
	}
	assert.ok(spread.glass > 20 && spread.haze > 20, JSON.stringify(spread));
	assert.ok(spread.cinder > 5 && spread.cinder < spread.glass * 0.6, 'the tidally locked Maw only rocks');
});

test('the six refits are available without spending stardust, each has a run cap, and exhausted choices leave the pool', () => {
	const refits: UpgradeId[] = ['breach', 'quarry', 'revenant', 'scrapguard', 'retrojets', 'grounding'];
	let picks = {};
	const g = createGame();
	const seen = new Set<UpgradeId>();
	for (let i = 0; i < 6; i++) for (const id of offer([], {}, () => 0, seen)) seen.add(id);
	for (const id of refits) {
		assert.ok(seen.has(id));
		picks = take(g, picks, id);
		if (id === 'retrojets') picks = take(g, picks, id);
		assert.equal(take(g, picks, id), picks);
		assert.ok(!pool([], picks).includes(id));
	}
	assert.equal(createGame().mods.breach, false);
	assert.equal(g.powers.rapid.level, 0);
});

test('Open wound changes exposed damage only, without bypassing the multi-shot budget', () => {
	const { g, boss } = bossWarning('glass');
	take(g, {}, 'breach');
	let hp = boss.hp;
	g.bullets.push(bullet(boss.x, boss.y));
	step(g, idle, STEP);
	assert.ok(Math.abs(hp - boss.hp - 0.35) < 1e-8);
	fly(g, 2.8);
	assert.equal(boss.move.kind, 'rest');
	hp = boss.hp;
	g.bullets.push(bullet(boss.x, boss.y));
	step(g, idle, STEP);
	assert.equal(hp - boss.hp, 1.25);
	hp = boss.hp;
	const volley = { bossDamageLeft: 1.5 };
	g.bullets.push({ ...bullet(boss.x, boss.y), volley }, { ...bullet(boss.x, boss.y), volley });
	step(g, idle, STEP);
	assert.equal(hp - boss.hp, 1.5);
});

test('Quarry charge splits a large rock with one bolt and consumes that bolt', () => {
	const g = createGame();
	g.stage = { kind: 'wave', wave: 4, formation: 1, diveIn: Infinity };
	g.enemies = [enemy()];
	take(g, {}, 'quarry');
	g.hazards.rocks.push({ id: 55, size: 'large', x: 30, y: 52, hp: 2, vx: 0, vy: 0, spin: 0, flash: 0 });
	g.bullets.push(bullet(30, 52));
	fly(g, 0.06);
	assert.deepEqual(g.hazards.rocks.map((r) => r.size), ['medium', 'medium']);
	assert.equal(g.bullets.length, 0);
	assert.equal(g.score, 40);
});

test('Last light adds half a point to three formation volleys after respawn', () => {
	const g = createGame();
	g.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: Infinity };
	g.enemies = [{ ...enemy(), hp: 20 }];
	take(g, {}, 'revenant');
	g.bullets.push(bullet(g.ship.x, g.ship.y, 'enemy'));
	step(g, idle, STEP);
	assert.equal(g.lives, 2);
	fly(g, 1.85);
	assert.ok(g.events.some((e) => e.kind === 'lastLight'));
	for (let i = 0; i < 4; i++) {
		fly(g, 0.21);
		step(g, { ...idle, fire: true }, STEP);
		const [shot] = g.bullets;
		assert.ok(shot);
		const [foe] = g.enemies;
		Object.assign(shot, { x: foe.x, y: foe.y, vy: 0 });
		step(g, idle, STEP);
	}
	assert.equal(g.enemies[0].hp, 14.5);
});

test('Scrap guard protects once after the tenth kill and expires before the next formation', () => {
	const g = createGame();
	g.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: Infinity };
	take(g, {}, 'scrapguard');
	g.enemies = Array.from({ length: 21 }, (_, i) => enemy(i + 1));
	for (let i = 0; i < 10; i++) g.bullets.push(bullet(65, 65));
	step(g, idle, STEP);
	assert.ok(g.events.some((e) => e.kind === 'scrapReady'));
	g.bullets.push(bullet(g.ship.x, g.ship.y, 'enemy'));
	step(g, idle, STEP);
	assert.equal(g.lives, 3);
	assert.ok(g.events.some((e) => e.kind === 'scrapSpent'));
	for (let i = 0; i < 11; i++) g.bullets.push(bullet(65, 65));
	fly(g, 0.05);
	assert.equal(g.events.filter((e) => e.kind === 'scrapReady').length, 1);
	assert.equal(g.stage.kind, 'banner');
	assert.equal(g.refits.scrapShield, false);
});

test('Retro jets reward downward retreat and compound with vertical trim', () => {
	function displacement(upgrades: UpgradeId[], y: number) {
		const g = createGame();
		let picks = {};
		for (const id of upgrades) picks = take(g, picks, id);
		g.ship.y = (ZONE_TOP + ZONE_BOTTOM) / 2;
		const start = g.ship.y;
		step(g, { ...idle, y }, STEP);
		return Math.abs(g.ship.y - start);
	}
	const base = displacement([], 1);
	assert.ok(Math.abs(displacement(['retrojets', 'retrojets', 'climb'], 1) / base - 1.4 * 1.18) < 1e-8);
	assert.equal(displacement(['retrojets'], -1), displacement([], -1));
});

test('Grounding mesh handles one planetary hit before a normal shield, and rearms on a new descent', () => {
	const g = descent('cinder');
	take(g, {}, 'shield');
	take(g, {}, 'grounding');
	warn(g);
	fly(g, ANOMALY_WARN + 0.2);
	assert.equal(g.shield, 1);
	assert.ok(g.events.some((e) => e.kind === 'planetGuard'));
	assert.equal(g.refits.grounded, false);
	g.atmosphere.nextIn = 0;
	fly(g, 3.2);
	assert.equal(g.lives, 3);
	assert.equal(g.shield, 0);
	g.stage = { kind: 'banner', next: { wave: 5, formation: 1 }, t: 10 };
	step(g, idle, STEP);
	assert.equal(g.refits.grounded, true);
});

test('a planet defeat can name its boss while legacy score checkpoints retain their meaning', () => {
	const template = { initials: 'NEW', score: 1000, at: 2, victory: false, run: 9, reached: checkpoint(5) };
	const entries = parseScores([
		{ ...template, planet: 'haze' }, { ...template, at: 3 },
		{ ...template, at: 4, reached: checkpoint('manta'), planet: 'glass' },
		{ initials: 'OLD', score: 900, at: 1, victory: true, reached: 6 }
	]);
	assert.deepEqual(entries.map(reachLabel), ['pale bell', 'wave 5', 'manta', '★ classic']);
	assert.equal(entries[0].planet, 'haze');
	assert.equal(entries[2].planet, undefined);
});
