/** What a wave asks for. A wave ends when its goal says so, not when the sky happens to be empty. */

import { STREAMS, along, type StreamPath } from './formations.ts';
import { hardness, hatch } from './foes.ts';
import { DOWN, H, STEP, W, aim, between, charge, clamp, drop, fan, near, rand, ring, say, type Foe, type Game, type Vec } from './world.ts';

type Spot = readonly [x: number, y: number];

export type GoalSpec =
	| { k: 'clear' }
	| { k: 'survive'; time: number; unarmed?: boolean }
	| { k: 'escort'; course: 'climb' | 'weave' | 'cross' | 'tow'; time: number; hull: number }
	| { k: 'defend'; stations: number; hull: number }
	| { k: 'uplink'; zones: readonly Spot[]; hold: number; r?: number; roam?: number }
	| { k: 'salvage'; need: number; limit: number; from: 'drift' | 'cargo' | 'pods' }
	| { k: 'hunt'; couriers: number; limit: number; routes: readonly StreamPath[] }
	| { k: 'sequence'; nodes: readonly Spot[]; spin?: number; limit: number }
	| { k: 'gates'; xs: readonly number[]; gap: number; speed: number; width: number; misses: number }
	| { k: 'siege'; gens: readonly Spot[]; core: number }
	| { k: 'boss' };

export type GoalKind = GoalSpec['k'];

export type Ally = { kind: 'freighter' | 'station'; x: number; y: number; w: number; h: number; hull: number; max: number; flash: number };
export type Gate = { x: number; y: number; n: number; result: 'open' | 'passed' | 'missed' };
export type Zone = { home: Vec; x: number; y: number; r: number; fill: number };
export type Core = { x: number; y: number; r: number; hp: number; max: number; t: number; flash: number; spin: number };

export type GoalState = {
	done: number;
	of: number;
	/** Seconds left on goals that have a limit, and Infinity on those that do not. */
	left: number;
	missed: number;
	allies: Ally[];
	zones: Zone[];
	gates: Gate[];
	core: Core | null;
	/** Seconds until the goal sends its next crate, pod or gate, and how many it has sent. */
	wait: number;
	sent: number;
	t: number;
};

const COURSES: Record<Extract<GoalSpec, { k: 'escort' }>['course'], readonly Vec[]> = {
	climb: [{ x: 120, y: 356 }, { x: 112, y: 250 }, { x: 132, y: 190 }, { x: 110, y: 110 }, { x: 120, y: -40 }],
	weave: [{ x: 60, y: 356 }, { x: 60, y: 262 }, { x: 180, y: 222 }, { x: 60, y: 172 }, { x: 176, y: 118 }, { x: 120, y: -40 }],
	cross: [{ x: -30, y: 250 }, { x: 60, y: 214 }, { x: 120, y: 244 }, { x: 180, y: 208 }, { x: 270, y: 236 }],
	tow: [{ x: 120, y: 356 }, { x: 120, y: 236 }, { x: 84, y: 226 }, { x: 156, y: 226 }, { x: 88, y: 222 }, { x: 150, y: 222 }, { x: 120, y: 196 }, { x: 120, y: -40 }]
};

const blankGoal = (of: number, left = Infinity): GoalState => ({ done: 0, of, left, missed: 0, allies: [], zones: [], gates: [], core: null, wait: 1.2, sent: 0, t: 0 });

export function setGoal(g: Game, spec: GoalSpec): GoalState {
	switch (spec.k) {
		case 'clear': case 'boss': return blankGoal(1);
		case 'survive': return blankGoal(spec.time, spec.time);
		case 'escort': {
			const at = COURSES[spec.course][0];
			const hull = spec.hull * (g.assist ? 1.5 : 1);
			return { ...blankGoal(1), allies: [{ kind: 'freighter', x: at.x, y: at.y, w: 26, h: 52, hull, max: hull, flash: 0 }] };
		}
		case 'defend': {
			const hull = spec.hull * (g.assist ? 1.5 : 1);
			return {
				...blankGoal(spec.stations),
				allies: Array.from({ length: spec.stations }, (_, i) => ({ kind: 'station', x: (W / spec.stations) * (i + 0.5), y: H - 13, w: 28, h: 15, hull, max: hull, flash: 0 }))
			};
		}
		case 'uplink': return { ...blankGoal(spec.zones.length), zones: spec.zones.map(([x, y]) => ({ home: { x, y }, x, y, r: spec.r ?? 26, fill: 0 })) };
		case 'salvage': return blankGoal(spec.need, spec.limit);
		case 'hunt': return blankGoal(spec.couriers, spec.limit);
		case 'sequence': return blankGoal(spec.nodes.length, spec.limit);
		case 'gates': return blankGoal(spec.xs.length - spec.misses);
		case 'siege': return { ...blankGoal(spec.gens.length + 1), core: { x: W / 2, y: 58, r: 17, hp: spec.core * hardness(g), max: spec.core * hardness(g), t: 0, flash: 0, spin: 0 } };
	}
}

