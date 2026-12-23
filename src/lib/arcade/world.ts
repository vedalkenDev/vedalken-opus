/**
 * Shared vocabulary of the simulation: the arena, what can exist in it, and the few helpers every
 * rule needs. Nothing here touches the DOM, reads a clock, or calls Math.random, so a run replays
 * exactly from its seed and its inputs.
 */

import type { Course } from './routes.ts';
import type { FoeKind } from './sprites.ts';
import type { Boss } from './bosses.ts';
import type { GoalState } from './goals.ts';
import type { Terrain } from './terrain.ts';
import type { Drill, Entry, StreamPath } from './formations.ts';
import type { CampaignId, Wave } from './campaigns.ts';
import type { ShipId } from './ships.ts';
import type { Mission, Twist } from './missions.ts';
import type { ModuleId } from './modules.ts';

export type { FoeKind };

export const W = 240;
export const H = 320;
export const STEP = 1 / 60;
export const SHIPS_PER_RUN = 3;
/** The highest the ship may fly. Formations live above it. */
export const CEILING = 64;
export const FLOOR = H - 14;

export type Vec = { x: number; y: number };

export type Mode =
	/** Queued off screen until its turn to arrive. */
	| { k: 'wait'; left: number; next: Mode }
	| { k: 'enter'; path: readonly Vec[]; time: number }
	| { k: 'warp'; time: number }
	| { k: 'hold' }
	| { k: 'stream'; path: readonly Vec[]; time: number }
	/** Swoops at the ship, leaves at the bottom and comes back in from the top. */
	| { k: 'dive'; path: readonly Vec[]; time: number }
	/** Marks a lane, waits, then falls down it. */
	| { k: 'charge'; lane: number }
	/** Steers itself and never settles. */
	| { k: 'free'; vx: number; vy: number }
	| { k: 'return'; from: Vec };

export type Foe = {
	elite?: boolean;
	id: number;
	kind: FoeKind;
	x: number;
	y: number;
	hp: number;
	max: number;
	r: number;
	/** Seconds in the current mode. */
	t: number;
	mode: Mode;
	slot: Vec;
	/** The middle of its squad, which the drill turns around. */
	home: Vec;
	drill: Drill;
	/** When its squad set out, so a whole squad drills in step. */
	born: number;
	order: number;
	flash: number;
	/** General-purpose timer owned by the foe's own behaviour. */
	cool: number;
	/** Aegis: seconds the visor stays up. Phantom: 0 solid to 1 gone. Gunner and echo: charge glow. */
	gauge: number;
	/** Snare partner. */
	mate: number;
	/** Hunt target. */
	quarry: boolean;
	/** What falls out when it dies. */
	cargo: 'crate' | 'pod' | null;
	heading: number;
};

export type BoltLook = 'orb' | 'needle' | 'bomb' | 'mine' | 'split' | 'ember';

export type Bolt = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	r: number;
	look: BoltLook;
	t: number;
	/** Seconds until it does something: a bomb bursts, a split shot fans, a mine fades. */
	fuse: number;
	grazed: boolean;
};

export type Shot = {
	power?: 'alt' | 'charged' | 'evolved';
	x: number;
	y: number;
	vx: number;
	vy: number;
	damage: number;
	pierce: number;
	hits: number[];
	look: 'bolt' | 'slug' | 'needle' | 'side' | 'seeker';
	bounce: number;
	t: number;
};

export type Pickup = { kind: 'crate' | 'pod' | 'charge' | 'repair' | 'dust'; x: number; y: number; vx: number; vy: number; t: number; needed: boolean };

/** A promise of danger, drawn before anything there can hurt. */
export type Mark = { shape: 'lane' | 'row' | 'spot'; x: number; y: number; w: number; h: number; t: number; life: number };

export type Ship = {
	id: ShipId;
	x: number;
	y: number;
	vx: number;
	/** -1 to 1, eased, for the picture only. */
	lean: number;
	/** Seconds of safety after a respawn or a special. */
	safe: number;
	/** Seconds until a lost ship is replaced. Zero while flying. */
	gone: number;
	anchor: number;
	shield: number;
	cool: number;
	volley: number;
	/** Secondary fire held, from zero to one. */
	focus?: number;
	altCool?: number;
	charge: number;
	/** Seconds the special has left. */
	special: number;
	dash: Vec;
	/** Where homing and aimed shots look while a Wraith is phased. */
	decoy: Vec | null;
	/** Recent x positions, newest last. Echoes fly on the old ones. */
	trail: number[];
	firing: boolean;
};

