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
		hazard: 'Crosswind', advice: 'Arrows mark a gust. Fly above or below.',
		tell: 'Fly through the gap in the sweeping glass.',
		ink: '#8bd3ff', sky: '#070e20', earth: '#254668'
	},
	cinder: {
		world: '55 Cancri e', name: 'Cinder Crust', boss: 'The Cinder Maw', short: 'cinder maw',
		hazard: 'Fissure', advice: 'A marked circle erupts. Move outside it.',
		tell: 'Leave the marked craters. Fire as they cool.',
		ink: '#ffc08a', sky: '#1c0c18', earth: '#6d3542'
	},
	haze: {
		world: 'GJ 1214 b', name: 'Veil of Salt', boss: 'The Pale Bell', short: 'pale bell',
		hazard: 'Condensate', advice: 'The cloud stops fire from either side.',
		tell: 'Shoot the falling pods or fly through a gap.',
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
export type PlanetAttack =
	| { kind: 'rake'; dir: Direction; gap: number; halfGap: number }
	/** Glass rain slanted by the wind. Lanes are x at ZONE_MID; `lull` is the lane the storm leaves out. */
	| { kind: 'sleet'; dir: Direction; lanes: number[]; lull: number }
	| { kind: 'craters'; rings: [Ring, ...Ring[]] }
	/** The tidally locked dayside flares over the ship's half. `edge` is the terminator; `side` is the burning half. */
	| { kind: 'dayside'; side: Direction; edge: number }
	| { kind: 'pods'; pods: Pod[]; speed: number }
	/** A ring of sound spreads from the bell. Only the cloud's shadow stays quiet. */
	| { kind: 'toll'; origin: Vec; cloud: Ring };

export type PlanetMove =
	| { kind: 'rest'; t: number }
	| { kind: 'warning' | 'strike'; t: number; attack: PlanetAttack };

/** What the planet's attacks need from its boss. */
export type PlanetBody = Vec & { id: PlanetId; phase: 1 | 2; beat: number; move: PlanetMove };

export const ATTACK_WARN = 1.2;
export const RAKE_TIME = 1.5;
export const RAKE_HALF = 9;
export const SLEET_TIME = 0.9;
export const SLEET_HALF = 7;
/** Horizontal lean of the glass rain per pixel of height. */
export const SLEET_LEAN = 0.5;
const SLEET_GAP = 40;
export const CRATER_TIME = 0.68;
export const DAYSIDE_TIME = 0.8;
export const POD_R = 10;
export const TOLL_SPEED = 170;
export const TOLL_HALF = 5;
/** The clapper hangs this far below the bell's centre. */
const TOLL_DROP = 16;
/** The cloud floats this far above the flight zone. */
const CLOUD_LIFT = 26;
const CLOUD_R = 18;

/** What the announcer says when each attack is marked. */
export const ATTACK_TELL: Record<PlanetAttack['kind'], string> = {
	rake: PLANETS.glass.tell,
	sleet: 'Glass rain leans with the wind. Stand in the slanted lull.',
	craters: PLANETS.cinder.tell,
	dayside: 'The dayside flares. Cross the line to the night side.',
	pods: PLANETS.haze.tell,
	toll: 'The bell tolls. Shelter in the shadow of the cloud.'
};

export function prepareAttack(boss: PlanetBody, ship: Vec): PlanetAttack {
	const { phase, beat } = boss;
	// Phase two alternates the signature attack with a second one; a rake and the sleet after it share one wind.
	const second = phase === 2 && beat % 2 === 1;
	const dir: Direction = Math.floor(beat / phase) % 2 === 0 ? 1 : -1;
	const away: Direction = ship.x < W / 2 ? 1 : -1;
	switch (boss.id) {
		case 'glass': {
			if (second) {
				const k = clamp(Math.round((ship.x + away * 64 - W / 2) / SLEET_GAP), -2, 2);
				const lanes: number[] = [];
				for (let i = -4; i <= 4; i++) if (i !== k) lanes.push(W / 2 + i * SLEET_GAP);
				return { kind: 'sleet', dir, lanes, lull: W / 2 + k * SLEET_GAP };
			}
			const halfGap = phase === 1 ? 23 : 19;
			const gap = ship.y < ZONE_MID ? ZONE_BOTTOM - halfGap : ZONE_TOP + halfGap;
			return { kind: 'rake', dir, gap, halfGap };
		}
		case 'cinder': {
			if (second) return { kind: 'dayside', side: away === 1 ? -1 : 1, edge: clamp(ship.x + away * 56, 70, W - 70) };
			const radius = 27;
			const rings: [Ring, ...Ring[]] = [{ x: ship.x, y: ship.y, radius }];
			if (phase === 2) rings.push({ x: ship.x + away * 72, y: ship.y, radius });
			return { kind: 'craters', rings };
		}
		case 'haze': {
			if (second) {
				// The cloud sits on the line from the clapper to a shelter point across the zone.
				const origin = { x: boss.x, y: boss.y + TOLL_DROP };
				const shelter = clamp(ship.x + away * 70, 44, W - 44);
				const y = ZONE_TOP - CLOUD_LIFT;
				const u = (y - origin.y) / (ZONE_MID - origin.y);
				return { kind: 'toll', origin, cloud: { x: origin.x + (shelter - origin.x) * u, y, radius: CLOUD_R } };
			}
			const lanes = [28, 74, 120, 166, 212];
			const open = beat % 3 + 1;
			const pods = lanes.filter((_, i) => i !== open).map((x) => ({ x, y: 118, hp: phase }));
			return { kind: 'pods', pods, speed: phase === 1 ? 96 : 112 };
		}
	}
}

export function rakeX(attack: Extract<PlanetAttack, { kind: 'rake' }>, t: number): number {
	const x = -RAKE_HALF + (W + 2 * RAKE_HALF) * Math.min(1, t / RAKE_TIME);
	return attack.dir === 1 ? x : W - x;
}

/** Where a sleet lane crosses height `y`. */
export const sleetX = (lane: number, dir: Direction, y: number) => lane + dir * SLEET_LEAN * (y - ZONE_MID);
const SLEET_COS = 1 / Math.hypot(1, SLEET_LEAN);

/** How far the toll's front has spread. */
export const tollRadius = (t: number) => t * TOLL_SPEED;

/** True when the cloud stands between the clapper and `p`, with the whole hull inside its shadow. */
export function inTollShadow(attack: Extract<PlanetAttack, { kind: 'toll' }>, p: Vec, hull = SHIP_R): boolean {
	const { origin, cloud } = attack;
	const toCloud = Math.hypot(cloud.x - origin.x, cloud.y - origin.y);
	const toShip = Math.hypot(p.x - origin.x, p.y - origin.y);
	if (toShip <= toCloud + cloud.radius) return false;
	const half = Math.asin(cloud.radius / toCloud) - Math.asin(Math.min(1, hull / toShip));
	const off = Math.atan2(p.x - origin.x, p.y - origin.y) - Math.atan2(cloud.x - origin.x, cloud.y - origin.y);
	return Math.abs(off) < half;
}

/** The front has passed every point the ship can reach. */
function tollDone(attack: Extract<PlanetAttack, { kind: 'toll' }>, t: number): boolean {
	const { x, y } = attack.origin;
	return tollRadius(t) > Math.hypot(Math.max(x, W - x), ZONE_BOTTOM - y) + TOLL_HALF + SHIP_R;
}

export function stepPlanetMove(boss: PlanetBody, ship: Vec | null, dt: number): PlanetMove {
	const move = boss.move;
	move.t += dt;
	if (move.kind === 'rest') {
		return ship && move.t >= (boss.phase === 1 ? 2.25 : 1.9)
			? { kind: 'warning', t: 0, attack: prepareAttack(boss, ship) }
			: move;
	}
	if (move.kind === 'warning') return move.t >= ATTACK_WARN ? { ...move, kind: 'strike', t: 0 } : move;

	const attack = move.attack;
	switch (attack.kind) {
		case 'rake':
			if (move.t < RAKE_TIME) return move;
			break;
		case 'sleet':
			if (move.t < SLEET_TIME) return move;
			break;
		case 'craters':
			if (move.t < CRATER_TIME) return move;
			break;
		case 'dayside':
			if (move.t < DAYSIDE_TIME) return move;
			break;
		case 'pods':
			for (const pod of attack.pods) pod.y += attack.speed * dt;
			if (attack.pods.some((pod) => pod.hp > 0 && pod.y - POD_R <= H)) return move;
			break;
		case 'toll':
			if (!tollDone(attack, move.t)) return move;
			break;
	}
	return { kind: 'rest', t: 0 };
}

export function planetAttackTouches(move: PlanetMove, ship: Vec): boolean {
	if (move.kind !== 'strike') return false;
	const attack = move.attack;
	switch (attack.kind) {
		case 'rake':
			return ship.y >= ZONE_TOP - SHIP_R && Math.abs(ship.x - rakeX(attack, move.t)) < RAKE_HALF + SHIP_R
				&& Math.abs(ship.y - attack.gap) + SHIP_R > attack.halfGap;
		case 'sleet':
			return attack.lanes.some((lane) => Math.abs(ship.x - sleetX(lane, attack.dir, ship.y)) * SLEET_COS < SLEET_HALF + SHIP_R);
		case 'craters':
			return attack.rings.some((ring) => withinRing(ship, ring, SHIP_R));
		case 'dayside':
			return attack.side === -1 ? ship.x - SHIP_R < attack.edge : ship.x + SHIP_R > attack.edge;
		case 'pods':
			return attack.pods.some((pod) => pod.hp > 0 && withinRing(ship, { ...pod, radius: POD_R }, SHIP_R));
		case 'toll': {
			const front = Math.hypot(ship.x - attack.origin.x, ship.y - attack.origin.y) - tollRadius(move.t);
			return Math.abs(front) < TOLL_HALF + SHIP_R && !inTollShadow(attack, ship);
		}
	}
}

/** The toll's cloud stops fire from either side while the bell rings, like condensate. */
export const planetCover = (move: PlanetMove): Ring | null =>
	move.kind === 'strike' && move.attack.kind === 'toll' ? move.attack.cloud : null;

/**
 * Each boss moves the way its world does. Every pose is (W/2, home) at drift 0, so the arrival never jumps,
 * and only the position changes: the hit ellipse travels with the body it covers.
 */
export function swayPlanetBoss(boss: PlanetBody & { drift: number }, home: number, dt: number): void {
	const pace = boss.phase === 2 ? 1.3 : 1;
	switch (boss.id) {
		case 'glass':
			// The Widow rides the jet stream from wall to wall.
			boss.drift += dt * 0.75 * pace;
			boss.x = W / 2 + Math.sin(boss.drift) * 38;
			boss.y = home + Math.sin(boss.drift * 2) * 3;
			return;
		case 'cinder':
			// The tidally locked Maw only rocks in place.
			boss.drift += dt * 0.5 * pace;
			boss.x = W / 2 + Math.sin(boss.drift) * 20;
			boss.y = home + Math.sin(boss.drift * 3) * 2.5;
			return;
		case 'haze':
			// The bell swings between tolls and hangs still while it rings, so the toll's origin is where it hangs.
			if (boss.move.kind === 'rest') boss.drift += dt * 0.9 * pace;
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
