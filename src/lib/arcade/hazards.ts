/**
 * Sector hazards: open space for waves 1 to 3, the asteroid belt for 4 to 6, the comet wake for 7
 * to 9, and a lighter dose of the current sector while a boss fights.
 *
 * Plain data and a fixed-step update on a seeded stream of its own, so hazards never shift the
 * enemy stream. This module owns spawning, motion, fairness and the shape of every hazard; sim.ts
 * owns what they do to the ship and to shots.
 *
 * Fairness is built into spawning rather than checked afterwards:
 * - Belt rocks fall straight down at one pace per plan, so a volley keeps its spacing. A volley is
 *   only placed if it leaves a reachable gap of SAFE_GAP, and volleys never share a row.
 * - A comet is only launched if the free stretch the ship is in still holds a lane SAFE_GAP wide
 *   that the ship can reach well inside the warning.
 *
 * sim.ts imports this module and this module imports sim.ts, so nothing here reads a sim.ts value
 * at module load: geometry from sim.ts is only read inside functions.
 */
import { W, H, SHIP_EDGE, ZONE_TOP, ZONE_BOTTOM, type Vec } from './sim.ts';
import type { RoundModifier } from './rounds.ts';

export type Sector = 'open' | 'belt' | 'wake';
export type Hazardous = Exclude<Sector, 'open'>;
export type RockSize = 'large' | 'medium' | 'small';

export type Rock = { id: number; size: RockSize; x: number; y: number; vx: number; vy: number; hp: number; flash: number; spin: number };

/** A comet falls along a straight line from (x0, above the top) to (x1, below the bottom). `t` counts from its first warning. */
export type Comet = { id: number; x0: number; x1: number; t: number };

export type Hazards = {
	seed: number;
	/** The last wave flown. A boss fight takes the lighter version of its sector. */
	wave: number;
	rocks: Rock[];
	comets: Comet[];
	spawnIn: number;
	nextId: number;
};

export type BeltPlan = {
	sector: 'belt';
	/** Seconds between volleys, before a ±20% seeded jitter. */
	every: number;
	volley: readonly [number, number];
	/** Chance that a rock in a volley is large rather than medium. */
	large: number;
	/** Chance the first rock is aimed at the ship's lane. */
	aim?: number;
	/** Fall speed of every primary rock under this plan. */
	fall: number;
	/** Most rocks alive at once, fragments included, before a new volley may spawn. */
	cap: number;
};

export type WakePlan = {
	sector: 'wake';
	every: number;
	/** Most comets warning or burning at once. */
	cap: number;
	/** Chance that a comet is aimed at the ship's lane rather than a random one. */
	aim: number;
};

export type HazardPlan = BeltPlan | WakePlan;

export const SAFE_GAP = 40;
/** Hard ceiling on rocks, fragments included. A split past it drops the extra fragments. */
export const ROCK_LIMIT = 14;
export const ROCK_R: Record<RockSize, number> = { large: 10, medium: 6.5, small: 4.5 };
const ROCK_HP: Record<RockSize, number> = { large: 2, medium: 1, small: 1 };
export const ROCK_POINTS: Record<RockSize, number> = { large: 40, medium: 25, small: 10 };
const SPLIT: Record<RockSize, RockSize | null> = { large: 'medium', medium: 'small', small: null };
/** Tumble rate in frames per second. Small rocks spin faster. */
const SPIN: Record<RockSize, number> = { large: 0.9, medium: 1.3, small: 1.9 };
/** Rock outlines are irregular, so the ship's touch circle is a little inside the drawing. */
const ROCK_TOUCH = 0.85;

/** Seconds a comet's path is marked before it falls. */
export const COMET_WARN = 1;
export const COMET_SPEED = 250;
/** Half the width of the burning wake. */
export const WAKE_R = 5;
/** Seconds a row of wake burns after the head passes, then the seconds it smoulders harmlessly. */
export const WAKE_BURN = 0.85;
export const WAKE_FADE = 0.45;
/** How far the ship may need to travel to reach a safe lane; well under its 118 px/s for COMET_WARN. */
export const REACH = 80;
/** Room the ship's centre keeps from a wake edge: its touch radius plus a margin. */
export const CLEARANCE = 9;
/** Comets lean at most this far across their whole fall. */
const LEAN = 36;
const TOP = -14;
const RETRY = 0.3;
const FIRST = 2;

