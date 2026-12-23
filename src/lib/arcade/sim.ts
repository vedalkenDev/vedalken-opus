import { awaken, type Collection } from './relics.ts';
/**
 * The run itself: which leg is being flown, what it sends and when, and how it ends. A fixed step, a
 * seed and the pilot's inputs decide everything, so any run can be flown again exactly.
 */

import { courses, redirect, remix, vaultWave } from './routes.ts';
import { campaign, tierOf, type Wave } from './campaigns.ts';
import { stepBoss, summon } from './bosses.ts';
import { sendSquad, sendStreamer, stepFoes, strike } from './foes.ts';
import { collect, hurtAlly, mastered, reinforces, seedGoal, setGoal, stepGoal, struckAlly, sweep } from './goals.ts';
import { kitFor, legsOf, missionSeed, offerAfter, offersOwed, type Mission } from './missions.ts';
import { MODULES, modsOf, type ModuleId } from './modules.ts';
import { flying, freshShip, returnFire, graze, hitRadius, stepShip, stepShots, struck, type Input } from './pilot.ts';
import type { ShipId } from './ships.ts';
import { blocks, drag, raise, reflect, stepTerrain, type EnvSpec } from './terrain.ts';
import {
	H, SHIPS_PER_RUN, STEP, W, award, charge, clamp, fan, hasTwist, near, rand, ring, say,
	type Game, type Leg, type Squad, type Tally
} from './world.ts';

export type Setup = { relics?: Collection; mission: Mission; ship: ShipId; seed: number; assist?: boolean; pool: readonly ModuleId[]; starter?: readonly ModuleId[]; build?: Game["build"] };

/** One bit for each medal a wave can give. */
export const MEDAL = { clear: 1, untouched: 2, mastery: 4 } as const;
export const medalCount = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

const BRIEF = 2.8;
const WON = 2;
const FAILED = 2;
const MAX_SHIPS = 6;
const RETURN = 2.4;
const GRAZE_R = 11;

export const waveOf = (leg: Leg): Wave => (leg.wave === 'boss' ? campaign(leg.campaign).lair : campaign(leg.campaign).waves[leg.wave]);

const blankTally = (): Tally => ({ hits: 0, kills: 0, grazes: 0, escaped: 0, time: 0, missed: 0 });

export function createGame({ relics, mission, ship, seed, assist = false, pool, build, starter = [] }: Setup): Game {
	const legs = legsOf(mission);
	const fitted = [...kitFor(mission)];
	if (mission.kind !== 'daily') for (const id of starter) {
		if (fitted.filter(m => m === id).length < MODULES[id].limit) fitted.push(id);
	}
	const start = missionSeed(mission) ?? seed;
	const wave = waveOf(legs[0]);
	const g: Game = {
		...(mission.kind !== 'daily' && relics?.slots.length && { relics: awaken(relics) }),
		...(mission.kind !== "daily" && build && { build }),
		mission, seed: start, dice: start | 0, t: 0, legs, leg: 0, wave, tier: 0, stage: { kind: 'brief', t: 0, life: BRIEF }, ship: freshShip(ship),
		lives: SHIPS_PER_RUN + (assist ? 2 : 0), score: 0, chain: 0, chainLeft: 0, assist, mods: modsOf(fitted),
		foes: [], bolts: [], shots: [], pickups: [], marks: [], floats: [], arcs: [], terrain: [],
		goal: undefined!, boss: null, script: { squads: 0, streams: [], clear: 0, strike: 0 }, tally: blankTally(), medals: legs.map(() => 0),
		dust: 0, fitted, pool, events: [], nextId: 1, hush: 0, shake: 0
	};
	g.goal = setGoal(g, wave.goal);
	if (mission.kind === 'deep') planLeg(g, 0);
	else startLeg(g, 0);
	offer(g, offersOwed(mission));
	return g;
}

const TWIST_ENV: readonly [twist: 'blackout' | 'gale', spec: EnvSpec][] = [['blackout', { k: 'dark', sight: 64, lamps: 2 }], ['gale', { k: 'current', force: 30, turn: 4 }]];
const HAUNTING: Squad = { map: 'o.....o', enter: 'warp', drill: 'hover', top: 40 };