/** Foes a goal brings with it: couriers to run down, nodes to light, generators to break. */
export function seedGoal(g: Game, spec: GoalSpec) {
	if (spec.k === 'sequence') {
		spec.nodes.forEach(([x, y], order) => hatch(g, 'node', { x, y }, { k: 'warp', time: 1 + order * 0.08 }, { order, slot: { x, y }, home: { x: W / 2, y: 120 }, drill: spec.spin ? 'carousel' : 'hover' }));
	}
	if (spec.k === 'siege') {
		spec.gens.forEach(([x, y], order) => hatch(g, 'node', { x, y }, { k: 'warp', time: 1 }, { order, slot: { x, y }, home: { x, y }, hp: 14 * hardness(g), max: 14 * hardness(g) }));
	}
}

const sendCourier = (g: Game, route: StreamPath, flip: boolean, from?: Foe) => {
	const path = STREAMS[route](0).map((p) => (flip ? { x: W - p.x, y: p.y } : p));
	if (from) { from.mode = { k: 'stream', path, time: 7 }; from.t = 0; return; }
	hatch(g, 'courier', path[0], { k: 'stream', path, time: 7 }, { quarry: true });
};

export const unarmed = (g: Game) => g.wave.goal.k === 'survive' && Boolean(g.wave.goal.unarmed);

/** Goals that run on a clock or a count keep calling the wave's squads back until they are met. */
export const reinforces = (spec: GoalSpec) => spec.k !== 'clear' && spec.k !== 'defend' && spec.k !== 'boss';

export function hurtAlly(g: Game, ally: Ally, by = 1) {
	if (ally.hull <= 0) return;
	ally.hull -= by;
	ally.flash = 0.12;
	if (ally.hull > 0) return;
	g.goal.missed += 1;
	g.events.push({ kind: 'blast', x: ally.x, y: ally.y, r: ally.w, hue: 'amber' });
}

export const struckAlly = (g: Game, x: number, y: number, r: number): Ally | undefined =>
	g.goal.allies.find((a) => a.hull > 0 && Math.abs(x - a.x) < a.w / 2 + r && Math.abs(y - a.y) < a.h / 2 + r);

const step = (g: Game, of = g.goal.of) => g.events.push({ kind: 'goal', done: g.goal.done, of });

