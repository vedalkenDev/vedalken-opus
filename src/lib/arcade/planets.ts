import { H, SHIP_EDGE, SHIP_R, W, ZONE_BOTTOM, ZONE_MID, ZONE_TOP, type Vec } from './sim.ts';

export const PLANET_WAVES = [2, 5, 8] as const;
export type PlanetWave = (typeof PLANET_WAVES)[number];
export const isPlanetWave = (wave: number): wave is PlanetWave => PLANET_WAVES.some((slot) => slot === wave);

export const PLANET_IDS = ['glass', 'cinder', 'haze'] as const;
export type PlanetId = (typeof PLANET_IDS)[number];
export const isPlanetId = (id: unknown): id is PlanetId => PLANET_IDS.some((planet) => planet === id);

export const PLANETS = {
	glass: {
		world: 'HD 189733 b', name: 'Glass Tempest', boss: 'The Glass Widow', short: 'glass widow',
		hazard: 'Crosswind', advice: 'Fly above or below the marked gust.',
		tell: 'Fly through the gap in the sweeping glass.',
		ink: '#8bd3ff', sky: '#070e20', earth: '#254668'
	},
	cinder: {
		world: '55 Cancri e', name: 'Cinder Crust', boss: 'The Cinder Maw', short: 'cinder maw',
		hazard: 'Fissure', advice: 'Fly outside the marked circle.',
		tell: 'Move clear of the marked craters.',
		ink: '#ffc08a', sky: '#1c0c18', earth: '#6d3542'
	},
	haze: {
		world: 'GJ 1214 b', name: 'Veil of Salt', boss: 'The Pale Bell', short: 'pale bell',
		hazard: 'Condensate', advice: 'Use the cloud to block incoming shots.',
		tell: 'Fly through a gap in the falling pods.',
		ink: '#c9efd9', sky: '#0a161f', earth: '#345556'
	}
} satisfies Record<PlanetId, {
	world: string; name: string; boss: string; short: string; hazard: string; advice: string; tell: string;
	ink: string; sky: string; earth: string;
}>;

type Direction = 1 | -1;
export type Ring = Vec & { radius: number };
export type Anomaly =
	| { kind: 'wind'; t: number; y: number; dir: Direction }
	| { kind: 'fissure'; t: number; ring: Ring }
	| { kind: 'condensate'; t: number; ring: Ring };

export type Atmosphere = { nextIn: number; beat: number; anomaly: Anomaly | null };

export const ANOMALY_WARN = 1.1;
export const WIND_HALF = 16;
const ANOMALY_ACTIVE: Record<Anomaly['kind'], number> = { wind: 1.2, fissure: 0.55, condensate: 2.4 };

export const createAtmosphere = (): Atmosphere => ({ nextIn: 3.2, beat: 0, anomaly: null });

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const withinRing = (p: Vec, ring: Ring, extra = 0) => (p.x - ring.x) ** 2 + (p.y - ring.y) ** 2 < (ring.radius + extra) ** 2;

export function stepAtmosphere(a: Atmosphere, id: PlanetId, ship: Vec | null, dt: number): boolean {
	if (a.anomaly) {
		a.anomaly.t += dt;
		if (a.anomaly.t >= ANOMALY_WARN + ANOMALY_ACTIVE[a.anomaly.kind]) a.anomaly = null;
		return false;
	}
	if (!ship) return false;
	a.nextIn -= dt;
	if (a.nextIn > 0) return false;
	a.nextIn = 3.25;
	const dir = a.beat++ % 2 === 0 ? 1 : -1;
	switch (id) {
		case 'glass':
			a.anomaly = { kind: 'wind', t: 0, y: clamp(ship.y, ZONE_TOP + WIND_HALF, ZONE_BOTTOM - WIND_HALF), dir };
			break;
		case 'cinder':
			a.anomaly = { kind: 'fissure', t: 0, ring: { x: ship.x, y: ship.y, radius: 24 } };
			break;
		case 'haze':
			a.anomaly = { kind: 'condensate', t: 0, ring: { x: clamp(ship.x, 25, W - 25), y: ZONE_TOP - 20, radius: 18 } };
			break;
	}
	return true;
}

