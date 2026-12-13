/**
 * The six places the Knight walks through. Each theme paints its own masonry, trims, landmarks and
 * weather once into small canvases. Drawing a frame only copies them and adds a few moving pieces.
 *
 * Landmarks stay hazier than the actors, every walkable top keeps its bright edge, and everything
 * that moves is a function of `t`, so a pause or reduced motion holds the whole scene still.
 */
import { rect, type Ink } from './art.ts';
import type { Level, Theme } from './atlas.ts';
import { blocks, T, TILE, type Terrain } from './physics.ts';

export type Palette = {
	night: string;
	haze: string;
	mid: string;
	rock: string;
	seam: string;
	edge: string;
	metal: string;
};
export const palettes: Record<Theme, Palette> = {
	ramparts: { night: '#12152e', haze: '#bb7669', mid: '#37374e', rock: '#464858', seam: '#2a2c41', edge: '#c7ad8a', metal: '#807481' },
	catacombs: { night: '#081926', haze: '#255053', mid: '#152e38', rock: '#354958', seam: '#1b293b', edge: '#80b5a5', metal: '#556b72' },
	foundry: { night: '#261c30', haze: '#974f46', mid: '#432f3a', rock: '#54434a', seam: '#302936', edge: '#e3a16b', metal: '#86706a' },
	gardens: { night: '#122b40', haze: '#508784', mid: '#25464b', rock: '#465451', seam: '#2e3742', edge: '#b7d490', metal: '#7a916f' },
	citadel: { night: '#191733', haze: '#665076', mid: '#302d4c', rock: '#4e455d', seam: '#30293e', edge: '#d0b3ba', metal: '#86768c' },
	throne: { night: '#1c1630', haze: '#88566e', mid: '#372c49', rock: '#4e4258', seam: '#2a273e', edge: '#e8c08d', metal: '#9c7e84' }
};

// ---------------------------------------------------------------------------------------------
// A pixel painter: shapes yield horizontal runs, paints choose a colour per pixel.

type Sheet = { w: number; h: number; px: Uint32Array };
type Shape = (run: (y: number, from: number, to: number) => void) => void;
/** A packed colour, or 0 to leave the pixel alone. */
type Paint = (x: number, y: number) => number;
/** 0 is the darkest step of a ramp and 1 the lightest. */
type Light = (x: number, y: number) => number;

const mod = (n: number, m: number) => ((n % m) + m) % m;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function pack(hex: string): number {
	const n = parseInt(hex.slice(1, 7), 16);
	const a = hex.length > 7 ? parseInt(hex.slice(7), 16) : 255;
	return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}
function blend(a: number, b: number, k: number): number {
	let out = a & 0xff000000;
	for (const shift of [0, 8, 16]) {
		const from = (a >>> shift) & 255;
		out |= Math.round(from + (((b >>> shift) & 255) - from) * k) << shift;
	}
	return out >>> 0;
}
/** Repeatable scatter, so a place looks the same on every visit. */
function grit(x: number, y: number, seed = 0): number {
	let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed + 1, 1274126177);
	n = Math.imul(n ^ (n >>> 13), 1274126177);
	return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/** Smooth scatter that repeats every `period` pixels. */
function murk(x: number, y: number, cell: number, period: number, seed = 0): number {
	const n = period / cell;
	const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
	const ease = (u: number) => u * u * (3 - 2 * u);
	const u = ease(x / cell - gx), v = ease(y / cell - gy);
	const at = (i: number, j: number) => grit(mod(gx + i, n), mod(gy + j, n), seed);
	return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const screen = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const flat = (hex: string): Paint => {
	const ink = pack(hex);
	return () => ink;
};
/** Shades through a ramp of colours. Neighbouring steps meet in an ordered dither. */
function tone(ramp: readonly string[], light: Light, dither = 0.6): Paint {
	const inks = ramp.map(pack);
	return (x, y) => inks[clamp(Math.floor(light(x, y) * (inks.length - 1) + 0.5 + (screen(x, y) - 0.5) * dither), 0, inks.length - 1)];
}

const box = (x: number, y: number, w: number, h: number): Shape => (run) => {
	for (let j = 0; j < h; j++) run(y + j, x, x + w);
};
const oval = (cx: number, cy: number, rx: number, ry: number): Shape => (run) => {
	for (let j = -ry; j <= ry; j++) {
		const dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.01))));
		run(cy + j, cx - dx, cx + dx + 1);
	}
};
const gon = (...p: number[]): Shape => (run) => {
	const ys = p.filter((_, i) => i % 2);
	for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
		const hits: number[] = [];
		for (let i = 0; i < p.length; i += 2) {
			const j = (i + 2) % p.length, mid = y + 0.5;
			if (p[i + 1] <= mid !== p[j + 1] <= mid) hits.push(p[i] + ((mid - p[i + 1]) * (p[j] - p[i])) / (p[j + 1] - p[i + 1]));
		}
		hits.sort((a, b) => a - b);
		for (let i = 0; i + 1 < hits.length; i += 2) run(y, Math.round(hits[i]), Math.round(hits[i + 1]));
	}
};
/** A straight bar of even thickness. */
const bar = (x: number, y: number, ex: number, ey: number, size: number): Shape => {
	const len = Math.hypot(ex - x, ey - y) || 1;
	const nx = ((ey - y) * size) / len / 2, ny = ((x - ex) * size) / len / 2;
	return gon(x + nx, y + ny, ex + nx, ey + ny, ex - nx, ey - ny, x - nx, y - ny);
};
/** An opening with a round head, or a lancet when `pointed`. */
const arch = (cx: number, top: number, half: number, head: number, foot: number, pointed = false): Shape => (run) => {
	for (let y = top; y < foot; y++) {
		const u = Math.min(1, (y - top + 0.5) / head);
		const dx = Math.round(half * (pointed ? 1 - (1 - u) ** 1.8 : Math.sqrt(1 - (1 - u) ** 2)));
		run(y, cx - dx, cx + dx);
	}
};
/** The stroke of an ellipse, for ribs, rings and voussoirs. */
const hoop = (cx: number, cy: number, rx: number, ry: number, size: number, from = -Math.PI, to = Math.PI): Shape => (run) => {
	for (let y = Math.floor(cy - ry - size); y <= cy + ry + size; y++)
		for (let x = Math.floor(cx - rx - size); x <= cx + rx + size; x++) {
			const a = Math.atan2((y - cy) / ry, (x - cx) / rx);
			if (a < from || a > to) continue;
			const gap = Math.hypot(x - cx - rx * Math.cos(a), y - cy - ry * Math.sin(a));
			if (gap <= size / 2) run(y, x, x + 1);
		}
};

/** Paints a shape. Sheets repeat sideways, so shapes wrap around the seam. */
function fill(s: Sheet, shape: Shape, paint: Paint) {
	shape((y, from, to) => {
		if (y < 0 || y >= s.h) return;
		for (let x = from; x < to; x++) {
			const ink = paint(x, y);
			if (ink) s.px[y * s.w + mod(x, s.w)] = ink;
		}
	});
}
/** Catches light on upper edges and settles shade under lower ones. */
function rim(s: Sheet, hi: string, lo: string, k = 0.55) {
	const light = pack(hi), dark = pack(lo), was = s.px.slice();
	const clear = (x: number, y: number) => y >= 0 && y < s.h && !was[y * s.w + mod(x, s.w)];
	for (let y = 0; y < s.h; y++)
		for (let x = 0; x < s.w; x++) {
			const i = y * s.w + x;
			if (!was[i]) continue;
			if (clear(x, y - 1) || clear(x - 1, y)) s.px[i] = blend(was[i], light, k);
			else if (clear(x, y + 1) || clear(x + 1, y)) s.px[i] = blend(was[i], dark, k);
		}
}
/** Distance tint. `k` gives its strength at each height. */
function veil(s: Sheet, hex: string, k: (y: number) => number) {
	const air = pack(hex);
	for (let i = 0; i < s.px.length; i++) if (s.px[i]) s.px[i] = blend(s.px[i], air, clamp(k(Math.floor(i / s.w)), 0, 1));
}
function bake(w: number, h: number, draw: (s: Sheet) => void): HTMLCanvasElement {
	const s: Sheet = { w, h, px: new Uint32Array(w * h) };
	draw(s);
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(s.px.buffer as ArrayBuffer), w, h), 0, 0);
	return canvas;
}

// ---------------------------------------------------------------------------------------------
// Shared craft

/** A column lit from the upper left. */
const drum = (x: number, w: number): Light => (px) => 0.16 + 0.74 * Math.max(0, Math.cos(((px - x) / w - 0.3) * 2.3));
const slope = (top: number, bottom: number, from: number, to: number): Light => (_, y) =>
	from + (to - from) * clamp((y - top) / (bottom - top), 0, 1);
/** A ball lit from the upper left. */
const ball = (cx: number, cy: number, r: number): Light => (x, y) => 0.95 - Math.hypot(x - cx + r * 0.4, y - cy + r * 0.5) / (r * 1.6);
/** Coursed stone over any light. */
const courses = (light: Light, w: number, h: number, seed = 0): Light => (x, y) => {
	const row = Math.floor(y / h);
	const along = mod(x + Math.floor(grit(row, 3, seed) * w), 4096);
	const lx = along % w, ly = mod(y, h);
	if (lx === 0 || ly === 0) return light(x, y) - 0.2;
	return light(x, y) + (grit(Math.floor(along / w), row, seed) - 0.5) * 0.26 + (ly === 1 ? 0.1 : 0);
};
const speck = (light: Light, amount: number, seed = 0): Light => (x, y) => light(x, y) + (grit(x, y, seed) - 0.5) * amount;

/** Trims repeat every four tiles and walls every eight, both ways, so nothing lines up with a tile. */
const WALL = 64, MASS = 128;
/** Bevelled ashlar. `rows` are course heights that add up to MASS and `wide` the usual block width. */
function ashlar(rows: readonly number[], wide: number, wear: number, seed: number): Light {
	const n = Math.round(MASS / wide);
	return (x, y) => {
		let row = 0, ly = mod(y, MASS);
		while (ly >= rows[row]) ly -= rows[row++];
		const joint = (i: number) => Math.round((i + (grit(mod(i, n), row, seed) - 0.5) * 0.7 + (row % 2) / 2) * wide);
		let i = Math.floor(mod(x, MASS) / wide) + 2;
		while (joint(i) > mod(x, MASS)) i--;
		const lx = mod(x, MASS) - joint(i), w = joint(i + 1) - joint(i), h = rows[row];
		if (!lx || !ly) return 0.1;
		const face = 0.42 + (grit(mod(i, n), row, seed + 1) - 0.5) * 0.2 - (murk(x, y, 8, MASS, seed + 2) < wear ? 0.13 : 0);
		if (ly === 1 || lx === 1) return face + 0.14;
		return ly === h - 1 || lx === w - 1 ? face - 0.12 : face;
	};
}
/** Rounded stones of no fixed size, each lit on its own upper left. */
function cobble(cell: number, seed: number): Light {
	const n = MASS / cell;
	return (x, y) => {
		const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
		let near = 1e9, next = 1e9, lean = 0, tint = 0;
		for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
			const a = mod(i, n), b = mod(j, n);
			const dx = x - (i + 0.1 + grit(a, b, seed) * 0.8) * cell, dy = y - (j + 0.1 + grit(a, b, seed + 1) * 0.8) * cell;
			const d = Math.hypot(dx, dy * 1.25);
			if (d < near) {
				next = near;
				near = d;
				lean = (dx + dy * 1.3) / cell;
				tint = grit(a, b, seed + 2) - 0.5;
			} else if (d < next) next = d;
		}
		if (next - near < 1.6) return 0.04;
		return 0.44 + tint * 0.18 - lean * 0.34 - (next - near < 3.4 ? 0.1 : 0);
	};
}

type Stone = (light: Light) => Paint;
type View = { x: number; y: number; w: number; h: number; t: number };
/** What sets one place apart. Sizes are fixed by `build`. */
type Look = {
	air: string;
	/** Masonry, MASS square. */
	wall(s: Sheet, stone: Stone): void;
	/** How far broken stone strays past a wall's edge, in pixels. */
	rough: number;
	/** A carving two tiles square, set into plain wall. */
	badge(s: Sheet, stone: Stone): void;
	/** The lip of walkable ground, over the top tile. */
	cap(s: Sheet): void;
	/** Growth and litter standing on the lip. */
	tuft(s: Sheet): void;
	/** What hangs under a ceiling. */
	fringe(s: Sheet): void;
	ledge(s: Sheet): void;
	/** Finishes the left end of a ledge, 12 wide and 16 tall. The right end mirrors it. */
	end(s: Sheet): void;
	/** Landmarks, STAND_W by STAND_H, with the usual floor near y = 160. */
	stand(s: Sheet): void;
	/** Moving parts of the landmarks, from the sheet's top left corner. */
	alive(c: Ink, x: number, y: number, t: number): void;
	weather(c: Ink, v: View): void;
};
const STAND_W = 480, STAND_H = 208;