export const SECTOR_NAME: Record<Hazardous, string> = { belt: 'the asteroid belt', wake: 'the comet wake' };
export const SECTOR_LORE: Record<Hazardous, readonly string[]> = {
	belt: ['arrows mark incoming rocks', 'shoot or dash through them'],
	wake: ['marked lanes fall', 'trails burn, then fade']
};

const BELT: readonly BeltPlan[] = [
	{ sector: 'belt', every: 2.25, volley: [2, 2], large: 0.4, aim: 0.35, fall: 43, cap: 8 },
	{ sector: 'belt', every: 1.95, volley: [2, 3], large: 0.55, aim: 0.45, fall: 49, cap: 10 },
	{ sector: 'belt', every: 1.7, volley: [3, 4], large: 0.65, aim: 0.6, fall: 55, cap: 12 }
];

const WAKE: readonly WakePlan[] = [
	{ sector: 'wake', every: 2.8, cap: 1, aim: 0.4 },
	{ sector: 'wake', every: 2.3, cap: 2, aim: 0.5 },
	{ sector: 'wake', every: 1.9, cap: 2, aim: 0.6 }
];

const DEBRIS: readonly BeltPlan[] = BELT.map((plan) => ({ ...plan, every: plan.every * 0.8, volley: [1, 2], large: 0, aim: 0.45, cap: 6 }));
const PURSUIT: WakePlan = { sector: 'wake', every: 3, cap: 1, aim: 1 };

export const sectorOf = (wave: number): Sector => (wave >= 7 ? 'wake' : wave >= 4 ? 'belt' : 'open');

/** The plan for a wave, or the lighter one while a boss fights after it. Null in open space. */
export function hazardPlan(wave: number, boss: boolean, modifier?: RoundModifier): HazardPlan | null {
	const sector = sectorOf(wave);
	if (sector === 'open' || (!boss && modifier === 'clear')) return null;
	const tier = Math.min(2, wave - (sector === 'belt' ? 4 : 7));
	if (sector === 'belt') {
		if (!boss && modifier === 'debris') return DEBRIS[tier];
		const p = BELT[tier];
		return boss ? { ...p, every: p.every * 1.8, volley: [1, 1], large: p.large / 2, aim: 0, cap: 4 } : p;
	}
	if (!boss && modifier === 'comet') return PURSUIT;
	const p = WAKE[tier];
	return boss ? { ...p, every: p.every * 1.7, cap: 1, aim: p.aim / 2 } : p;
}

/** The sector a round opens, if it is the first round of a hazardous one. */
export function sectorBegins(round: { wave: number; formation: number }): Hazardous | null {
	const sector = sectorOf(round.wave);
	if (sector === 'open' || round.formation !== 1 || sectorOf(round.wave - 1) === sector) return null;
	return sector;
}

export function createHazards(seed: number): Hazards {
	return { seed: (seed ^ 0x5bd1e995) | 0, wave: 0, rocks: [], comets: [], spawnIn: FIRST, nextId: 1 };
}