export type Pod = Vec & { hp: number };
export type Crater = Ring & { at: number };
/** One flare of the dayside: everything on `side` of `edge` burns. */
export type Flare = { side: Direction; edge: number };
export type PlanetAttack =
	/** Glass columns sweep wall to wall, one pass after another; each pass leaves a band at `gaps[pass]` to fly in. */
	| { kind: 'rake'; dir: Direction; gaps: [number, ...number[]]; halfGap: number; sweep: number; turn: number }
	/** Slanted glass rain, one volley per lean. Lanes are x at ZONE_MID, so every volley pivots there; `lull` sits under the Widow. */
	| { kind: 'sleet'; dirs: [Direction, ...Direction[]]; lanes: number[]; lull: number }
	/** Craters erupt at `at`; while `chain` lasts, each eruption marks a fresh crater where the pilot is. */
	| { kind: 'craters'; rings: [Crater, ...Crater[]]; chain: number; chainWarn: number }
	/** The locked dayside flares one half at a time; the terminator never moves. */
	| { kind: 'dayside'; flares: [Flare, ...Flare[]]; burn: number; turn: number }
	| { kind: 'pods'; pods: Pod[]; speed: number }
	/** Rings of sound spread from the clapper; the cloud's shadow pans from `from` to `to` (x at ZONE_MID). */
	| { kind: 'toll'; origin: Vec; rings: number; from: number; to: number };

export type PlanetMove =
	| { kind: 'rest'; t: number }
	| { kind: 'warning' | 'strike'; t: number; attack: PlanetAttack };

/** 0 for the first planet of a run, 2 for the third. Every planet is met once, so each fight still opens on its base attack. */
export type Tier = 0 | 1 | 2;
export const tierOf = (wave: number): Tier => Math.max(0, PLANET_WAVES.findIndex((slot) => slot === wave)) as Tier;

/** What the planet's attacks need from its boss. `beat` counts this phase's attacks, including the one in flight. */
export type PlanetBody = Vec & { id: PlanetId; tier: Tier; phase: 1 | 2; beat: number; move: PlanetMove };

type Level = 0 | 1 | 2;
/** An attack in a script: the planet's signature or its world attack, at a remix level. */
type Form = readonly ['signature' | 'world', Level];

/**
 * Each fight teaches its signature first, then remixes it by path, sequence and timing rather than health:
 * later slots add a pass, a chain or a volley, and phase two brings the world attack.
 */
const SCRIPTS: Record<Tier, readonly [readonly Form[], readonly Form[]]> = {
	0: [[['signature', 0]], [['signature', 0], ['world', 0]]],
	1: [[['signature', 0], ['signature', 1]], [['world', 0], ['signature', 1], ['world', 1], ['signature', 1]]],
	2: [[['signature', 0], ['world', 0], ['signature', 1]], [['signature', 2], ['world', 1], ['signature', 2], ['world', 2]]]
};

/** Seconds of recovery after each attack: the open window, where the eyes show and shots land in full. */
const RECOVERY: Record<Tier, readonly [number, number]> = { 0: [2.4, 2.1], 1: [2.2, 1.9], 2: [2.0, 1.75] };
export const recovery = (boss: Pick<PlanetBody, 'tier' | 'phase'>) => RECOVERY[boss.tier][boss.phase - 1];

/** The boss watches the pilot this long into each warning, then commits; everything aimed locks here. */
export const TRACK = 0.4;
const WARN: Record<PlanetAttack['kind'], number> = { rake: 1.3, sleet: 1.6, craters: 1.2, dayside: 1.7, pods: 1.2, toll: 1.3 };
export const attackWarn = (attack: PlanetAttack) => WARN[attack.kind];