function planLeg(g: Game, at: number) {
	if (g.mission.kind === 'deep' && [0, 3, 6].includes(at % 10)) {
		g.stage = { kind: 'route', t: 0, at, options: courses(g, at) };
	} else startLeg(g, at);
}

function fitModule(g: Game, id: ModuleId) {
	if (id === 'reserve') g.lives = Math.min(MAX_SHIPS, g.lives + 1);
	if (g.fitted.filter(m => m === id).length >= MODULES[id].limit) return;
	g.fitted = [...g.fitted, id];
	g.mods = modsOf(g.fitted);
}

export function takeCourse(g: Game, choice: number) {
	if (g.stage.kind !== 'route') return;
	const { at, options } = g.stage;
	const course = options[choice];
	if (!course) return;
	g.course = course;
	g.legs = redirect(g.legs, at, course);
	g.inVault = course.kind === 'vault';
	if (course.kind === 'pact') fitModule(g, course.mod);
	if (course.kind === 'dock') {
		g.lives = Math.min(MAX_SHIPS, g.lives + 1);
		charge(g, .5);
	}
	startLeg(g, at);
}

function startLeg(g: Game, leg: number) {
	const at = g.legs[leg];
	g.leg = leg;
	if (g.relics) {
		g.relics.pools = [];
		g.relics.ghost = 0;
	}
	const wave = waveOf(at);
	g.wave = g.inVault ? vaultWave(g.seed, leg) : g.mission.kind === 'deep' ? remix(wave, g.seed, leg) : wave;
	g.tier = tierOf(at.campaign);
	Object.assign(g, { foes: [], bolts: [], shots: [], pickups: [], marks: [], arcs: [], boss: null, tally: blankTally() });
	g.terrain = raise(g, [...(g.wave.env ?? []), ...TWIST_ENV.flatMap(([twist, spec]) => (hasTwist(g, twist) && !g.wave.env?.some((e) => e.k === spec.k) ? [spec] : []))]);
	g.goal = setGoal(g, g.wave.goal);
	g.script = { squads: 0, streams: (g.wave.streams ?? []).map((s) => ({ at: s.from, left: s.count, spawned: 0 })), clear: 0, strike: g.wave.tempo ?? 0 };
	g.ship.shield = g.mods.shields;
	g.ship.safe = Math.max(g.ship.safe, 0.5);
	g.stage = { kind: 'brief', t: 0, life: BRIEF };
	g.events.push({ kind: 'brief' });
}

function offer(g: Game, left: number): boolean {
	const room = g.pool.filter((id) => g.fitted.filter((f) => f === id).length < MODULES[id].limit);
	if (left <= 0 || !room.length) return false;
	const picks: ModuleId[] = [];
	while (picks.length < 3 && room.length) picks.push(...room.splice(Math.floor(rand(g) * room.length), 1));
	g.stage = { kind: 'offer', t: 0, picks, left: left - 1 };
	return true;
}

/** Fits one of the modules on offer. The run waits until this is called. */
export function choose(g: Game, id: ModuleId) {
	if (g.stage.kind !== 'offer' || !g.stage.picks.includes(id)) return;
	const { left } = g.stage;
	fitModule(g, id);
	if (!offer(g, left)) planLeg(g, g.tally.time > 0 ? g.leg + 1 : g.leg);
}

/** Calls in squads as the last one thins out, and runs the trains on their timetables. */
function stepScript(g: Game) {
	const { script, wave } = g;
	const squads = wave.squads ?? [];
	const cargo = wave.goal.k === 'salvage' && wave.goal.from === 'cargo';
	const alive = g.foes.filter((f) => f.kind !== 'node' && f.kind !== 'courier' && f.mode.k !== 'stream').length;
	script.clear += STEP;
	if (script.squads < squads.length) {
		const next = squads[script.squads];
		if (script.squads === 0 || (script.clear > 1.6 && alive <= (next.when ?? 2))) {
			sendSquad(g, next, cargo);
			script.squads += 1;
			script.clear = 0;
		}
	} else if (squads.length && reinforces(wave.goal) && alive <= 1) {
		if (script.clear > RETURN) script.squads = 0;
	} else script.clear = 0;

	(wave.streams ?? []).forEach((s, i) => {
		const run = script.streams[i];
		if (run.left <= 0 || (run.at -= STEP) > 0) return;
		sendStreamer(g, s, s.count - run.left, Math.floor(run.spawned / s.count), cargo);
		run.left -= 1;
		run.spawned += 1;
		run.at = s.gap;
		if (run.left > 0 || s.every === undefined) return;
		run.left = s.count;
		run.at = Math.max(0.6, s.every - (s.count - 1) * s.gap);
	});

	if (!wave.tempo || (script.strike -= STEP) > 0) return;
	script.strike = wave.tempo * clamp(0.45 + alive / 14, 0.5, 1.1) * (g.assist ? 1.5 : 1);
	strike(g);
}

