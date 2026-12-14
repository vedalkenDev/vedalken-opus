/**
 * The ten guardians. Each is built from parts that can be shot, and each asks one question: what has
 * to happen before it can be hurt? Lanes, hands and wires are hazards that any of them may use.
 */

import { hatch } from './foes.ts';
import { wreck } from './terrain.ts';
import {
	DOWN, H, STEP, W, aim, award, between, clamp, drop, ease, fan, fire, lerp, mark, near, quarry, rand, ring, toSegment,
	type Game, type Vec
} from './world.ts';

export type BossId = 'wreckwright' | 'leviathan' | 'crucible' | 'lamplighter' | 'accretor' | 'parallax' | 'choir' | 'broodmatron' | 'escapement' | 'unwritten';

export type Part = {
	key: string;
	x: number; y: number; r: number;
	hp: number; max: number;
	/** The guardian falls when no vital part is left. */
	vital: boolean;
	/** Shots bounce off while this is false. */
	open: boolean;
	angle: number;
	flash: number;
	t: number;
};

export type Lane = { x: number; t: number; hold: number };
export type Hand = { angle: number; spin: number; t: number; hold: number };

export type Boss = {
	id: BossId;
	x: number; y: number;
	/** Seconds since it took its place. Negative while it arrives. */
	t: number;
	phase: number;
	/** Time spent changing form. The normal attack clock pauses during this interval. */
	change: number;
	/** What it is doing and for how long. Each guardian names its own acts. */
	act: string;
	beat: number;
	/** Counts shots or steps inside an act. */
	count: number;
	from: Vec; to: Vec;
	angle: number;
	parts: Part[];
	lanes: Lane[];
	hands: Hand[];
	trail: Vec[];
	/** How hard it drags the ship toward itself. */
	pull: number;
};

export const LANE_WARN = 1;
export const LANE_W = 24;
export const HAND_WARN = 1.2;
export const HAND_REACH = 300;
export const INTRO = 2.2;
export const TRANSFORM = 0.72;

// Each row is a beat of the last stand. Empty columns stay clear for the entire phrase.
const LAST_STAND: Record<BossId, number[][]> = {
	wreckwright: [[40, 200], [72, 168]],
	leviathan: [[16], [48], [80], [112], [144]],
	crucible: [[24, 96, 168], [48, 120, 192]],
	lamplighter: [[120], [88, 152], [56, 184]],
	accretor: [[16, 224], [48, 192], [80, 160]],
	parallax: [[48, 192], [120], [48, 192]],
	choir: [[32, 144], [80, 192], [32, 144]],
	broodmatron: [[64, 176], [88, 152], [120]],
	escapement: [[208], [176], [144], [112], [80]],
	unwritten: [[24, 216], [120], [48, 192], [120]]
};

export const fallen = new WeakMap<Game, { id: BossId; at: Vec; start: number }>();

const part = (key: string, r: number, hp: number, rest: Partial<Part> = {}): Part => ({ key, x: 0, y: 0, r, hp, max: hp, vital: false, open: true, angle: 0, flash: 0, t: 0, ...rest });
const alive = (b: Boss, key: string) => b.parts.filter((p) => p.hp > 0 && p.key === key);
const find = (b: Boss, key: string) => b.parts.find((p) => p.key === key && p.hp > 0);
const put = (p: Part | undefined, x: number, y: number) => { if (p) { p.x = x; p.y = y; } };

function act(b: Boss, name: string) {
	b.act = name;
	b.beat = 0;
	b.count = 0;
	b.from = { x: b.x, y: b.y };
}

/** True once each time the act passes another `gap` seconds, up to `times`. */
function every(b: Boss, gap: number, times = Infinity, after = 0): boolean {
	if (b.count >= times || b.beat < after + b.count * gap) return false;
	b.count += 1;
	return true;
}

function slide(b: Boss, time: number) {
	const u = ease(clamp(b.beat / time, 0, 1));
	b.x = lerp(b.from.x, b.to.x, u);
	b.y = lerp(b.from.y, b.to.y, u);
}

const pour = (g: Game, b: Boss, x: number, delay = 0, hold = 1.2) => b.lanes.push({ x: clamp(x, 14, W - 14), t: -delay, hold });
const sweepHand = (b: Boss, angle: number, spin: number, hold: number) => b.hands.push({ angle, spin, t: 0, hold });