export const RAKE_HALF = 9;
export const SLEET_TIME = 0.8;
export const SLEET_TURN = 0.4;
export const SLEET_HALF = 7;
/** Horizontal lean of the glass rain per pixel of height. */
export const SLEET_LEAN = 0.5;
const SLEET_GAP = 52;
/** How far the lull may sit from centre: it follows the Widow, never a wall. */
const LULL_REACH = 36;
export const CRATER_TIME = 0.68;
const CRATER_R = 27;
/** Half the width of the dusk band the remixed dayside never burns. */
const DUSK = 28;
export const POD_R = 10;
export const POD_LANES = [28, 74, 120, 166, 212] as const;
const ROW_GAP = 56;
export const TOLL_SPEED = 170;
export const TOLL_HALF = 5;
export const TOLL_GAP = 0.55;
/** The clapper hangs this far below the bell's centre. */
const TOLL_DROP = 16;
/** The cloud floats this far above the flight zone. */
const CLOUD_LIFT = 26;
const CLOUD_R = 18;
const SHELTER = 52;

/** What the announcer says when each attack is marked: one action, never a rule. */
export const ATTACK_TELL: Record<PlanetAttack['kind'], string> = {
	rake: PLANETS.glass.tell,
	sleet: 'Shelter under the Widow.',
	craters: PLANETS.cinder.tell,
	dayside: 'Fly to the unlit side.',
	pods: PLANETS.haze.tell,
	toll: 'Hide in the cloud\'s shadow.'
};

const SIGNATURE = { glass: 'rake', cinder: 'craters', haze: 'pods' } as const;
const WORLD = { glass: 'sleet', cinder: 'dayside', haze: 'toll' } as const;

/** The attack this beat of the script calls for, and which way it turns. */
function form(boss: PlanetBody): { kind: PlanetAttack['kind']; level: Level; dir: Direction } {
	const script = SCRIPTS[boss.tier][boss.phase - 1];
	const [which, level] = script[boss.beat % script.length];
	const dir: Direction = Math.floor(boss.beat / script.length) % 2 === 0 ? 1 : -1;
	return { kind: which === 'signature' ? SIGNATURE[boss.id] : WORLD[boss.id], level, dir };
}

export function prepareAttack(boss: PlanetBody, ship: Vec): PlanetAttack {
	const { kind, level, dir } = form(boss);
	const side: Direction = ship.x < W / 2 ? -1 : 1;
	switch (kind) {
		case 'rake': {
			// The first gap is across the zone from the pilot; a return pass puts the next gap back where they started.
			const halfGap = level === 2 ? 20 : 23;
			const far = ship.y < ZONE_MID ? ZONE_BOTTOM - halfGap : ZONE_TOP + halfGap;
			const near = ship.y < ZONE_MID ? ZONE_TOP + halfGap : ZONE_BOTTOM - halfGap;
			return { kind, dir, gaps: level === 0 ? [far] : [far, near], halfGap, sweep: level === 2 ? 1.2 : 1.5, turn: level === 2 ? 0.55 : 0.65 };
		}
		case 'sleet': {
			const lull = clamp(boss.x, W / 2 - LULL_REACH, W / 2 + LULL_REACH);
			const lanes: number[] = [];
			for (let x = lull - SLEET_GAP; x >= -40; x -= SLEET_GAP) lanes.push(x);
			for (let x = lull + SLEET_GAP; x <= W + 40; x += SLEET_GAP) lanes.push(x);
			const dirs: [Direction, ...Direction[]] = level === 0 ? [dir] : level === 1 ? [dir, -dir as Direction] : [dir, -dir as Direction, dir];
			return { kind, dirs, lanes, lull };
		}
		case 'craters': {
			const rings: [Crater, ...Crater[]] = [{ x: ship.x, y: ship.y, radius: CRATER_R, at: 0 }];
			// The second crater opens toward the middle, so the pilot is pushed out, not trapped.
			if (level === 2) rings.push({ x: ship.x - side * 64, y: ship.y, radius: CRATER_R, at: 0 });
			return { kind, rings, chain: level === 0 ? 0 : level === 1 ? 2 : 3, chainWarn: level === 2 ? 0.6 : 0.7 };
		}
		case 'dayside': {
			if (level === 0) return { kind, flares: [{ side, edge: W / 2 }], burn: 0.8, turn: 0 };
			const flare = (s: Direction): Flare => ({ side: s, edge: W / 2 + s * DUSK });
			const other = -side as Direction;
			const flares: [Flare, ...Flare[]] = level === 1 ? [flare(side), flare(other)] : [flare(side), flare(other), flare(side)];
			return { kind, flares, burn: level === 2 ? 0.7 : 0.8, turn: level === 2 ? 0.4 : 0.5 };
		}
		case 'pods': {
			// The open lane is scripted, not aimed: rows weave between neighbouring lanes.
			const open = 1 + (boss.beat % 3);
			const next = open === 3 ? 2 : open + 1;
			const opens = level === 0 ? [open] : level === 1 ? [open, next] : [open, next, open];
			const pods: Pod[] = [];
			opens.forEach((gap, row) => {
				for (let lane = 0; lane < POD_LANES.length; lane++) if (lane !== gap) pods.push({ x: POD_LANES[lane], y: 118 - row * ROW_GAP, hp: 1 });
			});
			return { kind, pods, speed: [96, 100, 104][level] };
		}
		case 'toll': {
			const from = W / 2 + dir * SHELTER;
			const to = level === 0 ? from : level === 1 ? W / 2 : W / 2 - dir * SHELTER;
			return { kind, origin: { x: boss.x, y: boss.y + TOLL_DROP }, rings: level + 1, from, to };
		}
	}
}