function stepBolts(g: Game) {
	const { ship } = g;
	const r = hitRadius(g);
	const flown = g.bolts;
	g.bolts = [];
	const kept = flown.filter((b) => {
		b.t += STEP;
		const tug = drag(g, b.x, b.y);
		b.vx += tug.x * STEP * 0.9;
		b.vy += tug.y * STEP * 0.5;
		const slow = g.mods.static && flying(g) && near(b.x, b.y, ship.x, ship.y, 34) ? 0.55 : 1;
		b.x += b.vx * STEP * slow;
		b.y += b.vy * STEP * slow;
		reflect(g, b);
		if ((b.fuse -= STEP) <= 0) {
			if (b.look === 'bomb') { ring(g, b.x, b.y, 8, 64, b.t); g.events.push({ kind: 'blast', x: b.x, y: b.y, r: 12, hue: 'amber' }); }
			if (b.look === 'split') fan(g, b.x, b.y, Math.atan2(b.vy, b.vx), 5, 1.2, 80);
			return false;
		}
		if (b.x < -12 || b.x > W + 12 || b.y < -16 || b.y > H + 12 || blocks(g, b.x, b.y, 0)) return false;
		const ally = struckAlly(g, b.x, b.y, b.r - 1);
		if (ally) { hurtAlly(g, ally); g.events.push({ kind: 'blocked', x: b.x, y: b.y }); return false; }
		if (!flying(g) || ship.safe > 0 || g.stage.kind !== 'play') return true;
		const relics = g.relics;
		if (relics?.ghost) return true;
		if (ship.anchor >= 1 && near(b.x, b.y, ship.x, ship.y, b.r + r - .6)) {
			returnFire(g);
			return false;
		}
		if (relics?.charges && near(b.x, b.y, ship.x, ship.y, b.r + r - .6)) {
			relics.charges--;
			relics.ghost = relics.duration;
			g.events.push({ kind: 'blast', x: ship.x, y: ship.y, r: 16, hue: 'violet' });
			return false;
		}
		if (near(b.x, b.y, ship.x, ship.y, b.r + r - 0.6)) { struck(g); return false; }
		if (!b.grazed && near(b.x, b.y, ship.x, ship.y, b.r + GRAZE_R)) { b.grazed = true; graze(g, b.x, b.y); }
		return true;
	});
	// Being struck clears the air around the ship, and the bolts in `kept` have to honour that too.
	g.bolts = [...(ship.gone > 1.38 || (ship.safe > 1.48 && ship.safe <= 1.5) ? kept.filter((b) => !near(b.x, b.y, ship.x, ship.y, ship.gone > 0 ? 110 : 46)) : kept), ...g.bolts];
}

function stepPickups(g: Game) {
	const { ship } = g;
	g.pickups = g.pickups.filter((p) => {
		p.t += STEP;
		const tug = drag(g, p.x, p.y);
		const d = Math.hypot(ship.x - p.x, ship.y - p.y) || 1;
		if (g.mods.magnet && flying(g) && d < 92) {
			p.x += ((ship.x - p.x) / d) * 150 * STEP;
			p.y += ((ship.y - p.y) / d) * 150 * STEP;
		}
		p.x = clamp(p.x + (p.vx + tug.x * 0.5) * STEP, 10, W - 10);
		p.y += (p.vy + tug.y * 0.5) * STEP;
		if (p.y > H + 12) { if (p.needed) g.tally.missed += 1; return false; }
		if (!flying(g) || d > 15) return true;
		g.events.push({ kind: 'pickup', what: p.kind, x: p.x, y: p.y });
		if (p.kind === 'charge') charge(g, 0.34);
		else if (p.kind === 'repair') ship.shield = Math.min(Math.max(1, g.mods.shields), ship.shield + 1);
		else if (p.kind === 'dust') { g.dust += 3; say(g, p.x, p.y - 8, '+3'); }
		else { award(g, 200); collect(g); }
		return false;
	});
}