type Design = {
	name: string;
	/** How it can be hurt. Shown before the fight and under its name in the records. */
	lesson: string;
	at: Vec;
	build: () => Part[];
	step: (g: Game, b: Boss) => void;
	/** Blocks a shot that is not over a part. */
	ward?: (b: Boss, x: number, y: number) => boolean;
	/** Reacts to a part that has just been destroyed. */
	broke?: (g: Game, b: Boss, p: Part) => void;
};

export const RING_R = 36;
export const gapOf = (b: Boss) => (b.phase === 3 ? 1.05 : 0.95);

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The Choir stands in a different figure for each number of voices left. */
const STANDS: Record<number, (t: number, i: number) => Vec> = {
	4: (t, i) => ({ x: [52, 188, 74, 166][i] + Math.sin(t * 0.6) * 10, y: [48, 48, 118, 118][i] + Math.sin(t * 0.9 + i) * 5 }),
	3: (t, i) => ({ x: 120 + Math.cos(t * 0.45 + (i * Math.PI * 2) / 3) * 72, y: 96 + Math.sin(t * 0.45 + (i * Math.PI * 2) / 3) * 44 }),
	2: (t, i) => ({ x: 120 + (i ? 1 : -1) * (58 + Math.sin(t * 0.7) * 18), y: 74 + (1 - Math.cos(t * 0.55)) * 46 }),
	1: (t) => ({ x: 120 + Math.sin(t * 0.9) * 84, y: 78 + Math.sin(t * 1.7) * 26 })
};

export const chorusLinks = (b: Boss): [Part, Part][] => {
	const live = alive(b, 'pylon');
	if (live.length < 2) return [];
	if (live.length === 2) return [[live[0], live[1]]];
	if (live.length === 3) return [[live[0], live[1]], [live[1], live[2]], [live[2], live[0]]];
	return [[live[0], live[1]], [live[2], live[3]]];
};
export const chorusLive = (b: Boss): 'off' | 'warm' | 'live' => { const at = b.beat % 4.2; return b.change || b.t < 0 || at < 1.8 ? 'off' : at < 2.7 ? 'warm' : 'live'; };