/** mulberry32, on the hazards' own seed. */
const rand = (h: Hazards) => {
	h.seed = (h.seed + 0x6d2b79f5) | 0;
	let t = h.seed;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A new wave restarts the spawn clock, so hazards never open a wave before its enemies arrive. */
export function enterWave(h: Hazards, wave: number): void {
	if (h.wave === wave) return;
	h.wave = wave;
	h.spawnIn = FIRST;
}

/**
 * Moves every hazard. Spawns only with a plan and a living ship; the clock holds otherwise, so a
 * banner, a respawn or a boss's entrance never stores up a burst.
 */
export function stepHazards(h: Hazards, plan: HazardPlan | null, ship: Vec | null, dt: number): void {
	h.rocks = h.rocks.filter((r) => r.hp > 0 && r.y - ROCK_R[r.size] < H + 4 && r.x + ROCK_R[r.size] > -4 && r.x - ROCK_R[r.size] < W + 4);
	for (const r of h.rocks) {
		r.x += r.vx * dt;
		r.y += r.vy * dt;
		r.flash = Math.max(0, r.flash - dt);
		r.spin += SPIN[r.size] * dt;
	}
	for (const c of h.comets) c.t += dt;
	h.comets = h.comets.filter((c) => !cometDone(c));
	if (!plan || !ship) return;
	h.spawnIn -= dt;
	if (h.spawnIn > 0) return;
	const spawned = plan.sector === 'belt' ? spawnVolley(h, plan, ship) : spawnComet(h, plan, ship);
	h.spawnIn = spawned ? plan.every * (0.8 + rand(h) * 0.4) : RETRY;
}

/** Clears the field and restarts the spawn clock. Returns the rocks for debris effects. */
export function clearHazards(h: Hazards): Rock[] {
	const rocks = h.rocks.filter((r) => r.hp > 0);
	h.rocks = [];
	h.comets = [];
	h.spawnIn = FIRST;
	return rocks;
}

/** Free spans of [lo, hi] once the given intervals are taken out, in order. */
export function freeSpans(taken: readonly (readonly [number, number])[], lo = 0, hi = W): [number, number][] {
	const sorted = [...taken].sort((a, b) => a[0] - b[0]);
	const out: [number, number][] = [];
	let at = lo;
	for (const [a, b] of sorted) {
		if (a > at) out.push([at, Math.min(a, hi)]);
		at = Math.max(at, b);
		if (at >= hi) break;
	}
	if (at < hi) out.push([at, hi]);
	return out.filter(([a, b]) => b > a);
}

export const widestGap = (taken: readonly (readonly [number, number])[]): number =>
	Math.max(0, ...freeSpans(taken).map(([a, b]) => b - a));

const span = (r: Rock): [number, number] => [r.x - ROCK_R[r.size], r.x + ROCK_R[r.size]];

function spawnVolley(h: Hazards, plan: BeltPlan, ship: Vec): boolean {
	const room = plan.cap - h.rocks.length;
	if (room <= 0) return false;
	const want = Math.min(room, plan.volley[0] + Math.floor(rand(h) * (plan.volley[1] - plan.volley[0] + 1)));
	const wall: Rock[] = [];
	for (let i = 0; i < want; i++) {
		const size: RockSize = rand(h) < plan.large ? 'large' : 'medium';
		const r = ROCK_R[size];
		for (let tries = 0; tries < 6; tries++) {
			const edge = r + 4;
			const aimed = i === 0 && tries === 0 && rand(h) < (plan.aim ?? 0);
			const x = aimed
				? Math.max(edge, Math.min(W - edge, ship.x + (rand(h) - 0.5) * 18))
				: edge + rand(h) * (W - 2 * edge);
			const rock: Rock = { id: 0, size, x, y: TOP - rand(h) * 8, vx: 0, vy: plan.fall, hp: ROCK_HP[size], flash: 0, spin: rand(h) * 2 };
			const apart = wall.every((o) => Math.abs(o.x - x) >= ROCK_R[o.size] + r + 2);
			if (!apart) continue;
			const lanes = safeLanes([...wall, rock].map(span), [SHIP_EDGE, W - SHIP_EDGE]);
			if (!lanes.some((lane) => distance(ship.x, lane) <= REACH)) continue;
			rock.id = h.nextId++;
			wall.push(rock);
			break;
		}
	}
	h.rocks.push(...wall);
	return wall.length > 0;
}

/** First live rock within `r` of a point. */
export function rockAt(h: Hazards, p: Vec, r: number): Rock | null {
	for (const rock of h.rocks) {
		if (rock.hp > 0 && (rock.x - p.x) ** 2 + (rock.y - p.y) ** 2 < (ROCK_R[rock.size] + r) ** 2) return rock;
	}
	return null;
}

/**
 * One hit on a rock. Returns the points it pays when it breaks, else 0. A breaking rock splits into
 * two of the next size down, flung apart, unless it is already small or the field is full.
 */
export function chipRock(h: Hazards, rock: Rock): number {
	rock.hp--;
	rock.flash = 0.1;
	if (rock.hp > 0) return 0;
	const next = SPLIT[rock.size];
	if (next) {
		for (const dir of [-1, 1]) {
			if (h.rocks.filter((r) => r.hp > 0).length >= ROCK_LIMIT) break;
			h.rocks.push({
				id: h.nextId++,
				size: next,
				x: rock.x + dir * ROCK_R[rock.size] * 0.5,
				y: rock.y,
				vx: rock.vx + dir * (18 + rand(h) * 12),
				vy: rock.vy * 1.15 + rand(h) * 6,
				hp: ROCK_HP[next],
				flash: 0.1,
				spin: rand(h) * 2
			});
		}
	}
	return ROCK_POINTS[rock.size];
}

/** Breaks a rock outright with no fragments, as when it hits the ship. */
export function smashRock(rock: Rock): void {
	rock.hp = 0;
}

const bottom = () => H + 14;

/** Where a comet's line crosses row y. */
export function cometX(c: Comet, y: number): number {
	return c.x0 + ((c.x1 - c.x0) * (y - TOP)) / (bottom() - TOP);
}

/** The head's row; above the top while the path is only marked. */
export const cometHeadY = (c: Comet): number => TOP + Math.max(0, c.t - COMET_WARN) * COMET_SPEED;

/** Seconds since the head passed row y. Negative before it arrives. */
export const wakeAge = (c: Comet, y: number): number => c.t - COMET_WARN - (y - TOP) / COMET_SPEED;

const cometDone = (c: Comet) => wakeAge(c, bottom()) > WAKE_BURN + WAKE_FADE;

/** The ship-zone stretch a comet may burn, while it is marked or burning there. Null once it only smoulders. */
export function cometBand(c: Comet): [number, number] | null {
	if (wakeAge(c, ZONE_BOTTOM + 6) > WAKE_BURN) return null;
	const a = cometX(c, ZONE_TOP - 6);
	const b = cometX(c, ZONE_BOTTOM + 6);
	return [Math.min(a, b) - WAKE_R, Math.max(a, b) + WAKE_R];
}

export const wakeBands = (h: Hazards): [number, number][] =>
	h.comets.map(cometBand).filter((b): b is [number, number] => b !== null);

/** Where the ship's centre may sit within `region` clear of `bands`, keeping CLEARANCE from each wake. */
export function safeLanes(bands: readonly (readonly [number, number])[], region: readonly [number, number]): [number, number][] {
	return freeSpans(bands, region[0], region[1])
		.filter(([a, b]) => b - a >= SAFE_GAP)
		.map(([a, b]) => [a + CLEARANCE, b - CLEARANCE]);
}

const distance = (x: number, [a, b]: readonly [number, number]) => (x < a ? a - x : x > b ? x - b : 0);

function spawnComet(h: Hazards, plan: WakePlan, ship: Vec): boolean {
	if (h.comets.length >= plan.cap) return false;
	const bands = wakeBands(h);
	// While the ship is still clearing a marked or burning lane, nothing new joins.
	if (bands.some(([a, b]) => a - CLEARANCE < ship.x && ship.x < b + CLEARANCE)) return false;
	// The free stretch the ship is in. Its new lane must be in here: no other wake in the way, though
	// it may cross the new comet's lane while that is only marked.
	const region = freeSpans(bands).find(([a, b]) => a <= ship.x && ship.x <= b);
	if (!region) return false;
	const mid = (ZONE_TOP + ZONE_BOTTOM) / 2;
	for (let tries = 0; tries < 8; tries++) {
		const target = tries === 0 && rand(h) < plan.aim ? ship.x + (rand(h) - 0.5) * 16 : 12 + rand(h) * (W - 24);
		const lean = (rand(h) * 2 - 1) * LEAN;
		const x0 = target - (lean * (mid - TOP)) / (bottom() - TOP);
		const comet: Comet = { id: 0, x0, x1: x0 + lean, t: 0 };
		const band = cometBand(comet);
		if (!band) continue;
		if (!safeLanes([band], region).some((lane) => distance(ship.x, lane) <= REACH)) continue;
		comet.id = h.nextId++;
		h.comets.push(comet);
		return true;
	}
	return false;
}

/** What hazard, if any, a circle at `p` touches. A comet only hurts where its wake burns. */
export function touchHazard(h: Hazards, p: Vec, r: number): { kind: 'rock'; rock: Rock } | { kind: 'comet'; comet: Comet } | null {
	for (const rock of h.rocks) {
		if (rock.hp > 0 && (rock.x - p.x) ** 2 + (rock.y - p.y) ** 2 < (ROCK_R[rock.size] * ROCK_TOUCH + r) ** 2) return { kind: 'rock', rock };
	}
	for (const comet of h.comets) {
		const age = wakeAge(comet, p.y);
		if (age < -r / COMET_SPEED || age > WAKE_BURN) continue;
		if (Math.abs(cometX(comet, p.y) - p.x) < WAKE_R + r) return { kind: 'comet', comet };
	}
	return null;
}
