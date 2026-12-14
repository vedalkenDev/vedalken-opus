/**
 * The pixel workshop. Every picture in the game is a small grid of palette indexes, either typed out
 * as rows of characters or sculpted from lit primitives, so the art can be built and checked without
 * a browser. `render.ts` turns a grid into a canvas once and keeps it.
 */

/** Five shades each, darkest first. World art draws from all of them; menus only use blue and silver. */
export const RAMPS = {
	blue: ['#0a2238', '#12507c', '#2b93cb', '#7fd6ff', '#e2f7ff'],
	silver: ['#20242e', '#4a5263', '#8490a4', '#c4cedb', '#f5f9ff'],
	slate: ['#0a0d16', '#141a2a', '#232c45', '#3a486b', '#667aa5'],
	teal: ['#062a2b', '#0c625c', '#1cab95', '#69eccb', '#dcfff3'],
	violet: ['#1c1140', '#412890', '#7753e0', '#b49aff', '#eee7ff'],
	rose: ['#380a31', '#841962', '#d4388f', '#ff81bb', '#ffe1f0'],
	coral: ['#3a0c12', '#8f1f2a', '#e6463f', '#ff8c6c', '#ffddcc'],
	amber: ['#361a05', '#88460b', '#df8716', '#ffc14a', '#fff1ba'],
	green: ['#0e2a10', '#23632a', '#4fae3c', '#a1ea64', '#efffcc'],
	bone: ['#2b201b', '#665041', '#a5876b', '#dbc39f', '#fff5de'],
	rust: ['#27120f', '#58271c', '#964728', '#cd7943', '#f3bb81']
} as const;

export type Ramp = keyof typeof RAMPS;
export type Shade = 1 | 2 | 3 | 4 | 5;

export const INK = '#050508';
const RAMP_NAMES = Object.keys(RAMPS) as Ramp[];

/** Index 0 is clear and 1 is ink. The rest are the ramps in order. */
export const PALETTE: readonly string[] = ['', INK, ...RAMP_NAMES.flatMap((name) => RAMPS[name])];

export const tone = (ramp: Ramp, shade: number): number =>
	2 + RAMP_NAMES.indexOf(ramp) * 5 + Math.max(0, Math.min(4, Math.round(shade) - 1));

/** Shifts a palette index along its own ramp. Ink and clear stay as they are. */
export function shift(index: number, by: number): number {
	if (index < 2) return index;
	const ramp = Math.floor((index - 2) / 5);
	const at = (index - 2) % 5;
	return 2 + ramp * 5 + Math.max(0, Math.min(4, at + by));
}

export type Pix = { w: number; h: number; data: Uint8Array };

export const blank = (w: number, h: number): Pix => ({ w, h, data: new Uint8Array(w * h) });

/** Digits are the first ramp, `a-e` the second, `A-E` the third and `p-t` the fourth. `#` is ink. */
function symbol(ch: string, ramps: readonly Ramp[]): number {
	if (ch === '.' || ch === ' ') return 0;
	if (ch === '#') return 1;
	const groups = ['12345', 'abcde', 'ABCDE', 'pqrst'];
	for (let g = 0; g < groups.length; g++) {
		const at = groups[g].indexOf(ch);
		if (at >= 0 && ramps[g]) return tone(ramps[g], at + 1);
	}
	throw new Error(`Unknown pixel "${ch}"`);
}

export function drawn(ramps: readonly Ramp[], rows: readonly string[]): Pix {
	const w = Math.max(...rows.map((row) => row.length));
	const out = blank(w, rows.length);
	rows.forEach((row, y) => [...row].forEach((ch, x) => (out.data[y * w + x] = symbol(ch, ramps))));
	return out;
}

/** Types only the left half of a symmetric picture. The last column is the centre line. */
export const mirrored = (ramps: readonly Ramp[], rows: readonly string[]): Pix => {
	const half = Math.max(...rows.map((row) => row.length));
	return drawn(ramps, rows.map((row) => {
		const left = row.padEnd(half, '.');
		return left + [...left].reverse().join('').slice(1);
	}));
};