/** The nth of a drifting scatter that wraps around the view. `depth` is how fast the camera passes it. */
function mote(v: View, i: number, depth: number, vx: number, vy: number): [x: number, y: number, seed: number] {
	const a = grit(i, 1, 40), b = grit(i, 2, 40);
	return [
		Math.round(mod(a * 997 - v.x * depth + v.t * vx * (0.7 + b * 0.6), v.w + 24) - 12),
		Math.round(mod(b * 997 - v.y * depth * 0.7 + v.t * vy * (0.7 + a * 0.6), v.h + 24) - 12),
		a
	];
}
/** Copies a cloth in thin strips, each a little later in the wave than the one before. */
function flutter(c: Ink, cloth: HTMLCanvasElement, x: number, y: number, t: number, amp: number, hung = true) {
	const len = hung ? cloth.height : cloth.width;
	for (let i = 0; i < len; i += 2) {
		const sway = Math.round((Math.sin(t * 2.3 - i * 0.16 + x) * amp * i) / len);
		if (hung) c.drawImage(cloth, 0, i, cloth.width, 2, x + sway, y + i, cloth.width, 2);
		else c.drawImage(cloth, i, 0, 2, cloth.height, x + i, y + sway, 2, cloth.height);
	}
}
function flame(c: Ink, x: number, y: number, t: number, outer: string, inner: string, size = 1) {
	const lick = Math.round(Math.sin(t * 9 + x) + Math.sin(t * 5.3 + x * 2)), lean = Math.round(Math.sin(t * 4 + x) * 0.8);
	rect(c, outer, x - size, y - size * 3, size * 2 + 1, size * 3);
	rect(c, outer, x - size + 1 + lean, y - size * 4 - 1 - lick, size * 2 - 1, size + 2 + lick);
	rect(c, inner, x, y - size * 2, 1, size * 2);
}
const glow = (r: number, hex: string, k: number) => bake(r * 2 + 1, r * 2 + 1, (s) => {
	const ink = pack(hex);
	fill(s, oval(r, r, r, r), (x, y) => (screen(x, y) < (1 - Math.hypot(x - r, y - r) / r) * k ? ink : 0));
});
/** A bank of dithered vapour that repeats sideways. */
const bank = (hex: string, thick: number, seed: number) => bake(256, 64, (s) => {
	const ink = pack(hex);
	fill(s, box(0, 0, 256, 64), (x, y) => (murk(x, y * 2, 32, 256, seed) * 0.7 + murk(x, y * 2, 16, 256, seed) * 0.3 - Math.abs(y - 40) / 52 > 1 - thick + screen(x, y) * 0.24 ? ink : 0));
});
function roll(c: Ink, sheet: HTMLCanvasElement, v: View, depth: number, speed: number, y: number) {
	for (let at = Math.round(-mod(v.x * depth - v.t * speed, sheet.width)); at < v.w; at += sheet.width) c.drawImage(sheet, at, Math.round(y));
}
const puffs = (hex: string) => [3, 5, 7, 9].map((r, i) => glow(r, hex, 1.25 - i * 0.2));
/** A plume of cached puffs that grow and thin out as they leave (x, y). */
function plume(c: Ink, kit: HTMLCanvasElement[], x: number, y: number, t: number, rise: number, lean: number) {
	for (let i = 0; i < 6; i++) {
		const u = mod(t * 0.22 + i / 6, 1), puff = kit[Math.min(3, Math.floor(u * 4))];
		c.drawImage(puff, Math.round(x + u * u * lean + Math.sin(i * 4 + u * 5) * 3 - puff.width / 2), Math.round(y - u * rise - puff.height / 2));
	}
}

// ---------------------------------------------------------------------------------------------
// Shattered Ramparts: a siege that never ended. Torn colours, a watchtower, an idle trebuchet.

function ramparts(): Look {
	const ramp = ['#1c1733', '#2e2342', '#46324f', '#66475a', '#93605f', '#cf8f70'];
	const vine = ['#3a1d35', '#662b3f', '#954047', '#c06a50'];
	const cloth = bake(34, 18, (s) => {
		fill(s, gon(0, 0, 34, 3, 26, 8, 33, 14, 0, 17), tone(['#4b1f3a', '#7a2c40', '#b04a47', '#d97f58'], (x, y) => 0.75 - y / 34 + Math.sin(x * 0.5) * 0.2));
		fill(s, gon(7, 8, 11, 3, 15, 8, 11, 13), flat('#e7b277'));
	});
	const fog = bank('#8d5a6d70', 0.62, 3), low = bank('#5b4163a0', 0.66, 5);
	return {
		air: '#70475f',
		rough: 2,
		wall(s, stone) {
			fill(s, box(0, 0, MASS, MASS), stone(ashlar([10, 13, 9, 12, 8, 14, 11, 9, 13, 10, 12, 7], 21.333, 0.38, 11)));
			// A bricked-up gate, its relieving arch still carrying the wall
			fill(s, arch(40, 34, 22, 22, 92), stone(courses(() => 0.3, 8, 5, 3)));
			for (let i = 0; i <= 12; i++) {
				const a = Math.PI + (i * Math.PI) / 12;
				fill(s, bar(40 + Math.cos(a) * 20, 56 + Math.sin(a) * 20, 40 + Math.cos(a) * 28, 56 + Math.sin(a) * 28, 5.4), stone(() => 0.56 + (i % 2) * 0.1 - i * 0.012));
			}
			// Timber lacing and the split that runs down through it
			for (const [x, y, w] of [[70, 22, 58], [84, 98, 60]]) {
				fill(s, box(x, y, w, 6), tone(['#231b30', '#3b2a3a', '#573d45'], (px, py) => 0.8 - (py - y) * 0.13 + (grit(px >> 2, py, 3) - 0.5) * 0.4));
				for (const d of [6, w - 9]) fill(s, box(x + d, y - 1, 3, 8), stone(() => 0.7));
			}
			let x = 98;
			for (let y = 0; y < MASS; y++) {
				fill(s, box(x, y, 1 + (y % 3 ? 1 : 0), 1), stone(() => 0));
				x = Math.round(98 + Math.sin(y * 0.049) * 7 + (murk(0, y, 4, MASS, 8) - 0.5) * 9);
			}
		},
		badge(s, stone) {
			// An arrow loop in a dressed frame
			fill(s, box(9, 2, 14, 28), stone(slope(2, 30, 0.75, 0.4)));
			fill(s, box(10, 3, 12, 26), stone(courses(() => 0.45, 12, 7)));
			for (const d of [0, 1]) fill(s, d ? box(11, 13, 10, 3) : box(15, 6, 2, 20), flat('#161226'));
			fill(s, box(17, 7, 1, 18), stone(() => 0.85));
		},
		cap(s) {
			fill(s, box(0, 0, WALL, 6), tone(['#5b4c57', '#7d6a6b', '#a38a7b'], (x, y) => 0.9 - y / 7 + (grit(x >> 2, 0, 7) - 0.5) * 0.4));
			fill(s, box(0, 0, WALL, 2), tone(['#b79a7c', '#d6bd97'], (x) => murk(x, 0, 8, WALL, 2)));
			for (const x of [0, 13, 29, 40, 55]) fill(s, box(x, 1, 1, 5), flat('#33293f'));
			fill(s, box(0, 6, WALL, 1), flat('#201a33'));
			for (const [x, n] of [[4, 7], [7, 10], [10, 5], [33, 6], [36, 9], [59, 5]])
				for (let j = 0; j < n; j++) fill(s, box(x + (j % 4 === 3 ? 1 : 0) - (j % 3 === 1 ? 1 : 0), 4 + j, 2, 1), tone(vine, () => 0.9 - j / n));
		},
		tuft(s) {
			for (const [x, h] of [[5, 3], [8, 2], [34, 3], [37, 2]]) fill(s, oval(x, 6, 3, h), tone(vine, (_, y) => 1 - y / 6));
			fill(s, gon(48, 6, 50, 3, 53, 4, 54, 6), tone(ramp, () => 0.7));
		},
		fringe(s) {
			for (let x = 0; x < WALL; x++) {
				const n = Math.floor(murk(x, 0, 4, WALL, 9) * 9) - 2;
				fill(s, box(x, 0, 1, n), tone(vine, (_, y) => 0.6 - y / 12 + grit(x, y) * 0.3));
			}
		},
		ledge(s) {
			// Siege hoarding: planks on iron straps
			fill(s, box(0, 0, WALL, 6), tone(['#3c2937', '#5d3f42', '#80594b'], (x, y) => 0.75 - y / 9 + (grit(x >> 3, y >> 1, 4) - 0.5) * 0.5));
			fill(s, box(0, 0, WALL, 2), tone(['#b99573', '#dcc095'], (x) => grit(x >> 2, 1)));
			for (let x = 0; x < WALL; x += 16) {
				fill(s, box(x, 2, 1, 4), flat('#261b30'));
				fill(s, box(x + 7, 2, 2, 6), flat('#5a566a'));
				fill(s, box(x + 7, 3, 1, 1), flat('#a8a0a8'));
			}
		},
		end(s) {
			fill(s, box(0, 0, 12, 7), tone(['#5d3f42', '#80594b', '#b08a6c'], (_, y) => 0.9 - y / 8));
			fill(s, box(3, 0, 3, 8), tone(['#3d3a50', '#6e697a', '#a8a0a8'], (_, y) => 1 - y / 8));
			fill(s, bar(4, 8, 11, 15, 2.4), flat('#5d3f42'));
		},
		stand(s) {
			// Curtain wall with broken merlons and a dark sally arch
			const wall = tone(ramp, courses(slope(110, 200, 0.5, 0.16), 14, 8));
			fill(s, gon(0, 208, 0, 122, 60, 118, 160, 118, 236, 126, 262, 140, 284, 166, 300, 208), wall);
			for (const [x, h] of [[4, 10], [24, 12], [136, 11], [158, 12], [180, 7], [204, 10]]) fill(s, box(x, 120 - h, 12, h + 4), wall);
			fill(s, box(0, 126, 226, 3), tone(ramp, () => 0.72));
			fill(s, arch(190, 144, 17, 17, 208), tone(ramp, courses(() => 0.6, 6, 5)));
			fill(s, arch(190, 149, 13, 13, 208), flat('#1a1530'));
			// The watchtower
			fill(s, box(60, 46, 56, 162), tone(ramp, courses(drum(60, 56), 12, 7, 2)));
			fill(s, gon(54, 52, 122, 52, 116, 64, 60, 64), tone(ramp, courses(drum(54, 68), 8, 4)));
			for (const [x, h] of [[54, 12], [70, 14], [102, 6], [112, 10]]) fill(s, box(x, 52 - h, 10, h), tone(ramp, courses(drum(54, 68), 8, 5)));
			for (let x = 58; x < 118; x += 8) fill(s, arch(x, 60, 3, 3, 66), flat(ramp[0]));
			fill(s, gon(92, 46, 116, 46, 116, 88, 106, 76, 104, 64, 96, 58), () => pack('#46324f'));
			for (const y of [84, 112]) {
				fill(s, arch(80, y - 3, 6, 6, y + 16), tone(ramp, () => 0.75));
				fill(s, arch(80, y, 4, 4, y + 16), flat('#ffb766'));
				fill(s, box(80, y, 1, 16), flat(ramp[1]));
			}
			fill(s, box(84, 6, 2, 46), tone(ramp, () => 0.3));
			// The trebuchet on its earthwork
			const wood = tone(['#21162f', '#422c41', '#6d4650', '#a06e5c'], (x, y) => 0.45 + (grit(x >> 1, y >> 2) - 0.5) * 0.4);
			fill(s, gon(316, 208, 340, 166, 380, 154, 432, 158, 468, 208), tone(ramp, speck(slope(154, 200, 0.42, 0.1), 0.25)));
			for (const d of [-1, 1]) fill(s, bar(392 + d * 30, 158, 392 + d * 3, 92, 5), wood);
			fill(s, box(356, 152, 74, 5), wood);
			fill(s, box(374, 124, 36, 4), wood);
			fill(s, bar(430, 122, 330, 46, 5), wood);
			fill(s, bar(331, 47, 322, 78, 1.6), wood);
			fill(s, oval(321, 80, 4, 4), tone(ramp, ball(321, 80, 4)));
			fill(s, gon(416, 114, 444, 114, 440, 138, 420, 138), tone(ramp, courses(drum(416, 28), 7, 6)));
			fill(s, oval(392, 92, 5, 5), tone(ramp, ball(392, 92, 5)));
			for (const x of [366, 418]) {
				fill(s, hoop(x, 154, 9, 9, 3), wood);
				fill(s, box(x - 8, 154, 17, 1), wood);
				fill(s, box(x, 146, 1, 17), wood);
			}
			// Spent pikes
			for (const [x, lean] of [[284, 8], [294, -5], [304, 11], [460, -7]]) {
				fill(s, bar(x, 190, x + lean, 124, 1.6), wood);
				fill(s, gon(x + lean - 3, 126, x + lean, 116, x + lean + 3, 126), tone(ramp, () => 0.8));
			}
			rim(s, '#f0a173', '#140f2a', 0.42);
		},
		alive(c, x, y, t) {
			flutter(c, cloth, x + 86, y + 7, t, 5, false);
		},
		weather(c, v) {
			roll(c, fog, v, 0.3, 5, v.h * 0.28);
			roll(c, low, v, 0.62, -8, v.h - 100);
			// Crows over the breach, then ash and leaves on the wind
			for (let i = 0; i < 5; i++) {
				const [x, y] = mote(v, i, 0.2, 11, 0), up = Math.round(Math.sin(v.t * 7 + i * 2) * 2), at = 18 + (y % 50);
				rect(c, '#24182f', x, at, 2, 1);
				rect(c, '#24182f', x - 2, at - up, 2, 1);
				rect(c, '#24182f', x + 2, at - up, 2, 1);
			}
			for (let i = 0; i < 20; i++) {
				const [x, y, a] = mote(v, i, 0.8, 38, 12), dip = Math.round(Math.sin(v.t * 3 + i) * 3);
				rect(c, a < 0.3 ? '#ff9d62' : a < 0.6 ? '#a94c4b' : '#d6a88c90', x, y + dip, a < 0.6 && i % 2 ? 2 : 1, 1);
			}
		}
	};
}

// ---------------------------------------------------------------------------------------------
// Catacombs: walls packed with bones, hooded mourners, soul fire over black water.