/**
 * Splits a strike into `count` live spells of `on` seconds with `off` seconds between them. Between spells it
 * already names the next one, unlit, so the art can show what comes.
 */
function spell(t: number, on: number, off: number, count: number): { index: number; u: number; live: boolean } {
	const index = Math.min(count - 1, Math.floor(t / (on + off)));
	const u = (t - index * (on + off)) / on;
	if (u < 1) return { index, u, live: true };
	return index + 1 < count ? { index: index + 1, u: 0, live: false } : { index, u: 1, live: false };
}

const spellEnd = (on: number, off: number, count: number) => count * on + (count - 1) * off;

/** The rake's current pass: where its column stands and the gap it leaves, or null while it turns. */
export function rakePass(attack: Extract<PlanetAttack, { kind: 'rake' }>, t: number): { x: number; gap: number; dir: Direction; live: boolean } {
	const { index, u, live } = spell(t, attack.sweep, attack.turn, attack.gaps.length);
	const dir = (index % 2 === 0 ? attack.dir : -attack.dir) as Direction;
	const x = -RAKE_HALF + (W + 2 * RAKE_HALF) * u;
	return { x: dir === 1 ? x : W - x, gap: attack.gaps[index], dir, live };
}

/** The volley falling now, or the next one while the wind turns. */
export function sleetVolley(attack: Extract<PlanetAttack, { kind: 'sleet' }>, t: number): { dir: Direction; live: boolean } {
	const { index, live } = spell(t, SLEET_TIME, SLEET_TURN, attack.dirs.length);
	return { dir: attack.dirs[index], live };
}

/** Where a sleet lane crosses height `y`. */
export const sleetX = (lane: number, dir: Direction, y: number) => lane + dir * SLEET_LEAN * (y - ZONE_MID);
const SLEET_COS = 1 / Math.hypot(1, SLEET_LEAN);

/** The flare burning now, or the next one while the sun turns. */
export function daysideFlare(attack: Extract<PlanetAttack, { kind: 'dayside' }>, t: number): { flare: Flare; live: boolean } {
	const { index, live } = spell(t, attack.burn, attack.turn, attack.flares.length);
	return { flare: attack.flares[index], live };
}

/** How far one toll's front has spread. */
export const tollRadius = (t: number) => t * TOLL_SPEED;