export const BOSSES: Record<BossId, Design> = {
	wreckwright: {
		name: 'The Wreckwright', lesson: 'Break both claws to open its core.', at: { x: 120, y: 58 },
		build: () => [part('claw', 12, 18, { vital: true, angle: -1 }), part('claw', 12, 18, { vital: true, angle: 1 }), part('core', 17, 52, { vital: true, open: false })],
		step(g, b) {
			const claws = alive(b, 'claw');
			const core = find(b, 'core');
			if (core) core.open = claws.length === 0;
			if (claws.length) {
				b.x = 120 + Math.sin(b.t * 0.6) * 30;
				claws.forEach((c) => {
					// Winds up for most of a second with its load on show, then lets go.
					c.t += STEP;
					const cycle = (c.t + (c.angle > 0 ? 1.5 : 0)) % 3;
					const wind = clamp((cycle - 1.9) / 0.8, 0, 1);
					put(c, b.x + c.angle * (58 + Math.sin(b.t * 1.3) * 6), b.y + 26 - wind * 20);
					if (cycle >= 2.7 && cycle - STEP < 2.7) {
						const a = aim(g, c.x, c.y);
						g.terrain.push(wreck(g, c.x, c.y + 10, Math.cos(a) * 118, Math.sin(a) * 118));
					}
				});
				if (b.act !== 'claws') act(b, 'claws');
				if (every(b, 2.4, Infinity, 1)) fan(g, b.x, b.y + 12, aim(g, b.x, b.y), claws.length === 1 ? 5 : 3, 0.8, 76);
			} else if (b.act === 'dash') {
				slide(b, 0.9);
				if (b.beat > 0.9) { act(b, 'dump'); }
			} else if (b.act === 'dump') {
				if (every(b, 0.34, b.phase === 3 ? 5 : 3, 0.25)) {
					g.terrain.push(wreck(g, b.x + (b.count - 2) * 34, b.y + 12, (b.count - 2) * 8, 74));
					fan(g, b.x, b.y + 12, aim(g, b.x, b.y), 4, 1.1, 82);
				}
				if (b.beat > 2.4) { b.to = { x: clamp(quarry(g).x + between(g, -30, 30), 40, 200), y: between(g, 48, 78) }; act(b, 'dash'); }
			} else act(b, 'dump');
			put(core, b.x, b.y);
		}
	},
	leviathan: {
		name: 'Nacre Leviathan', lesson: 'Only the head can be killed. The coils get in the way.', at: { x: 120, y: 112 + Math.sin(1) * 66 },
		build: () => [part('head', 13, 250, { vital: true }), ...Array.from({ length: 9 }, () => part('coil', 9, 14))],
		step(g, b) {
			b.angle += STEP * [0.62, 0.78, 0.95][b.phase - 1];
			b.x = 120 + Math.sin(b.angle * 1.1) * 88;
			b.y = 112 + Math.sin(b.angle * 1.73 + 1) * 66;
			const last = b.trail[b.trail.length - 1] ?? { x: b.x, y: b.y };
			if (!b.trail.length || Math.hypot(b.x - last.x, b.y - last.y) > 3) b.trail.push({ x: b.x, y: b.y });
			if (b.trail.length > 60) b.trail.shift();
			const head = find(b, 'head');
			if (head) { put(head, b.x, b.y); head.angle = Math.atan2(b.y - last.y, b.x - last.x); }
			b.parts.filter((p) => p.key === 'coil').forEach((c, i) => {
				const at = b.trail[Math.max(0, b.trail.length - 1 - (i + 1) * 5)] ?? b;
				put(c, at.x, at.y);
				c.t = Math.max(0, c.t - STEP);
			});
			const cycle = b.t % 5;
			if (cycle < STEP) act(b, 'spit');
			if (cycle >= 2.4 && b.act === 'spit') act(b, 'ripple');
			if (b.act === 'spit' && every(b, 0.55, b.phase + 1, 0.5)) fan(g, b.x, b.y, aim(g, b.x, b.y), 3, 0.5, 92);
			if (b.act === 'ripple' && every(b, 0.18, 9, 0.2)) {
				const c = b.parts[b.count];
				if (c?.hp > 0) {
					c.t = 0.25;
					fire(g, c.x, c.y, DOWN, 70);
					if (b.phase > 1) for (const a of [0.35, Math.PI - 0.35]) fire(g, c.x, c.y, a, 62);
				}
			}
			if (b.phase === 3 && Math.floor(b.t / 1.6) !== Math.floor((b.t - STEP) / 1.6)) fire(g, b.x, b.y, DOWN, 14, 'mine', 6);
		},
		broke(g, _, p) { ring(g, p.x, p.y, 6, 54, rand(g)); }
	},
	crucible: {
		name: 'The Crucible', lesson: 'It opens its mouth after it pours.', at: { x: 120, y: 54 },
		build: () => [part('mouth', 15, 190, { vital: true, open: false }), part('wall', 17, 1, { open: false, angle: -1 }), part('wall', 17, 1, { open: false, angle: 1 })],
		step(g, b) {
			const mouth = find(b, 'mouth');
			if (b.act === '') act(b, 'pour');
			if (b.act === 'pour') {
				if (b.count === 0) {
					b.count = 1;
					const x = quarry(g).x;
					if (b.phase === 1) [x, x - 78, x + 78].forEach((at) => at > 4 && at < W - 4 && pour(g, b, at));
					else {
						// The later pours walk across the arena and leave one way out.
						const dir = rand(g) < 0.5 ? 1 : -1;
						const skip = Math.floor(between(g, 1, 5));
						for (let i = 0; i < 6; i++) if (i !== skip) pour(g, b, dir > 0 ? 20 + i * 40 : 220 - i * 40, i * 0.2, 1.1);
					}
				}
				if (b.beat > (b.phase === 1 ? 2 : 2.8)) act(b, 'yawn');
			} else {
				if (b.phase > 1) b.x = 120 + Math.sin(b.t * 0.8) * 44;
				if (every(b, [0.62, 0.5, 0.4][b.phase - 1], Infinity, 0.5)) {
					fan(g, b.x, b.y + 16, DOWN + Math.sin(b.beat * 2.2) * 0.5, 3 + (b.phase > 1 ? 1 : 0), 0.9, 84, 'ember');
				}
				if (b.phase === 3 && Math.abs(b.beat - 1.6) < STEP / 2) pour(g, b, quarry(g).x);
				if (b.beat > 3.6) act(b, 'pour');
			}
			if (mouth) { mouth.open = b.act === 'yawn'; mouth.t = clamp(mouth.t + (mouth.open ? STEP : -STEP) * 5, 0, 1); }
			put(mouth, b.x, b.y + 13);
			for (const w of alive(b, 'wall')) put(w, b.x + w.angle * 25, b.y - 2);
		}
	},
	lamplighter: {
		name: 'The Lamplighter', lesson: 'It can only be hurt while its lamp burns.', at: { x: 120, y: 70 },
		build: () => [part('lamp', 14, 280, { vital: true, open: false })],
		step(g, b) {
			const lamp = find(b, 'lamp');
			if (b.act === '') act(b, 'burn');
			if (b.act === 'burn') {
				b.x = b.from.x + Math.sin(b.beat * 1.3) * 12;
				const gap = [0.2, 0.17, 0.15][b.phase - 1];
				if (b.phase === 3 && b.hands.length === 0 && b.beat < 0.1) sweepHand(b, DOWN + (b.x < 120 ? 1.1 : -1.1), b.x < 120 ? -0.62 : 0.62, 3);
				if (every(b, gap, Infinity, 0.6)) {
					b.angle += 0.31;
					for (let arm = 0; arm < (b.phase === 3 ? 2 : 3); arm++) fire(g, b.x, b.y, b.angle + (arm * Math.PI * 2) / (b.phase === 3 ? 2 : 3), 58);
				}
				if (b.beat > 4.2) {
					b.to = { x: clamp(W - b.x + between(g, -40, 40), 44, 196), y: between(g, 54, 108) };
					act(b, 'drift');
				}
			} else {
				slide(b, 1.8);
				if (every(b, 0.7, 2 + (b.phase > 1 ? 1 : 0), 0.4)) fan(g, b.x, b.y, aim(g, b.x, b.y), 3, 0.34, 96);
				if (b.beat > 2.2) {
					act(b, 'burn');
					if (b.phase > 1 && !alive(b, 'false').length) {
						b.parts = [...b.parts.filter((p) => p.key !== 'false'), ...[-1, 1].map((side) => part('false', 11, 14, { x: clamp(b.x + side * 74, 26, W - 26), y: b.y + 26 }))];
					}
				}
			}
			if (lamp) { lamp.open = b.act === 'burn'; lamp.t = clamp(lamp.t + (lamp.open ? STEP : -STEP) * 4, 0, 1); }
			put(lamp, b.x, b.y);
		},
		broke(g, _, p) { if (p.key === 'false') ring(g, p.x, p.y, 10, 66, rand(g)); }
	},
	accretor: {
		name: 'Accretor', lesson: 'Strip its ring. The core gives once three shards are left.', at: { x: 120, y: 92 },
		build: () => [...Array.from({ length: 8 }, (_, i) => part('shard', 8, 10, { angle: (i / 8) * Math.PI * 2 })), part('core', 14, 200, { vital: true, open: false })],
		step(g, b) {
			const shards = alive(b, 'shard');
			const core = find(b, 'core');
			b.angle += STEP * (0.8 + b.phase * 0.2);
			for (const s of shards) put(s, b.x + Math.cos(b.angle + s.angle) * 44, b.y + Math.sin(b.angle + s.angle) * 34);
			if (core) core.open = shards.length <= 3;
			put(core, b.x, b.y);
			b.pull += ((b.act === 'inhale' ? 62 : shards.length > 3 ? 26 : 0) - b.pull) * STEP * 3;
			if (b.act === '') act(b, 'orbit');
			if (b.act === 'orbit') {
				if (every(b, 1.3, 3, 0.8)) {
					const s = shards[b.count % Math.max(1, shards.length)];
					if (s) fan(g, s.x, s.y, aim(g, s.x, s.y), b.phase === 1 ? 2 : 3, 0.4, 88);
					else fan(g, b.x, b.y, aim(g, b.x, b.y), 5, 0.9, 84);
				}
				if (b.beat > 4.4) act(b, shards.length > 3 ? 'inhale' : 'spent');
			} else if (b.act === 'inhale') {
				if (b.beat > 2) { for (let i = 0; i < b.phase; i++) ring(g, b.x, b.y, 12, 56 + i * 20, b.angle + i * 0.26); act(b, 'orbit'); }
			} else {
				// It has run out of ring. It throws what light it has, then gathers more.
				if (every(b, 0.5, 8)) ring(g, b.x, b.y, 6, 70, b.count * 0.3);
				if (b.beat < 4.6) return;
				b.parts = [...Array.from({ length: 5 + b.phase }, (_, i) => part('shard', 8, 10, { angle: (i / (5 + b.phase)) * Math.PI * 2 })), ...b.parts.filter((p) => p.key === 'core')];
				act(b, 'orbit');
			}
		}
	},
	parallax: {
		name: 'Parallax', lesson: 'Three images. The true one faces left.', at: { x: 120, y: 72 },
		build: () => [part('true', 13, 280, { vital: true, t: 0 }), part('false', 13, 14, { t: 1 }), part('false', 13, 14, { t: 2 })],
		step(g, b) {
			// Each image keeps a place number in `t`. A shuffle deals the places again.
			const spots = [0, 1, 2].map((i) => ({
				x: 120 + (i - 1) * 72 + Math.sin(b.t * 0.9 + i * 2) * 10, y: 62 + (i === 1 ? 26 : 0) + Math.sin(b.t * 1.3 + i) * 8
			}));
			if (b.act === '') act(b, 'show');
			for (const p of b.parts) {
				const to = spots[p.t];
				p.x += (to.x - p.x) * STEP * (b.act === 'shuffle' ? 4.2 : 7);
				p.y += (to.y + (b.act === 'shuffle' ? Math.sin(b.beat * 3.2) * 24 : 0) - p.y) * STEP * 6;
			}
			const core = find(b, 'true');
			if (core) { b.x = core.x; b.y = core.y; }
			if (b.act === 'shuffle') {
				if (b.beat > 1.1) act(b, 'show');
				return;
			}
			if (every(b, [1.1, 0.95, 0.8][b.phase - 1], Infinity, 0.6)) {
				const odd = b.count % 2 === 1;
				for (const p of b.parts) if (p.hp > 0) {
					if (b.phase === 3 && odd) ring(g, p.x, p.y, 7, 66, b.count * 0.2);
					else fan(g, p.x, p.y + 8, odd ? aim(g, p.x, p.y) : DOWN, b.phase === 1 ? 2 : 3, 0.5, 86);
				}
			}
			if (b.beat < (b.phase === 1 ? 5.2 : 4.2)) return;
			const deal = [0, 1, 2].sort(() => rand(g) - 0.5);
			b.parts = [...b.parts.filter((p) => p.key === 'true'), ...[0, 1].map(() => part('false', 13, 14, { x: b.x, y: b.y }))];
			b.parts.forEach((p, i) => (p.t = deal[i]));
			act(b, 'shuffle');
		},
		broke(g, _, p) { if (p.key === 'false') fan(g, p.x, p.y, aim(g, p.x, p.y), 7, 1.4, 96); }
	},
	choir: {
		name: 'Voltaic Choir', lesson: 'Four voices. The song changes each time one stops.', at: { x: 120, y: 80 },
		build: () => Array.from({ length: 4 }, () => part('pylon', 11, 64, { vital: true })),
		step(g, b) {
			const live = alive(b, 'pylon');
			const n = live.length;
			live.forEach((p, i) => {
				const to = STANDS[n]?.(b.t, i) ?? b;
				p.x += (to.x - p.x) * STEP * 3;
				p.y += (to.y - p.y) * STEP * 3;
				p.t = Math.max(0, p.t - STEP);
			});
			if (b.act === '') act(b, 'sing');
			if (!every(b, [0.42, 0.62, 0.8, 0.95][n - 1] ?? 1, Infinity, 0.5)) return;
			const p = live[b.count % n];
			p.t = 0.4;
			if (n === 4) fan(g, p.x, p.y, aim(g, p.x, p.y), 3, 0.5, 84);
			else if (n === 3) ring(g, p.x, p.y, 8, 60, b.count * 0.4);
			else if (n === 2) for (const a of [DOWN - 0.5, DOWN, DOWN + 0.5]) fire(g, p.x, p.y, a, 100, 'needle');
			else {
				fan(g, p.x, p.y, aim(g, p.x, p.y), 4, 0.9, 98);
				if (b.count % 4 === 0) pour(g, b, quarry(g).x, 0, 0.6);
			}
		}
	},
	broodmatron: {
		name: 'The Broodmatron', lesson: 'Burst her sacs before they hatch. She is soft with two or fewer.', at: { x: 120, y: 52 },
		build: () => [...[-56, -32, 32, 56].map((x) => part('sac', 9, 10, { angle: x })), part('body', 20, 220, { vital: true, open: false })],
		step(g, b) {
			const body = find(b, 'body');
			for (const s of b.parts) {
				if (s.key !== 'sac') continue;
				put(s, b.x + s.angle, b.y + (Math.abs(s.angle) > 40 ? 6 : 24));
				s.t += STEP;
				if (s.hp <= 0) { if (s.t > 9) { s.hp = s.max; s.t = 0; } continue; }
				if (s.t < 6) continue;
				s.t = 0;
				if (g.foes.length < 12) for (const vx of [-50, 0, 50]) hatch(g, 'fry', s, { k: 'free', vx, vy: 40 }, { slot: { x: s.x, y: s.y } });
			}
			if (body) body.open = alive(b, 'sac').length <= 2;
			if (b.act === '') act(b, 'brood');
			if (b.act === 'brood') {
				b.x = 120 + Math.sin(b.t * 0.55) * 34;
				b.y += (52 - b.y) * STEP * 3;
				if (every(b, [1.7, 1.4, 1.2][b.phase - 1], 4, 0.6)) fan(g, b.x, b.y + 16, DOWN, 5 + b.phase, 1.7, 66);
				if (b.beat > 6.4) act(b, b.phase === 1 ? 'spore' : 'lunge');
			} else if (b.act === 'spore') {
				if (every(b, 0.4, 3)) g.terrain.push({ k: 'pod', x: between(g, 30, W - 30), y: b.y + 20, vy: 44, hp: 2, swell: 0, flash: 0 });
				if (b.beat > 1.4) act(b, 'brood');
			} else {
				if (b.count === 0) { b.count = 1; b.to = { x: clamp(quarry(g).x, 44, 196), y: 176 }; mark(g, 'lane', b.to.x, H / 2, 46, H, 0.9); }
				if (b.beat < 0.9) b.x += (b.to.x - b.x) * STEP * 4;
				else if (b.beat < 1.5) b.y = lerp(52, b.to.y, ease((b.beat - 0.9) / 0.6));
				else if (b.beat < 2.6) { if (b.count === 1) { b.count = 2; ring(g, b.x, b.y, 12, 64); } }
				else if (b.y > 56) b.y -= 130 * STEP;
				else act(b, b.phase === 3 ? 'spore' : 'brood');
			}
			put(body, b.x, b.y);
		},
		broke(g, _, p) { if (p.key === 'sac') { p.t = 0; if (rand(g) < 0.2) drop(g, 'charge', p.x, p.y); } }
	},
	escapement: {
		name: 'The Escapement', lesson: 'Fire through the gap when the ring brings it round.', at: { x: 120, y: 100 },
		build: () => [part('core', 13, 90, { vital: true })],
		step(g, b) {
			// The ring advances in ticks, so the gap can be read and met.
			const tick = [0.62, 0.5, 0.46][b.phase - 1];
			const n = Math.floor(b.t / tick);
			const u = clamp((b.t / tick - n) * 3, 0, 1);
			b.angle = (n - 1 + ease(u)) * 0.46;
			b.x = 120 + (b.phase > 1 ? Math.sin(b.t * 0.5) * 34 : 0);
			const core = find(b, 'core');
			put(core, b.x, b.y);
			if (b.act === '') act(b, 'chime');
			if (b.act === 'chime') {
				if (every(b, 0.9, 4, 0.5)) {
					if (b.count % 2) fan(g, b.x, b.y, aim(g, b.x, b.y), 5, 1, 84);
					else ring(g, b.x, b.y, 10, 60, b.t);
				}
				if (b.beat > 4) act(b, 'hands');
			} else {
				if (b.count === 0) {
					b.count = 1;
					const dir = rand(g) < 0.5 ? 1 : -1;
					const start = DOWN - dir * 1.15;
					sweepHand(b, start, dir * 0.42, 4.4);
					if (b.phase > 1) sweepHand(b, start + Math.PI, dir * 0.42, 4.4);
					if (b.phase === 3) sweepHand(b, start + dir * 1.5, dir * 0.42, 4.4);
				}
				if (b.beat > 1.6 && every(b, 1.2, 4, 0.4)) fan(g, b.x, b.y, aim(g, b.x, b.y), 3, 0.4, 76);
				if (b.beat > 5.8) act(b, 'chime');
			}
		},
		ward: (b, x, y) => {
			const d = Math.hypot(x - b.x, y - b.y);
			return Math.abs(d - RING_R) < 5 && Math.abs(wrap(Math.atan2(y - b.y, x - b.x) - b.angle)) > gapOf(b);
		}
	},
	unwritten: {
		name: 'The Unwritten', lesson: 'It remembers the others. Strike while its eye is open.', at: { x: 120, y: 62 },
		build: () => [part('eye', 16, 340, { vital: true, open: false })],
		step(g, b) {
			const eye = find(b, 'eye');
			if (!eye) return;
			// Four pages, so it keeps its own count instead of the usual three phases.
			const page = 4 - Math.min(3, Math.floor((eye.hp / eye.max) * 4 - 1e-6));
			if (page !== b.angle) {
				b.angle = page;
				b.lanes = [];
				b.hands = [];
				b.parts = [eye];
				g.terrain = page === 1 ? [{ k: 'void', plan: 'halves', every: 6.4, t: 0 }] : page === 3 ? [{ k: 'dark', sight: 54, every: 0, t: 0 }] : page === 4 ? [{ k: 'void', plan: 'quarters', every: 5.6, t: 0 }] : [];
				act(b, 'shut');
			}
			if (b.act === '' || b.act === 'shut') {
				b.x += (120 - b.x) * STEP * 2;
				if (b.beat > 1.5) act(b, 'open');
			} else {
				if (page === 1) {
					if (every(b, 0.85, 5, 0.4)) fan(g, b.x, b.y + 8, aim(g, b.x, b.y), 4, 0.8, 80);
				} else if (page === 2) {
					if (b.count === 0 && every(b, 1, 1)) [quarry(g).x, quarry(g).x - 84, quarry(g).x + 84].forEach((x) => x > 4 && x < W - 4 && pour(g, b, x));
					if (b.beat > 1.4 && every(b, 0.8, 5, 0.6)) {
						const a = aim(g, b.x, b.y);
						if (b.count % 2) fan(g, b.x, b.y, a, 5, 1.1, 82, 'ember');
						else g.terrain.push(wreck(g, b.x, b.y + 12, Math.cos(a) * 100, Math.sin(a) * 100));
					}
				} else if (page === 3) {
					if (b.hands.length === 0 && b.beat < 0.1) { const dir = rand(g) < 0.5 ? 1 : -1; sweepHand(b, DOWN - dir * 1.1, dir * 0.5, 3.4); }
					if (every(b, 0.22, 18, 0.5)) for (const arm of [0, 2.1, 4.2]) fire(g, b.x, b.y, b.count * 0.29 + arm, 60);
				} else {
					b.x = 120 + Math.sin(b.t * 0.8) * 60;
					if (!alive(b, 'false').length && b.beat < 0.1) b.parts = [...[-1, 1].map((side) => part('false', 12, 14, { angle: side })), eye];
					if (every(b, 0.5, 9, 0.3)) {
						const from = [eye, ...alive(b, 'false')][b.count % (1 + alive(b, 'false').length)];
						if (b.count % 3 === 0) ring(g, from.x, from.y, 9, 62, b.count * 0.2);
						else fan(g, from.x, from.y, aim(g, from.x, from.y), 3, 0.5, 92);
					}
				}
				if (b.beat > 4.8) act(b, 'shut');
			}
			eye.open = b.act === 'open';
			eye.t = clamp(eye.t + (eye.open ? STEP : -STEP) * 4, 0, 1);
			put(eye, b.x, b.y);
			for (const p of alive(b, 'false')) put(p, W - b.x + p.angle * 46, b.y + 30);
		},
		broke(g, _, p) { if (p.key === 'false') ring(g, p.x, p.y, 8, 70); }
	}
};