function catacombs(): Look {
	const ramp = ['#071722', '#0d2733', '#17404a', '#286061', '#4b8a80', '#8cc7ab'];
	const bone = ['#16303a', '#2c4d51', '#4d716b', '#7b9c88', '#b1c6a3'];
	const skull = (s: Sheet, x: number, y: number, paint: Paint, hollow: string) => {
		fill(s, box(x + 1, y, 5, 1), paint);
		fill(s, box(x, y + 1, 7, 4), paint);
		fill(s, box(x + 1, y + 5, 5, 2), paint);
		for (const d of [1, 4]) fill(s, box(x + d, y + 2, 2, 2), flat(hollow));
		fill(s, box(x + 3, y + 4, 1, 1), flat(hollow));
		for (const d of [2, 4]) fill(s, box(x + d, y + 6, 1, 1), flat(hollow));
	};
	const mist = bank('#2b7f7c66', 0.68, 8), soul = glow(9, '#5fe0c488', 0.75), halo = glow(22, '#4fd6bd55', 0.7);
	return {
		air: '#16505a',
		rough: 3,
		wall(s, stone) {
			// Living rock in folded beds
			fill(s, box(0, 0, MASS, MASS), stone((x, y) => {
				const fold = y + murk(x, y, 32, MASS, 21) * 26 + murk(x, y, 16, MASS, 22) * 7, bed = Math.floor(fold / 16), d = mod(fold, 16);
				if (d < 1 || Math.abs(murk(x, y, 16, MASS, 23 + mod(bed, 2)) - 0.5) < 0.014) return 0.08;
				return 0.54 - d * 0.018 + (d < 2.4 ? 0.14 : 0) + (murk(x, y, 4, MASS, 25) - 0.5) * 0.16;
			}));
			// Hollows in it, packed with the dead
			for (const [cx, cy, rx, ry] of [[36, 30, 29, 13], [98, 88, 25, 15], [20, 106, 15, 8]]) {
				fill(s, oval(cx, cy, rx + 2, ry + 2), stone((_, y) => (y > cy + ry - 2 ? 0.62 : 0.2)));
				fill(s, oval(cx, cy, rx, ry), stone(() => 0));
				for (let row = 0; row * 7 < ry * 2 - 6; row++) {
					const y = cy - ry + 3 + row * 7, half = rx * Math.sqrt(Math.max(0, 1 - ((y + 3 - cy) / ry) ** 2)) - 2;
					for (let x = -Math.floor(half / 8) * 8 - (row % 2) * 4; x + 7 <= half; x += 8) {
						if (x < -half) continue;
						const k = 0.42 + grit(x, row, cx) * 0.22;
						if (grit(x, row, cy) > 0.24) skull(s, cx + x, y, stone((px, py) => k + 0.12 - (py - y) * 0.03 - (px - cx - x) * 0.02), '#0a1722');
						else for (const d of [0, 3]) fill(s, box(cx + x, y + d, 7, 2), stone(() => k - d * 0.03));
					}
				}
			}
		},
		badge(s, stone) {
			// A shrouded sleeper in an arched niche
			fill(s, box(0, 2, 32, 28), stone(slope(2, 30, 0.62, 0.35)));
			fill(s, arch(16, 5, 14, 12, 27), flat('#08131d'));
			fill(s, box(3, 22, 26, 4), stone(() => 0.5));
			fill(s, gon(5, 22, 6, 18, 12, 17, 24, 19, 28, 22), stone((x, y) => 0.75 - (y - 16) * 0.06 - x * 0.008));
			skull(s, 5, 14, stone(() => 0.68), '#08131d');
		},
		cap(s) {
			fill(s, box(0, 0, WALL, 5), tone(['#33545a', '#4a7671', '#6b9c8c'], (x, y) => 0.9 - y / 6 + (murk(x, 0, 8, WALL, 3) - 0.5) * 0.4));
			fill(s, box(0, 0, WALL, 2), tone(['#6fa698', '#93cdb6'], (x) => murk(x, 0, 4, WALL, 4)));
			fill(s, box(0, 5, WALL, 1), flat('#0c1a27'));
			for (const x of [0, 21, 43]) fill(s, box(x, 1, 1, 4), flat('#15303a'));
			// Slime runs
			for (const [x, n] of [[8, 5], [10, 9], [27, 4], [29, 7], [50, 8], [53, 4]]) {
				fill(s, box(x, 4, 2, n), tone(['#2c6b66', '#4f9c87'], (_, y) => 1 - (y - 4) / n));
				fill(s, box(x, 3 + n, 1, 1), flat('#a5e8c9'));
			}
		},
		tuft(s) {
			// Pale mushrooms and a half-sunk jaw
			for (const [x, h] of [[12, 4], [16, 2], [47, 3]]) {
				fill(s, box(x, 6 - h, 1, h), flat('#54766f'));
				fill(s, box(x - 1, 6 - h, 3, 1), flat('#86c8b4'));
			}
			fill(s, oval(33, 6, 3, 3), tone(bone, ball(33, 5, 4)));
			fill(s, box(32, 4, 1, 1), flat('#0a1722'));
		},
		fringe(s) {
			for (let x = 0; x < WALL; x += 5) {
				const h = 3 + Math.floor(grit(x, 1, 30) * 12), w = 1.5 + h / 7;
				fill(s, gon(x - w, 0, x + w, 0, x + 0.6, h, x - 0.4, h), tone(ramp, (px, y) => 0.5 - y * 0.02 - (px - x) * 0.09));
			}
		},
		ledge(s) {
			// Long bones lashed into a shelf
			fill(s, box(0, 1, WALL, 6), flat('#0b1a26'));
			fill(s, box(0, 0, WALL, 2), tone(['#86b5a0', '#b5dcbf'], (x) => grit(x >> 2, 1)));
			for (let x = 0; x < WALL; x += 16) {
				fill(s, box(x + 2, 3, 12, 2), tone(bone, (_, y) => 0.9 - (y - 3) * 0.3));
				for (const d of [1, 13]) fill(s, box(x + d, 2, 2, 4), tone(bone, (_, y) => 1 - (y - 2) * 0.16));
				fill(s, box(x + 7, 2, 2, 6), flat('#2b4a4b'));
			}
		},
		end(s) {
			skull(s, 1, 0, tone(bone, (x, y) => 1 - x * 0.04 - y * 0.06), '#0a1722');
			fill(s, box(3, 8, 1, 5), flat('#54766f'));
			fill(s, box(2, 12, 3, 2), flat('#7b9c88'));
		},
		stand(s) {
			// A bone pillar, skulls by the hundred between stone bands
			fill(s, box(34, 0, 44, 208), tone(ramp, drum(34, 44)));
			for (let row = 0; row < 24; row++) for (let i = -1; i < 6; i++) {
				const x = 36 + i * 8 + (row % 2) * 4, y = row * 9;
				if (row % 8 === 7 || x < 34 || x > 71) continue;
				skull(s, x, y, tone(ramp, (px, py) => drum(34, 44)(px, py) * 0.95 + 0.08 - (py - y) * 0.03), ramp[0]);
			}
			for (const y of [62, 134]) fill(s, box(30, y, 52, 10), tone(ramp, (px, py) => drum(30, 52)(px, py) + (py === y ? 0.25 : py > y + 7 ? -0.2 : 0)));
			// The mourner, holding a bowl of soul fire
			const robe: Light = (x, y) => 0.5 - (x - 214) * 0.006 + Math.sin((x - 226) * 0.42 + (y - 90) * 0.012 * (x - 226)) * 0.17 - (y - 60) * 0.001;
			fill(s, gon(190, 208, 196, 120, 204, 84, 214, 70, 240, 70, 252, 86, 258, 120, 266, 208), tone(ramp, robe));
			fill(s, gon(206, 84, 208, 54, 218, 36, 227, 30, 238, 38, 247, 56, 248, 84, 228, 94), tone(ramp, (x, y) => 0.85 - Math.hypot(x - 214, y - 44) / 70));
			fill(s, gon(215, 80, 216, 58, 224, 47, 234, 50, 239, 62, 238, 80, 227, 86), flat('#05101a'));
			for (const d of [-1, 1]) fill(s, gon(227 + d * 26, 88, 227 + d * 31, 118, 227 + d * 6, 126, 227 + d * 5, 112), tone(ramp, (x, y) => 0.62 - (y - 88) * 0.006 - d * 0.1 + Math.sin(x * 0.7) * 0.08));
			fill(s, gon(212, 110, 242, 110, 236, 122, 218, 122), tone(ramp, slope(110, 122, 0.9, 0.3)));
			fill(s, box(180, 160, 94, 48), tone(ramp, courses(slope(160, 200, 0.55, 0.2), 16, 10)));
			fill(s, box(176, 156, 102, 6), tone(ramp, () => 0.7));
			// A tomb arch with its stone lid pushed aside
			const vault = tone(ramp, courses((x) => 0.6 - (x - 340) * 0.003, 10, 8));
			fill(s, arch(380, 34, 56, 74, 208, true), vault);
			fill(s, arch(380, 52, 43, 60, 208, true), tone(ramp, courses((x) => 0.34 - (x - 340) * 0.002, 10, 8, 4)));
			fill(s, arch(380, 62, 36, 52, 208, true), tone(['#04111a', '#0a2430', '#12414a'], slope(62, 176, 0, 1)));
			for (const [x, y] of [[341, 76], [348, 60], [358, 46], [402, 46], [412, 60], [419, 76]]) fill(s, gon(x - 4, y + 3, x, y - 9, x + 4, y + 3), vault);
			fill(s, box(378, 10, 5, 28), tone(ramp, () => 0.75));
			fill(s, box(371, 17, 19, 5), tone(ramp, () => 0.7));
			fill(s, hoop(380, 19, 7, 7, 2), tone(ramp, () => 0.6));
			skull(s, 377, 44, tone(ramp, () => 0.95), ramp[0]);
			fill(s, box(350, 128, 62, 54), tone(ramp, slope(128, 182, 0.62, 0.3)));
			for (let i = 0; i < 4; i++) fill(s, arch(359 + i * 15, 134, 5, 5, 170), flat(ramp[1]));
			fill(s, gon(344, 126, 406, 112, 412, 118, 350, 132), tone(ramp, () => 0.82));
			for (const x of [318, 430]) {
				fill(s, box(x, 112, 14, 96), tone(ramp, drum(x, 14)));
				fill(s, box(x - 2, 108, 18, 5), tone(ramp, () => 0.75));
			}
			rim(s, '#83d6bb', '#04101a', 0.36);
		},
		alive(c, x, y, t) {
			c.drawImage(halo, x + 205, y + 82);
			flame(c, x + 227, y + 111, t, '#4fc9b4', '#d6ffe6', 3);
			for (const at of [325, 437]) flame(c, x + at, y + 108, t, '#3fae9f', '#c8fbe0', 1);
		},
		weather(c, v) {
			roll(c, mist, v, 0.44, 6, v.h - 104);
			roll(c, mist, v, 0.68, -9, v.h - 84);
			// Wandering souls trail a short tail
			for (let i = 0; i < 6; i++) {
				const [x, y] = mote(v, i, 0.6, 4, -10), sway = (d: number) => Math.round(Math.sin(v.t * 1.3 + i * 2 - d * 0.35) * 7);
				c.drawImage(soul, x + sway(0) - 9, y - 9);
				for (let d = 4; d > 0; d--) rect(c, '#69cdb7' + (['b0', '80', '58', '30'][d - 1]), x + sway(d), y + d * 3, 1, 3);
				rect(c, '#dcfff0', x + sway(0), y - 1, 2, 3);
			}
			// Drips fall, then ring the water
			for (let i = 0; i < 9; i++) {
				const u = mod(v.t * 0.5 + grit(i, 3), 1), [x] = mote(v, i + 20, 0.75, 0, 0), floor = v.h - 46 - (i % 4) * 9;
				if (u < 0.6) rect(c, '#9fe6d6', x, (u / 0.6) ** 2 * floor, 1, 3);
				else if (u < 0.85) {
					const r = Math.round((u - 0.6) * 28);
					rect(c, '#9fe6d690', x - r, floor, 2, 1);
					rect(c, '#9fe6d690', x + r, floor, 2, 1);
				}
			}
		}
	};
}

// ---------------------------------------------------------------------------------------------
// Star Foundry: riveted plate, turning gears, a crucible that never stops pouring.

