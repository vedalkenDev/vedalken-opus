/** How a squad arrives, how it moves once it has formed up, and the routes trains of foes fly. */

import { H, W, clamp, ease, type Vec } from './world.ts';

export type Entry = 'drop' | 'pincer' | 'loop' | 'spiral' | 'flank' | 'scissor' | 'bloom' | 'rain' | 'serpent' | 'warp';
export type Drill = 'hover' | 'sway' | 'march' | 'carousel' | 'breathe' | 'conveyor' | 'pendulum' | 'swap' | 'ripple' | 'creep';
export type StreamPath = 'river' | 'arch' | 'hook' | 'eight' | 'cross' | 'swoop' | 'rails' | 'coil' | 'ladder' | 'halo';

/** A smooth curve through every point. */
export function along(path: readonly Vec[], u: number): Vec {
	const n = path.length - 1;
	const s = clamp(u, 0, 1) * n;
	const i = Math.min(n - 1, Math.floor(s));
	const t = s - i;
	const a = path[Math.max(0, i - 1)];
	const b = path[i];
	const c = path[i + 1];
	const d = path[Math.min(n, i + 2)];
	const blend = (p: number, q: number, r: number, v: number) =>
		0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - v) * t * t + (3 * q - p - 3 * r + v) * t * t * t);
	return { x: blend(a.x, b.x, c.x, d.x), y: blend(a.y, b.y, c.y, d.y) };
}

type Arrival = { path: readonly Vec[]; time: number; delay: number };
const v = (x: number, y: number): Vec => ({ x, y });
const MID = W / 2;

/** `i` is the foe's place in line and `n` the length of the line. */
export const ENTRIES: Record<Entry, (slot: Vec, i: number, n: number) => Arrival> = {
	drop: (s, i) => ({ path: [v(s.x, -24), v(s.x, s.y + 30), s], time: 1.15, delay: i * 0.07 }),
	pincer: (s, i) => {
		const side = i % 2 ? 1 : -1;
		return { path: [v(MID + side * 150, 120), v(MID + side * 78, 176), v(MID + side * 18, 128), s], time: 1.6, delay: Math.floor(i / 2) * 0.16 };
	},
	loop: (s, i) => {
		const side = s.x < MID ? -1 : 1;
		return {
			path: [v(MID, -24), v(MID, 96), v(MID + side * 58, 150), v(MID + side * 88, 84), v(MID + side * 34, 58), s],
			time: 2, delay: i * 0.12
		};
	},
	spiral: (s, i) => {
		const path: Vec[] = [];
		for (let k = 0; k < 7; k++) {
			const r = 190 * (1 - k / 7);
			const a = k * 1.15 + (i % 2 ? Math.PI : 0);
			path.push(v(s.x + Math.cos(a) * r, s.y - 20 + Math.sin(a) * r * 0.72));
		}
		return { path: [...path, s], time: 2.1, delay: i * 0.09 };
	},
	flank: (s, i) => {
		const side = s.x < MID ? -1 : 1;
		return { path: [v(MID + side * 134, H - 40), v(MID + side * 108, 190), v(MID + side * 100, 96), v(s.x, s.y - 14), s], time: 1.7, delay: i * 0.1 };
	},
	scissor: (s, i) => ({ path: [v(W - s.x, -24), v(W - s.x, 62), v(MID, 118), v(s.x, 88), s], time: 1.6, delay: i * 0.08 }),
	bloom: (s, i) => ({ path: [v(MID, 92), v(MID + (s.x - MID) * 1.25, 92 + (s.y - 92) * 1.25), s], time: 0.9, delay: 0.7 + i * 0.02 }),
	rain: (s, i, n) => ({ path: [v(s.x, -24), v(s.x, s.y + 12), v(s.x, s.y - 6), s], time: 0.8, delay: ((i * 7) % n) * 0.11 }),
	serpent: (s, i) => ({
		path: [v(26, -24), v(W - 34, 46), v(40, 104), v(W - 44, 160), v(MID, 96), s],
		time: 2.5, delay: i * 0.17
	}),
	warp: (s, i) => ({ path: [s, s], time: 0.8, delay: i * 0.05 })
};