export type Mods = {
	speed: number;
	twin: boolean;
	pierce: number;
	shields: number;
	boost: boolean;
	rapid: number;
	spread: number;
	seeker: number;
	magnet: boolean;
	ricochet: boolean;
	arc: boolean;
	wing: number;
	static: boolean;
};

export type Outcome = 'victory' | 'defeat';

export type Stage =
	| { kind: 'route'; t: number; at: number; options: Course[] }
	| { kind: 'brief'; t: number; life: number }
	| { kind: 'play'; t: number }
	| { kind: 'won'; t: number }
	| { kind: 'failed'; t: number; why: string }
	/** The run waits here for a choice. `left` is how many more follow. */
	| { kind: 'offer'; t: number; picks: ModuleId[]; left: number }
	| { kind: 'ended'; t: number; outcome: Outcome };

export type Event =
	| { kind: 'shot' | 'focus' | 'focused' | 'alt' | 'chargedShot' }
	| { kind: 'hit' | 'blocked' | 'graze'; x: number; y: number }
	| { kind: 'kill'; foe: FoeKind; x: number; y: number; r: number }
	| { kind: 'blast'; x: number; y: number; r: number; hue: 'amber' | 'blue' | 'rose' | 'violet' }
	| { kind: 'down'; left: number } | { kind: 'shielded'; left: number }
	| { kind: 'special'; ship: ShipId } | { kind: 'charged' }
	| { kind: 'pickup'; what: Pickup['kind']; x: number; y: number }
	| { kind: 'brief' } | { kind: 'warn'; what: string } | { kind: 'goal'; done: number; of: number }
	| { kind: 'won'; medals: number } | { kind: 'failed'; why: string }
	| { kind: 'phase'; phase: number } | { kind: 'bossDown'; x: number; y: number }
	| { kind: 'ended'; outcome: Outcome };

export type Float = { x: number; y: number; text: string; t: number; warm: boolean };

/** One thing to fly: a wave of a campaign, or the guardian at its end. */
export type Leg = { campaign: CampaignId; wave: number | 'boss'; twists: readonly Twist[] };

export type Tally = { hits: number; kills: number; grazes: number; escaped: number; time: number; missed: number };

export type Game = {
	relics?: ReturnType<typeof import('./relics.ts').awaken>;
	build?: import("./mastery.ts").Circuits;
	course?: Course;
	inVault?: boolean;
	mission: Mission;
	seed: number;
	dice: number;
	t: number;
	legs: readonly Leg[];
	leg: number;
	wave: Wave;
	tier: number;
	stage: Stage;
	ship: Ship;
	lives: number;
	score: number;
	chain: number;
	chainLeft: number;
	assist: boolean;
	mods: Mods;
	foes: Foe[];
	bolts: Bolt[];
	shots: Shot[];
	pickups: Pickup[];
	marks: Mark[];
	floats: Float[];
	/** Sparks thrown from one foe to the next by the arc coil. */
	arcs: { from: Vec; to: Vec; t: number }[];
	terrain: Terrain[];
	goal: GoalState;
	boss: Boss | null;
	/** Squads and streams that have not finished arriving. */
	script: { squads: number; streams: { at: number; left: number; spawned: number }[]; clear: number; strike: number };
	tally: Tally;
	/** Medals per leg flown this run, as bit flags. */
	medals: number[];
	/** Stardust picked up in flight, on top of what the score earns. */
	dust: number;
	/** Modules fitted this run, in order. */
	fitted: ModuleId[];
	/** Modules this pilot may be offered. */
	pool: readonly ModuleId[];
	events: Event[];
	nextId: number;
	/** Seconds of slowed time left after something enormous dies. */
	hush: number;
	shake: number;
};