function foundry(): Look {
	const ramp = ['#1d1226', '#34202f', '#573339', '#854c43', '#bd7348', '#f2ad62'];
	const iron = ['#1b1529', '#30253a', '#4b3a48', '#705557', '#a58068'];
	const FRAMES = 6;
	const gear = (r: number, teeth: number) => Array.from({ length: FRAMES }, (_, f) => bake(r * 2 + 1, r * 2 + 1, (s) => {
		const turn = (f / FRAMES) * ((Math.PI * 2) / teeth), steel = tone(iron, (x, y) => 0.85 - (x + y) / (r * 4.4));
		fill(s, oval(r, r, r, r), (x, y) => {
			const d = Math.hypot(x - r, y - r), a = Math.atan2(y - r, x - r) - turn;
			const tooth = Math.cos(a * teeth) > -0.1 ? r : r - 5;
			// Spokes repeat with the teeth, so the last frame meets the first
			const spoke = Math.cos(a * (teeth / 2)) > 0.72;
			if (d > tooth || (d > 6 && d < r - 11 && !spoke) || d < 2.5) return 0;
			return d > r - 11 && d < r - 9 ? pack('#b98764') : steel(x, y);
		});
		rim(s, '#f0a667', '#160d20', 0.35);
	}));
	const big = gear(39, 18), small = gear(22, 10), steam = puffs('#c79a9a80'), smoke = puffs('#5d405880');
	const heat = glow(30, '#ff9a4a66', 0.75), haze = bank('#8c4a4d66', 0.62, 12);
	return {
		air: '#693a48',
		rough: 0,
		wall(s, stone) {
			// Plates cut to fit, no two alike
			for (const [x, y, w, h] of [[0, 0, 52, 40], [52, 0, 76, 24], [52, 24, 34, 46], [86, 24, 42, 46], [0, 40, 52, 30], [0, 70, 84, 26], [84, 70, 44, 58], [0, 96, 38, 32], [38, 96, 46, 32]]) {
				const k = grit(x, y, 3) * 0.14;
				fill(s, box(x, y, w, h), stone((px, py) => {
					const l = px - x, t = py - y;
					if (!l || !t) return 0.04;
					if (l === 1 || t === 1) return 0.56;
					return 0.32 + k + (grit(px, py >> 3, 8) - 0.5) * 0.08 - (murk(px, py >> 1, 8, MASS, 9) > 0.62 ? 0.13 : 0) - (l === w - 1 || t === h - 1 ? 0.14 : 0);
				}));
				for (let d = 4; d < w - 3; d += 8) for (const t of [4, h - 5]) {
					fill(s, box(x + d, y + t, 2, 2), stone(() => 0.1));
					fill(s, box(x + d, y + t, 1, 1), stone(() => 0.85));
				}
			}
			// Steam mains: one climbs, one crosses, with a wheel where they meet
			const round = [0.06, 0.42, 0.7, 0.86, 0.72, 0.56, 0.44, 0.34, 0.24, 0.04];
			fill(s, box(66, 0, 10, MASS), stone((x) => round[x - 66]));
			fill(s, box(0, 80, MASS, 10), stone((_, y) => round[y - 80]));
			for (const y of [14, 52, 106]) fill(s, box(64, y, 14, 4), stone((x, py) => 0.85 - (x - 64) * 0.05 - (py - y) * 0.06));
			for (const x of [16, 44, 102]) fill(s, box(x, 78, 4, 14), stone((_, y) => 0.85 - (y - 78) * 0.05));
			fill(s, oval(71, 85, 10, 10), stone(ball(71, 85, 12)));
			fill(s, hoop(71, 85, 7, 7, 2), tone(['#4b2630', '#84403c', '#b5604a'], (x, y) => 1 - (x + y - 142) / 30));
			for (const d of [0, 1]) fill(s, d ? box(65, 85, 13, 1) : box(71, 79, 1, 13), flat('#84403c'));
			// A run of cooling slots
			for (let y = 34; y < 62; y += 5) fill(s, box(96, y, 22, 2), tone(['#150e1d', '#4a2430'], (x) => 0.5 - Math.abs(x - 107) / 22));
		},
		badge(s, stone) {
			// A banked furnace door
			fill(s, box(2, 2, 28, 28), stone(slope(2, 30, 0.7, 0.3)));
			fill(s, oval(16, 16, 11, 11), stone(() => 0.12));
			fill(s, oval(16, 16, 9, 9), tone(['#3b1d2b', '#6e2f31', '#a04f36'], (x, y) => 1 - Math.hypot(x - 16, y - 18) / 10));
			for (const x of [10, 13, 16, 19, 22]) fill(s, box(x, 6, 1, 21), stone(() => 0.3));
			for (const [x, y] of [[4, 4], [26, 4], [4, 26], [26, 26]]) fill(s, box(x, y, 2, 2), stone(() => 1));
		},
		cap(s) {
			// Tread plate with a hot lip
			fill(s, box(0, 0, WALL, 7), tone(['#3f2e3a', '#664a4c', '#8f6855'], (_, y) => 0.85 - y / 8));
			fill(s, box(0, 0, WALL, 2), tone(['#d18f5e', '#f3bb7a'], (x) => (x % 8 < 5 ? 1 : 0), 0));
			for (let x = 0; x < WALL; x += 4) fill(s, bar(x, 6, x + 3, 3, 1.2), flat('#a8785a'));
			fill(s, box(0, 7, WALL, 1), flat('#170f20'));
			for (let x = 6; x < WALL; x += 16) fill(s, box(x, 9, 3, 2), tone(iron, (_, y) => 1 - (y - 9) * 0.5));
		},
		tuft(s) {
			// Slag crumbs and a stub of pipe
			fill(s, gon(20, 6, 22, 4, 25, 3, 28, 6), tone(ramp, () => 0.5));
			fill(s, box(24, 4, 1, 1), flat('#f2a05b'));
			fill(s, box(50, 2, 4, 4), tone(iron, drum(50, 4)));
			fill(s, box(49, 1, 6, 1), tone(iron, () => 1));
		},
		fringe(s) {
			fill(s, box(0, 0, WALL, 3), tone(iron, (_, y) => 0.7 - y * 0.25));
			for (const [x, n] of [[9, 14], [23, 7], [41, 11], [58, 5]])
				for (let j = 2; j < n; j += 3) fill(s, j % 2 ? box(x, j, 1, 3) : box(x - 1, j, 3, 2), tone(iron, () => 0.75 - j * 0.02));
		},
		ledge(s) {
			// A lattice gantry
			fill(s, box(0, 0, WALL, 2), tone(['#d18f5e', '#f3bb7a'], (x) => (x % 8 < 5 ? 1 : 0), 0));
			fill(s, box(0, 2, WALL, 1), flat('#4b3441'));
			fill(s, box(0, 7, WALL, 1), flat('#8d6555'));
			for (let x = 0; x < WALL; x += 8) {
				fill(s, bar(x, 3, x + 4, 7, 1.2), flat('#7b5751'));
				fill(s, bar(x + 4, 7, x + 8, 3, 1.2), flat('#593f48'));
			}
			for (let x = 0; x < WALL; x += 16) fill(s, box(x, 2, 2, 6), tone(iron, () => 0.8));
		},
		end(s) {
			fill(s, box(0, 0, 6, 9), tone(iron, (x, y) => 1 - x * 0.1 - y * 0.06));
			fill(s, box(2, 3, 2, 2), flat('#1b1529'));
			fill(s, box(2, 9, 1, 3), flat('#705557'));
			fill(s, box(1, 12, 3, 3), flat('#f2a05b'));
			fill(s, box(0, 11, 5, 1), flat('#4b3a48'));
		},
		stand(s) {
			// Boiler house with a firebox window and twin stacks
			for (const [x, top] of [[40, 8], [74, 22]]) {
				fill(s, box(x, top, 16, 80), tone(ramp, courses(drum(x, 16), 8, 6)));
				for (const y of [top, top + 24]) fill(s, box(x - 3, y, 22, 5), tone(ramp, (px, py) => drum(x - 3, 22)(px, py) + (py === y ? 0.2 : 0)));
			}
			fill(s, oval(66, 92, 50, 26), tone(ramp, (x, y) => 0.8 - Math.hypot(x - 46, y - 76) / 80));
			fill(s, box(16, 92, 101, 116), tone(ramp, (x, y) => drum(16, 101)(x, y) - (mod(x - 16, 20) === 0 ? 0.2 : 0) - (y - 92) * 0.0015));
			for (const y of [92, 130, 168]) {
				fill(s, box(13, y, 107, 6), tone(ramp, (x, py) => drum(13, 107)(x, py) + 0.12 - (py - y) * 0.06));
				for (let x = 17; x < 118; x += 7) fill(s, box(x, y + 2, 2, 2), tone(ramp, () => 0.9));
			}
			fill(s, oval(66, 118, 19, 19), tone(ramp, ball(66, 118, 22)));
			fill(s, oval(66, 118, 15, 15), tone(['#8a3a34', '#d8693c', '#ffab51', '#ffe29a'], (x, y) => 1 - Math.hypot(x - 66, y - 122) / 17));
			for (const a of [0, 1, 2, 3]) fill(s, bar(66 - 15 * Math.cos(a * 0.785), 118 - 15 * Math.sin(a * 0.785), 66 + 15 * Math.cos(a * 0.785), 118 + 15 * Math.sin(a * 0.785), 1.6), flat(ramp[1]));
			// Pipework out to the gear frame
			const pipe = (x: number, y: number, w: number, h: number) => fill(s, box(x, y, w, h), tone(ramp, w > h ? (_, py) => 0.85 - (py - y) / h : (px) => 0.85 - (px - x) / w));
			pipe(117, 144, 72, 9);
			pipe(180, 144, 9, 64);
			pipe(117, 108, 40, 7);
			pipe(150, 70, 7, 45);
			for (const [x, y] of [[126, 142], [168, 142]]) fill(s, box(x, y, 5, 13), tone(ramp, slope(y, y + 13, 1, 0.3)));
			fill(s, box(146, 66, 15, 5), tone(ramp, () => 0.85));
			const girder = (x: number, y: number, w: number, h: number) => {
				fill(s, box(x, y, w, h), tone(iron, () => 0.55));
				const long = Math.max(w, h), across = w > h;
				for (let d = 0; d < long; d += 9) fill(s, across ? bar(x + d, y + 1, x + d + 8, y + h - 1, 1.3) : bar(x + 1, y + d, x + w - 1, y + d + 8, 1.3), tone(iron, () => 0.12));
			};
			girder(206, 152, 92, 8);
			girder(214, 160, 9, 48);
			girder(281, 160, 9, 48);
			girder(252, 98, 8, 56);
			girder(290, 48, 8, 105);
			fill(s, bar(256, 98, 294, 48, 4), tone(iron, () => 0.45));
			// The pour: a crane arm, its crucible and the mould below
			girder(432, 28, 11, 180);
			girder(340, 28, 130, 10);
			fill(s, bar(434, 72, 398, 38, 4), tone(iron, () => 0.6));
			for (const x of [358, 384]) fill(s, box(x, 38, 1, 34), tone(iron, (_, y) => (y % 4 < 2 ? 1 : 0.4)));
			fill(s, gon(350, 70, 392, 70, 387, 96, 378, 103, 364, 103, 355, 96), tone(ramp, (x, y) => drum(350, 42)(x, y) - 0.05));
			fill(s, box(348, 68, 46, 5), tone(ramp, () => 0.8));
			fill(s, box(352, 67, 38, 2), flat('#ffc86d'));
			fill(s, gon(340, 168, 404, 168, 396, 208, 348, 208), tone(iron, (x, y) => drum(340, 64)(x, y) + (y < 172 ? 0.3 : 0)));
			fill(s, box(346, 167, 52, 3), flat('#ffb457'));
			rim(s, '#ffb36b', '#170c1e', 0.36);
		},
		alive(c, x, y, t) {
			const f = Math.floor(t * 8);
			c.drawImage(big[f % FRAMES], x + 217, y + 59);
			c.drawImage(small[FRAMES - 1 - (f % FRAMES)], x + 272, y + 26);
			// Molten stream
			c.drawImage(heat, x + 341, y + 130);
			for (let yy = 103; yy < 168; yy += 3) {
				const wide = 3 + Math.round(Math.sin(yy * 0.5 - t * 12) * 0.9);
				rect(c, '#f07a3c', x + 371 - wide, y + yy, wide * 2, 3);
				rect(c, '#ffd98a', x + 370, y + yy, 2, 3);
			}
			for (let i = 0; i < 7; i++) {
				const u = mod(t * 1.1 + i / 7, 1), dx = (i - 3) * 8 * u;
				rect(c, i % 2 ? '#ffd17c' : '#ff8a45', x + 371 + dx, y + 166 - u * (1 - u) * (50 + i * 9), 1, 2);
			}
			// Piston rods beside the boiler
			for (const [i, at] of [130, 142].entries()) {
				const lift = Math.round(Math.sin(t * 3 + i * Math.PI) * 9);
				rect(c, '#a58068', x + at + 3, y + 88 + lift, 3, 48);
				rect(c, '#4b3a48', x + at, y + 84 + lift, 9, 7);
				rect(c, '#bd8a66', x + at, y + 84 + lift, 9, 1);
				rect(c, '#30253a', x + at - 1, y + 124, 11, 20);
				rect(c, '#705557', x + at, y + 124, 3, 20);
			}
			plume(c, smoke, x + 48, y + 8, t, 50, 46);
			plume(c, smoke, x + 82, y + 22, t + 1.7, 50, 40);
			plume(c, steam, x + 153, y + 64, t * 1.8, 34, 14);
		},
		weather(c, v) {
			roll(c, haze, v, 0.6, 7, v.h - 108);
			for (let i = 0; i < 24; i++) {
				const [x, y, a] = mote(v, i, 0.8, 5, -30), sway = Math.round(Math.sin(v.t * 2.4 + i * 1.7) * 4);
				rect(c, a < 0.25 ? '#ffe0a0' : a < 0.6 ? '#ff9a50' : '#c2503e', x + sway, y, 1, a < 0.5 ? 2 : 1);
			}
		}
	};
}

// ---------------------------------------------------------------------------------------------
// Hanging Gardens: an old tree through the paving, bellflowers the size of houses, falling petals.