/** The cloud at strike time `t`: on the line from the clapper to the shelter, which pans for remixed tolls. */
export function tollCloud(attack: Extract<PlanetAttack, { kind: 'toll' }>, t: number): Ring {
	const { origin, from, to, rings } = attack;
	const pan = rings * TOLL_GAP + 0.6;
	const shelter = from + (to - from) * clamp(t / pan, 0, 1);
	const y = ZONE_TOP - CLOUD_LIFT;
	const u = (y - origin.y) / (ZONE_MID - origin.y);
	return { x: origin.x + (shelter - origin.x) * u, y, radius: CLOUD_R };
}

/** True when the cloud stands between the clapper and `p`, with the whole hull inside its shadow. */
export function inTollShadow(origin: Vec, cloud: Ring, p: Vec, hull = SHIP_R): boolean {
	const toCloud = Math.hypot(cloud.x - origin.x, cloud.y - origin.y);
	const toShip = Math.hypot(p.x - origin.x, p.y - origin.y);
	if (toShip <= toCloud + cloud.radius) return false;
	const half = Math.asin(cloud.radius / toCloud) - Math.asin(Math.min(1, hull / toShip));
	const off = Math.atan2(p.x - origin.x, p.y - origin.y) - Math.atan2(cloud.x - origin.x, cloud.y - origin.y);
	return Math.abs(off) < half;
}

/** The last front has passed every point the ship can reach. */
function tollDone(attack: Extract<PlanetAttack, { kind: 'toll' }>, t: number): boolean {
	const { x, y } = attack.origin;
	return tollRadius(t - (attack.rings - 1) * TOLL_GAP) > Math.hypot(Math.max(x, W - x), ZONE_BOTTOM - y) + TOLL_HALF + SHIP_R;
}

function strikeDone(attack: PlanetAttack, t: number): boolean {
	switch (attack.kind) {
		case 'rake':
			return t >= spellEnd(attack.sweep, attack.turn, attack.gaps.length);
		case 'sleet':
			return t >= spellEnd(SLEET_TIME, SLEET_TURN, attack.dirs.length);
		case 'craters':
			return attack.chain === 0 && t >= attack.rings[attack.rings.length - 1].at + CRATER_TIME;
		case 'dayside':
			return t >= spellEnd(attack.burn, attack.turn, attack.flares.length);
		case 'pods':
			return !attack.pods.some((pod) => pod.hp > 0 && pod.y - POD_R <= H);
		case 'toll':
			return tollDone(attack, t);
	}
}

/** Advances the move: rest, a warning that tracks the pilot for TRACK seconds and then locks, the strike, and rest again. */
export function stepPlanetMove(boss: PlanetBody, ship: Vec | null, dt: number): PlanetMove {
	const move = boss.move;
	move.t += dt;
	if (move.kind === 'rest') {
		return ship && move.t >= recovery(boss) ? { kind: 'warning', t: 0, attack: prepareAttack(boss, ship) } : move;
	}
	if (move.kind === 'warning') {
		if (move.t >= attackWarn(move.attack)) return { ...move, kind: 'strike', t: 0 };
		if (ship && move.t < TRACK) move.attack = prepareAttack(boss, ship);
		return move;
	}
	const attack = move.attack;
	if (attack.kind === 'pods') for (const pod of attack.pods) pod.y += attack.speed * dt;
	if (attack.kind === 'craters' && attack.chain > 0) {
		const last = attack.rings[attack.rings.length - 1];
		if (!ship) attack.chain = 0;
		else if (move.t >= last.at) {
			attack.rings.push({ x: ship.x, y: ship.y, radius: CRATER_R, at: move.t + attack.chainWarn });
			attack.chain--;
		}
	}
	if (!strikeDone(attack, move.t)) return move;
	boss.beat++;
	return { kind: 'rest', t: 0 };
}