export function rand(g: { dice: number }): number {
	g.dice = (g.dice + 0x6d2b79f5) | 0;
	let t = Math.imul(g.dice ^ (g.dice >>> 15), 1 | g.dice);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (g: { dice: number }, lo: number, hi: number) => lo + rand(g) * (hi - lo);
export const pick = <T>(g: { dice: number }, list: readonly T[]): T => list[Math.floor(rand(g) * list.length)];
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const ease = (u: number) => u * u * (3 - 2 * u);
export const near = (ax: number, ay: number, bx: number, by: number, r: number) => (ax - bx) ** 2 + (ay - by) ** 2 < r * r;

/** Distance from a point to a segment. */
export function toSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
	const dx = bx - ax;
	const dy = by - ay;
	const u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
	return Math.hypot(px - ax - dx * u, py - ay - dy * u);
}

export const OVERDRIVE_RATE = 1.5;
export function award(g: Game, points: number): number {
	const worth = Math.round(points * (g.mission.kind === 'campaign' && g.mission.overdrive ? OVERDRIVE_RATE : 1));
	g.score += worth;
	return worth;
}

const MAX_BOLTS = 220;
/** The later tapes fire slightly faster. Everything else that makes them harder is in what they ask. */
export const pace = (g: Game) => (0.92 + g.tier * 0.022) * (g.assist ? 0.72 : 1) * (hasTwist(g, 'rush') ? 1.22 : 1);
export const hasTwist = (g: Game, twist: Twist) => g.legs[g.leg]?.twists.includes(twist) ?? false;

const BOLT_R: Record<BoltLook, number> = { orb: 2.6, needle: 2, bomb: 4.5, mine: 4, split: 3.6, ember: 2.6 };

export function fire(g: Game, x: number, y: number, angle: number, speed: number, look: BoltLook = 'orb', fuse = Infinity): Bolt | null {
	if (g.bolts.length >= MAX_BOLTS) return null;
	const v = speed * pace(g);
	const bolt: Bolt = { x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, r: BOLT_R[look], look, t: 0, fuse, grazed: false };
	g.bolts.push(bolt);
	return bolt;
}

/** What an enemy believes it is aiming at. */
export const quarry = (g: Game): Vec => g.ship.decoy ?? g.ship;
export const aim = (g: Game, x: number, y: number) => Math.atan2(quarry(g).y - y, quarry(g).x - x);
export const DOWN = Math.PI / 2;

export function fan(g: Game, x: number, y: number, angle: number, count: number, spread: number, speed: number, look: BoltLook = 'orb') {
	for (let i = 0; i < count; i++) fire(g, x, y, angle + (count === 1 ? 0 : (i / (count - 1) - 0.5) * spread), speed, look);
}

export function ring(g: Game, x: number, y: number, count: number, speed: number, offset = 0, look: BoltLook = 'orb') {
	for (let i = 0; i < count; i++) fire(g, x, y, offset + (i / count) * Math.PI * 2, speed, look);
}

export function mark(g: Game, shape: Mark['shape'], x: number, y: number, w: number, h: number, life: number) {
	g.marks.push({ shape, x, y, w, h, t: 0, life });
}

export function say(g: Game, x: number, y: number, text: string, warm = false) {
	g.floats.push({ x: clamp(x, 20, W - 20), y, text, t: 0, warm });
}

export function charge(g: Game, by: number) {
	if (g.ship.charge >= 1 || g.ship.special > 0) return;
	g.ship.charge = Math.min(1, g.ship.charge + by * (g.mods.boost ? 1.5 : 1));
	if (g.ship.charge >= 1) g.events.push({ kind: 'charged' });
}

export function drop(g: Game, kind: Pickup['kind'], x: number, y: number, needed = false) {
	g.pickups.push({ kind, x: clamp(x, 14, W - 14), y, vx: 0, vy: needed ? 26 : 34, t: 0, needed });
}

export type Squad = {
	/** Rows from the top, divided by slashes. Each letter is a foe; a dot leaves a gap. */
	map: string;
	enter: Entry;
	drill: Drill;
	/** Arrive when this many of the earlier foes are still alive. The first squad ignores it. */
	when?: number;
	top?: number;
	pitch?: readonly [x: number, y: number];
};

export type Stream = {
	foe: FoeKind;
	path: StreamPath;
	count: number;
	gap: number;
	from: number;
	/** Seconds between repeats. Leave out for a train that comes once. */
	every?: number;
	flip?: boolean;
	/** Alternate sides on each repeat. */
	swap?: boolean;
	time?: number;
};