function gardens(): Look {
	const ramp = ['#12313b', '#1e4a4d', '#336663', '#568a73', '#8db184', '#cfdfa3'];
	const moss = ['#24453f', '#3c6248', '#5f8550', '#8fae5c', '#c8da83'];
	const bloom = ['#5b4a78', '#8c6a9e', '#bd93ba', '#e8c2d2', '#fff0e4'];
	const bark = ['#1b2a38', '#2d3f47', '#4a5a55', '#707a62', '#a3a47a'];
	const strand = (len: number, seed: number) => bake(9, len, (s) => {
		for (let y = 0; y < len; y += 3) {
			const r = clamp(Math.round(4 * Math.min(1, (len - y) / (len * 0.6))), 1, 4);
			fill(s, oval(4 + Math.round(grit(y, seed) * 2 - 1), y + 1, r, 2), tone(y < len * 0.22 ? moss : bloom, (x, py) => 0.75 - (x - 2) * 0.09 - (py - y) * 0.1 + (grit(x, py, seed) - 0.5) * 0.5 - (y / len) * 0.2));
		}
	});
	const wisteria = [strand(40, 1), strand(58, 2), strand(46, 3)];
	const mist = bank('#a3cdb655', 0.62, 15), fly = glow(5, '#f3ffa088', 0.8), lamp = glow(26, '#f6f0a855', 0.7);
	const leaves = (s: Sheet, x: number, y: number, r: number, inks = moss) => {
		for (let i = 0; i < 9; i++) {
			const a = i * 2.4, d = r * Math.sqrt(i / 9), q = Math.round(r * 0.5);
			const cx = Math.round(x + Math.cos(a) * d * 1.3), cy = Math.round(y + Math.sin(a) * d * 0.7);
			fill(s, oval(cx, cy, q, Math.round(q * 0.8)), tone(inks, (px, py) => 0.72 - Math.hypot(px - cx + q * 0.5, py - cy + q * 0.6) / (q * 2.2) + (grit(px >> 1, py, i) - 0.5) * 0.45 - (cy - y) / (r * 4)));
		}
	};
	return {
		air: '#4f857e',
		rough: 3,
		wall(s, stone) {
			const rocks = cobble(16, 31);
			fill(s, box(0, 0, MASS, MASS), stone(rocks));
			// Moss fills the joints and spreads where damp gathers
			const green = tone(['#20383a', '#2f4d42', '#466746', '#648451'], (x, y) => rocks(x, y) * 0.9 + (grit(x, y, 4) - 0.5) * 0.5);
			fill(s, box(0, 0, MASS, MASS), (x, y) => (murk(x, y, 16, MASS, 5) * 0.75 + murk(x, y, 4, MASS, 6) * 0.35 + (rocks(x, y) < 0.1 ? 0.16 : 0) > 0.69 ? green(x, y) : 0));
			// Roots wander down through everything
			const root = (x: number, size: number, seed: number) => {
				for (let y = 0; y < MASS; y++) {
					const u = (y / MASS) * Math.PI * 2, at = x + Math.round(Math.sin(u + seed) * 13 + Math.sin(u * 3 + seed) * 5);
					fill(s, box(at - 1, y, size + 3, 1), stone(() => 0));
					fill(s, box(at, y, size, 1), tone(['#1f2f38', '#3b4f4d', '#5c6b58', '#83895f'], (px) => 0.95 - (px - at) / size + Math.sin(y * 0.6 + px) * 0.1));
				}
			};
			root(30, 6, 1);
			root(92, 4, 3.4);
			root(62, 2, 5);
		},
		badge(s, stone) {
			// A carved lotus medallion, half grown over
			fill(s, oval(16, 16, 14, 14), stone(ball(16, 16, 16)));
			fill(s, oval(16, 16, 11, 11), stone(() => 0.16));
			for (let i = 0; i < 8; i++) {
				const a = (i * Math.PI) / 4;
				fill(s, bar(16 + Math.cos(a) * 3, 16 + Math.sin(a) * 3, 16 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, 3.4), stone(() => 0.75 - Math.sin(a) * 0.15 - Math.cos(a) * 0.1));
			}
			fill(s, oval(16, 16, 2, 2), stone(() => 0.95));
			for (const [x, y, r] of [[4, 26, 5], [10, 29, 4], [28, 6, 4]]) fill(s, oval(x, y, r, 3), tone(moss, (px, py) => 0.35 - (py - y) * 0.08 + grit(px, py) * 0.3));
		},
		cap(s) {
			fill(s, box(0, 0, WALL, 5), tone(moss, (x, y) => 0.85 - y * 0.12 + (grit(x, y, 2) - 0.5) * 0.3));
			fill(s, box(0, 0, WALL, 2), tone(['#a5c86d', '#d4ea98'], (x) => murk(x, 0, 4, WALL, 6)));
			for (let x = 0; x < WALL; x++) {
				const n = Math.floor(murk(x, 3, 4, WALL, 7) * 8 + grit(x, 5) * 3) - 2;
				fill(s, box(x, 5, 1, n), tone(moss, (_, y) => 0.5 - (y - 5) * 0.08));
			}
			for (const [x, y] of [[12, 7], [38, 6], [57, 8]]) {
				fill(s, box(x - 1, y, 3, 1), flat('#d8a9c6'));
				fill(s, box(x, y - 1, 1, 3), flat('#f5dbe0'));
			}
		},
		tuft(s) {
			for (let x = 0; x < WALL; x++) {
				const h = Math.floor(grit(x, 9) * 5 * murk(x, 1, 8, WALL, 8) + 0.6);
				fill(s, box(x, 6 - h, 1, h), tone(moss, (_, y) => 1 - (y - 6 + h) * 0.2));
			}
			for (const x of [10, 43]) {
				fill(s, box(x, 2, 1, 4), flat('#6f9a56'));
				fill(s, box(x - 1, 1, 3, 2), flat('#e2b3d2'));
				fill(s, box(x, 0, 1, 1), flat('#fff0e4'));
			}
		},
		fringe(s) {
			for (let x = 0; x < WALL; x += 3) {
				const n = 3 + Math.floor(grit(x, 1, 50) * 12);
				for (let j = 0; j < n; j += 2) {
					fill(s, box(x, j, 1, 2), tone(moss, () => 0.4));
					if (j % 4 === 0) fill(s, box(x - 1, j, 3, 2), tone(moss, () => 0.6 - j * 0.02 + grit(x, j) * 0.2));
				}
				if (x % 4 === 0) fill(s, box(x - 1, n, 2, 2), flat('#b58dba'));
			}
		},
		ledge(s) {
			// A living bough
			fill(s, box(0, 2, WALL, 4), tone(bark, (x, y) => 0.85 - (y - 2) * 0.2 + (murk(x, y, 4, WALL, 3) - 0.5) * 0.3));
			fill(s, box(0, 0, WALL, 2), tone(['#a5c86d', '#d4ea98'], (x) => murk(x, 0, 4, WALL, 9)));
			for (let x = 2; x < WALL; x += 6) {
				const n = 1 + Math.floor(grit(x, 4) * 5);
				fill(s, box(x, 5, 1, n), flat('#5c7f4d'));
				fill(s, box(x - 1, 4 + n, 3, 2), tone(moss, () => 0.5 + grit(x, 6) * 0.4));
			}
		},
		end(s) {
			// The bough curls under, a flower at its tip
			fill(s, hoop(6, 7, 4, 5, 2.4, 0.6, Math.PI), tone(bark, (x) => 0.9 - x * 0.05));
			fill(s, box(1, 1, 4, 6), tone(bark, (x) => 0.9 - x * 0.1));
			for (const [x, y] of [[6, 9], [10, 9], [8, 7], [8, 11]]) fill(s, oval(x, y, 1, 1), flat('#d8a9c6'));
			fill(s, box(8, 9, 1, 1), flat('#fff0e4'));
		},
		stand(s) {
			// The old tree, its roots over a broken arch
			const wood = (x: number, w: number): Paint => tone(bark, (px, y) => drum(x, w)(px, y) * 0.9 + Math.sin(px * 1.3 + Math.sin(y * 0.09) * 4) * 0.14);
			for (const [x, foot, size] of [[86, 22, 17], [124, 190, 17], [92, 58, 20], [118, 152, 20]] as const) {
				// Each root leaves the bole steeply and flattens as it runs out
				for (let i = 0; i < 24; i++) {
					const u = i / 24, at = x + (foot - x) * u ** 1.7, y = 112 + 92 * u ** 0.8, r = Math.round((size * (1 - u * 0.62)) / 2);
					fill(s, oval(Math.round(at), Math.round(y), r, r + 3), wood(Math.round(at) - r, r * 2));
				}
			}
			fill(s, gon(70, 208, 80, 150, 86, 112, 78, 66, 92, 62, 104, 84, 118, 60, 132, 62, 123, 108, 130, 150, 142, 208), wood(74, 62));
			for (const [x0, y0, x1, y1, r] of [[86, 70, 54, 44, 10], [56, 46, 26, 46, 6], [60, 48, 48, 24, 5], [122, 66, 152, 42, 9], [150, 44, 182, 50, 6], [144, 48, 150, 22, 5], [104, 84, 100, 36, 7]] as const)
				fill(s, bar(x0, y0, x1, y1, r), wood(Math.min(x0, x1) - 4, 30));
			for (const [x, y, r] of [[24, 46, 17], [50, 26, 20], [84, 26, 22], [100, 18, 18], [128, 24, 20], [156, 24, 19], [184, 46, 16], [68, 44, 13], [146, 46, 13]]) leaves(s, x, y, r);
			fill(s, oval(106, 122, 8, 11), flat('#101f2b'));
			// Two bellflowers and their bud
			const stem = (p: readonly number[]) => {
				for (let i = 0; i + 3 < p.length; i += 2) fill(s, bar(p[i], p[i + 1], p[i + 2], p[i + 3], 4), tone(moss, (x) => 0.5 - Math.sin(x) * 0.12));
			};
			const bell = (x: number, y: number, r: number) => {
				const petals = tone(bloom, (px, py) => 0.82 - (px - x + r) / (r * 2.6) + Math.cos((px - x) * (9 / r)) * 0.12 - (py - y) * 0.004);
				fill(s, gon(x - r * 0.3, y, x + r * 0.3, y, x + r * 0.72, y + r * 0.6, x + r * 0.8, y + r * 1.3, x + r * 1.2, y + r * 1.75, x - r * 1.2, y + r * 1.75, x - r * 0.8, y + r * 1.3, x - r * 0.72, y + r * 0.6), petals);
				for (const d of [-0.8, 0, 0.8]) fill(s, gon(x + (d - 0.4) * r, y + r * 1.7, x + (d + 0.4) * r, y + r * 1.7, x + d * r * 1.15, y + r * 2.1), petals);
				fill(s, oval(x, y + Math.round(r * 1.72), Math.round(r * 0.86), 3), flat('#4a3b69'));
				fill(s, gon(x - r * 0.42, y - 2, x + r * 0.42, y - 2, x + r * 0.55, y + 7, x, y + 3, x - r * 0.55, y + 7), tone(moss, () => 0.7));
				for (const d of [-5, 0, 5]) fill(s, box(x + d, y + Math.round(r * 1.75), 1, 6), flat('#f2e59c'));
			};
			stem([268, 208, 262, 150, 252, 100, 256, 56, 278, 40, 296, 52]);
			bell(296, 54, 22);
			stem([280, 208, 290, 170, 318, 130, 338, 126, 346, 132]);
			bell(346, 132, 13);
			stem([262, 150, 240, 120, 230, 112]);
			fill(s, gon(224, 116, 230, 98, 237, 116, 230, 124), tone(bloom, (x) => 0.8 - (x - 224) * 0.05));
			for (const [x, y, d] of [[262, 150, 1], [254, 110, -1], [272, 186, -1], [300, 152, 1]]) fill(s, gon(x, y, x + d * 12, y - 10, x + d * 30, y - 6, x + d * 18, y + 4), tone(moss, (px, py) => 0.75 - (py - y + 10) * 0.05));
			// Moss-eaten fountain nymph
			fill(s, gon(386, 208, 392, 172, 452, 172, 458, 208), tone(ramp, courses(drum(386, 72), 12, 9)));
			fill(s, gon(378, 160, 466, 160, 452, 174, 392, 174), tone(ramp, (x, y) => drum(378, 88)(x, y) + (y < 163 ? 0.2 : 0)));
			fill(s, gon(408, 160, 412, 128, 416, 112, 428, 112, 432, 128, 438, 160), tone(ramp, (x, y) => 0.85 - (x - 408) * 0.02 + Math.sin(x * 0.9 + y * 0.05) * 0.12));
			fill(s, gon(414, 114, 412, 98, 418, 92, 427, 92, 432, 98, 429, 114), tone(ramp, (x) => 0.9 - (x - 412) * 0.025));
			fill(s, oval(422, 84, 6, 7), tone(ramp, ball(422, 84, 8)));
			fill(s, oval(425, 80, 6, 5), tone(ramp, ball(426, 80, 9)));
			fill(s, bar(414, 100, 400, 86, 4), tone(ramp, () => 0.75));
			fill(s, bar(400, 86, 404, 70, 3.4), tone(ramp, () => 0.85));
			fill(s, gon(394, 70, 414, 70, 410, 62, 398, 62), tone(ramp, () => 0.8));
			fill(s, bar(431, 102, 440, 120, 4), tone(ramp, () => 0.55));
			for (const [x, y, r] of [[386, 160, 7], [460, 160, 8], [434, 130, 4], [398, 206, 12], [446, 204, 14]]) leaves(s, x, y, r);
			rim(s, '#dcecab', '#0e2733', 0.32);
		},
		alive(c, x, y, t) {
			for (const [i, at] of [[0, 30], [1, 46], [2, 62], [0, 138], [1, 158], [2, 180]]) flutter(c, wisteria[i], x + at, y + 44 + (at % 7), t * 0.5, 4);
			c.drawImage(lamp, x + 270, y + 70);
			c.drawImage(lamp, x + 320, y + 132);
			// Water leaves the nymph's shell
			for (let i = 0; i < 12; i++) {
				const u = mod(t * 0.9 + i / 12, 1);
				for (const d of [-1, 1]) rect(c, i % 3 ? '#b5e4d8' : '#f0fff2', x + 404 + d * (8 + u * 7), y + 68 + u * u * 92, 1, 3);
			}
		},
		weather(c, v) {
			roll(c, mist, v, 0.55, 5, v.h - 104);
			// Fireflies breathe in place, petals tumble past
			for (let i = 0; i < 9; i++) {
				const [x, y] = mote(v, i + 30, 0.62, 3, -2), lit = Math.sin(v.t * 1.6 + i * 2.1);
				if (lit < -0.3) continue;
				const ox = Math.round(Math.sin(v.t + i) * 6), oy = Math.round(Math.cos(v.t * 1.3 + i) * 4);
				if (lit > 0.3) c.drawImage(fly, x + ox - 5, y + oy - 5);
				rect(c, '#fbffc4', x + ox, y + oy, 1, 1);
			}
			for (let i = 0; i < 18; i++) {
				const [x, y, a] = mote(v, i, 0.82, -12, 15), phase = v.t * 2 + i, sway = Math.round(Math.sin(phase) * 6);
				const open = Math.cos(phase * 1.6) > 0;
				rect(c, a < 0.5 ? '#e7b9d2' : '#c99ac9', x + sway, y, open ? 3 : 1, open ? 1 : 2);
				if (open) rect(c, '#fbe6e6', x + sway + 1, y - 1, 1, 1);
			}
		}
	};
}