/** Replaces some rows of a picture, which is how most animation frames are written. */
export const patch = (rows: readonly string[], changes: Readonly<Record<number, string>>): string[] =>
	rows.map((row, i) => changes[i] ?? row);

const at = (p: Pix, x: number, y: number) => (x < 0 || y < 0 || x >= p.w || y >= p.h ? 0 : p.data[y * p.w + x]);

/** Surrounds a picture with one pixel of ink so it reads over any sky. */
export function outlined(p: Pix, ink = 1): Pix {
	const out = blank(p.w + 2, p.h + 2);
	for (let y = 0; y < out.h; y++) {
		for (let x = 0; x < out.w; x++) {
			const here = at(p, x - 1, y - 1);
			const edge = at(p, x - 2, y - 1) || at(p, x, y - 1) || at(p, x - 1, y - 2) || at(p, x - 1, y);
			out.data[y * out.w + x] = here || (edge ? ink : 0);
		}
	}
	return out;
}

/** Rolls a hull: the near wing widens, the far wing narrows and falls into shade. */
export function banked(p: Pix, side: -1 | 1): Pix {
	const out = blank(p.w, p.h);
	const mid = (p.w - 1) / 2;
	for (let y = 0; y < p.h; y++) {
		for (let x = 0; x < p.w; x++) {
			const d = x - mid;
			const far = Math.sign(d) === side;
			const sweep = Math.round(d * side * 0.18);
			const source = at(p, Math.round(mid + d * (far ? 1.45 : 1.02)), y - sweep);
			out.data[y * p.w + x] = far && Math.abs(d) > 1 ? shift(source, -1) : source;
		}
	}
	return out;
}

export function turned(p: Pix, angle: number): Pix {
	const size = Math.ceil(Math.hypot(p.w, p.h)) | 1;
	const out = blank(size, size);
	const c = Math.cos(angle);
	const s = Math.sin(angle);
	const mid = (size - 1) / 2;
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const dx = x - mid;
			const dy = y - mid;
			out.data[y * size + x] = at(p, Math.round((p.w - 1) / 2 + dx * c + dy * s), Math.round((p.h - 1) / 2 - dx * s + dy * c));
		}
	}
	return out;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

export type Point = readonly [x: number, y: number];

/** Shapes lit from the upper left and broken into ramp shades with an ordered dither. */
export class Clay {
	readonly pix: Pix;
	constructor(w: number, h: number) {
		this.pix = blank(w, h);
	}

	dot(x: number, y: number, index: number): this {
		const px = Math.round(x);
		const py = Math.round(y);
		if (px >= 0 && py >= 0 && px < this.pix.w && py < this.pix.h) this.pix.data[py * this.pix.w + px] = index;
		return this;
	}

	get(x: number, y: number): number {
		return at(this.pix, Math.round(x), Math.round(y));
	}

	/** `light` runs from 0 to 1 across the ramp between `lo` and `hi`. */
	private lit(x: number, y: number, ramp: Ramp, light: number, lo: number, hi: number, grain: number) {
		const level = lo + Math.max(0, Math.min(1, light)) * (hi - lo);
		this.dot(x, y, tone(ramp, Math.floor(level + 0.5 * (1 - grain) + dither(x, y) * grain)));
	}