/** Where a settled foe belongs `t` seconds after its squad formed. `home` is the middle of the squad. */
export const DRILLS: Record<Drill, (slot: Vec, home: Vec, t: number) => Vec> = {
	hover: (s, _, t) => v(s.x + Math.sin(t * 0.9) * 4, s.y + Math.sin(t * 1.7 + s.x * 0.05) * 2),
	sway: (s, _, t) => v(s.x + Math.sin(t * 0.75) * 24, s.y + Math.sin(t * 1.5) * 3),
	march: (s, _, t) => {
		// Side to side in steps, one row lower at each turn, until the block reaches its floor.
		const beat = Math.floor(t / 0.5);
		const phase = beat % 12;
		const x = (phase < 6 ? phase : 12 - phase) - 3;
		return v(s.x + x * 7, s.y + Math.min(8, Math.floor(beat / 6)) * 8);
	},
	carousel: (s, c, t) => {
		const a = t * 0.55;
		const dx = s.x - c.x;
		const dy = (s.y - c.y) * 1.5;
		return v(c.x + dx * Math.cos(a) - dy * Math.sin(a), c.y + (dx * Math.sin(a) + dy * Math.cos(a)) * 0.62);
	},
	breathe: (s, c, t) => {
		const k = 1 + Math.sin(t * 1.1) * 0.26;
		return v(c.x + (s.x - c.x) * k, c.y + (s.y - c.y) * (2 - k) + Math.sin(t * 1.1) * 8);
	},
	conveyor: (s, _, t) => {
		const row = Math.round(s.y / 18) % 2 ? 1 : -1;
		const span = W + 24;
		return v(((((s.x + row * t * 26 + 12) % span) + span) % span) - 12, s.y);
	},
	pendulum: (s, c, t) => {
		const a = Math.sin(t * 0.95) * 0.42;
		const dx = s.x - c.x;
		const dy = s.y + 60;
		return v(c.x + dx * Math.cos(a) + dy * Math.sin(a), -60 + dy * Math.cos(a) - dx * Math.sin(a) * 0.5);
	},
	swap: (s, _, t) => {
		const turn = Math.floor(t / 3.2);
		const u = ease(clamp((t / 3.2 - turn) * 3.2 - 2.2, 0, 1));
		const from = turn % 2 ? W - s.x : s.x;
		return v(from + (W - 2 * from) * u, s.y + Math.sin(u * Math.PI) * (s.x < MID ? 16 : -10));
	},
	ripple: (s, _, t) => v(s.x + Math.sin(t * 0.5) * 8, s.y + Math.sin(t * 2 - s.x * 0.06) * 13),
	creep: (s, _, t) => v(s.x + Math.sin(t * 1.2 + s.y * 0.1) * 12, s.y + Math.min(84, t * 3.4))
};

/** Routes from one edge to another. `lane` spaces trains that fly side by side. */
export const STREAMS: Record<StreamPath, (lane: number) => readonly Vec[]> = {
	river: () => [v(40, -20), v(176, 52), v(54, 124), v(188, 196), v(64, 262), v(120, H + 20)],
	arch: () => [v(-20, 214), v(26, 92), v(MID, 34), v(W - 26, 92), v(W + 20, 214)],
	hook: () => [v(52, -20), v(48, 130), v(76, 216), v(MID, 238), v(W - 76, 216), v(W - 48, 130), v(W - 52, -20)],
	eight: () => [v(MID, -20), v(192, 66), v(MID, 130), v(48, 196), v(MID, 238), v(192, 190), v(MID, 124), v(46, 64), v(-20, 24)],
	cross: () => [v(-20, 34), v(70, 92), v(160, 152), v(W + 20, 206)],
	swoop: () => [v(-20, 46), v(48, 96), v(MID, 226), v(W - 48, 96), v(W + 20, 46)],
	rails: (lane) => { const x = 30 + ((lane * 75) % 181); return [v(x, -20), v(x, 100), v(x, 210), v(x, H + 20)]; },
	coil: () => [v(W + 20, 60), v(MID, 36), v(40, 100), v(MID, 176), v(W - 64, 112), v(MID, 78), v(88, 112), v(MID, 170), v(MID, H + 20)],
	ladder: () => [v(-20, 52), v(MID, 50), v(W - 24, 58), v(W - 24, 98), v(MID, 104), v(24, 110), v(24, 150), v(MID, 158), v(W + 20, 160)],
	halo: () => {
		const path = [v(MID, -20)];
		for (let k = 0; k <= 14; k++) {
			const a = -Math.PI / 2 + (k / 7) * Math.PI * 2;
			path.push(v(MID + Math.cos(a) * 76, 112 + Math.sin(a) * 62));
		}
		return [...path, v(MID, -20)];
	}
};

/** A wingman banks away from the leader's target, leaving room to slip between the two paths. */
export function wingDive(from: Vec, target: Vec): Vec[] | null {
	const side = from.x < MID ? -1 : 1;
	const lane = target.x + side * 64;
	if (lane < 16 || lane > W - 16) return null;
	return [
		v(from.x, from.y), v(from.x, from.y - 18), v(MID + side * 94, from.y + 40),
		v(lane, target.y - 72), v(lane, target.y), v(lane + side * 12, H + 24)
	];
}