// ---------------------------------------------------------------------------------------------
// Astral Citadel: pale marble coming apart, a great armillary still turning, stones that forgot to fall.

function citadel(): Look {
	const ramp = ['#18142e', '#2a2444', '#443b62', '#685c84', '#9a8db2', '#d8cfe2'];
	const RINGS = 16;
	const brass = ['#3a2c4c', '#6d5670', '#a58a92', '#e2c8b4'];
	// Half a turn of each ring. The near half of a ring is drawn brighter than the far half.
	const globe = Array.from({ length: RINGS }, (_, f) => bake(117, 117, (s) => {
		const turn = (f / RINGS) * Math.PI;
		const ring = (r: number, phase: number, flatways: boolean) => {
			const squash = Math.max(2, Math.abs(r * Math.cos(phase))), near = Math.sin(phase) > 0 ? 1 : -1;
			fill(s, hoop(58, 58, flatways ? r : squash, flatways ? squash : r, 2.6), tone(brass, (x, y) => ((flatways ? y : x) - 58) * near > 0 ? 0.95 - (y / 117) * 0.3 : 0.3));
		};
		ring(50, turn, false);
		ring(41, turn + 1.1, true);
		ring(32, Math.PI - turn + 0.5, false);
		fill(s, oval(58, 58, 11, 11), tone(['#2c2350', '#5d4f93', '#9c8fd2', '#e8e2ff'], ball(58, 58, 11)));
	}));
	const shard = (w: number, h: number, seed: number) => bake(w, h, (s) => {
		fill(s, gon(0, h * 0.3, w * 0.16, h * 0.1, w * 0.42, h * 0.16, w * 0.5, 0, w * 0.86, h * 0.08, w, h * 0.42, w * 0.84, h * 0.6, w * 0.8, h * 0.84, w * 0.56, h * 0.76, w * 0.46, h, w * 0.26, h * 0.84, w * 0.2, h * 0.6, w * 0.04, h * 0.54), tone(ramp, courses((x, y) => 0.75 - x / (w * 2.6) - y / (h * 2.6), 9, 6, seed)));
		rim(s, '#e6dcf0', '#18142e', 0.5);
	});
	const shards = [shard(38, 30, 1), shard(22, 20, 2), shard(15, 13, 3), shard(28, 18, 4)];
	const aura = glow(58, '#a493ee4d', 0.55), fog = bank('#8b7db366', 0.64, 18);
	return {
		air: '#5a4e78',
		rough: 1,
		wall(s, stone) {
			// One skin of veined marble
			fill(s, box(0, 0, MASS, MASS), stone((x, y) => 0.44 + (murk(x, y, 32, MASS, 5) - 0.5) * 0.2 + (Math.abs(murk(x, y, 32, MASS, 6) * 0.7 + murk(x, y, 8, MASS, 7) * 0.3 - 0.5) < 0.012 ? 0.2 : 0)));
			for (const x of [0, 64]) {
				// Fluted pilasters, unbroken from top to bottom
				fill(s, box(x, 0, 20, MASS), stone((px) => [0.08, 0.72, 0.6, 0.18, 0.4][(px - x) % 5]));
				fill(s, box(x + 20, 0, 1, MASS), stone(() => 0.06));
				// Between them a blind lancet holds a strip of inlaid sky
				fill(s, arch(x + 42, 14, 16, 30, 112, true), stone((px) => 0.78 - (px - x - 26) * 0.012));
				fill(s, arch(x + 42, 18, 13, 27, 110, true), stone(() => 0.1));
				fill(s, arch(x + 42, 20, 12, 26, 110, true), tone(['#1d1838', '#272148', '#352d5c'], (px, y) => murk(px, y, 16, MASS, 9)));
				let was: number[] | undefined;
				for (let i = 0; i < 6; i++) {
					const at = [x + 34 + Math.floor(grit(i, x, 12) * 17), 40 + i * 12];
					if (was) fill(s, bar(was[0], was[1], at[0], at[1], 1.2), flat('#443b6c'));
					was = at;
				}
				for (let i = 0; i < 6; i++) {
					const px = x + 34 + Math.floor(grit(i, x, 12) * 17), y = 40 + i * 12;
					fill(s, box(px - 1, y, 3, 1), flat('#9186bd'));
					fill(s, box(px, y - 1, 1, 3), flat('#b9aede'));
				}
			}
			// Entablature
			fill(s, box(0, 118, MASS, 10), stone((_, y) => [0.06, 0.8, 0.62, 0.5, 0.5, 0.44, 0.4, 0.7, 0.3, 0.05][y - 118]));
			for (let x = 4; x < MASS; x += 8) fill(s, oval(x, 123, 2, 1), stone(() => 0.14));
		},
		badge(s, stone) {
			// A moon dial
			fill(s, oval(16, 16, 14, 14), stone(ball(16, 16, 17)));
			fill(s, oval(16, 16, 12, 12), tone(['#1d1838', '#2d2650'], () => 0));
			for (let i = 0; i < 12; i++) fill(s, box(Math.round(16 + Math.cos(i * 0.5236) * 10), Math.round(16 + Math.sin(i * 0.5236) * 10), 1, 1), stone(() => 1));
			fill(s, oval(16, 16, 6, 6), stone(ball(16, 16, 9)));
			fill(s, oval(19, 15, 5, 5), flat('#1d1838'));
		},
		cap(s) {
			fill(s, box(0, 0, WALL, 6), tone(['#5e5175', '#8a7b9b', '#b9a9bd'], (x, y) => 0.95 - y / 6 + (murk(x, y, 8, WALL, 4) - 0.5) * 0.3));
			fill(s, box(0, 0, WALL, 2), tone(['#cdbac6', '#efe2e6'], (x) => murk(x, 0, 8, WALL, 5)));
			fill(s, box(0, 6, WALL, 1), flat('#1e1935'));
			// Dentils under the cornice
			for (let x = 0; x < WALL; x += 8) {
				fill(s, box(x, 3, 1, 3), flat('#463b5c'));
				fill(s, box(x + 2, 7, 4, 3), tone(ramp, (px, y) => 0.75 - (y - 7) * 0.2 - (px - x) * 0.04));
			}
		},
		tuft(s) {
			for (const [x, h] of [[14, 5], [17, 3], [45, 4]]) {
				fill(s, gon(x - 2, 6, x - 1, 6 - h, x + 2, 6), tone(['#5d4f93', '#9c8fd2', '#ded6ff'], (px) => 0.9 - (px - x + 2) * 0.25));
			}
		},
		fringe(s) {
			// Broken vaulting
			for (let x = 0; x < WALL; x += 16) {
				const h = 5 + Math.floor(grit(x, 2, 60) * 7);
				fill(s, gon(x + 4, 0, x + 12, 0, x + 10, h * 0.6, x + 8, h, x + 6, h * 0.5), tone(ramp, (px, y) => 0.6 - (px - x) * 0.03 - y * 0.02));
			}
			fill(s, box(0, 0, WALL, 2), tone(ramp, (_, y) => 0.6 - y * 0.3));
		},
		ledge(s) {
			// A slab of marble held up by nothing but old magic
			fill(s, box(0, 2, WALL, 3), tone(ramp, (x, y) => 0.75 - (y - 2) * 0.18 + (grit(x >> 3, 2) - 0.5) * 0.2));
			fill(s, box(0, 0, WALL, 2), tone(['#cdbac6', '#efe2e6'], (x) => grit(x >> 2, 8)));
			for (let x = 0; x < WALL; x += 16) {
				fill(s, gon(x + 2, 5, x + 14, 5, x + 10, 8, x + 8, 10, x + 6, 8), tone(ramp, (px, y) => 0.55 - (y - 5) * 0.06 - (px - x) * 0.01));
				fill(s, box(x + 7, 4, 2, 2), flat('#b6a8ff'));
			}
		},
		end(s) {
			// A volute
			fill(s, oval(5, 5, 5, 5), tone(ramp, ball(5, 5, 6)));
			fill(s, hoop(5, 5, 3, 3, 1.2, -2.6, 2.2), flat(ramp[1]));
			fill(s, box(5, 5, 1, 1), flat('#b6a8ff'));
			fill(s, gon(3, 10, 8, 10, 6, 15), tone(ramp, () => 0.5));
		},
		stand(s) {
			// The armillary's plinth and its meridian cradle
			fill(s, gon(54, 208, 62, 168, 134, 168, 142, 208), tone(ramp, courses(drum(54, 88), 16, 10)));
			fill(s, box(56, 160, 84, 8), tone(ramp, (x, y) => drum(56, 84)(x, y) + (y === 160 ? 0.25 : 0)));
			fill(s, hoop(98, 92, 62, 62, 5, -0.15, Math.PI + 0.15), tone(brass, (x) => 0.9 - (x - 36) / 180));
			fill(s, gon(90, 152, 106, 152, 112, 162, 84, 162), tone(brass, () => 0.6));
			for (const x of [34, 162]) fill(s, gon(x - 6, 88, x, 68, x + 6, 88), tone(brass, (px) => 0.9 - (px - x + 6) * 0.06));
			// A rose window in a wall that has lost its building
			const tracery = tone(ramp, courses((x, y) => 0.68 - (x - 214) * 0.002 - (y - 20) * 0.0015, 11, 9));
			const ring = (x: number, y: number, r: number, size = 4) => fill(s, hoop(x, y, r, r, size), tone(ramp, (px, py) => 0.85 - (px - x + py - y) / (r * 5)));
			fill(s, gon(208, 208, 208, 70, 214, 38, 226, 30, 236, 42, 244, 26, 262, 14, 280, 22, 290, 40, 304, 46, 310, 80, 318, 92, 318, 208), tracery);
			const night = tone(['#2a2350', '#4a3f7a', '#7467a8', '#a79ad0'], (x, y) => 0.25 + murk(x, y, 16, STAND_W, 4) * 0.7);
			fill(s, oval(262, 72, 33, 33), night);
			ring(262, 72, 34, 5);
			ring(262, 72, 12, 3);
			for (let i = 0; i < 8; i++) {
				const a = (i * Math.PI) / 4 + 0.39;
				fill(s, bar(262 + Math.cos(a) * 12, 72 + Math.sin(a) * 12, 262 + Math.cos(a) * 33, 72 + Math.sin(a) * 33, 2.4), tracery);
				ring(Math.round(262 + Math.cos(a + 0.39) * 24), Math.round(72 + Math.sin(a + 0.39) * 24), 7, 2);
			}
			for (const x of [232, 262, 292]) {
				fill(s, arch(x, 116, 12, 18, 208, true), tone(ramp, () => 0.8));
				fill(s, arch(x, 120, 10, 16, 208, true), night);
				fill(s, box(x, 124, 1, 84), tracery);
			}
			// The kneeling astronomer, one arm gone
			const marble: Light = (x, y) => 0.88 - (x - 366) * 0.007 - (y - 60) * 0.0012;
			const drape = tone(ramp, (x, y) => marble(x, y) - 0.05 + Math.sin(x * 0.55 + y * 0.12) * 0.13);
			fill(s, box(350, 172, 100, 36), tone(ramp, courses(drum(350, 100), 20, 12)));
			fill(s, gon(362, 172, 366, 140, 380, 112, 384, 88, 412, 86, 420, 116, 438, 146, 440, 172), drape);
			fill(s, gon(364, 146, 388, 128, 400, 140, 396, 172, 364, 172), drape);
			fill(s, gon(383, 74, 384, 54, 392, 44, 404, 44, 412, 54, 417, 88, 402, 92, 388, 90), drape);
			fill(s, gon(386, 58, 400, 56, 402, 72, 395, 82, 388, 78), tone(ramp, (x, y) => 0.98 - (x - 386) * 0.02 - (y - 56) * 0.006));
			fill(s, box(386, 64, 5, 2), flat(ramp[2]));
			fill(s, box(395, 64, 6, 2), flat(ramp[2]));
			fill(s, box(391, 60, 2, 11), tone(ramp, () => 1));
			fill(s, box(393, 64, 1, 8), flat(ramp[3]));
			fill(s, box(390, 75, 6, 1), flat(ramp[2]));
			fill(s, hoop(397, 54, 14, 7, 2.4, -Math.PI, 0), tone(brass, (x) => 0.95 - (x - 383) / 50));
			fill(s, bar(386, 94, 364, 74, 8), tone(ramp, marble));
			fill(s, bar(364, 74, 358, 46, 6), tone(ramp, marble));
			fill(s, gon(412, 88, 424, 94, 420, 106, 414, 102), tone(ramp, () => 0.5));
			fill(s, hoop(357, 36, 9, 9, 2), tone(brass, () => 0.9));
			fill(s, oval(357, 36, 3, 3), flat('#e8e2ff'));
			rim(s, '#eadff2', '#141029', 0.34);
		},
		alive(c, x, y, t) {
			c.drawImage(aura, x + 40, y + 34);
			c.drawImage(globe[Math.floor(t * 5) % RINGS], x + 40, y + 34);
			for (const [i, at, up] of [[0, 170, 120], [1, 190, 62], [2, 330, 48], [3, 446, 86], [2, 466, 46], [1, 10, 116]]) {
				const bob = Math.round(Math.sin(t * 0.9 + at) * 4);
				c.drawImage(shards[i], x + at, y + up + bob);
			}
			const beat = Math.round(Math.sin(t * 2) + 1);
			rect(c, '#d8ccff', x + 357 - 5 - beat, y + 36, 11 + beat * 2, 1);
			rect(c, '#d8ccff', x + 357, y + 31 - beat, 1, 11 + beat * 2);
		},
		weather(c, v) {
			roll(c, fog, v, 0.42, 6, v.h * 0.22);
			roll(c, fog, v, 0.66, -7, v.h - 100);
			// Star dust hangs, and now and then a star falls
			for (let i = 0; i < 18; i++) {
				const [x, y, a] = mote(v, i, 0.72, -3, 4), twinkle = Math.sin(v.t * 2 + i * 1.9);
				rect(c, twinkle > 0.4 ? '#f3ecff' : '#a99cd0a0', x, y, 1, 1);
				if (twinkle > 0.85 && a < 0.5) {
					rect(c, '#cfc3f5', x - 1, y, 3, 1);
					rect(c, '#cfc3f5', x, y - 1, 1, 3);
				}
			}
			const lap = mod(v.t * 0.19, 1);
			if (lap < 0.14) for (let i = 0; i < 12; i++) {
				const sx = v.w * 0.85 - lap * 900 + i * 3;
				rect(c, i < 3 ? '#fff9ff' : '#c9bcf080', sx, v.h * 0.06 + lap * 330 - i, 3, 1);
			}
		}
	};
}

