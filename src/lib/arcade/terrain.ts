/**
 * What each sector is made of. The rule is that the place takes no side: hulks stop everyone's
 * fire, vents and lightning burn anyone under them, and gravity bends every shot. Only the erased
 * ground of the last sector belongs to the enemy.
 */

import { H, STEP, W, between, clamp, drop, ease, lerp, near, pick, rand, ring, type Bolt, type Game, type Shot, type Vec } from './world.ts';

export type VoidPlan = 'halves' | 'strips' | 'bands' | 'quarters' | 'iris';

export type EnvSpec =
	| { k: 'wrecks'; count: number; every?: number; speed?: number }
	| { k: 'current'; force: number; turn?: number }
	| { k: 'vents'; at: readonly number[]; every: number; hot?: number; stagger?: number }
	| { k: 'dark'; sight: number; lamps?: number }
	| { k: 'well'; x: number; y: number; pull: number; orbit?: number }
	| { k: 'mirror'; x: number; y: number; len: number; angle: number; spin?: number }
	| { k: 'storm'; every: number; cols: number; rows?: number }
	| { k: 'spores'; every: number }
	| { k: 'walls'; every: number; gap: number; speed: number; slide?: number }
	| { k: 'void'; plan: VoidPlan; every: number };

export type Strike = { axis: 'x' | 'y'; at: number; t: number };

export type Terrain =
	| { k: 'belt'; every: number; speed: number; t: number }
	| { k: 'wreck'; x: number; y: number; vx: number; vy: number; r: number; turn: number; spin: number; art: number }
	| { k: 'current'; force: number; every: number; t: number; now: number }
	| { k: 'vent'; x: number; every: number; hot: number; t: number }
	| { k: 'dark'; sight: number; every: number; t: number }
	| { k: 'lamp'; x: number; y: number; vy: number; r: number }
	| { k: 'well'; x: number; y: number; home: Vec; pull: number; orbit: number; t: number }
	| { k: 'mirror'; x: number; y: number; len: number; angle: number; spin: number; flash: number }
	| { k: 'storm'; every: number; t: number; cols: number; rows: number; strikes: Strike[] }
	| { k: 'spores'; every: number; t: number }
	| { k: 'pod'; x: number; y: number; vy: number; hp: number; swell: number; flash: number }
	| { k: 'press'; every: number; t: number; gap: number; speed: number; slide: number; last: number }
	| { k: 'wall'; y: number; vy: number; gap: number; gapX: number; slide: number; t: number }
	| { k: 'void'; plan: VoidPlan; every: number; t: number };

export type Rect = { x: number; y: number; w: number; h: number };

export const VENT_W = 22;
export const WALL_H = 10;
export const STRIKE_W = 13;
/** Lightning is drawn as a thin leader for this long before it lands, then burns for the rest. */
export const STRIKE_WARN = 0.95;
export const STRIKE_LIFE = 1.2;
const VENT_WARN = 0.9;
export const POD_LIFE = 5.2;
const ERASE_WARN = 1.4;
const ERASE_HOLD = 2.1;

export function wreck(g: Game, x: number, y: number, vx: number, vy: number, art = Math.floor(rand(g) * 3)): Terrain {
	return { k: 'wreck', x, y, vx, vy, r: 13, turn: rand(g) * Math.PI * 2, spin: between(g, -0.7, 0.7), art };
}