	/** An ellipsoid. */
	ball(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, { lo = 1, hi = 5, grain = 0.8 } = {}): this {
		for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
			for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
				const nx = (x - cx) / rx;
				const ny = (y - cy) / ry;
				const d = nx * nx + ny * ny;
				if (d > 1) continue;
				const light = -nx * 0.45 - ny * 0.65 + Math.sqrt(1 - d) * 0.62;
				this.lit(x, y, ramp, 0.12 + light * 0.86, lo, hi, grain);
			}
		}
		return this;
	}

	disc(cx: number, cy: number, r: number, index: number, ry = r): this {
		for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
			for (let x = Math.floor(cx - r); x <= cx + r; x++) {
				if (((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.dot(x, y, index);
			}
		}
		return this;
	}

	/** A band between two radii, optionally only part of the way round. Angles in turns from the right. */
	ring(cx: number, cy: number, inner: number, outer: number, ramp: Ramp, { lo = 2, hi = 5, from = 0, to = 1, flat = 1, grain = 0.7 } = {}): this {
		for (let y = Math.floor(cy - outer * flat); y <= cy + outer * flat; y++) {
			for (let x = Math.floor(cx - outer); x <= cx + outer; x++) {
				const dx = x - cx;
				const dy = (y - cy) / flat;
				const r = Math.hypot(dx, dy);
				if (r < inner || r > outer) continue;
				const turn = ((Math.atan2(dy, dx) / (Math.PI * 2)) % 1 + 1) % 1;
				if (!(from <= to ? turn >= from && turn <= to : turn >= from || turn <= to)) continue;
				const across = (r - inner) / Math.max(1, outer - inner);
				const light = 0.5 - (dx / outer) * 0.28 - (dy / outer) * 0.42 + Math.sin(across * Math.PI) * 0.22;
				this.lit(x, y, ramp, light, lo, hi, grain);
			}
		}
		return this;
	}

	/** A filled polygon, shaded along `tilt` (in turns; 0.25 is top to bottom). */
	plate(points: readonly Point[], ramp: Ramp, { lo = 2, hi = 5, tilt = 0.25, grain = 0.7 } = {}): this {
		const ys = points.map((p) => p[1]);
		const top = Math.floor(Math.min(...ys));
		const bottom = Math.ceil(Math.max(...ys));
		const ax = Math.cos(tilt * Math.PI * 2);
		const ay = Math.sin(tilt * Math.PI * 2);
		const along = points.map(([x, y]) => x * ax + y * ay);
		const low = Math.min(...along);
		const span = Math.max(1, Math.max(...along) - low);
		for (let y = top; y <= bottom; y++) {
			const cuts: number[] = [];
			points.forEach(([x0, y0], i) => {
				const [x1, y1] = points[(i + 1) % points.length];
				const sy = y + 0.01;
				if (y0 <= sy === y1 <= sy) return;
				cuts.push(x0 + ((sy - y0) / (y1 - y0)) * (x1 - x0));
			});
			cuts.sort((a, b) => a - b);
			for (let i = 0; i + 1 < cuts.length; i += 2) {
				for (let x = Math.round(cuts[i]); x <= Math.round(cuts[i + 1]); x++) {
					this.lit(x, y, ramp, 1 - (x * ax + y * ay - low) / span, lo, hi, grain);
				}
			}
		}
		return this;
	}

	line(x0: number, y0: number, x1: number, y1: number, index: number, thick = 1): this {
		const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
		for (let i = 0; i <= n; i++) {
			const x = x0 + ((x1 - x0) * i) / n;
			const y = y0 + ((y1 - y0) * i) / n;
			for (let a = 0; a < thick; a++) for (let b = 0; b < thick; b++) this.dot(x + a - (thick - 1) / 2, y + b - (thick - 1) / 2, index);
		}
		return this;
	}

	rect(x: number, y: number, w: number, h: number, index: number): this {
		for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) this.dot(px, py, index);
		return this;
	}

	stamp(p: Pix, x: number, y: number): this {
		for (let py = 0; py < p.h; py++) for (let px = 0; px < p.w; px++) {
			const index = p.data[py * p.w + px];
			if (index) this.dot(x + px, y + py, index);
		}
		return this;
	}

	/** Copies the left half onto the right. */
	mirror(): this {
		const { w, h, data } = this.pix;
		for (let y = 0; y < h; y++) for (let x = 0; x < w >> 1; x++) data[y * w + w - 1 - x] = data[y * w + x];
		return this;
	}

	/** Brightens the first lit pixel of each column, which sells an edge catching light. */
	rim(by = 1): this {
		const { w, h } = this.pix;
		for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
			const index = this.get(x, y);
			if (index > 1) { this.dot(x, y, shift(index, by)); break; }
		}
		return this;
	}

	done(outline = true): Pix {
		return outline ? outlined(this.pix) : this.pix;
	}
}

export const sculpt = (w: number, h: number, shape: (clay: Clay) => void, outline = true): Pix => {
	const clay = new Clay(w, h);
	shape(clay);
	return clay.done(outline);
};