// ---------------------------------------------------------------------------------------------
// Eclipse Throne: black stone and gilding, crowned colossi, coloured light through tall glass.

function throne(): Look {
	const ramp = ['#180f28', '#2c1b3a', '#48294b', '#6d4058', '#a66e5f', '#ecc283'];
	const gilt = ['#4a2b40', '#8a5648', '#c98f56', '#f2cd86', '#fff0bd'];
	const velvet = ['#2c0f28', '#561a35', '#862a40', '#b4474d'];
	const drape = bake(20, 92, (s) => {
		fill(s, gon(0, 0, 20, 0, 20, 78, 10, 92, 0, 78), tone(velvet, (x, y) => 0.5 + Math.sin(x * 0.95) * 0.3 - y * 0.002));
		for (const x of [1, 18]) fill(s, box(x, 0, 1, 78), tone(gilt, () => 0.55));
		fill(s, oval(10, 32, 6, 6), tone(gilt, ball(10, 32, 7)));
		fill(s, oval(10, 32, 4, 4), flat('#230d22'));
		for (let i = 0; i < 8; i++) fill(s, box(Math.round(10 + Math.cos(i * 0.785) * 8), Math.round(32 + Math.sin(i * 0.785) * 8), 1, 1), tone(gilt, () => 0.8));
	});
	// Light falls from the glass in three dithered colours
	const shaft = bake(130, 150, (s) => {
		for (const [i, hex] of ['#ffcf8a3a', '#f08c8a38', '#b48cf036'].entries()) {
			const ink = pack(hex), x = i * 15;
			fill(s, gon(x, 0, x + 13, 0, x + 92, 150, x + 60, 150), (px, y) => (screen(px, y) < 0.95 - y / 170 ? ink : 0));
		}
	});
	const candle = glow(14, '#ffc56f55', 0.75), fog = bank('#7b4a6b66', 0.62, 23);
	const planets = [['#f2cd86', 4], ['#b98ad8', 3], ['#d9736a', 3], ['#e9dcd0', 2]].map(([hex, r]) => bake(+r * 2 + 1, +r * 2 + 1, (s) =>
		fill(s, oval(+r, +r, +r, +r), tone(['#2c1b3a', String(hex), '#fff4d8'], ball(+r, +r, +r)))));
	return {
		air: '#63405f',
		rough: 0,
		wall(s, stone) {
			// Panelled like the back of a great chair: black lacquer, moulded ribs, thin gilding
			fill(s, box(0, 0, MASS, MASS), stone((x, y) => 0.34 + (murk(x, y, 32, MASS, 5) - 0.5) * 0.12));
			const gold = tone(['#5d3c49', '#8a5b50', '#b98a5e'], (x, y) => 0.95 - mod(y, 64) / 80 - mod(x, 32) / 90, 0.3);
			for (let x = 0; x < MASS; x += 32) {
				const shift = x % 64 ? 64 : 0;
				fill(s, box(x, 0, 6, MASS), stone((px) => [0.06, 0.66, 0.5, 0.34, 0.22, 0.04][px - x]));
				const at = (y: number, shape: (y: number) => Shape, paint: Paint) => {
					for (const wrap of [-MASS, 0]) fill(s, shape(y + shift + wrap), paint);
				};
				// Tall lancets and round seals trade places from rib to rib
				at(6, (y) => arch(x + 19, y, 12, 24, y + 78, true), gold);
				at(8, (y) => arch(x + 19, y, 11, 23, y + 75, true), stone((px) => 0.08 + (px - x) * 0.012));
				at(40, (y) => arch(x + 19, y, 6, 14, y + 40, true), stone((px) => 0.5 - (px - x) * 0.013));
				at(24, (y) => hoop(x + 19, y, 4, 4, 1.4), gold);
				at(104, (y) => oval(x + 19, y, 11, 11), gold);
				at(104, (y) => oval(x + 19, y, 9, 9), stone((px) => 0.1 + (px - x) * 0.012));
				for (let i = 0; i < 8; i++) at(104, (y) => bar(x + 19 + Math.cos(i * 0.785) * 3, y + Math.sin(i * 0.785) * 3, x + 19 + Math.cos(i * 0.785) * 7, y + Math.sin(i * 0.785) * 7, 1.5), stone(() => 0.62));
			}
		},
		badge(s, stone) {
			// The eclipse seal
			for (let i = 0; i < 16; i++) {
				const a = (i * Math.PI) / 8, r = i % 2 ? 12 : 15;
				fill(s, bar(16, 16, 16 + Math.cos(a) * r, 16 + Math.sin(a) * r, 2), stone(() => 0.9 - Math.sin(a) * 0.1));
			}
			fill(s, oval(16, 16, 9, 9), stone(() => 0.95));
			fill(s, oval(16, 16, 7, 7), flat('#130b21'));
			fill(s, hoop(16, 16, 5, 5, 1, 2.4, 3.1), stone(() => 0.7));
		},
		cap(s) {
			// Runner of red velvet under a gilded nosing
			fill(s, box(0, 2, WALL, 6), tone(velvet, (x, y) => 0.75 - (y - 2) * 0.08 + Math.sin((x * Math.PI) / 4) * 0.14));
			fill(s, box(0, 0, WALL, 2), tone(['#dba968', '#ffe2a6'], (x) => murk(x, 0, 8, WALL, 5)));
			fill(s, box(0, 8, WALL, 1), tone(gilt, () => 0.55));
			for (let x = 0; x < WALL; x += 4) fill(s, box(x + 1, 9, 2, 2 + ((x >> 2) % 2)), tone(gilt, (_, y) => 0.6 - (y - 9) * 0.2));
		},
		tuft(s) {
			// Spent candle ends
			for (const [x, h] of [[22, 3], [25, 4], [28, 2]]) {
				fill(s, box(x, 6 - h, 2, h), tone(['#a3826f', '#e8d3ad'], (px) => (px === x ? 1 : 0)));
			}
		},
		fringe(s) {
			// Gothic cresting, gilded at the points
			fill(s, box(0, 0, WALL, 3), tone(ramp, (_, y) => 0.75 - y * 0.2));
			for (let x = 0; x < WALL; x += 16) {
				fill(s, gon(x + 3, 3, x + 13, 3, x + 9, 9, x + 8, 14, x + 7, 9), tone(ramp, (px) => 0.6 - (px - x - 3) * 0.04));
				fill(s, box(x + 7, 12, 2, 3), tone(gilt, () => 0.65));
				fill(s, box(x, 3, 1, 5), tone(ramp, () => 0.4));
			}
		},
		ledge(s) {
			// A gilded balcony edge
			fill(s, box(0, 0, WALL, 2), tone(['#dba968', '#ffe2a6'], (x) => murk(x, 0, 8, WALL, 7)));
			fill(s, box(0, 2, WALL, 3), tone(velvet, (x) => 0.55 + Math.sin((x * Math.PI) / 4) * 0.25));
			fill(s, box(0, 5, WALL, 1), tone(gilt, () => 0.5));
			for (let x = 0; x < WALL; x += 8) fill(s, gon(x + 1, 6, x + 7, 6, x + 4, 10), tone(gilt, (px, y) => 0.6 - (y - 6) * 0.12 - (px - x) * 0.03));
		},
		end(s) {
			// A scrolled bracket and its tassel
			fill(s, oval(4, 4, 4, 4), tone(gilt, ball(4, 4, 5)));
			fill(s, oval(4, 4, 1, 1), flat('#4a2b40'));
			fill(s, box(4, 8, 1, 2), tone(gilt, () => 0.6));
			fill(s, gon(3, 10, 6, 10, 7, 16, 2, 16), tone(velvet, (x) => 1 - (x - 2) * 0.15));
			fill(s, box(3, 10, 3, 1), tone(gilt, () => 0.8));
		},
		stand(s) {
			// Lancets of eclipse glass
			for (const x of [52, 88]) {
				fill(s, arch(x, 8, 17, 40, 208, true), tone(ramp, courses(() => 0.5, 8, 7)));
				fill(s, arch(x, 14, 13, 34, 168, true), (px, y) => {
					const i = Math.floor((px - x + 13) / 7) + Math.floor(y / 11) * 3, lead = mod(px - x, 7) === 0 || y % 11 === 0;
					return pack(lead ? '#22132f' : ['#d98f5e', '#a8466a', '#6d4a98', '#e9b870', '#83365a', '#4d3f86'][Math.floor(grit(i, 1, 7) * 6)]);
				});
				fill(s, oval(x, 62, 9, 9), flat('#f2c377'));
				fill(s, oval(x, 62, 7, 7), flat('#160d24'));
			}
			fill(s, box(30, 168, 80, 40), tone(ramp, courses(slope(168, 208, 0.5, 0.2), 14, 9)));
			// Clustered pier
			for (const [x, w] of [[138, 9], [156, 9], [145, 14]]) fill(s, box(x, 0, w, 208), tone(ramp, drum(x, w)));
			for (const y of [26, 154]) {
				fill(s, gon(132, y, 171, y, 166, y + 10, 137, y + 10), tone(gilt, (x, py) => 0.75 - (x - 132) * 0.012 - (py - y) * 0.03));
				for (let x = 136; x < 170; x += 5) fill(s, box(x, y + 3, 1, 6), flat(ramp[1]));
			}
			// The crowned colossus, hands folded on a greatsword
			const body: Light = (x, y) => 0.62 - (x - 250) * 0.0065 - (y - 60) * 0.0008;
			const robe = tone(ramp, (x, y) => body(x, y) + Math.sin((x - 268) * 0.5) * 0.11);
			fill(s, box(216, 172, 106, 36), tone(ramp, courses(drum(216, 106), 18, 12)));
			fill(s, box(212, 168, 114, 5), tone(gilt, (x) => 0.75 - (x - 212) * 0.004));
			fill(s, gon(230, 168, 234, 112, 230, 78, 246, 68, 290, 68, 306, 78, 302, 112, 308, 168), robe);
			fill(s, gon(224, 100, 226, 76, 246, 66, 254, 78, 242, 108), tone(ramp, (x, y) => 0.85 - (y - 66) * 0.012));
			fill(s, gon(312, 100, 310, 76, 290, 66, 282, 78, 294, 108), tone(ramp, (_, y) => 0.6 - (y - 66) * 0.01));
			fill(s, gon(228, 98, 244, 102, 264, 112, 264, 120, 240, 116), tone(ramp, () => 0.6));
			fill(s, gon(308, 98, 292, 102, 272, 112, 272, 120, 296, 116), tone(ramp, () => 0.4));
			fill(s, gon(256, 66, 255, 46, 260, 38, 276, 38, 281, 46, 280, 66, 268, 74), tone(ramp, (x) => 0.75 - (x - 255) * 0.016));
			fill(s, gon(259, 52, 267, 54, 266, 57, 259, 56), flat('#ffcf7e'));
			fill(s, gon(277, 52, 269, 54, 270, 57, 277, 56), flat('#ffcf7e'));
			fill(s, gon(252, 42, 250, 22, 257, 31, 262, 18, 268, 12, 274, 18, 279, 31, 286, 22, 284, 42), tone(gilt, (x) => 0.85 - (x - 250) * 0.012));
			fill(s, gon(264, 120, 272, 120, 271, 160, 268, 168, 265, 160), tone(['#50405f', '#a796a5', '#ebdfd2'], (x) => 0.9 - (x - 264) * 0.1));
			fill(s, box(252, 116, 32, 4), tone(gilt, () => 0.7));
			fill(s, box(266, 104, 4, 12), tone(gilt, () => 0.5));
			// Candle rack
			for (const [x, y] of [[420, 124], [408, 132], [432, 132], [396, 142], [444, 142]]) {
				fill(s, box(x - 1, y, 3, 9), tone(['#a3826f', '#f0dfba'], (px) => (px < x ? 1 : 0.3)));
				fill(s, box(x - 4, y + 9, 9, 2), tone(gilt, () => 0.65));
				fill(s, bar(x, y + 11, 420, 160, 1.8), tone(gilt, () => 0.4));
			}
			fill(s, box(419, 134, 3, 74), tone(gilt, (x) => 0.75 - (x - 419) * 0.2));
			for (const [x, w] of [[352, 9], [370, 9], [359, 14]]) fill(s, box(x, 0, w, 208), tone(ramp, drum(x, w)));
			for (const y of [26, 154]) fill(s, gon(346, y, 385, y, 380, y + 10, 351, y + 10), tone(gilt, (x, py) => 0.75 - (x - 346) * 0.012 - (py - y) * 0.03));
			rim(s, '#f5c58b', '#130a22', 0.34);
		},
		alive(c, x, y, t) {
			c.drawImage(shaft, x + 46 + Math.round(Math.sin(t * 0.4) * 3), y + 40);
			for (const at of [184, 330, 456]) flutter(c, drape, x + at, y + 6, t * 0.45, 3);
			for (const [at, up] of [[420, 124], [408, 132], [432, 132], [396, 142], [444, 142]]) {
				c.drawImage(candle, x + at - 14, y + up - 17);
				flame(c, x + at, y + up, t, '#ff9f55', '#fff3c4');
			}
			// An orrery circles the crown
			for (const [i, planet] of planets.entries()) {
				const a = t * (0.5 - i * 0.07) + i * 1.7, r = 30 + i * 8;
				for (let j = 0; j < 14 + i * 4; j++) {
					const at = (j * Math.PI * 2) / (14 + i * 4);
					rect(c, '#d9a56a70', x + 268 + Math.cos(at) * r, y + 30 + Math.sin(at) * r * 0.26, 1, 1);
				}
				c.drawImage(planet, Math.round(x + 268 + Math.cos(a) * r - planet.width / 2), Math.round(y + 30 + Math.sin(a) * r * 0.26 - planet.height / 2));
			}
		},
		weather(c, v) {
			roll(c, fog, v, 0.6, 5, v.h - 98);
			// Gold leaf turns as it falls
			for (let i = 0; i < 22; i++) {
				const [x, y, a] = mote(v, i, 0.78, 3, 9), face = Math.sin(v.t * 2.6 + i * 1.3), sway = Math.round(Math.sin(v.t + i) * 5);
				rect(c, face > 0.5 ? '#fff0bd' : face > -0.3 ? '#dca25f' : '#8a5648', x + sway, y, a < 0.3 ? 2 : 1, 1);
			}
		}
	};
}