/** Builds a wave's sector. Anything solid starts well above the ship. */
export function raise(g: Game, specs: readonly EnvSpec[]): Terrain[] {
	return specs.flatMap((s): Terrain[] => {
		switch (s.k) {
			case 'wrecks': {
				const speed = s.speed ?? 14;
				const lane = W / s.count;
				const hulks = Array.from({ length: s.count }, (_, i) => wreck(g, lane * (i + 0.5) + between(g, -9, 9), between(g, 118, 188), between(g, -5, 5), speed, i % 3));
				return [...hulks, { k: 'belt', every: s.every ?? 170 / speed / s.count, speed, t: 0 }];
			}
			case 'current': return [{ k: 'current', force: s.force, every: s.turn ?? 0, t: 0, now: 0 }];
			case 'vents': return s.at.map((x, i) => ({ k: 'vent', x, every: s.every, hot: s.hot ?? 1.1, t: -(s.stagger ?? 0) * i }));
			case 'dark': return [
				{ k: 'dark', sight: s.sight, every: 0, t: 0 },
				...Array.from({ length: s.lamps ?? 0 }, (_, i): Terrain => ({ k: 'lamp', x: 40 + ((i * 83) % 161), y: 60 + i * 84, vy: 9, r: 40 }))
			];
			case 'well': return [{ k: 'well', x: s.x, y: s.y, home: { x: s.x, y: s.y }, pull: s.pull, orbit: s.orbit ?? 0, t: 0 }];
			case 'mirror': return [{ k: 'mirror', x: s.x, y: s.y, len: s.len, angle: s.angle, spin: s.spin ?? 0, flash: 0 }];
			case 'storm': return [{ k: 'storm', every: s.every, t: 0, cols: s.cols, rows: s.rows ?? 0, strikes: [] }];
			case 'spores': return [{ k: 'spores', every: s.every, t: s.every - 1 }];
			case 'walls': return [{ k: 'press', every: s.every, t: s.every - 1.5, gap: s.gap, speed: s.speed, slide: s.slide ?? 0, last: W / 2 }];
			case 'void': return [{ k: 'void', plan: s.plan, every: s.every, t: 0 }];
		}
	});
}

/** `warn` climbs to 1 as a vent builds, then `hot` runs from 1 to 0 as it burns. */
export function ventState(v: Extract<Terrain, { k: 'vent' }>): { warn: number; hot: number } {
	if (v.t < 0) return { warn: 0, hot: 0 };
	const at = v.t % v.every;
	const start = v.every - v.hot;
	if (at >= start) return { warn: 1, hot: 1 - (at - start) / v.hot };
	return { warn: clamp((at - start + VENT_WARN) / VENT_WARN, 0, 1), hot: 0 };
}

const FULL: readonly Rect[] = [];
const PLANS: Record<VoidPlan, readonly (readonly Rect[])[]> = {
	halves: [[{ x: 0, y: 0, w: 120, h: H }], [{ x: 120, y: 0, w: 120, h: H }]],
	strips: [[{ x: 0, y: 0, w: 60, h: H }, { x: 120, y: 0, w: 60, h: H }], [{ x: 60, y: 0, w: 60, h: H }, { x: 180, y: 0, w: 60, h: H }]],
	bands: [[{ x: 0, y: 236, w: W, h: 84 }], [{ x: 0, y: 64, w: W, h: 96 }], [{ x: 0, y: 160, w: W, h: 76 }]],
	quarters: [[{ x: 0, y: 64, w: 120, h: 128 }, { x: 120, y: 192, w: 120, h: 128 }], [{ x: 120, y: 64, w: 120, h: 128 }, { x: 0, y: 192, w: 120, h: 128 }]],
	iris: [[{ x: 0, y: 0, w: 66, h: H }, { x: 174, y: 0, w: 66, h: H }], [{ x: 66, y: 0, w: 108, h: H }]]
};

/** The ground being erased now or next. `warn` is how close it is, `gone` whether it has happened. */
export function voidState(v: Extract<Terrain, { k: 'void' }>): { zones: readonly Rect[]; warn: number; gone: boolean } {
	const at = v.t % v.every;
	const start = v.every - ERASE_HOLD;
	if (at < start - ERASE_WARN) return { zones: FULL, warn: 0, gone: false };
	const plan = PLANS[v.plan];
	return { zones: plan[Math.floor(v.t / v.every) % plan.length], warn: clamp((at - start + ERASE_WARN) / ERASE_WARN, 0, 1), gone: at >= start };
}

const inside = (r: Rect, x: number, y: number, pad: number) => x > r.x + pad && x < r.x + r.w - pad && y > r.y + pad && y < r.y + r.h - pad;

export function erased(g: Game, x: number, y: number, pad = 0): boolean {
	return g.terrain.some((t) => {
		if (t.k !== 'void') return false;
		const state = voidState(t);
		return state.gone && state.zones.some((zone) => inside(zone, x, y, pad));
	});
}

const inGap = (w: Extract<Terrain, { k: 'wall' }>, x: number, r: number) => Math.abs(x - w.gapX) < w.gap / 2 - r;