export function planetAttackTouches(move: PlanetMove, ship: Vec): boolean {
	if (move.kind !== 'strike') return false;
	const { attack, t } = move;
	switch (attack.kind) {
		case 'rake': {
			const pass = rakePass(attack, t);
			return pass.live && ship.y >= ZONE_TOP - SHIP_R && Math.abs(ship.x - pass.x) < RAKE_HALF + SHIP_R
				&& Math.abs(ship.y - pass.gap) + SHIP_R > attack.halfGap;
		}
		case 'sleet': {
			const { dir, live } = sleetVolley(attack, t);
			return live && attack.lanes.some((lane) => Math.abs(ship.x - sleetX(lane, dir, ship.y)) * SLEET_COS < SLEET_HALF + SHIP_R);
		}
		case 'craters':
			return attack.rings.some((ring) => t >= ring.at && t < ring.at + CRATER_TIME && withinRing(ship, ring, SHIP_R));
		case 'dayside': {
			const { flare, live } = daysideFlare(attack, t);
			return live && (flare.side === -1 ? ship.x - SHIP_R < flare.edge : ship.x + SHIP_R > flare.edge);
		}
		case 'pods':
			return attack.pods.some((pod) => pod.hp > 0 && withinRing(ship, { ...pod, radius: POD_R }, SHIP_R));
		case 'toll': {
			const cloud = tollCloud(attack, t);
			const reach = Math.hypot(ship.x - attack.origin.x, ship.y - attack.origin.y);
			for (let ring = 0; ring < attack.rings; ring++) {
				const front = reach - tollRadius(t - ring * TOLL_GAP);
				if (t >= ring * TOLL_GAP && Math.abs(front) < TOLL_HALF + SHIP_R && !inTollShadow(attack.origin, cloud, ship)) return true;
			}
			return false;
		}
	}
}

/** The toll's cloud stops fire from either side while the bell rings, like condensate. */
export const planetCover = (move: PlanetMove): Ring | null =>
	move.kind === 'strike' && move.attack.kind === 'toll' ? tollCloud(move.attack, move.t) : null;

/**
 * Each boss moves the way its world does, between attacks only: it stops dead to mark one, so its landmarks
 * hold still. Every pose is (W/2, home) at drift 0, and the hit ellipse travels with the body it covers.
 */
export function swayPlanetBoss(boss: PlanetBody & { drift: number }, home: number, dt: number): void {
	const pace = boss.phase === 2 ? 1.3 : 1;
	const moving = boss.move.kind === 'rest' ? dt * pace : 0;
	switch (boss.id) {
		case 'glass':
			// The Widow rides the jet stream from wall to wall.
			boss.drift += moving * 0.75;
			boss.x = W / 2 + Math.sin(boss.drift) * 38;
			boss.y = home + Math.sin(boss.drift * 2) * 3;
			return;
		case 'cinder':
			// The tidally locked Maw only rocks in place.
			boss.drift += moving * 0.5;
			boss.x = W / 2 + Math.sin(boss.drift) * 20;
			boss.y = home + Math.sin(boss.drift * 3) * 2.5;
			return;
		case 'haze':
			// The bell swings between tolls and hangs still while it rings, so the toll's origin is where it hangs.
			boss.drift += moving * 0.9;
			boss.x = W / 2 + Math.sin(boss.drift) * 42;
			boss.y = home - Math.sin(boss.drift) ** 2 * 5;
			return;
	}
}

export function atmosphereAt(a: Atmosphere, ship: Vec): number {
	const wind = a.anomaly;
	return wind?.kind === 'wind' && wind.t >= ANOMALY_WARN && Math.abs(ship.y - wind.y) <= WIND_HALF ? wind.dir * 36 : 0;
}

/** When wind is active it still leaves both walls and the entire perpendicular route flyable. */
export function driftInAtmosphere(a: Atmosphere, ship: Vec, split: number, dt: number): void {
	const drift = atmosphereAt(a, ship);
	if (drift) ship.x = clamp(ship.x + drift * dt, SHIP_EDGE + split, W - SHIP_EDGE - split);
}