export const BOSS_IDS = Object.keys(BOSSES) as BossId[];

export function summon(g: Game, id: BossId): Boss {
	const d = BOSSES[id];
	const ease = (g.assist ? 0.75 : 1) * (g.legs[g.leg].twists.includes('plated') ? 1.3 : 1);
	const parts = d.build().map((p) => ({ ...p, hp: p.hp * ease, max: p.max * ease, x: d.at.x, y: d.at.y }));
	const b: Boss = { id, x: d.at.x, y: d.at.y, t: -INTRO, phase: 1, change: 0, act: '', beat: 0, count: 0, from: { ...d.at }, to: { ...d.at }, angle: 0, parts, lanes: [], hands: [], trail: [], pull: 0 };
	settle(b);
	return b;
}

/** 1 to 0 across every vital part, for the bar at the top of the screen. */
export function vigor(b: Boss): number {
	const vital = b.parts.filter((p) => p.vital);
	return vital.reduce((sum, p) => sum + Math.max(0, p.hp), 0) / vital.reduce((sum, p) => sum + p.max, 0);
}

export function stepBoss(g: Game) {
	const b = g.boss;
	if (!b) return;
	if (!b.change) b.t += STEP;
	for (const p of b.parts) p.flash = Math.max(0, p.flash - STEP);
	// It arrives unable to hurt or be hurt, with its parts already in place.
	const arriving = b.t < 0;
	if (!arriving && !b.change) b.beat += STEP;
	for (const l of b.lanes) l.t += STEP;
	b.lanes = b.lanes.filter((l) => l.t < LANE_WARN + l.hold);
	for (const h of b.hands) { h.t += STEP; if (h.t > HAND_WARN) h.angle += h.spin * STEP; }
	b.hands = b.hands.filter((h) => h.t < HAND_WARN + h.hold);
	if (arriving) return;
	if (b.change) {
		b.change += STEP;
		if (b.change >= TRANSFORM && !b.lanes.length) b.change = 0;
		return;
	}
	BOSSES[b.id].step(g, b);
	const v = vigor(b);
	const phase = v > 0.66 ? 1 : v > 0.33 ? 2 : 3;
	if (phase <= b.phase) return;
	b.phase = phase;
	if (b.id === 'choir') act(b, 'sing');
	b.change = STEP;
	b.lanes = [];
	b.hands = [];
	b.pull = 0;
	g.bolts = [];
	if (phase === 3) {
		LAST_STAND[b.id].forEach((row, i) => {
			for (const x of row) pour(g, b, x, i * 0.24, 0.42);
		});
	}
	g.events.push({ kind: 'phase', phase });
	g.shake = 0.3;
}

