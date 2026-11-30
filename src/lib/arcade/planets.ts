import { H, SHIP_EDGE, SHIP_R, W, ZONE_BOTTOM, ZONE_TOP, type Vec } from './sim.ts';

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
	| { kind: 'craters'; rings: [Ring, ...Ring[]] }
	| { kind: 'pods'; pods: Pod[]; speed: number };

export type PlanetMove =
	| { kind: 'rest'; t: number }
	| { kind: 'warning' | 'strike'; t: number; attack: PlanetAttack };

export const ATTACK_WARN = 1.2;
export const RAKE_TIME = 1.5;
export const RAKE_HALF = 9;
export const CRATER_TIME = 0.68;
export const POD_R = 10;

export function prepareAttack(id: PlanetId, ship: Vec, phase: 1 | 2, beat: number): PlanetAttack {
	const dir = beat % 2 === 0 ? 1 : -1;
	switch (id) {
		case 'glass': {
			const halfGap = phase === 1 ? 23 : 19;
			const gap = ship.y < (ZONE_TOP + ZONE_BOTTOM) / 2 ? ZONE_BOTTOM - halfGap : ZONE_TOP + halfGap;
			return { kind: 'rake', dir, gap, halfGap };
		}
		case 'cinder': {
			const radius = 27;
			const rings: [Ring, ...Ring[]] = [{ x: ship.x, y: ship.y, radius }];
			if (phase === 2) rings.push({ x: ship.x + (ship.x < W / 2 ? 72 : -72), y: ship.y, radius });
			return { kind: 'craters', rings };
		}
		case 'haze': {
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

export function stepPlanetMove(move: PlanetMove, id: PlanetId, phase: 1 | 2, beat: number, ship: Vec | null, dt: number): PlanetMove {
	move.t += dt;
	if (move.kind === 'rest') {
		return ship && move.t >= (phase === 1 ? 2.25 : 1.9)
			? { kind: 'warning', t: 0, attack: prepareAttack(id, ship, phase, beat) }
			: move;
	}
	if (move.kind === 'warning') return move.t >= ATTACK_WARN ? { ...move, kind: 'strike', t: 0 } : move;

	const attack = move.attack;
	switch (attack.kind) {
		case 'rake':
			if (move.t < RAKE_TIME) return move;
			break;
		case 'craters':
			if (move.t < CRATER_TIME) return move;
			break;
		case 'pods':
			for (const pod of attack.pods) pod.y += attack.speed * dt;
			if (attack.pods.some((pod) => pod.hp > 0 && pod.y - POD_R <= H)) return move;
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
		case 'craters':
			return attack.rings.some((ring) => withinRing(ship, ring, SHIP_R));
		case 'pods':
			return attack.pods.some((pod) => pod.hp > 0 && withinRing(ship, { ...pod, radius: POD_R }, SHIP_R));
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