/** Moves the goal along. Returns the reason when it has been lost. */
export function stepGoal(g: Game): 'won' | { lost: string } | null {
	const goal = g.goal;
	const spec = g.wave.goal;
	goal.t += STEP;
	goal.wait -= STEP;
	if (goal.left !== Infinity) goal.left = Math.max(0, goal.left - STEP);
	for (const a of goal.allies) a.flash = Math.max(0, a.flash - STEP);
	for (const f of g.foes) {
		if (f.kind !== 'raider' && f.mode.k !== 'dive') continue;
		const ally = struckAlly(g, f.x, f.y, f.r - 3);
		if (ally) { hurtAlly(g, ally, 2); f.hp = 0; g.events.push({ kind: 'blast', x: f.x, y: f.y, r: 10, hue: 'amber' }); }
	}
	g.foes = g.foes.filter((f) => f.hp > 0);
	const empty = g.foes.length === 0 && scriptDone(g);

	switch (spec.k) {
		case 'clear': return empty ? 'won' : null;
		case 'boss': return g.boss === null && goal.t > 1 ? 'won' : null;
		case 'survive': goal.done = Math.floor(spec.time - goal.left); return goal.left <= 0 ? 'won' : null;
		case 'defend': {
			goal.done = goal.allies.filter((a) => a.hull > 0).length;
			return goal.done === 0 ? { lost: 'Every station is gone' } : empty ? 'won' : null;
		}
		case 'escort': {
			const ship = goal.allies[0];
			if (ship.hull <= 0) return { lost: 'The freighter is gone' };
			const p = along(COURSES[spec.course], goal.t / spec.time);
			ship.x = p.x; ship.y = p.y;
			return goal.t >= spec.time ? 'won' : null;
		}
		case 'uplink': {
			const zone = goal.zones[goal.done];
			if (spec.roam) { zone.x = clamp(zone.home.x + Math.sin(goal.t * 0.7) * spec.roam, zone.r, W - zone.r); zone.y = zone.home.y + Math.sin(goal.t * 1.1) * spec.roam * 0.3; }
			if (g.ship.gone <= 0 && near(g.ship.x, g.ship.y, zone.x, zone.y, zone.r)) zone.fill = Math.min(1, zone.fill + STEP / spec.hold);
			if (zone.fill < 1) return null;
			goal.done += 1;
			step(g);
			return goal.done >= goal.of ? 'won' : null;
		}
		case 'salvage': {
			if (goal.done >= goal.of) return 'won';
			if (goal.left <= 0) return { lost: 'Out of time' };
			if (spec.from === 'cargo' || goal.wait > 0) return null;
			goal.wait = clamp((spec.limit * 0.62) / spec.need, 1.6, 5);
			drop(g, spec.from === 'pods' ? 'pod' : 'crate', between(g, 26, W - 26), -10, true);
			goal.sent += 1;
			return null;
		}
		case 'hunt': {
			const running = g.foes.filter((f) => f.kind === 'courier');
			const caught = goal.sent - running.length;
			if (caught > goal.done) { goal.done = caught; goal.wait = 1; step(g); }
			if (goal.done >= goal.of) return 'won';
			if (goal.left <= 0) return { lost: 'The courier got away' };
			for (const f of running) {
				if (f.mode.k === 'stream' && f.t > f.mode.time - STEP * 2) sendCourier(g, spec.routes[Math.floor(rand(g) * spec.routes.length)], rand(g) < 0.5, f);
			}
			if (!running.length && goal.wait <= 0) { sendCourier(g, spec.routes[goal.sent % spec.routes.length], goal.sent % 2 === 1); goal.sent += 1; }
			return null;
		}
		case 'sequence': {
			const left = g.foes.filter((f) => f.kind === 'node').length;
			if (goal.of - left > goal.done) { goal.done = goal.of - left; step(g); }
			return goal.done >= goal.of ? 'won' : goal.left <= 0 ? { lost: 'The lock reset' } : null;
		}
		case 'gates': {
			if (goal.wait <= 0 && goal.sent < spec.xs.length) {
				goal.gates.push({ x: spec.xs[goal.sent], y: -12, n: goal.sent + 1, result: 'open' });
				goal.sent += 1;
				goal.wait = spec.gap;
			}
			for (const gate of goal.gates) {
				gate.y += spec.speed * STEP;
				if (gate.result !== 'open' || gate.y < g.ship.y) continue;
				gate.result = g.ship.gone <= 0 && Math.abs(g.ship.x - gate.x) < spec.width / 2 ? 'passed' : 'missed';
				if (gate.result === 'passed') { goal.done += 1; charge(g, 0.08); step(g); say(g, gate.x, gate.y - 12, `${goal.done}/${goal.of}`); }
				else { goal.missed += 1; say(g, gate.x, gate.y - 12, 'MISSED', true); }
			}
			goal.gates = goal.gates.filter((gate) => gate.y < H + 16);
			if (goal.missed > spec.misses) return { lost: 'Too many gates missed' };
			return goal.sent >= spec.xs.length && goal.gates.every((gate) => gate.result !== 'open') ? 'won' : null;
		}
		case 'siege': {
			const core = goal.core;
			if (!core) return 'won';
			const gens = g.foes.filter((f) => f.kind === 'node').length;
			if (spec.gens.length - gens > goal.done) { goal.done = spec.gens.length - gens; step(g); }
			core.t += STEP;
			core.flash = Math.max(0, core.flash - STEP);
			if (goal.t < 2.4) return null;
			if (core.t > (gens ? 2.6 : 1.5)) {
				core.t = 0;
				core.spin += 0.37;
				if (gens) ring(g, core.x, core.y, 9, 58, core.spin);
				else fan(g, core.x, core.y + 8, core.spin % 0.74 > 0.36 ? aim(g, core.x, core.y) : DOWN, 7, 1.9, 78);
			}
			if (core.hp > 0) return null;
			goal.core = null;
			goal.done = goal.of;
			g.events.push({ kind: 'blast', x: core.x, y: core.y, r: 34, hue: 'blue' });
			g.shake = 0.5;
			return 'won';
		}
	}
}