function settle(g: Game) {
	const result = stepGoal(g);
	if (!result || g.stage.kind !== 'play') return;
	if (result === 'won') {
		const medals = MEDAL.clear | (g.tally.hits ? 0 : MEDAL.untouched) | (mastered(g) ? MEDAL.mastery : 0);
		if (g.inVault) g.dust += 35;
		else g.medals[g.leg] = medals;
		if (g.course?.kind === 'cache' || g.course?.kind === 'vault') fitModule(g, g.course.mod);
		if (g.course?.kind === 'pact') g.dust += 25;
		g.course = undefined;
		award(g, 500 + medalCount(medals) * 250);
		if (g.legs[g.leg].wave === 'boss') g.lives = Math.min(MAX_SHIPS, g.lives + 1);
		sweep(g);
		g.stage = { kind: 'won', t: 0 };
		g.events.push({ kind: 'won', medals });
		return;
	}
	g.lives -= 1;
	g.chain = 0;
	g.stage = { kind: 'failed', t: 0, why: result.lost };
	g.events.push({ kind: 'failed', why: result.lost });
}

function finish(g: Game, outcome: 'victory' | 'defeat') {
	g.stage = { kind: 'ended', t: 0, outcome };
	g.events.push({ kind: 'ended', outcome });
}

const fade = <T extends { t: number }>(list: T[], life: (it: T) => number) => {
	for (const it of list) it.t += STEP;
	return list.filter((it) => it.t < life(it));
};

/** Moves everything one sixtieth of a second. */
export function stepGame(g: Game, input: Input) {
	const { stage } = g;
	stage.t += STEP;
	if (stage.kind === 'offer' || stage.kind === 'route' || stage.kind === 'ended') return;
	// Time runs at a third of its speed for a moment after a guardian falls.
	if (g.hush > 0) { g.hush -= STEP; if (Math.round(g.hush / STEP) % 3) return; }
	g.t += STEP;
	g.shake = Math.max(0, g.shake - STEP);
	g.floats = fade(g.floats, () => 0.9);
	g.marks = fade(g.marks, (m) => m.life);
	g.arcs = fade(g.arcs, () => 0.16);
	for (const f of g.floats) f.y -= 16 * STEP;

	stepTerrain(g);
	stepShip(g, input);
	stepShots(g);
	stepFoes(g);
	stepBolts(g);
	stepPickups(g);

	if (g.stage.kind === 'play') {
		g.tally.time += STEP;
		if (g.chain > 0 && (g.chainLeft -= STEP) <= 0) { g.chain = Math.max(0, Math.floor(g.chain / 6) * 6 - 6); g.chainLeft = 2.2; }
		stepScript(g);
		stepBoss(g);
		settle(g);
	} else if (stage.kind === 'brief' && stage.t >= stage.life) {
		g.stage = { kind: 'play', t: 0 };
		seedGoal(g, g.wave.goal);
		const at = g.legs[g.leg];
		if (at.wave === 'boss') g.boss = summon(g, campaign(at.campaign).boss);
		else if (hasTwist(g, 'haunted')) sendSquad(g, HAUNTING);
	} else if (stage.kind === 'won' && stage.t >= WON) {
		if (g.inVault) {
			g.inVault = false;
			startLeg(g, g.leg);
		} else if (g.leg + 1 >= g.legs.length) finish(g, 'victory');
		else if (!offerAfter(g.mission, g.leg) || !offer(g, 1)) planLeg(g, g.leg + 1);
	} else if (stage.kind === 'failed' && stage.t >= FAILED) {
		if (g.lives <= 0) finish(g, 'defeat');
		else startLeg(g, g.leg);
	}
}
