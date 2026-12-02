import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	activePlanet, BOSS_HP, bossGuard, checkpoint, createGame, isPlanetBoss, SHIP_EDGE, SHIP_R, SHIP_SPEED, STEP, step, streamPause,
	W, ZONE_BOTTOM, ZONE_MID, ZONE_TOP, type Bullet, type Enemy, type Game, type Input, type PlanetBoss, type Vec
} from '../src/lib/arcade/sim.ts';
import {
	ANOMALY_WARN, CRATER_TIME, PLANET_IDS, PLANET_WAVES, POD_LANES, POD_R, RAKE_HALF, SLEET_HALF, SLEET_LEAN, TRACK, attackWarn, daysideFlare,
	rakePass, recovery, sleetVolley, tierOf, tollCloud, type PlanetAttack, type PlanetId, type PlanetWave, type Tier
} from '../src/lib/arcade/planets.ts';
import { SHIPS, SPLIT_OFFSET, shipFrame } from '../src/lib/arcade/ships.ts';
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

function descent(id: PlanetId, wave: PlanetWave = 2): Game {
	let seed = 0;
	let g = createGame(seed);
	while (g.encounters.worlds[wave] !== id) g = createGame(++seed);
	g.stage = { kind: 'banner', next: { wave, formation: 1 }, t: 10 };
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

function bossFight(id: PlanetId, tier: Tier = 0): { g: Game; boss: PlanetBoss } {
	const g = descent(id, PLANET_WAVES[tier]);
	warn(g);
	g.events.length = 0;
	g.enemies = [];
	step(g, idle, STEP);
	assert.deepEqual(g.stage, { kind: 'banner', next: id, t: 0 });
	fly(g, 5.25);
	assert.ok(g.stage.kind === 'boss' && isPlanetBoss(g.stage.boss));
	assert.equal(g.stage.boss.tier, tier);
	assert.equal(g.atmosphere.anomaly, null, 'the descent ends before the boss arrives');
	return { g, boss: g.stage.boss };
}

/** Stick input toward `to`: full deflection while far, easing in over the last step like a careful player. */
function steer(g: Game, to: Vec): Input {
	const reach = SHIP_SPEED * SHIPS[g.frame.id].speed * g.mods.speed * STEP;
	const axis = (d: number) => Math.max(-1, Math.min(1, d / reach));
	return { ...idle, x: axis(to.x - g.ship.x), y: axis(to.y - g.ship.y) };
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

type Hull = 'heavy' | 'twin';
const SIGNATURE = { glass: 'rake', cinder: 'craters', haze: 'pods' } as const;
const WORLD = { glass: 'sleet', cinder: 'dayside', haze: 'toll' } as const;
/** How many attacks each slot's script plays per phase before it loops. */
const SCRIPT_LENGTH: Record<Tier, readonly [number, number]> = { 0: [1, 2], 1: [2, 4], 2: [3, 4] };
/** A pilot who waits for the boss to commit and then takes this long to react. */
const REACT = 0.15;

function hull(g: Game, kind: Hull) {
	if (kind === 'twin') split(g);
	else g.frame = shipFrame('heavy');
}

const spread = (g: Game) => (g.frame.id === 'twin' && g.frame.split ? SPLIT_OFFSET : 0);
const hulls = (g: Game, p: Vec): Vec[] => (spread(g) ? [{ x: p.x - spread(g), y: p.y }, { x: p.x + spread(g), y: p.y }] : [p]);
const clampShip = (g: Game, p: Vec): Vec => ({
	x: Math.max(SHIP_EDGE + spread(g), Math.min(W - SHIP_EDGE - spread(g), p.x)),
	y: Math.max(ZONE_TOP, Math.min(ZONE_BOTTOM, p.y))
});

/**
 * A boss of `id` at run slot `tier` and `phase`, its script at `beat`, with the ship parked at `at` and no
 * upgrades, shield or invulnerability. Returns once the attack is marked.
 */
function marked(id: PlanetId, tier: Tier, phase: 1 | 2, beat: number, kind: Hull, at: Vec): { g: Game; boss: PlanetBoss } {
	const { g, boss } = bossFight(id, tier);
	Object.assign(boss, { phase, beat });
	hull(g, kind);
	assert.ok(g.ship.kind === 'alive');
	Object.assign(g.ship, clampShip(g, at), { invuln: 0 });
	assert.equal(g.shield, 0);
	for (let i = 0; i < 300 && boss.move.kind === 'rest'; i++) step(g, idle, STEP);
	assert.equal(boss.move.kind, 'warning');
	return { g, boss };
}

type Rings = { x: number; y: number; radius: number; at: number }[];

/**
 * Clear ground a pilot can reach without crossing a crater while it erupts, favouring short moves and open space
 * over the walls. `now` is the strike clock, negative during the tell.
 */
function clearOf(g: Game, rings: Rings, now: number): Vec {
	const speed = SHIP_SPEED * SHIPS[g.frame.id].speed * g.mods.speed;
	const clear = (p: Vec, ring: Rings[number], margin: number) =>
		hulls(g, p).every((h) => Math.hypot(h.x - ring.x, h.y - ring.y) > ring.radius + SHIP_R + margin);
	const live = rings.filter((ring) => now < ring.at + CRATER_TIME);
	let best: Vec = g.ship;
	let bestCost = Infinity;
	for (let x = 0; x <= W; x += 6) {
		for (let y = ZONE_TOP; y <= ZONE_BOTTOM; y += 4) {
			const p = clampShip(g, { x, y });
			if (!live.every((ring) => clear(p, ring, 3))) continue;
			const dx = p.x - g.ship.x;
			const dy = p.y - g.ship.y;
			const reach = Math.max(Math.abs(dx), Math.abs(dy)) / speed;
			let path = true;
			// Steering moves both axes at full speed, so the hull runs diagonally until one axis lines up.
			for (let k = 1; k <= 8 && path; k++) {
				const go = (speed * reach * k) / 8;
				const q = { x: g.ship.x + Math.sign(dx) * Math.min(Math.abs(dx), go), y: g.ship.y + Math.sign(dy) * Math.min(Math.abs(dy), go) };
				const at = now + (reach * k) / 8;
				path = live.every((ring) => at < ring.at - 0.05 || at > ring.at + CRATER_TIME || clear(q, ring, 1));
			}
			if (!path) continue;
			const cost = Math.hypot(dx, dy) + 0.6 * Math.hypot(p.x - W / 2, p.y - ZONE_MID);
			if (cost < bestCost) [best, bestCost] = [p, cost];
		}
	}
	return best;
}

/**
 * Where a pilot who knows the attack flies, using only what is drawn: the marked gap, the lull under the Widow,
 * clear ground away from craters, the dusk band or night side, the open lane, and the cloud's shadow.
 */
function answer(g: Game, boss: PlanetBoss): Vec {
	const move = boss.move;
	if (move.kind === 'rest') return g.ship;
	const { attack, t } = move;
	const warning = move.kind === 'warning';
	switch (attack.kind) {
		case 'rake': {
			const pass = rakePass(attack, warning ? 0 : t);
			// Hold the current gap until the column has passed both hulls, then make for the next one.
			const index = warning ? 0 : Math.min(attack.gaps.length - 1, Math.floor(t / (attack.sweep + attack.turn)));
			const behind = pass.live && hulls(g, g.ship).every((h) => (h.x - pass.x) * pass.dir < -(RAKE_HALF + SHIP_R + 1));
			const gap = behind && index + 1 < attack.gaps.length ? attack.gaps[index + 1] : pass.gap;
			return { x: g.ship.x, y: gap };
		}
		case 'sleet': {
			// Anywhere in the lull at mid-zone, where the lean cancels out for both wind directions.
			const room = 52 - (SLEET_HALF + SHIP_R) * Math.hypot(1, SLEET_LEAN) - spread(g) - 2;
			return { x: Math.max(attack.lull - room, Math.min(attack.lull + room, g.ship.x)), y: ZONE_MID };
		}
		case 'craters': {
			return clearOf(g, attack.rings, warning ? t - attackWarn(attack) : t);
		}
		case 'dayside': {
			if (attack.flares.length > 1) return { x: W / 2, y: g.ship.y };
			const { flare } = daysideFlare(attack, 0);
			return { x: flare.edge - flare.side * (SHIP_R + spread(g) + 3), y: g.ship.y };
		}
		case 'pods': {
			// The lowest row that can still reach the hull, and the one behind it.
			const rows = [...new Set(attack.pods.filter((pod) => pod.hp > 0 && pod.y - POD_R - SHIP_R < g.ship.y).map((pod) => pod.y))].sort((a, b) => b - a);
			const open = (y: number) => POD_LANES.find((x) => !attack.pods.some((pod) => pod.hp > 0 && pod.y === y && pod.x === x)) ?? W / 2;
			if (!rows.length) return g.ship;
			const [now, next] = rows;
			const room = 46 - POD_R - SHIP_R - spread(g) - 1;
			const lane = open(now);
			const passing = now + POD_R + SHIP_R > g.ship.y;
			const want = next !== undefined && passing ? open(next) : lane;
			return { x: Math.max(lane - room, Math.min(lane + room, want)), y: ZONE_BOTTOM };
		}
		case 'toll': {
			const cloud = tollCloud(attack, warning ? 0 : t);
			const o = attack.origin;
			return { x: o.x + ((cloud.x - o.x) * (ZONE_MID - o.y)) / (cloud.y - o.y), y: ZONE_MID };
		}
	}
}

/** Plays one marked attack through its strike with `policy`, returning lives lost and how long the strike ran. */
function play(g: Game, boss: PlanetBoss, policy: 'answer' | 'still'): { lost: number; kind: PlanetAttack['kind'] } {
	assert.ok(boss.move.kind === 'warning');
	const kind = boss.move.attack.kind;
	const beat = boss.beat;
	for (let i = 0; i < 900 && boss.move.kind !== 'rest'; i++) {
		// Aimed attacks are only worth answering once they lock; the rest can be read at once.
		const aimed = kind === 'rake' || kind === 'craters' || kind === 'dayside';
		const waiting = boss.move.kind === 'warning' && boss.move.t < (aimed ? TRACK : 0) + REACT;
		const to = policy === 'still' || waiting ? g.ship : clampShip(g, answer(g, boss));
		step(g, steer(g, to), STEP);
	}
	assert.equal(boss.move.kind, 'rest', `${kind} ends`);
	assert.equal(boss.beat, beat + 1);
	assert.ok(!g.events.some((event) => event.kind === 'anomaly'), 'weather cannot add a second attack during the boss');
	return { lost: 3 - g.lives, kind };
}

const STARTS: Vec[] = [
	{ x: 0, y: ZONE_TOP }, { x: W, y: ZONE_BOTTOM }, { x: W / 2, y: ZONE_MID }, { x: 0, y: ZONE_BOTTOM }, { x: W, y: ZONE_TOP }
];

test('planet scripts teach the signature alone first, then remix it by path and timing, never by health', () => {
	const counts = (a: PlanetAttack) => {
		switch (a.kind) {
			case 'rake': return a.gaps.length;
			case 'sleet': return a.dirs.length;
			case 'craters': return a.rings.length + a.chain;
			case 'dayside': return a.flares.length;
			case 'pods': return new Set(a.pods.map((p) => p.y)).size;
			case 'toll': return a.rings;
		}
	};
	for (const id of PLANET_IDS) {
		const load: number[] = [];
		for (const tier of [0, 1, 2] as const) {
			let total = 0;
			for (const phase of [1, 2] as const) {
				for (let beat = 0; beat < SCRIPT_LENGTH[tier][phase - 1]; beat++) {
					const { boss } = marked(id, tier, phase, beat, 'heavy', { x: W / 2, y: ZONE_MID });
					assert.ok(boss.move.kind === 'warning');
					const kind = boss.move.attack.kind;
					if (phase === 1 && beat === 0) assert.equal(kind, SIGNATURE[id], 'every fight opens on the signature');
					if (tier === 0 && phase === 1) assert.equal(counts(boss.move.attack), 1, 'the first slot only teaches');
					assert.ok(kind === SIGNATURE[id] || kind === WORLD[id]);
					if (phase === 1 && tier < 2) assert.equal(kind, SIGNATURE[id], 'the world attack waits for phase two');
					total += counts(boss.move.attack);
					assert.equal(boss.hp, BOSS_HP[id], 'remixes never add health');
				}
			}
			load.push(total);
		}
		assert.ok(load[0] < load[1] && load[1] < load[2], `${id} load ${load}`);
	}
	assert.deepEqual(PLANET_WAVES.map(tierOf), [0, 1, 2]);
	for (const phase of [1, 2] as const) assert.ok(recovery({ tier: 0, phase }) > recovery({ tier: 1, phase }) && recovery({ tier: 1, phase }) > recovery({ tier: 2, phase }));
	assert.ok(recovery({ tier: 2, phase: 2 }) >= 1.7, 'even the last slot leaves a real open window');
});

test('every planet attack runs tell, strike and recovery, and only the recovery takes full damage', () => {
	for (const id of PLANET_IDS) {
		const { g, boss } = marked(id, 1, 2, 0, 'heavy', { x: W / 2, y: ZONE_MID });
		g.ship.invuln = Infinity;
		assert.ok(boss.move.kind === 'warning');
		const warn = attackWarn(boss.move.attack);
		assert.ok(warn >= 1.2 && warn <= 1.7);
		assert.ok(bossGuard(boss) > 0.5, 'shots glance off while it tells');
		let t = 0;
		while (boss.move.kind === 'warning') { step(g, idle, STEP); t += STEP; }
		assert.ok(Math.abs(t - warn) < STEP * 1.5, `${id} tells for ${warn}s`);
		assert.equal(boss.move.kind, 'strike');
		assert.ok(bossGuard(boss) > 0.5);
		for (let i = 0; i < 900 && boss.move.kind === 'strike'; i++) step(g, idle, STEP);
		assert.equal(boss.move.kind, 'rest');
		assert.equal(bossGuard(boss), 0, 'the recovery is the open window');
		assert.ok(g.events.some((event) => event.kind === 'planetOpen'));
		t = 0;
		while (boss.move.kind === 'rest') { step(g, idle, STEP); t += STEP; }
		assert.ok(Math.abs(t - recovery(boss)) < STEP * 1.5, `${id} recovers for ${recovery(boss)}s`);
	}
});

test('aimed marks follow the pilot until the boss commits, then hold where they were', () => {
	const { g, boss } = marked('glass', 0, 1, 0, 'heavy', { x: W / 2, y: ZONE_MID - 6 });
	const gap = () => (boss.move.kind !== 'rest' && boss.move.attack.kind === 'rake' ? boss.move.attack.gaps[0] : NaN);
	assert.ok(gap() > ZONE_MID);
	fly(g, 0.15, { ...idle, y: 1 });
	assert.ok(g.ship.y > ZONE_MID && gap() < ZONE_MID, 'the mark follows real stick movement');
	while (boss.move.kind === 'warning' && boss.move.t < TRACK) step(g, idle, STEP);
	const locked = gap();
	fly(g, 0.25, { ...idle, y: -1 });
	assert.ok(g.ship.y < ZONE_MID);
	assert.equal(gap(), locked, 'once it locks, the pilot can leave the baited lane');

});

test('correct play survives every planet attack at every slot and phase in the slowest hull and the split twin', () => {
	for (const id of PLANET_IDS) {
		for (const tier of [0, 1, 2] as const) {
			for (const phase of [1, 2] as const) {
				// Two loops of the script, so both turning directions and every pod lane get flown.
				for (let beat = 0; beat < SCRIPT_LENGTH[tier][phase - 1] * 2; beat++) {
					for (const kind of ['heavy', 'twin'] as const) {
						for (const at of STARTS) {
							const { g, boss } = marked(id, tier, phase, beat, kind, at);
							const { lost, kind: attack } = play(g, boss, 'answer');
							assert.equal(lost, 0, `${id} slot ${tier} phase ${phase} beat ${beat} ${attack} ${kind} from ${at.x},${at.y}`);
						}
					}
				}
			}
		}
	}
});

test('a pilot who stays put is hit by every planet attack from somewhere', () => {
	for (const id of PLANET_IDS) {
		for (const tier of [0, 1, 2] as const) {
			for (const phase of [1, 2] as const) {
				for (let beat = 0; beat < SCRIPT_LENGTH[tier][phase - 1]; beat++) {
					let hits = 0;
					let kind = '';
					for (const at of STARTS) {
						const { g, boss } = marked(id, tier, phase, beat, 'heavy', at);
						const result = play(g, boss, 'still');
						kind = result.kind;
						if (result.lost) hits++;
					}
					assert.ok(hits >= 3, `${id} slot ${tier} phase ${phase} beat ${beat} ${kind} hit ${hits}/5`);
				}
			}
		}
	}
});

test('Pale Bell hangs still to toll, and its cloud blocks fire from both sides only while it rings', () => {
	const { g, boss } = marked('haze', 0, 2, 1, 'twin', { x: W / 2, y: ZONE_MID });
	assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'toll');
	const attack = boss.move.attack;
	const hang = boss.x;
	assert.equal(attack.origin.x, hang, 'the toll starts where the bell hangs');
	const cloud = tollCloud(attack, 0);
	const early = bullet(cloud.x, cloud.y);
	g.bullets.push(early);
	step(g, steer(g, answer(g, boss)), STEP);
	assert.ok(g.bullets.includes(early), 'the cloud is only a tell before the toll');
	g.bullets = [];
	while (boss.move.kind === 'warning') step(g, steer(g, answer(g, boss)), STEP);
	const ringing = tollCloud(attack, boss.move.t);
	const blocked = [bullet(ringing.x, ringing.y), bullet(ringing.x, ringing.y, 'enemy')];
	g.bullets.push(...blocked);
	step(g, steer(g, answer(g, boss)), STEP);
	assert.ok(blocked.every((b) => !g.bullets.includes(b)), 'the ringing cloud stops fire from both sides');
	for (let i = 0; i < 300 && boss.move.kind === 'strike'; i++) {
		assert.equal(boss.x, hang);
		step(g, steer(g, answer(g, boss)), STEP);
	}
	assert.equal(boss.move.kind, 'rest');
	assert.equal(g.lives, 3);
	fly(g, 0.5);
	assert.notEqual(boss.x, hang, 'the bell swings again between tolls');
});

test('remixed tolls pan the shade and remixed daysides keep a dusk band through every flare', () => {
	const { boss } = marked('haze', 2, 2, 3, 'heavy', { x: W / 2, y: ZONE_MID });
	assert.ok(boss.move.kind === 'warning' && boss.move.attack.kind === 'toll');
	const toll = boss.move.attack;
	assert.equal(toll.rings, 3);
	assert.ok(Math.abs(tollCloud(toll, Infinity).x - tollCloud(toll, 0).x) > 30, 'the cloud drifts across the bell');
	const maw = marked('cinder', 2, 2, 3, 'heavy', { x: W / 2, y: ZONE_MID }).boss;
	assert.ok(maw.move.kind === 'warning' && maw.move.attack.kind === 'dayside');
	const flares = maw.move.attack.flares;
	assert.equal(flares.length, 3);
	assert.ok(flares.every((f) => (f.side === -1 ? f.edge < W / 2 - SPLIT_OFFSET - SHIP_R : f.edge > W / 2 + SPLIT_OFFSET + SHIP_R)));
	assert.deepEqual(flares.map((f) => f.side), [flares[0].side, -flares[0].side, flares[0].side]);
});

test('the Unwritten never lashes while its second-phase stream or volley is firing', () => {
	const g = createGame(1);
	g.stage = { kind: 'banner', next: 'unwritten', t: 0 };
	for (let i = 0; i < 1200 && !(g.stage.kind === 'boss' && g.stage.boss.mood.kind === 'fighting'); i++) step(g, idle, STEP);
	assert.ok(g.stage.kind === 'boss' && g.stage.boss.id === 'unwritten' && g.stage.boss.mood.kind === 'fighting');
	const boss = g.stage.boss;
	boss.phase = 2;
	let lashes = 0;
	for (let i = 0; i < 60 * 40; i++) {
		if (g.ship.kind === 'alive') g.ship.invuln = 1;
		g.enemies = [];
		const seen = new Set(g.bullets);
		const idleBefore = boss.tentacles.map((t) => t.lash.kind === 'idle');
		step(g, idle, STEP);
		const fresh = g.bullets.filter((b) => b.from === 'enemy' && !seen.has(b));
		const lashing = boss.tentacles.some((t) => t.lash.kind !== 'idle');
		assert.ok(!lashing || fresh.length === 0, `bolts fired during a lash at ${boss.clock.toFixed(2)}`);
		if (boss.tentacles.some((t, k) => idleBefore[k] && t.lash.kind === 'telegraph')) {
			lashes++;
			assert.ok(streamPause(boss.clock) > 0, 'a lash starts only in a pause');
		}
	}
	assert.ok(lashes >= 6, `lashed ${lashes} times`);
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