export const coreOpen = (g: Game) => g.goal.core !== null && !g.foes.some((f) => f.kind === 'node');

/** Nothing left to arrive: every squad has been called and every one-off train has run. */
export const scriptDone = (g: Game) =>
	g.script.squads >= (g.wave.squads?.length ?? 0) && (g.wave.streams ?? []).every((s, i) => s.every !== undefined || g.script.streams[i].left <= 0);

/** A needed crate or pod reached the ship. */
export function collect(g: Game) {
	if (g.wave.goal.k !== 'salvage' || g.goal.done >= g.goal.of) return;
	g.goal.done += 1;
	step(g);
}

/** Ends whatever is still flying when a goal is met, so a won wave reads as won. */
export function sweep(g: Game) {
	for (const f of g.foes) g.events.push({ kind: 'blast', x: f.x, y: f.y, r: f.r, hue: 'blue' });
	g.foes = [];
	g.bolts = [];
	g.marks = [];
	g.terrain = g.terrain.filter((t) => t.k !== 'storm' && t.k !== 'vent' && t.k !== 'void' && t.k !== 'press' && t.k !== 'wall' && t.k !== 'pod' && t.k !== 'spores');
}

export const GOAL_NAMES: Record<GoalKind, string> = {
	clear: 'Clear', survive: 'Hold out', escort: 'Escort', defend: 'Defend', uplink: 'Uplink', salvage: 'Salvage',
	hunt: 'Pursuit', sequence: 'Sequence', gates: 'Slalom', siege: 'Siege', boss: 'Guardian'
};

/** The order a pilot is given, in one line. */
export function order(spec: GoalSpec): string {
	switch (spec.k) {
		case 'clear': return 'Destroy every ship';
		case 'survive': return spec.unarmed ? `Guns offline. Last ${spec.time} seconds` : `Last ${spec.time} seconds`;
		case 'escort': return 'Keep the freighter flying';
		case 'defend': return `Protect the ${spec.stations} stations`;
		case 'uplink': return `Hold ${spec.zones.length} uplink rings`;
		case 'salvage': return spec.from === 'pods' ? `Rescue ${spec.need} pods` : spec.from === 'cargo' ? `Take ${spec.need} crates from their holds` : `Collect ${spec.need} crates`;
		case 'hunt': return spec.couriers === 1 ? 'Catch the courier' : `Catch ${spec.couriers} couriers`;
		case 'sequence': return `Break ${spec.nodes.length} nodes in order`;
		case 'gates': return `Fly through ${spec.xs.length - spec.misses} of ${spec.xs.length} gates`;
		case 'siege': return `Break ${spec.gens.length} generators, then the core`;
		case 'boss': return 'Defeat the guardian';
	}
}

/** The third medal asks for a different kind of care on each kind of wave. */
export function mastery(spec: GoalSpec, par: number): string {
	switch (spec.k) {
		case 'survive': return 'Graze 12 shots';
		case 'escort': return 'Keep 70% of its hull';
		case 'defend': return 'Lose no station';
		case 'gates': return 'Miss no gate';
		default: return `Finish in ${par} seconds`;
	}
}

export function mastered(g: Game): boolean {
	switch (g.wave.goal.k) {
		case 'survive': return g.tally.grazes >= 12;
		case 'escort': return g.goal.allies[0].hull >= g.goal.allies[0].max * 0.7;
		case 'defend': case 'gates': return g.goal.missed === 0;
		default: return g.tally.time <= g.wave.par;
	}
}