// ---------------------------------------------------------------------------------------------
// Assembly

const looks: Record<Theme, () => Look> = { ramparts, catacombs, foundry, gardens, citadel, throne };
/** Masonry ramps run from the joints to the sunlit corner. They stay quieter than the landmarks. */
const stones: Record<Theme, readonly string[]> = {
	ramparts: ['#1e1d35', '#302f48', '#403f57', '#525064', '#6b6473', '#8f8085'],
	catacombs: ['#0c1a27', '#192c38', '#274049', '#36535b', '#4d706d', '#789a8d'],
	foundry: ['#1c1524', '#2f232f', '#43313a', '#594145', '#785650', '#a5775c'],
	gardens: ['#1a2a32', '#293c3f', '#3a4f4a', '#506354', '#6d7e66', '#98a782'],
	citadel: ['#201b35', '#312a49', '#453d5c', '#5a5072', '#786c8e', '#a397b2'],
	throne: ['#1a132c', '#2a1f3d', '#392b4b', '#4c3959', '#70525f', '#b98f6c']
};

type Kit = Record<'wall' | 'shade' | 'badge' | 'cap' | 'tuft' | 'fringe' | 'ledge' | 'end' | 'side' | 'vault' | 'stand', HTMLCanvasElement> & Pick<Look, 'alive' | 'weather'>;
/** Broken stone outside a wall's edge, then the lit or shaded face inside it. */
const OUT = 3, RIM = 8;
const mirrored = (s: Sheet) => {
	const half = s.w / 2;
	for (let y = 0; y < s.h; y++) for (let x = 0; x < half; x++) s.px[y * s.w + s.w - 1 - x] = s.px[y * s.w + x];
};
const kits = new Map<Theme, Kit>();
/** A theme is painted on the first visit and kept, so retries start at once. */
function kitFor(theme: Theme): Kit {
	const known = kits.get(theme);
	if (known) return known;
	const look = looks[theme](), ramp = stones[theme];
	const stone: Stone = (light) => tone(ramp, light, 0.35);
	const kit: Kit = {
		wall: bake(MASS, MASS, (s) => look.wall(s, stone)),
		// Every mix of three depths at a tile's corners, so the dark sinks in without following the grid
		shade: bake(81 * TILE, TILE, (s) => {
			const dark = pack(ramp[0]) & 0xffffff;
			fill(s, box(0, 0, s.w, TILE), (x, y) => {
				const mix = Math.floor(x / TILE), u = ((x % TILE) + 0.5) / TILE, v = (y + 0.5) / TILE;
				const at = (n: number) => Math.floor(mix / n) % 3;
				const deep = (at(1) * (1 - u) + at(3) * u) * (1 - v) + (at(9) * (1 - u) + at(27) * u) * v;
				const step = Math.floor(deep * 3 + screen(x, y));
				return step ? ((Math.round(step * 27) << 24) | dark) >>> 0 : 0;
			});
		}),
		badge: bake(32, 32, (s) => look.badge(s, stone)),
		cap: bake(WALL, TILE, look.cap),
		tuft: bake(WALL, 6, look.tuft),
		fringe: bake(WALL, 18, look.fringe),
		ledge: bake(WALL, 12, look.ledge),
		end: bake(24, 16, (s) => {
			look.end(s);
			mirrored(s);
		}),
		side: bake(RIM * 2, WALL, (s) => fill(s, box(0, 0, RIM * 2, WALL), (x, y) => {
			const right = x >= RIM, deep = (right ? RIM * 2 - 1 - x : x) - OUT;
			const edge = -Math.round(murk(0, y, 8, WALL, right ? 6 : 7) * (look.rough + 0.8) - 0.4), chip = murk(0, y, 4, WALL, 8) * 3;
			if (deep < Math.min(0, edge)) return 0;
			if (deep === Math.min(0, edge)) return pack(right ? ramp[0] : ramp[5]);
			return deep < 1 + chip ? pack(right ? ramp[1] : ramp[4]) : 0;
		})),
		// Ceilings spring from walls on a curve
		vault: bake(TILE * 2, TILE, (s) => {
			fill(s, box(0, 0, TILE, TILE), (x, y) => {
				const gap = Math.hypot(TILE - x, TILE - y) - TILE + 0.5 - (murk(x * 2, y * 2, 8, WALL, 3) - 0.5) * look.rough;
				return gap < 0 ? 0 : pack(ramp[gap < 1.2 ? 4 : gap < 2.4 ? 1 : gap < 4 ? 3 : 2]);
			});
			mirrored(s);
		}),
		stand: bake(STAND_W, STAND_H, (s) => {
			look.stand(s);
			// Air gathers toward the floor, which lifts the ground and the actors off the landmarks
			veil(s, look.air, (y) => 0.16 + clamp((y - 60) / 148, 0, 1) * 0.42);
		}),
		alive: look.alive,
		weather: look.weather
	};
	kits.set(theme, kit);
	return kit;
}

/** Binds a level to its place. `backdrop` goes over the sky plate, `masonry` and `ledge` draw tiles. */
export function createBiome(level: Level, slot: number) {
	const kit = kitFor(level.theme);
	const at = (t: { w: number; h: number; tiles: ArrayLike<number> }, tx: number, ty: number) => (tx < 0 || tx >= t.w || ty < 0 || ty >= t.h ? T.SOLID : t.tiles[ty * t.w + tx]);
	const shut = (tx: number, ty: number) => {
		const code = at(level, tx, ty);
		return code === T.SOLID || code === T.FALSE || code === T.BREAK;
	};
	/** How far the corner above and left of a tile is from open air: 0, 1 or 2 tiles. */
	const depth = (tx: number, ty: number) => {
		for (let r = 1; r < 3; r++)
			for (let y = ty - r; y < ty + r; y++) for (let x = tx - r; x < tx + r; x++) if (!shut(x, y)) return r - 1;
		return 2;
	};
	const corners = new Uint8Array((level.w + 1) * (level.h + 1));
	for (let ty = 0; ty <= level.h; ty++) for (let tx = 0; tx <= level.w; tx++) corners[ty * (level.w + 1) + tx] = depth(tx, ty);
	const shade = new Uint8Array(level.w * level.h);
	/** Quarters of a carving, 1 to 4. */
	const carved = new Uint8Array(level.w * level.h);
	for (let ty = 0; ty < level.h; ty++) for (let tx = 0; tx < level.w; tx++) {
		const i = ty * (level.w + 1) + tx, j = i + level.w + 1;
		shade[ty * level.w + tx] = corners[i] + corners[i + 1] * 3 + corners[j] * 9 + corners[j + 1] * 27;
	}
	// At most one carving to a stretch of wall, and only where all of it fits
	for (let cy = 0; cy < level.h; cy += 6) for (let cx = 0; cx < level.w; cx += 11) {
		if (grit(cx, cy, 70) > 0.55) continue;
		const tx = cx + 1 + Math.floor(grit(cx, cy, 71) * 8), ty = cy + 1 + Math.floor(grit(cx, cy, 72) * 3);
		let fits = tx + 2 < level.w && ty + 2 < level.h;
		for (let dy = -1; dy < 3; dy++) for (let dx = -1; dx < 3; dx++) fits &&= at(level, tx + dx, ty + dy) === T.SOLID;
		if (fits) for (let q = 0; q < 4; q++) carved[(ty + (q >> 1)) * level.w + tx + (q & 1)] = 1 + q;
	}
	// Hollow walls count as masonry here. An exposed edge beside one would give the secret away.
	const masonry = (t: Terrain, tx: number, ty: number) => blocks(t, tx, ty) || at(t, tx, ty) === T.FALSE;

	return {
		backdrop(c: Ink, x: number, y: number, w: number, h: number, t: number) {
			const drop = clamp((level.h * TILE - h - y) * 0.12, 0, 42);
			const top = Math.round(h - STAND_H + drop);
			for (let left = -mod(Math.round(x * 0.5) + slot * 137, STAND_W); left < w; left += STAND_W) {
				c.drawImage(kit.stand, left, top);
				kit.alive(c, left, top, t);
			}
			rect(c, '#080e282e', 0, 0, w, h);
			kit.weather(c, { x, y, w, h, t });
		},
		masonry(c: Ink, t: Terrain, tx: number, ty: number) {
			const x = tx * TILE, y = ty * TILE, u = (tx % 4) * TILE, v = (ty % 4) * TILE, i = ty * t.w + tx;
			const left = !masonry(t, tx - 1, ty), right = !masonry(t, tx + 1, ty), under = !masonry(t, tx, ty + 1);
			const airy = (dx: number, dy: number) => at(t, tx + dx, ty + dy) === T.EMPTY;
			// A free lower corner is worn round
			const worn = under && left !== right && airy(left ? -1 : 1, 1) && airy(0, 1);
			const part = (sheet: HTMLCanvasElement, sx: number, sy: number) => {
				if (!worn) return c.drawImage(sheet, sx, sy, TILE, TILE, x, y, TILE, TILE);
				c.drawImage(sheet, sx, sy, TILE, 10, x, y, TILE, 10);
				for (const [n, cut] of [1, 2, 5].entries()) {
					const from = left ? cut : 0, size = TILE - cut;
					c.drawImage(sheet, sx + from, sy + 10 + n * 2, size, 2, x + from, y + 10 + n * 2, size, 2);
				}
			};
			part(kit.wall, (tx % 8) * TILE, (ty % 8) * TILE);
			if (carved[i]) c.drawImage(kit.badge, ((carved[i] - 1) & 1) * TILE, ((carved[i] - 1) >> 1) * TILE, TILE, TILE, x, y, TILE, TILE);
			if (shade[i]) part(kit.shade, shade[i] * TILE, 0);
			const tall = worn ? 11 : TILE;
			for (const [open, d] of [[left, -1], [right, 1]] as const) {
				if (!open) continue;
				const out = airy(d, 0) ? OUT : 0, wide = RIM - OUT + out;
				c.drawImage(kit.side, d < 0 ? OUT - out : RIM, v, wide, tall, d < 0 ? x - out : x + TILE - RIM + OUT, y, wide, tall);
			}
			if (!blocks(t, tx, ty - 1)) {
				c.drawImage(kit.cap, u, 0, TILE, worn ? 10 : TILE, x, y, TILE, worn ? 10 : TILE);
				// The lip oversails the wall below it
				if (left && airy(-1, 0)) c.drawImage(kit.cap, u, 0, 2, 5, x - 2, y, 2, 5);
				if (right && airy(1, 0)) c.drawImage(kit.cap, u + TILE - 2, 0, 2, 5, x + TILE, y, 2, 5);
				if (ty && airy(0, -1)) c.drawImage(kit.tuft, u, 0, TILE, 6, x, y - 6, TILE, 6);
			}
			// Trim only hangs into empty air, never over hazards, devices or ledges
			if (worn || !under || ty + 2 >= t.h || !airy(0, 1) || !airy(0, 2)) return;
			const springs = [-1, 1].filter((d) => at(t, tx + d, ty + 1) === T.SOLID && at(t, tx + d, ty + 2) === T.SOLID);
			if (!springs.length) c.drawImage(kit.fringe, u, 0, TILE, 18, x, y + TILE, TILE, 18);
			for (const d of springs) c.drawImage(kit.vault, d < 0 ? 0 : TILE, 0, TILE, TILE, x, y + TILE, TILE, TILE);
		},
		ledge(c: Ink, tx: number, ty: number) {
			const x = tx * TILE, y = ty * TILE;
			c.drawImage(kit.ledge, (tx % 4) * TILE, 0, TILE, 12, x, y, TILE, 12);
			if (at(level, tx - 1, ty) === T.EMPTY) c.drawImage(kit.end, 0, 0, 12, 16, x - 1, y, 12, 16);
			if (at(level, tx + 1, ty) === T.EMPTY) c.drawImage(kit.end, 12, 0, 12, 16, x + 5, y, 12, 16);
		}
	};
}