/** Where each part hangs before the fight starts. */
function settle(b: Boss) {
	if (b.id === 'leviathan') {
		for (let i = 45; i >= 0; i--) {
			const a = i / 30;
			b.trail.push({ x: b.x - Math.sin(a) * 90, y: b.y - (1 - Math.cos(a)) * 90 });
		}
		b.parts.forEach((p, i) => Object.assign(p, b.trail[45 - i * 5]));
		return;
	}
	for (const [i, p] of b.parts.entries()) {
		if (b.id === 'choir') Object.assign(p, STANDS[4](0, i));
		else if (b.id === 'wreckwright' && p.key === 'claw') put(p, b.x + p.angle * 58, b.y + 26);
		else if (b.id === 'accretor' && p.key === 'shard') put(p, b.x + Math.cos(p.angle) * 44, b.y + Math.sin(p.angle) * 34);
		else if (b.id === 'broodmatron' && p.key === 'sac') put(p, b.x + p.angle, b.y + (Math.abs(p.angle) > 40 ? 6 : 24));
		else if (b.id === 'crucible') put(p, b.x + (p.key === 'wall' ? p.angle * 25 : 0), b.y + (p.key === 'wall' ? -2 : 13));
		else if (b.id === 'parallax') put(p, 120 + (p.t - 1) * 72, 62 + (p.t === 1 ? 26 : 0));
		else put(p, b.x, b.y);
	}
}