/** Solid to bolts and shots. */
export function blocks(g: Game, x: number, y: number, r: number): boolean {
	return g.terrain.some((t) =>
		t.k === 'wreck' ? near(x, y, t.x, t.y, t.r + r - 1)
		: t.k === 'well' ? near(x, y, t.x, t.y, 8 + r)
		: t.k === 'wall' ? Math.abs(y - t.y) < WALL_H / 2 + r && !inGap(t, x, 0)
		: false);
}

const burning = (g: Game, x: number, y: number, r: number): boolean =>
	g.terrain.some((t) =>
		t.k === 'vent' ? ventState(t).hot > 0.12 && Math.abs(x - t.x) < VENT_W / 2 + r - 2
		: t.k === 'storm' ? t.strikes.some((s) => s.t > STRIKE_WARN && Math.abs((s.axis === 'x' ? x : y) - s.at) < STRIKE_W / 2 + r - 2)
		: false);

/** Damage per second the sector deals to a foe standing here. */
export const burn = (g: Game, x: number, y: number, r: number) => (burning(g, x, y, r) ? 7 : 0);

/** Whether a ship here is struck. */
export function harms(g: Game, x: number, y: number, r: number): boolean {
	return burning(g, x, y, r) || erased(g, x, y, 5) || g.terrain.some((t) =>
		g.relics?.phase && (t.k === 'wreck' || t.k === 'wall' || t.k === 'pod') ? false :
		t.k === 'wreck' ? near(x, y, t.x, t.y, t.r + r - 2)
		: t.k === 'well' ? near(x, y, t.x, t.y, 9 + r)
		: t.k === 'wall' ? Math.abs(y - t.y) < WALL_H / 2 + r && !inGap(t, x, r)
		: t.k === 'pod' ? near(x, y, t.x, t.y, 7 + r)
		: false);
}

/** How hard the sector drags at a point, in pixels per second. */
export function drag(g: Game, x: number, y: number): Vec {
	const out = { x: 0, y: 0 };
	for (const t of g.terrain) {
		if (t.k === 'current') out.x += t.now;
		if (t.k === 'well') {
			const dx = t.x - x;
			const dy = t.y - y;
			const d = Math.max(22, Math.hypot(dx, dy));
			const force = t.pull * Math.min(1, 80 / d);
			out.x += (dx / d) * force;
			out.y += (dy / d) * force;
		}
	}
	return out;
}

type Flying = Pick<Shot | Bolt, 'x' | 'y' | 'vx' | 'vy'>;

/** Bounces something off any mirror it crossed on its last step. */
export function reflect(g: Game, it: Flying): boolean {
	const x0 = it.x - it.vx * STEP;
	const y0 = it.y - it.vy * STEP;
	for (const t of g.terrain) {
		if (t.k !== 'mirror') continue;
		const ux = Math.cos(t.angle);
		const uy = Math.sin(t.angle);
		const before = (x0 - t.x) * -uy + (y0 - t.y) * ux;
		const after = (it.x - t.x) * -uy + (it.y - t.y) * ux;
		if (before * after > 0 || before === after) continue;
		const u = before / (before - after);
		const alongMirror = (lerp(x0, it.x, u) - t.x) * ux + (lerp(y0, it.y, u) - t.y) * uy;
		if (Math.abs(alongMirror) > t.len / 2) continue;
		const speed = it.vx * ux + it.vy * uy;
		it.vx = 2 * speed * ux - it.vx;
		it.vy = 2 * speed * uy - it.vy;
		it.x = x0 + it.vx * STEP * 0.5;
		it.y = y0 + it.vy * STEP * 0.5;
		t.flash = 0.16;
		return true;
	}
	return false;
}

/** Shots can pop a spore pod early, which is the only safe way to be rid of one. */
export function prick(g: Game, x: number, y: number, r: number, damage: number): boolean {
	for (const t of g.terrain) {
		if (t.k !== 'pod' || !near(x, y, t.x, t.y, 7 + r)) continue;
		t.hp -= damage;
		t.flash = 0.08;
		if (t.hp <= 0) {
			g.events.push({ kind: 'blast', x: t.x, y: t.y, r: 12, hue: 'rose' });
			if (rand(g) < 0.25) drop(g, 'charge', t.x, t.y);
		}
		return true;
	}
	return false;
}

export function stepTerrain(g: Game) {
	const spawn: Terrain[] = [];
	for (const t of g.terrain) {
		switch (t.k) {
			case 'belt':
				if ((t.t += STEP) < t.every) break;
				t.t = 0;
				spawn.push(wreck(g, between(g, 18, W - 18), -18, between(g, -6, 6), t.speed * between(g, 0.85, 1.2)));
				break;
			case 'wreck': t.x += t.vx * STEP; t.y += t.vy * STEP; t.turn += t.spin * STEP; break;
			case 'current': {
				t.t += STEP;
				const aim = t.every && Math.floor(t.t / t.every) % 2 ? -t.force : t.force;
				t.now += (aim - t.now) * Math.min(1, STEP * 1.6);
				break;
			}
			case 'vent': case 'dark': case 'void': t.t += STEP; break;
			case 'lamp': if ((t.y += t.vy * STEP) > H + t.r) { t.y = -t.r; t.x = between(g, 36, W - 36); } break;
			case 'well':
				t.t += STEP;
				t.x = t.home.x + Math.cos(t.t * 0.4) * t.orbit;
				t.y = t.home.y + Math.sin(t.t * 0.8) * t.orbit * 0.4;
				break;
			case 'mirror': t.angle += t.spin * STEP; t.flash = Math.max(0, t.flash - STEP); break;
			case 'storm':
				for (const s of t.strikes) s.t += STEP;
				t.strikes = t.strikes.filter((s) => s.t < STRIKE_LIFE);
				if ((t.t += STEP) < t.every) break;
				t.t = 0;
				for (let i = 0; i < t.cols; i++) {
					// The first stroke looks for the ship. The others fall where they like.
					const at = i === 0 ? clamp(g.ship.x + between(g, -14, 14), 8, W - 8) : between(g, 12, W - 12);
					t.strikes.push({ axis: 'x', at, t: -i * 0.12 });
				}
				for (let i = 0; i < t.rows; i++) t.strikes.push({ axis: 'y', at: between(g, 150, H - 24), t: -0.3 - i * 0.12 });
				break;
			case 'spores':
				if ((t.t += STEP) < t.every) break;
				t.t = 0;
				spawn.push({ k: 'pod', x: between(g, 22, W - 22), y: -8, vy: between(g, 30, 46), hp: 2, swell: 0, flash: 0 });
				break;
			case 'pod':
				t.flash = Math.max(0, t.flash - STEP);
				t.swell += STEP;
				t.y += t.vy * STEP * ease(clamp(1.4 - t.swell / POD_LIFE, 0, 1));
				if (t.swell < POD_LIFE) break;
				t.hp = 0;
				ring(g, t.x, t.y, 8, 54, rand(g) * 1.5);
				g.events.push({ kind: 'blast', x: t.x, y: t.y, r: 14, hue: 'rose' });
				break;
			case 'press':
				if ((t.t += STEP) < t.every) break;
				t.t = 0;
				// Never ask for a longer crossing than the ship can fly between two walls.
				t.last = clamp(t.last + pick(g, [-1, 1]) * between(g, 34, 84), t.gap / 2 + 8, W - t.gap / 2 - 8);
				spawn.push({ k: 'wall', y: -WALL_H, vy: t.speed, gap: t.gap, gapX: t.last, slide: t.slide * pick(g, [-1, 1]), t: 0 });
				break;
			case 'wall':
				t.t += STEP;
				t.y += t.vy * STEP;
				t.gapX += t.slide * STEP;
				if (t.gapX < t.gap / 2 + 6 || t.gapX > W - t.gap / 2 - 6) { t.slide *= -1; t.gapX = clamp(t.gapX, t.gap / 2 + 6, W - t.gap / 2 - 6); }
				break;
		}
	}
	g.terrain = [...g.terrain, ...spawn].filter((t) =>
		t.k === 'wreck' ? t.y < H + 22 && t.y > -40 && t.x > -30 && t.x < W + 30 : t.k === 'pod' ? t.hp > 0 && t.y < H + 12 : t.k === 'wall' ? t.y < H + WALL_H : true);
}