/** Resolves a shot against the guardian. Null when it touched nothing. */
export function strikeBoss(g: Game, x: number, y: number, r: number, damage: number): 'dead' | 'hurt' | 'blocked' | null {
	const b = g.boss;
	if (!b || b.t < 0) return null;
	const d = BOSSES[b.id];
	if (d.ward?.(b, x, y)) return 'blocked';
	const p = b.parts.find((o) => o.hp > 0 && near(x, y, o.x, o.y, o.r + r));
	if (!p) return null;
	if (!p.open) { p.flash = 0.04; return 'blocked'; }
	p.hp -= damage;
	p.flash = 0.06;
	award(g, 5);
	if (p.hp > 0) return 'hurt';
	p.hp = 0;
	g.events.push({ kind: 'blast', x: p.x, y: p.y, r: p.r * 1.6, hue: 'violet' });
	d.broke?.(g, b, p);
	if (b.parts.some((o) => o.vital && o.hp > 0)) { if (p.vital) g.shake = 0.35; return 'hurt'; }
	fallen.set(g, { id: b.id, at: { x: p.x, y: p.y }, start: g.t });
	return 'dead';
}

export const laneHot = (l: Lane) => l.t > LANE_WARN;

/** Whether the guardian or anything it controls is touching the ship. */
export function bossHarms(g: Game, x: number, y: number, r: number): boolean {
	const b = g.boss;
	if (!b || b.t < 0) return false;
	return b.parts.some((p) => p.hp > 0 && near(x, y, p.x, p.y, p.r + r - 3))
		|| b.lanes.some((l) => laneHot(l) && Math.abs(x - l.x) < LANE_W / 2 + r - 2)
		|| b.hands.some((h) => h.t > HAND_WARN && toSegment(x, y, b.x + Math.cos(h.angle) * 18, b.y + Math.sin(h.angle) * 18, b.x + Math.cos(h.angle) * HAND_REACH, b.y + Math.sin(h.angle) * HAND_REACH) < r + 2)
		|| (b.id === 'choir' && chorusLive(b) === 'live' && chorusLinks(b).some(([p, q]) => toSegment(x, y, p.x, p.y, q.x, q.y) < r + 1.5));
}
