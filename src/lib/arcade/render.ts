import { PLANETS, isPlanetId, type PlanetId } from './planets.ts';
import { BODY_H, BODY_W, drawAnomaly, drawPlanetAttack, drawPlanetWeather, paintPlanet, paintPlanetBoss, type BodyFrame, type Stance } from './planet-art.ts';
/**
 * ASCII canvas renderer for the simulation. Reads a Game, never writes it.
 *
 * Sprites are the illustrated sheets in art.ts. Each cell is shaded from a top-left light the way
 * the helmet is: outline glyphs keep their shape, fill cells pick a shade block from how lit they
 * are, and the silhouette carries the house chromatic split. A sprite is baked once per skin and
 * scale into an offscreen canvas; only the iridescent and ember cells are painted every frame.
 */
import {
	W,
	H,
	ZONE_TOP,
	ZONE_BOTTOM,
	SEGMENTS,
	BOSS_HP,
	activePlanet,
	DASH_TIME,
	BOSS_NAME,
	BOSS_SHORT,
	BOSS_LORE,
	WAVES,
	RING_R,
	OPENING,
	CHARGE,
	AIM,
	LANCE_HALF,
	SWEEP_HALF,
	sentinelOpen,
	bossGuard,
	enemyArmor,
	LORE,
	slotPos,
	tentacleSegment,
	lashReach,
	bannerLength,
	newcomers,
	dodgeShift,
	splitOffset,
	WARD_WARN,
	type Game,
	type Boss,
	type Unwritten,
	type Sentinel,
	type Manta,
	type Enemy,
	type EnemyKind,
	type Power,
	type Tone,
	type Vec,
	type Ward
} from './sim.ts';
import {
	COMET_WARN,
	SECTOR_LORE,
	SECTOR_NAME,
	WAKE_BURN,
	WAKE_FADE,
	cometHeadY,
	cometX,
	sectorBegins,
	wakeAge,
	type Comet,
	type RockSize
} from './hazards.ts';
import {
	SHIP,
	DRONE,
	WISP,
	WARDEN,
	COMET,
	MOTH,
	PRISM,
	RAPID,
	SPREAD,
	DASH,
	BOSS,
	BOSS_EYES,
	SENTINEL,
	MANTA,
	FRY,
	ROCK_LARGE,
	ROCK_MEDIUM,
	ROCK_SMALL,
	STREAK,
	HULL_ART,
	type Frame,
	type Sheet
} from './art.ts';
import { CACHE_TELL, GUARDIAN_CACHE, ROUND_MODIFIERS, roundModifier } from './rounds.ts';
import type { ShipId } from './ships.ts';

const FONT = 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace';
const GROUND = '#060a13';

export const TONES: Record<Tone, string> = {
	cream: '#f2e9d3',
	teal: '#6ed3c1',
	coral: '#f28272',
	amber: '#e2b274',
	sage: '#a5b39d',
	blue: '#7baada',
	violet: '#b09ad9'
};
const VISOR = ['#543567', '#435578', '#68b0a9', '#a5b39d', '#cc9d69', '#bd6b6f'];

/** One art cell in logical units. The helmet's cells have the same 2:3 proportion. */
const CW = 2;
const CH = 3;
/** Glyph size as a share of the cell height, as on the helmet. */
const GLYPH = 0.92;
/** Bake margin, so the chromatic split is not clipped. */
const PAD = 1;

type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => [
	parseInt(hex.slice(1, 3), 16),
	parseInt(hex.slice(3, 5), 16),
	parseInt(hex.slice(5, 7), 16)
];
const mix = (a: Rgb, b: Rgb, u: number): Rgb => [
	a[0] + (b[0] - a[0]) * u,
	a[1] + (b[1] - a[1]) * u,
	a[2] + (b[2] - a[2]) * u
];
const css = (c: Rgb) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);
const VISOR_RGB = VISOR.map(rgb);

/** Shadow, body and highlight of one material. */
type Ramp = readonly [Rgb, Rgb, Rgb];
const ramp = (mid: string, shadow = 0.66, shine = 0.66): Ramp => {
	const m = rgb(mid);
	return [mix(m, rgb(GROUND), shadow), m, mix(m, rgb(TONES.cream), shine)];
};
const lit = (r: Ramp, light: number): Rgb => {
	const u = clamp01(light);
	return u < 0.5 ? mix(r[0], r[1], u * 2) : mix(r[1], r[2], u * 2 - 1);
};

const SKINS = {
	ship: [rgb('#273643'), rgb('#a0b5b3'), rgb('#f5ecdb')],
	heavy: [rgb('#2f2533'), rgb('#b49479'), rgb('#f4dec2')],
	swift: [rgb('#283044'), rgb('#8ab1c3'), rgb('#d8f5ec')],
	twin: [rgb('#372941'), rgb('#a080ab'), rgb('#f1dccd')],
	dodger: [rgb('#27223e'), rgb('#8876b1'), rgb('#e5d8ff')],
	drone: [rgb('#172936'), rgb('#699f9d'), rgb('#c4dbbe')],
	wisp: [rgb('#342b36'), rgb('#b39176'), rgb('#efcf9f')],
	warden: [rgb('#2c353b'), rgb('#849984'), rgb('#d1ccb4')],
	comet: [rgb('#33223d'), rgb('#ba6d66'), rgb('#f2ba9a')],
	moth: [rgb('#261f3a'), rgb('#8175a6'), rgb('#d3bde2')],
	prism: [rgb('#17263d'), rgb('#6a91b2'), rgb('#c9d6da')],
	hurt: ramp(TONES.coral),
	rapid: ramp(TONES.coral, 0.6, 0.6),
	spread: ramp(TONES.amber, 0.6, 0.6),
	dash: ramp(TONES.teal, 0.6, 0.6),
	boss: [rgb('#180e2c'), rgb('#6b5b8a'), rgb('#d6c5d8')],
	rage: [rgb('#281338'), rgb('#a05470'), rgb('#f6c4ac')],
	sentinel: [rgb('#291e29'), rgb('#a38466'), rgb('#eed9af')],
	forge: [rgb('#33120e'), rgb('#d96350'), rgb('#f8d6b4')],
	manta: [rgb('#111b33'), rgb('#53768c'), rgb('#c9d7c7')],
	tide: [rgb('#180f34'), rgb('#5c45a0'), rgb('#d8c8f4')],
	fry: ramp('#5aa7c9', 0.6, 0.7),
	flash: [rgb('#8a897f'), rgb('#f4f3e8'), rgb('#ffffff')],
	rock: [rgb('#322934'), rgb('#8b7467'), rgb('#d4b892')],
	ice: [rgb('#263e56'), rgb('#769ca8'), rgb('#d4f0e3')]
} satisfies Record<string, Ramp>;
type Skin = keyof typeof SKINS;

/** Violet ink anchors eyes and etched seams on the colder hulls. */
const INK = '#120c22';

/** Paint letters that pin a material. `k` is a panel line and `m` is ink, so neither takes much light. */
const PINS: Record<string, Ramp> = {
	k: [rgb('#0e1116'), rgb('#1f262e'), rgb('#3a434c')],
	m: [rgb(INK), rgb(INK), rgb('#2c2140')],
	w: ramp(TONES.cream, 0.5, 0.5),
	t: ramp(TONES.teal),
	c: ramp(TONES.coral),
	a: ramp(TONES.amber),
	s: ramp(TONES.sage),
	p: ramp('#73578c', 0.5, 0.4)
};

const SHEETS = {
	ship: SHIP,
	heavy: HULL_ART.heavy,
	swift: HULL_ART.swift,
	twin: HULL_ART.twin,
	dodger: HULL_ART.dodger,
	split: HULL_ART.split,
	drone: DRONE,
	wisp: WISP,
	warden: WARDEN,
	comet: COMET,
	moth: MOTH,
	prism: PRISM,
	rapid: RAPID,
	spread: SPREAD,
	dash: DASH,
	boss: BOSS,
	sentinel: SENTINEL,
	manta: MANTA,
	fry: FRY,
	large: ROCK_LARGE,
	medium: ROCK_MEDIUM,
	small: ROCK_SMALL,
	streak: STREAK
} satisfies Record<EnemyKind | Power | RockSize | Exclude<keyof typeof HULL_ART, 'basic'> | 'ship' | 'boss' | 'sentinel' | 'manta' | 'streak', Sheet>;
type SheetName = keyof typeof SHEETS;

/**
 * `under` lays a fill beneath a cell that does not cover it: an eye sits on the body or on the
 * visor around it, ink sits on the body, and an inner half block shows body through its open half.
 * A dithered fill gets a dark `shade` of its own material, so nothing behind a sprite shows through.
 */
type Cell = {
	x: number;
	y: number;
	glyph: string;
	light: number;
	pin: string;
	edgeL: boolean;
	edgeR: boolean;
	under: '' | 'body' | 'visor' | 'shade';
};
/** A frame measured once: its size in cells, the cells to bake, and the cells painted live. */
type Shape = { cols: number; rows: number; baked: Cell[]; live: Cell[] };

/** Fill glyph by light, as the helmet picks shade blocks by depth. */
const FILL = '▓';
const fill = (light: number) => (light > 0.66 ? '█' : light > 0.36 ? '▓' : '▒');
/** Each half block, and the neighbour its open half faces. */
const HALF: Record<string, readonly [number, number]> = { '▀': [0, 1], '▄': [0, -1], '▌': [1, 0], '▐': [-1, 0] };
const LIVE = new Set(['v', 'e', 'o']);

function measure(frame: Frame): Shape {
	const glyphs = frame.glyphs.map((r) => [...r]);
	const paint = frame.paint.map((r) => [...r]);
	const rows = glyphs.length;
	const cols = glyphs[0].length;
	const solid = (x: number, y: number) => y >= 0 && y < rows && x >= 0 && x < cols && glyphs[y][x] !== ' ';
	// How far inside the silhouette a cell sits, by erosion. Deep cells bulge toward the light.
	const inset: number[][] = glyphs.map((r, y) => r.map((_, x) => (solid(x, y) ? 1 : 0)));
	for (let depth = 1, grew = true; grew; depth++) {
		grew = false;
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < cols; x++) {
				if (inset[y][x] !== depth) continue;
				let inner = true;
				for (let dy = -1; dy <= 1 && inner; dy++)
					for (let dx = -1; dx <= 1; dx++) if ((inset[y + dy]?.[x + dx] ?? 0) < depth) inner = false;
				if (inner) {
					inset[y][x] = depth + 1;
					grew = true;
				}
			}
	}
	const deepest = Math.max(1, ...inset.flat());
	const baked: Cell[] = [];
	const live: Cell[] = [];
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < cols; x++) {
			if (!solid(x, y)) continue;
			const pin = paint[y]?.[x] ?? ' ';
			const nx = ((x + 0.5) / cols) * 2 - 1;
			const ny = ((y + 0.5) / rows) * 2 - 1;
			const bulge = (inset[y][x] - 1) / Math.max(1, deepest - 1);
			const light =
				0.5 - 0.3 * nx - 0.28 * ny + 0.3 * (bulge - 0.35) + (pin === '+' ? 0.28 : pin === '-' ? -0.3 : 0);
			const g = glyphs[y][x];
			let under: Cell['under'] = '';
			const open = HALF[g];
			if (pin === 'o') under = paint[y]?.[x - 1] === 'v' || paint[y]?.[x + 1] === 'v' ? 'visor' : 'body';
			else if (pin === 'm' || (open && solid(x + open[0], y + open[1]))) under = 'body';
			else if (g === FILL && fill(light) !== '█') under = 'shade';
			const cell: Cell = {
				x: (x + 0.5) * CW,
				y: (y + 0.5) * CH,
				glyph: g === FILL ? fill(light) : g,
				light,
				pin,
				edgeL: !solid(x - 1, y),
				edgeR: !solid(x + 1, y),
				under
			};
			(LIVE.has(pin) ? live : baked).push(cell);
		}
	return { cols, rows, baked, live };
}

const SHAPES = Object.fromEntries(
	Object.entries(SHEETS).map(([name, sheet]) => [name, sheet.map(measure)])
) as Record<SheetName, Shape[]>;

type Stars = { x: number; y: number; z: number; glyph: string }[];

export type View = {
	ctx: CanvasRenderingContext2D;
	scale: number;
	scaleY: number;
	stars: Stars;
	reduced: boolean;
	/** Baked sprites for the current scale. */
	baked: Map<string, HTMLCanvasElement>;
	bakedAt: number;
};
type SpriteView = Pick<View, 'ctx' | 'scale' | 'reduced' | 'baked' | 'bakedAt'>;

export function createView(canvas: HTMLCanvasElement, reduced: boolean): View | null {
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;
	const stars: Stars = [];
	let s = 0x2f6b;
	const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
	for (let i = 0; i < 70; i++) {
		const z = r();
		stars.push({ x: r() * W, y: r() * H, z, glyph: z > 0.85 ? '+' : z > 0.5 ? '·' : '.' });
	}
	return { ctx, scale: 1, scaleY: 1, stars, reduced, baked: new Map(), bakedAt: 0 };
}

/** Matches the canvas backing store to its CSS box. Returns the scale from logical units. */
export function fit(view: View, canvas: HTMLCanvasElement, fill = false): void {
	const box = canvas.getBoundingClientRect();
	const dpr = Math.min(2, window.devicePixelRatio || 1);
	const w = Math.max(1, Math.round(box.width * dpr));
	const h = Math.max(1, Math.round(box.height * dpr));
	if (canvas.width !== w || canvas.height !== h) {
		canvas.width = w;
		canvas.height = h;
	}
	view.scale = w / W;
	view.scaleY = fill ? h / H : view.scale;
}

/** An offscreen canvas `w` by `h` logical units, painted once per scale and key. */
function cached(view: SpriteView, key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
	if (view.bakedAt !== view.scale) {
		view.baked.clear();
		view.bakedAt = view.scale;
	}
	let canvas = view.baked.get(key);
	if (canvas) return canvas;
	canvas = document.createElement('canvas');
	canvas.width = Math.ceil(w * view.scale);
	canvas.height = Math.ceil(h * view.scale);
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		paint(ctx);
	}
	view.baked.set(key, canvas);
	return canvas;
}

/** Block elements, U+2580 to U+259F. They are stretched to tile their cell so volumes read solid. */
const isBlock = (g: string) => g >= '▀' && g <= '▟';

/** Draws one art cell. Blocks tile the cell, linework is set bold so the contour carries. */
function cell(ctx: CanvasRenderingContext2D, g: string, x: number, y: number) {
	if (!isBlock(g)) {
		ctx.font = `bold ${CH * GLYPH}px ${FONT}`;
		ctx.fillText(g, x, y);
		return;
	}
	ctx.font = `${CH * GLYPH}px ${FONT}`;
	// Measure the inked box, not the advance: fallback fonts draw blocks narrower than they step.
	const m = ctx.measureText('█');
	const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
	const tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
	const sx = (CW * 0.96) / wide;
	const sy = (CH * 0.96) / tall;
	ctx.save();
	ctx.translate(
		x - ((m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) * sx,
		y - ((m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2) * sy
	);
	ctx.scale(sx, sy);
	ctx.fillText(g, 0, 0);
	ctx.restore();
}

function bake(view: SpriteView, name: SheetName, frame: number, skin: Skin) {
	const s = SHAPES[name][frame];
	return cached(view, `${name}:${frame}:${skin}`, s.cols * CW + PAD * 2, s.rows * CH + PAD * 2, (ctx) => {
		ctx.translate(PAD, PAD);
		const body = SKINS[skin];
		const flat = skin === 'flash';
		for (const c of [...s.baked, ...s.live]) {
			if (c.under === 'body') ctx.fillStyle = css(lit(body, c.light));
			else if (c.under === 'shade') ctx.fillStyle = css(lit((!flat && PINS[c.pin]) || body, c.light - 0.45));
			else continue;
			cell(ctx, '█', c.x, c.y);
		}
		// The house chromatic split rides the silhouette: teal off the left edge, coral off the right.
	ctx.globalAlpha = 0.3;
		for (const c of [...s.baked, ...s.live]) {
			if (c.edgeL) {
				ctx.fillStyle = TONES.teal;
				cell(ctx, c.glyph, c.x - 0.5, c.y);
			}
			if (c.edgeR) {
				ctx.fillStyle = TONES.coral;
				cell(ctx, c.glyph, c.x + 0.5, c.y);
			}
		}
		ctx.globalAlpha = 1;
		for (const c of s.baked) {
			const pin = flat ? undefined : PINS[c.pin];
			// Linework is inked a step brighter than the surface it bounds.
			const light = pin || isBlock(c.glyph) ? c.light : Math.max(0.55, c.light + 0.15);
			ctx.fillStyle = css(lit(pin ?? body, light));
			cell(ctx, c.glyph, c.x, c.y);
		}
	});
}

/** The visor gradient, sampled smoothly. `u` wraps. */
function visor(u: number): string {
	const f = (((u % 1) + 1) % 1) * VISOR.length;
	const i = Math.floor(f);
	return css(mix(VISOR_RGB[i], VISOR_RGB[(i + 1) % VISOR.length], f - i));
}

const EMBER = [rgb(TONES.coral), rgb(TONES.amber), rgb(TONES.cream)] as const;
function ember(t: number, x: number): string {
	const u = (Math.sin(t * 31 + x * 1.7) + Math.sin(t * 17.3 + x)) * 0.25 + 0.5;
	return css(u < 0.5 ? mix(EMBER[0], EMBER[1], u * 2) : mix(EMBER[1], EMBER[2], u * 2 - 1));
}

/** Top-left corner of a sheet centred on (x, y), snapped to device pixels so bakes stay crisp. */
function origin(view: SpriteView, s: Shape, x: number, y: number): Vec {
	const { scale } = view;
	return {
		x: Math.round((x - (s.cols * CW) / 2) * scale) / scale,
		y: Math.round((y - (s.rows * CH) / 2) * scale) / scale
	};
}

/** Where a sprite's eyes look, in logical units off centre, and whether they are shut. */
type Gaze = { x: number; y: number; shut: boolean };
const AHEAD: Gaze = { x: 0, y: 0.25, shut: false };

/** A sprite eye: a round ink pupil with a cream catchlight, or a soft line while it blinks. */
function eye(ctx: CanvasRenderingContext2D, c: Cell, x: number, y: number, t: number, flat: boolean, gaze: Gaze) {
	if (c.under === 'visor') {
		ctx.fillStyle = flat ? TONES.cream : visor(t * 0.45 + c.x * 0.012 + c.y * 0.02);
		cell(ctx, '█', x, y);
	}
	if (flat) return;
	ctx.fillStyle = INK;
	if (gaze.shut) {
		ctx.font = `bold ${CH * 0.8}px ${FONT}`;
		ctx.fillText('-', x, y + 0.3);
		return;
	}
	ctx.font = `${CH * 0.8}px ${FONT}`;
	ctx.fillText('●', x + gaze.x, y + gaze.y);
	ctx.fillStyle = TONES.cream;
	ctx.font = `${CH * 0.34}px ${FONT}`;
	ctx.fillText('●', x + gaze.x - 0.38, y + gaze.y - 0.48);
}

/** Draws a sheet frame centred on (x, y): the baked body, then its live cells. */
function sprite(
	view: SpriteView,
	name: SheetName,
	frame: number,
	skin: Skin,
	x: number,
	y: number,
	t: number,
	gaze: Gaze = AHEAD
) {
	const { ctx, scale } = view;
	const s = SHAPES[name][frame];
	const img = bake(view, name, frame, skin);
	const o = origin(view, s, x, y);
	ctx.drawImage(img, o.x - PAD, o.y - PAD, img.width / scale, img.height / scale);
	if (s.live.length === 0) return;
	const flat = skin === 'flash';
	const time = view.reduced ? 0 : t;
	for (const c of s.live) {
		const cx = o.x + c.x;
		const cy = o.y + c.y;
		if (c.pin === 'o') {
			eye(ctx, c, cx, cy, t, flat, gaze);
			continue;
		}
		ctx.fillStyle = flat ? TONES.cream : c.pin === 'v' ? visor(time * 0.45 + c.x * 0.012 + c.y * 0.02) : ember(time, c.x);
		cell(ctx, c.glyph, cx, cy);
	}
}

type HullName = 'ship' | Exclude<keyof typeof HULL_ART, 'basic'>;
const hullName = (id: ShipId): HullName => (id === 'basic' ? 'ship' : id);

/** Where a hull breathes: the ember cells its exhaust leaves from, and its amber reactor cells. */
type HullLife = { engines: readonly Cell[]; cores: readonly Cell[] };
const hullLife = (name: HullName): HullLife => {
	const [s] = SHAPES[name];
	return { engines: s.live.filter((c) => c.pin === 'e'), cores: s.baked.filter((c) => c.glyph === '◈') };
};
const HULL_LIFE: Record<HullName, HullLife> = {
	ship: hullLife('ship'),
	heavy: hullLife('heavy'),
	swift: hullLife('swift'),
	twin: hullLife('twin'),
	dodger: hullLife('dodger'),
	split: hullLife('split')
};

/** One slow inhale and exhale of the engines, in seconds. */
export const BREATH = 1.4;
/** Reduced motion holds the plume here: lit, still, and short. */
const BREATH_REST = 0.5;

/**
 * How far into its breath an engine is, 0 to 1. A sine eases in and out at both ends, so the plume
 * swells and settles with no snap. Each engine runs a little behind the one to its left, and a
 * faint flutter rides on top so the burn reads as fire rather than a pulse.
 */
export function breath(t: number, x: number): number {
	const swell = Math.sin((t / BREATH) * Math.PI * 2 - x * 0.09);
	const flutter = Math.sin(t * 19 + x * 1.3) * 0.1;
	return clamp01(0.5 + swell * 0.4 + flutter);
}

/** Exhaust under each engine, and a glow over the reactor that rises with the breath. */
function drawHullLife(view: SpriteView, name: HullName, o: Vec, t: number) {
	const { ctx } = view;
	const life = HULL_LIFE[name];
	const alpha = ctx.globalAlpha;
	for (const c of life.engines) {
		const b = view.reduced ? BREATH_REST : breath(t, c.x);
		const x = o.x + c.x;
		ctx.globalAlpha = alpha * (0.3 + b * 0.4);
		ctx.fillStyle = TONES.amber;
		cell(ctx, '╵', x, o.y + c.y + CH * 0.75);
		// The plume only reaches its second cell near the top of a breath.
		if (b > 0.6) {
			ctx.globalAlpha = alpha * (b - 0.6) * 1.2;
			ctx.fillStyle = TONES.coral;
			cell(ctx, '·', x, o.y + c.y + CH * 1.3);
		}
	}
	if (!view.reduced) {
		ctx.fillStyle = TONES.cream;
		for (const c of life.cores) {
			ctx.globalAlpha = alpha * breath(t, c.x) * 0.3;
			cell(ctx, '◈', o.x + c.x, o.y + c.y);
		}
	}
	ctx.globalAlpha = alpha;
}

/** A hull, its engines breathing on `time`. A split hull is the twin's halves, in its paint. */
function drawHull(view: SpriteView, name: HullName, x: number, y: number, time: number) {
	sprite(view, name, 0, name === 'split' ? 'twin' : name, x, y, time);
	drawHullLife(view, name, origin(view, SHAPES[name][0], x, y), time);
}

const PORTRAIT_SCALE = 7;
/** Room for the tallest hull and its exhaust. */
const PORTRAIT_SIZE = 34;
/** Hulls sit a touch high so the plume under them has the same margin the nose has above. */
const PORTRAIT_Y = PORTRAIT_SIZE / 2 - 1;
const portraitBakes: SpriteView['baked'] = new Map();

/** Paints a ship into a hangar canvas at `t` seconds, with the renderer that flies it. */
export type HullPainter = (id: ShipId, t: number, reduced: boolean) => void;

export function hullPainter(canvas: HTMLCanvasElement): HullPainter | null {
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;
	canvas.width = canvas.height = PORTRAIT_SCALE * PORTRAIT_SIZE;
	const view: SpriteView = {
		ctx, scale: PORTRAIT_SCALE, reduced: true, baked: portraitBakes, bakedAt: PORTRAIT_SCALE
	};
	ctx.scale(view.scale, view.scale);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	return (id, t, reduced) => {
		view.reduced = reduced;
		ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
		drawHull(view, hullName(id), PORTRAIT_SIZE / 2, PORTRAIT_Y, t);
	};
}

/** The hangar's thumbnails: a still from the same renderer, at rest. */
export function paintHull(canvas: HTMLCanvasElement, id: ShipId) {
	const paint = hullPainter(canvas);
	if (!paint) return;
	paint(id, 0, true);
	return { update: (ship: ShipId) => paint(ship, 0, true) };
}

/** Eyes follow the ship a little, and each critter blinks on its own beat unless motion is reduced. */
function gazeAt(view: View, from: Vec, to: Vec, t: number, seed: number): Gaze {
	return {
		x: Math.max(-1, Math.min(1, (to.x - from.x) / 70)) * 0.32,
		y: Math.max(-1, Math.min(1, (to.y - from.y) / 160)) * 0.36,
		shut: !view.reduced && (t + seed * 1.37) % 5.3 < 0.14
	};
}

function text(ctx: Pick<CanvasRenderingContext2D, 'font' | 'fillStyle' | 'fillText'>, s: string, x: number, y: number, color: string, size = 9) {
	ctx.font = `${size}px ${FONT}`;
	ctx.fillStyle = color;
	ctx.fillText(s, x, y);
}

/** The house chromatic split: coral right, teal left, cream on top. */
function split(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = TONES.cream) {
	ctx.font = `${size}px ${FONT}`;
	ctx.fillStyle = TONES.coral;
	ctx.fillText(s, x + 0.6, y);
	ctx.fillStyle = TONES.teal;
	ctx.fillText(s, x - 0.6, y);
	ctx.fillStyle = color;
	ctx.fillText(s, x, y);
}

function drawStars(view: View, t: number, speed: number) {
	const { ctx, stars } = view;
	ctx.font = `7px ${FONT}`;
	for (const st of stars) {
		ctx.globalAlpha = 0.12 + st.z * 0.35;
		ctx.fillStyle = st.z > 0.85 ? TONES.violet : TONES.sage;
		ctx.fillText(st.glyph, st.x, (st.y + t * speed * (0.3 + st.z)) % H);
	}
	ctx.globalAlpha = 1;
}

/** Static residue above the flight zone. Threat marks use the brighter HUD colours. */
function drawOrbit(view: View) {
	const orbit = cached(view, 'orbit', W, 132, (ctx) => {
		for (const [edge, rx, ry] of [[0, 77, 29], [1, 90, 33], [2, 98, 39]]) {
			for (let i = 0; i < 76; i++) {
				if ((i + edge * 3) % 17 < 5) continue;
				const angle = i * Math.PI * 2 / 76;
				const x = Math.cos(angle) * rx;
				const y = Math.sin(angle) * ry;
				text(ctx, i % 11 === 0 ? '┊' : '·', 155 + x, 70 + y - x * 0.26, edge === 1 ? '#263148' : '#1e2738', 6);
			}
		}
	});
	view.ctx.drawImage(orbit, 0, 0, W, 132);
}

function drawZone(ctx: CanvasRenderingContext2D) {
	ctx.font = `7px ${FONT}`;
	ctx.fillStyle = TONES.cream;
	ctx.globalAlpha = 0.12;
	for (let x = 4; x < W; x += 10) ctx.fillText('-', x, ZONE_TOP - 18);
	ctx.globalAlpha = 1;
}

function enemySkin(e: Enemy): Skin {
	if (e.flash > 0) return 'flash';
	if (e.kind === 'warden' && e.hp === 1) return 'hurt';
	return e.kind;
}

/**
 * How each kind idles between its two open frames: the cycle in seconds, and the share of it spent
 * on frame 1. Wings beat evenly, a warden shifts its weight slowly, a prism's crown only glints.
 */
type Idle = { readonly period: number; readonly duty: number };
const IDLE: Record<EnemyKind, Idle> = {
	drone: { period: 0.9, duty: 0.5 },
	wisp: { period: 0.62, duty: 0.5 },
	warden: { period: 1.7, duty: 0.5 },
	comet: { period: 0.42, duty: 0.5 },
	moth: { period: 0.5, duty: 0.45 },
	prism: { period: 2.6, duty: 0.16 },
	fry: { period: 0.56, duty: 0.5 }
};
/** Spreads phases by id: consecutive ids land far apart, so a formation never moves as one. */
const GOLDEN = 0.618033988749895;

/** The open frame, 0 or 1, a critter with this seed idles in at `t`. Reduced motion holds frame 0. */
export function idleFrame(kind: EnemyKind, seed: number, t: number, reduced: boolean): 0 | 1 {
	if (reduced) return 0;
	const { period, duty } = IDLE[kind];
	const phase = t / period + seed * GOLDEN;
	return phase - Math.floor(phase) < duty ? 1 : 0;
}

/** Which frame of its sheet an enemy shows. Every tell is its own silhouette, never only a colour. */
export function enemyFrame(e: Enemy, t: number, reduced: boolean): number {
	const beat = idleFrame(e.kind, e.id, t, reduced);
	const diving = e.motion.kind === 'diving';
	switch (e.kind) {
		case 'comet':
			return e.motion.kind === 'poised' ? 2 : diving ? 1 : beat;
		case 'moth':
			return e.dodge.kind === 'resting' ? 2 : diving ? 1 : beat;
		case 'prism':
			return e.ward.kind === 'shut' ? 3 : e.ward.kind === 'warning' ? 2 : diving ? 1 : beat;
		default:
			return diving ? 1 : beat;
	}
}

function drawEnemies(view: View, g: Game) {
	const { ctx } = view;
	for (const e of g.enemies) {
		if (e.motion.kind === 'entering' && e.motion.t < 0) continue;
		const gaze = gazeAt(view, e, g.ship, g.time, e.id);
		const frame = enemyFrame(e, g.time, view.reduced);
		const skin = enemySkin(e);
		let x = e.x;
		if (e.kind === 'moth' && e.dodge.kind === 'evading') {
			// An afterimage where it was, so the sidestep reads as a move rather than a teleport.
			ctx.globalAlpha = 0.28;
			sprite(view, 'moth', frame, skin, e.x - dodgeShift(e.dodge), e.y, g.time, gaze);
			ctx.globalAlpha = 1;
		}
		if (e.motion.kind === 'poised') {
			if (!view.reduced) x += Math.sin(g.time * 70) * 0.7;
			text(ctx, '!', e.x, e.y - 14, TONES.cream, 9);
			if (e.motion.aim) {
				const { x, y } = e.motion.aim;
				text(ctx, '⌄', x, ZONE_TOP + 8, TONES.coral, 10);
				text(ctx, '[   ]', x, y - 15, TONES.coral, 9);
			} else text(ctx, '⌄', e.motion.targetX, ZONE_TOP + 8, TONES.coral, 10);
		}
		sprite(view, e.kind, frame, skin, x, e.y, g.time, gaze);
		if (enemyArmor(e, g.reached) > 0) {
			text(ctx, '‹', x - 11, e.y + 3, TONES.amber, 8);
			text(ctx, '›', x + 11, e.y + 3, TONES.amber, 8);
		}
		if (e.kind === 'prism') drawWard(view, e.ward, e.x, e.y);
		if (e.power) drawPower(view, e.power, e.x + 10, e.y - 8, g.time, BADGE);
	}
}

/** Brackets close in over the warning and lock on while a prism is shut, so the state reads in any palette. */
function drawWard(view: View, ward: Ward, x: number, y: number) {
	if (ward.kind === 'open') return;
	const { ctx } = view;
	ctx.font = `bold 9px ${FONT}`;
	if (ward.kind === 'warning') {
		const gap = view.reduced ? 14 : 13 + (ward.t / WARD_WARN) * 5;
		ctx.fillStyle = TONES.cream;
		ctx.globalAlpha = 0.7;
		ctx.fillText('‹', x - gap, y);
		ctx.fillText('›', x + gap, y);
		ctx.globalAlpha = 1;
		return;
	}
	ctx.fillStyle = TONES.cream;
	ctx.fillText('[', x - 13, y);
	ctx.fillText(']', x + 13, y);
}
const POWER_LETTER: Record<Power, string> = { rapid: 'R', spread: 'P', dash: 'D' };
const POWER_COLOR: Record<Power, string> = { rapid: TONES.coral, spread: TONES.amber, dash: TONES.teal };
/** Each capsule's letter window, off the sprite's centre. */
const WINDOW_Y: Record<Power, number> = { rapid: 0, spread: 1.5, dash: 0 };
/** Capsule scale on a carrier and in the HUD. */
const BADGE = 0.7;

/** A power capsule centred on (x, y) at scale `k`, with its letter set in the window. */
function drawPower(view: View, power: Power, x: number, y: number, t: number, k = 1) {
	const { ctx } = view;
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(k, k);
	sprite(view, power, 0, power, 0, 0, t);
	ctx.restore();
	const size = k < 1 ? 5.4 : 6.4;
	ctx.font = `bold ${size}px ${FONT}`;
	ctx.lineJoin = 'round';
	ctx.lineWidth = size * 0.3;
	ctx.strokeStyle = INK;
	const ly = y + WINDOW_Y[power] * k + 0.3;
	ctx.strokeText(POWER_LETTER[power], x, ly);
	ctx.fillStyle = TONES.cream;
	ctx.fillText(POWER_LETTER[power], x, ly);
}

/** Empty slots read as faint dots so the formation stays legible as it thins. */
function drawSlots(view: View, g: Game) {
	if (g.stage.kind !== 'wave') return;
	const { ctx } = view;
	const p: Vec = { x: 0, y: 0 };
	ctx.globalAlpha = 0.08;
	for (const e of g.enemies) {
		if (!e.slot || e.motion.kind === 'formation') continue;
		slotPos(g, e.slot, p);
		text(ctx, '·', p.x, p.y, TONES.cream, 9);
	}
	ctx.globalAlpha = 1;
}

function drawHazards(view: View, g: Game) {
	const { ctx } = view;
	for (const c of g.hazards.comets) drawComet(view, c, g.time);
	for (const r of g.hazards.rocks) {
		if (r.hp <= 0) continue;
		sprite(view, r.size, view.reduced ? 0 : Math.floor(r.spin) & 1, r.flash > 0 ? 'flash' : 'rock', r.x, r.y, g.time);
		const distance = ZONE_TOP - r.y;
		if (distance < 16 || distance > r.vy * 1.2) continue;
		const x = r.x + r.vx * distance / r.vy;
		if (x > 3 && x < W - 3) text(ctx, '▼', x, ZONE_TOP - 3, TONES.amber, r.size === 'large' ? 8 : 6);
	}
	ctx.globalAlpha = 1;
}

/** Burning wake cools from coral to amber, then smoulders as harmless cream dots. */
const WAKE_GLYPHS = ['█', '▓', '▒'];

/**
 * A comet's lane is marked for COMET_WARN before it falls: a dotted path that firms up, with arrows
 * at the top and on the zone line so the warning stays readable above a thumb on a phone. Then the
 * head falls and leaves a short wake that burns, then fades.
 */
function drawComet(view: View, c: Comet, time: number) {
	const { ctx } = view;
	const headY = cometHeadY(c);
	const warning = c.t < COMET_WARN;
	const u = Math.min(1, c.t / COMET_WARN);
	ctx.font = `7px ${FONT}`;
	ctx.fillStyle = TONES.coral;
	for (let y = 2; y < H; y += 8) {
		if (y <= headY) continue;
		const inZone = y > ZONE_TOP - 10 && y < ZONE_BOTTOM + 8;
		ctx.globalAlpha = warning ? 0.14 + 0.4 * u + (inZone ? 0.12 : 0) : 0.18;
		ctx.fillText(':', cometX(c, y), y);
	}
	if (warning) {
		const blink = view.reduced || Math.floor(c.t * 8) % 2 === 0;
		ctx.globalAlpha = blink ? 0.95 : 0.4;
		text(ctx, '▼', cometX(c, 6), 6, TONES.coral, 8);
		text(ctx, '▼', cometX(c, ZONE_TOP - 18), ZONE_TOP - 18, TONES.coral, 8);
		ctx.globalAlpha = 1;
		return;
	}
	ctx.font = `7px ${FONT}`;
	for (let y = Math.min(H + 4, Math.floor(headY / 4) * 4); y > -8; y -= 4) {
		const age = wakeAge(c, y);
		if (age < 0) continue;
		const x = cometX(c, y);
		if (age > WAKE_BURN) {
			if (age > WAKE_BURN + WAKE_FADE) break;
			ctx.globalAlpha = 0.5 * (1 - (age - WAKE_BURN) / WAKE_FADE);
			ctx.fillStyle = TONES.cream;
			ctx.fillText('·', x, y);
			continue;
		}
		const heat = 1 - age / WAKE_BURN;
		const flicker = view.reduced ? 0 : (Math.floor(time * 24 + y * 0.37) & 1) * 0.15;
		ctx.globalAlpha = 0.45 + 0.5 * heat - flicker;
		ctx.fillStyle = heat > 0.5 ? TONES.coral : TONES.amber;
		const glyph = WAKE_GLYPHS[heat > 0.66 ? 0 : heat > 0.33 ? 1 : 2];
		ctx.fillText(glyph, x - 3.5, y);
		ctx.fillText(glyph, x, y);
		ctx.fillText(glyph, x + 3.5, y);
	}
	ctx.globalAlpha = 1;
	if (headY < H + 8) sprite(view, 'streak', view.reduced ? 0 : Math.floor(time * 10) & 1, 'ice', cometX(c, headY), headY - 3, view.reduced ? 0 : time);
}

/** On the first banner of a hazardous sector, a card below the title says what the sector does. */
function drawSectorCard(view: View, g: Game) {
	const st = g.stage;
	if (st.kind !== 'banner' || typeof st.next === 'string') return;
	if (activePlanet(g)) return;
	const sector = sectorBegins(st.next);
	if (!sector) return;
	const { ctx } = view;
	ctx.globalAlpha = Math.max(0, Math.min(1, st.t * 3, (bannerLength(st.next) - st.t) * 3));
	const y = ZONE_TOP + 8;
	if (sector === 'belt') {
		sprite(view, 'large', 0, 'rock', W / 2 - 14, y, g.time);
		sprite(view, 'small', 0, 'rock', W / 2 + 12, y + 2, g.time);
	} else sprite(view, 'streak', 0, 'ice', W / 2, y, view.reduced ? 0 : g.time);
	text(ctx, `entering ${SECTOR_NAME[sector]}`, W / 2, y + 20, TONES.amber, 8);
	text(ctx, SECTOR_LORE[sector].join(' · '), W / 2, y + 32, TONES.cream, 7);
	ctx.globalAlpha = 1;
}

export function drawDash(
	ctx: Parameters<typeof text>[0],
	g: Pick<Game, 'ship' | 'frame' | 'dash' | 'powers' | 'time' | 'mods'>,
	reduced: boolean
): void {
	const s = g.ship;
	if (s.kind !== 'alive') return;
	const { remaining, cooldown, direction: { x, y } } = g.dash;
	if (remaining <= 0 && g.powers.dash.level <= 0 && !g.mods.boost) return;
	const sweep = reduced ? 0 : (g.time * 14) % 6;
	const ready = cooldown <= 0 || remaining > 0;
	const split = splitOffset(g.frame);
	const edge = split ? split + 11 : 17;
	text(ctx, ready ? '‹' : '[', s.x - edge, s.y + sweep - 3, ready ? TONES.teal : TONES.amber);
	text(ctx, ready ? '›' : ']', s.x + edge, s.y + sweep - 3, ready ? TONES.teal : TONES.amber);
	if (remaining <= 0) return;
	const head = Math.abs(x) >= Math.abs(y) ? (x > 0 ? '›' : '‹') : (y > 0 ? '↓' : '↑');
	text(ctx, head, s.x + x * 20, s.y + y * 20, TONES.cream, 12);
	if (reduced) return;
	const length = 15 + 18 * (1 - remaining / (DASH_TIME + g.mods.dashLength));
	for (let i = 0; i < 3; i++) {
		const offset = length + i * 7;
		text(ctx, i < 2 ? head : '·', s.x - x * offset, s.y - y * offset, TONES.teal, 11 - i * 2);
	}
}

function drawShip(view: View, g: Game) {
	const s = g.ship;
	if (s.kind !== 'alive' || g.stage.kind === 'ended') return;
	drawDash(view.ctx, g, view.reduced);
	if (!view.reduced && s.invuln > 0 && Math.floor(s.invuln * 12) % 2 === 0) return;
	const { ctx } = view;
	const frame = g.frame;
	const split = splitOffset(frame);
	if (split) {
		text(ctx, '···', s.x, s.y, TONES.violet, 7);
		drawHull(view, 'split', s.x - split, s.y, g.time);
		drawHull(view, 'split', s.x + split, s.y, g.time);
	} else drawHull(view, hullName(frame.id), s.x, s.y, g.time);
	if (frame.id === 'dodger') {
		const active = frame.evade > 0;
		text(ctx, active ? '≪   ≫' : frame.cooldown <= 0 ? '‹   ›' : '·   ·', s.x, s.y + 14, active ? TONES.cream : TONES.violet, active ? 14 : 8);
	}
	if (view.reduced && s.invuln > 0) text(view.ctx, '+', s.x, s.y - 16, TONES.blue, 8);
}

function drawBullets(view: View, g: Game) {
	const { ctx } = view;
	for (const drop of g.drops) drawPower(view, drop.power, drop.x, drop.y, g.time);
	for (const b of g.bullets) {
		if (b.from === 'player') {
			text(ctx, b.caliber ? '╫' : (b.formationDamage ?? b.damage ?? 1) > 1 ? '┃' : '|', b.x, b.y, TONES.teal, 9);
			text(ctx, '|', b.x, b.y - 1, TONES.cream, 5);
		} else {
			text(ctx, '•', b.x, b.y, TONES.coral, 9);
			text(ctx, '·', b.x - 0.6, b.y - 0.6, TONES.cream, 6);
		}
	}
}

function drawParticles(view: View, g: Game) {
	const { ctx } = view;
	ctx.font = `8px ${FONT}`;
	for (const p of g.particles) {
		ctx.globalAlpha = Math.max(0, p.life / p.max);
		ctx.fillStyle = TONES[p.tone];
		ctx.fillText(p.glyph, p.x, p.y);
	}
	ctx.globalAlpha = 1;
}

type Tint = 'calm' | 'rage' | 'warn' | 'strike';
const BEAD_TINTS: Record<Tint, Ramp> = {
	calm: SKINS.boss,
	rage: SKINS.rage,
	warn: SKINS.flash,
	strike: ramp(TONES.coral, 0.5, 0.7)
};

/** One tentacle bead: a lit sphere in three stacked glyphs, tapering from root to tip. */
function bead(view: View, i: number, tint: Tint) {
	const size = 7 - i * 0.4;
	const box = size + 2;
	return cached(view, `bead:${i}:${tint}`, box, box, (ctx) => {
		const r = BEAD_TINTS[tint];
		const c = box / 2;
		ctx.font = `${size}px ${FONT}`;
		ctx.fillStyle = css(r[0]);
		ctx.fillText('●', c + 0.3, c + 0.4);
		ctx.font = `${size * 0.72}px ${FONT}`;
		ctx.fillStyle = css(mix(r[0], r[1], 0.85));
		ctx.fillText('●', c - size * 0.06, c - size * 0.06);
		ctx.font = `${size * 0.4}px ${FONT}`;
		ctx.fillStyle = css(r[2]);
		ctx.fillText('●', c - size * 0.16, c - size * 0.17);
	});
}

function drawTentacles(view: View, boss: Unwritten, fade: number) {
	const { ctx, scale } = view;
	const seg: Vec = { x: 0, y: 0 };
	const p2 = boss.phase === 2;
	for (let k = 0; k < boss.tentacles.length; k++) {
		const lash = boss.tentacles[k].lash;
		let tint: Tint = p2 ? 'rage' : 'calm';
		if (lash.kind === 'telegraph' && (view.reduced || Math.floor(boss.clock * 14) % 2 === 0)) tint = 'warn';
		if (lashReach(lash) > 0) tint = 'strike';
		// Tip first, so each bead overlaps the one further out.
		for (let i = SEGMENTS - 1; i >= 0; i--) {
			tentacleSegment(boss, k, i, seg);
			const img = bead(view, i, tint);
			const w = img.width / scale;
			ctx.drawImage(img, seg.x - w / 2, seg.y - w / 2, w, w);
		}
		tentacleSegment(boss, k, SEGMENTS - 1, seg);
		text(ctx, '@', seg.x, seg.y + 2.4, tint === 'calm' ? TONES.teal : TONES.coral, 4.5);
		if (lash.kind === 'telegraph') {
			// A dotted line where the lash will land.
			ctx.globalAlpha = fade * (view.reduced ? 0.55 : 0.35 + 0.2 * Math.sin(boss.clock * 30));
			for (let y = ZONE_TOP - 20; y < H; y += 10) text(ctx, ':', lash.targetX, y, TONES.coral, 9);
			ctx.globalAlpha = fade;
		}
	}
}

function drawBoss(view: View, g: Game, boss: Boss) {
	if (g.stage.kind === 'ended') return;
	const { ctx } = view;
	const dying = boss.mood.kind === 'dying' ? boss.mood.t : 0;
	const fade = dying > 0 ? Math.max(0, 1 - dying / 2.6) : 1;
	ctx.globalAlpha = fade;
	switch (boss.id) {
		case 'unwritten':
			drawUnwritten(view, g, boss, fade);
			break;
		case 'sentinel':
			drawSentinel(view, g, boss, fade);
			break;
		case 'manta':
			drawManta(view, g, boss, fade);
			break;
		default:
			drawPlanetAttack(ctx, boss.move, view.reduced ? 0 : boss.clock);
			planetBody(view, boss.id, boss.x, boss.y, boss.move.kind, boss.phase, view.reduced ? 0 : bodyFrame(boss.id, boss.clock), boss.flash > 0);
	}
	ctx.globalAlpha = 1;
}

/** Each body idles at its own pace: the Widow skitters, the Maw breathes, the Bell sways. */
const IDLE_RATE: Record<PlanetId, number> = { glass: 3, cinder: 1.5, haze: 1.2 };
const bodyFrame = (id: PlanetId, clock: number): BodyFrame => (Math.floor(clock * IDLE_RATE[id]) % 2 ? 1 : 0);

function planetBody(view: View, id: PlanetId, x: number, y: number, stance: Stance, phase = 1, frame: BodyFrame = 0, hit = false) {
	const art = cached(view, `planet-body-${id}-${stance}-${phase}-${frame}`, BODY_W, BODY_H, (ctx) => {
		ctx.translate(BODY_W / 2, BODY_H / 2);
		paintPlanetBoss(ctx, id, stance, phase, frame);
	});
	const ctx = view.ctx;
	if (hit && !view.reduced) ctx.filter = 'brightness(1.65)';
	ctx.drawImage(art, x - BODY_W / 2, y - BODY_H / 2, BODY_W, BODY_H);
	if (hit && !view.reduced) ctx.filter = 'none';
}

function drawUnwritten(view: View, g: Game, boss: Unwritten, fade: number) {
	const p2 = boss.phase === 2;
	drawTentacles(view, boss, fade);
	const skin: Skin = boss.flash > 0 ? 'flash' : p2 ? 'rage' : 'boss';
	// Dreamy and half-lidded until the second phase wakes it; it blinks slowly either way.
	const blink = !view.reduced && Math.sin(boss.clock * 0.9) > 0.985;
	const awake = p2 || boss.mood.kind === 'shifting';
	const face = blink ? 2 : awake ? 0 : 1;
	sprite(view, 'boss', face, skin, boss.x, boss.y, boss.clock * (p2 ? 2 : 1));
	if (face !== 2 && skin !== 'flash') drawBossPupils(view, g, boss, face === 1);
}

/** Armour plates around the Sentinel's ring. */
const PLATES = 32;

/**
 * The Sentinel: armour plates on a turning ring, with two gaps a shot can pass. Plates either side of
 * a gap are lit cream so the gaps read without colour; a brace flashes the whole ring and shows which
 * way it will turn next. A lance is aimed with a dotted column and closing brackets before it fires.
 */
function drawSentinel(view: View, g: Game, boss: Sentinel, fade: number) {
	const { ctx } = view;
	const p2 = boss.phase === 2;
	const mv = boss.move;
	if (mv.kind === 'aim' || mv.kind === 'lance') {
		for (const lane of mv.lanes) {
			if (mv.kind === 'aim') {
				const u = Math.min(1, mv.t / AIM);
				ctx.globalAlpha = fade * (0.3 + 0.3 * (view.reduced ? 1 : Math.sin(boss.clock * 30)));
				for (let y = boss.y + RING_R + 6; y < H; y += 10) text(ctx, ':', lane, y, TONES.coral, 9);
				ctx.globalAlpha = fade;
				// Brackets close on the column at the ship's height, so it reads as a timer as well as a place.
				const gap = LANCE_HALF + 4 + (1 - u) * 16;
				ctx.font = `bold 9px ${FONT}`;
				ctx.fillStyle = TONES.cream;
				ctx.fillText('[', lane - gap, ZONE_TOP + 20);
				ctx.fillText(']', lane + gap, ZONE_TOP + 20);
			} else {
				ctx.globalAlpha = fade * 0.4;
				ctx.fillStyle = TONES.coral;
				ctx.fillRect(lane - LANCE_HALF, boss.y + 8, LANCE_HALF * 2, H - boss.y);
				ctx.globalAlpha = fade;
				for (let y = boss.y + 12; y < H; y += 6) text(ctx, '║', lane, y, TONES.cream, 9);
			}
		}
	}
	const brace = boss.brace > 0;
	const blink = brace && !view.reduced && Math.floor(boss.clock * 12) % 2 === 0;
	ctx.font = `bold 8px ${FONT}`;
	for (let i = 0; i < PLATES; i++) {
		const a = boss.spin + (i / PLATES) * Math.PI * 2;
		if (sentinelOpen(boss, a)) continue;
		const rim = sentinelOpen(boss, a - 0.25) || sentinelOpen(boss, a + 0.25);
		ctx.fillStyle = blink ? TONES.cream : rim ? TONES.cream : p2 ? TONES.coral : TONES.amber;
		ctx.fillText(rim ? '█' : '▓', boss.x + Math.cos(a) * RING_R, boss.y + Math.sin(a) * RING_R);
	}
	// A faint dot in each gap, so the opening itself has a mark and not only its edges.
	ctx.globalAlpha = fade * 0.5;
	for (const a of [boss.spin, boss.spin + Math.PI]) text(ctx, '·', boss.x + Math.cos(a) * RING_R, boss.y + Math.sin(a) * RING_R, TONES.teal, 9);
	ctx.globalAlpha = fade;
	if (brace) {
		// Arrows over the crown show which way the ring will turn when the brace lets go.
		const arrow = boss.turn === 1 ? '»' : '«';
		text(ctx, arrow, boss.x, boss.y - RING_R - 9, TONES.cream, 9);
	}
	if (mv.kind === 'charge') {
		const u = Math.min(1, mv.t / CHARGE);
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * Math.PI * 2 + boss.clock;
			const r = (RING_R - 4) * (1 - u) + 6;
			text(ctx, '•', boss.x + Math.cos(a) * r, boss.y + Math.sin(a) * r, TONES.coral, 7);
		}
	}
	const skin: Skin = boss.flash > 0 ? 'flash' : p2 ? 'forge' : 'sentinel';
	const face = brace ? 2 : mv.kind === 'charge' ? 1 : 0;
	sprite(view, 'sentinel', face, skin, boss.x, boss.y, boss.clock, gazeAt(view, boss, g.ship, boss.clock, 3));
}

/**
 * The Manta: before a sweep it marks the lane it will fly with a band of chevrons pointing the way it
 * will travel, and the band stays up until it has passed. Brood and sting each have their own frame.
 */
function drawManta(view: View, g: Game, boss: Manta, fade: number) {
	const { ctx } = view;
	const mv = boss.move;
	if (mv.kind === 'mark' || mv.kind === 'dive' || mv.kind === 'sweep') {
		const pulse = view.reduced ? 1 : 0.5 + 0.5 * Math.sin(boss.clock * 18);
		ctx.globalAlpha = fade * (mv.kind === 'sweep' ? 0.18 : 0.12 + 0.1 * pulse);
		ctx.fillStyle = TONES.coral;
		ctx.fillRect(0, mv.lane - SWEEP_HALF, W, SWEEP_HALF * 2);
		ctx.globalAlpha = fade * (mv.kind === 'sweep' ? 0.35 : 0.45 + 0.4 * pulse);
		for (let x = 4; x < W; x += 10) {
			text(ctx, '-', x, mv.lane - SWEEP_HALF, TONES.coral, 7);
			text(ctx, '-', x, mv.lane + SWEEP_HALF, TONES.coral, 7);
		}
		const glyph = mv.dir === 1 ? '›' : '‹';
		const drift = view.reduced ? 0 : ((boss.clock * 30) % 16) * mv.dir;
		for (let x = 8; x < W; x += 16) text(ctx, glyph, (x + drift + W) % W, mv.lane, TONES.cream, 9);
		ctx.globalAlpha = fade;
		if (mv.kind !== 'sweep') split(ctx, '!', mv.dir === 1 ? 8 : W - 8, mv.lane, 12, TONES.coral);
	}
	const p2 = boss.phase === 2;
	const skin: Skin = boss.flash > 0 ? 'flash' : p2 ? 'tide' : 'manta';
	const fast = mv.kind === 'sweep' || mv.kind === 'dive' || mv.kind === 'mark';
	const flap = view.reduced ? 0 : Math.floor(boss.clock * (fast ? 7 : 1.6)) & 1;
	const face = mv.kind === 'brood' ? 2 : mv.kind === 'sting' ? 3 : flap;
	sprite(view, 'manta', face, skin, boss.x, boss.y, boss.clock, gazeAt(view, boss, g.ship, boss.clock, 4));
}

/** A narrow light follows the ship from each socket. */
function drawBossPupils(view: View, g: Game, boss: Unwritten, lidded: boolean) {
	const { ctx } = view;
	const o = origin(view, SHAPES.boss[0], boss.x, boss.y);
	const lx = Math.max(-1, Math.min(1, (g.ship.x - boss.x) / 60)) * 2;
	const ly = Math.max(0, Math.min(1, (g.ship.y - boss.y) / 200)) * 1.2;
	for (const e of BOSS_EYES) {
		const ex = o.x + (e.col + 0.5) * CW;
		const ey = o.y + (e.row + 0.5) * CH;
		ctx.save();
		ctx.beginPath();
		// The iris stays inside the carved socket even when the lid is down.
		const top = lidded ? ey : ey - CH * 1.5;
		ctx.rect(ex - CW * 2.5, top, CW * 5, ey + CH * 1.5 - top);
		ctx.clip();
		const px = ex + lx;
		const py = ey + ly + (lidded ? 1.2 : 0);
		text(ctx, lidded ? '─' : '◆', px, py, boss.phase === 2 ? TONES.coral : TONES.amber, 7);
		if (!lidded) text(ctx, '╎', px, py, TONES.cream, 6);
		ctx.restore();
	}
}

function drawBossBar(view: View, boss: Boss) {
	const { ctx } = view;
	const x0 = 22;
	const x1 = W - 22;
	const y = 22;
	const n = 30;
	const guard = bossGuard(boss);
	const filled = Math.ceil((Math.max(0, boss.hp) / BOSS_HP[boss.id]) * n);
	ctx.textAlign = 'left';
	text(ctx, BOSS_NAME[boss.id].toUpperCase(), x0, y - 7, TONES.cream, 7);
	ctx.textAlign = 'right';
	const phase = boss.phase === 2 ? 'II' : 'I';
	const stance = boss.mood.kind === 'fighting' ? (guard > 0 ? 'guarded' : 'open') : '';
	text(ctx, [phase, stance].filter(Boolean).join(' · '), x1, y - 7, guard > 0 ? TONES.amber : TONES.teal, 7);
	ctx.textAlign = 'left';
	const cell = (x1 - x0) / n;
	ctx.font = `8px ${FONT}`;
	for (let i = 0; i < n; i++) {
		ctx.fillStyle = i < filled ? VISOR[Math.floor((i / n) * VISOR.length)] : TONES.cream;
		ctx.globalAlpha = i < filled ? 1 : 0.15;
		ctx.fillText(i < filled ? '█' : '░', x0 + i * cell, y + 2);
	}
	ctx.globalAlpha = 1;
	ctx.textAlign = 'center';
}

function drawHud(view: View, g: Game) {
	const { ctx } = view;
	ctx.textAlign = 'left';
	const active = (['rapid', 'spread', 'dash'] as const).filter((power) => g.powers[power].level > 0);
	active.forEach((power, i) => {
		const effect = g.powers[power];
		const x = 6 + i * 62;
		// The last five seconds pulse, unless motion is reduced; the count says it either way.
		ctx.globalAlpha = effect.remaining <= 5 && !view.reduced ? 0.55 + 0.45 * Math.abs(Math.sin(g.time * 5)) : 1;
		ctx.textAlign = 'center';
		drawPower(view, power, x + 6, H - 16, g.time, 0.55);
		ctx.textAlign = 'left';
		const pips = '●'.repeat(effect.level) + '○'.repeat(Math.max(0, 3 - effect.level));
		text(ctx, `${POWER_LETTER[power]} ${pips} ${Math.ceil(effect.remaining)}s`, x + 14, H - 15, POWER_COLOR[power], 7);
		ctx.globalAlpha = 1;
	});
	ctx.textAlign = 'left';
	text(ctx, String(g.score).padStart(6, '0'), 6, H - 4, TONES.cream, 8);
	ctx.textAlign = 'right';
	const lives = '^'.repeat(Math.max(0, g.lives)) + '·'.repeat(Math.max(0, 3 - g.lives));
	text(ctx, lives, W - 6, H - 4, TONES.teal, 8);
	// Shield charges sit above the lives; the overlay announces each one spent.
	if (g.mods.shields > 0) {
		const pips = '◆'.repeat(Math.max(0, g.shield)) + '◇'.repeat(Math.max(0, g.mods.shields - g.shield));
		text(ctx, pips, W - 6, H - 14, TONES.blue, 7);
	}
	if (g.stage.kind === 'wave' && g.refits.lastLightVolleys > 0) {
		text(ctx, '+'.repeat(g.refits.lastLightVolleys), W - 6, 15, TONES.amber, 8);
	}
	if (g.refits.scrapShield || (activePlanet(g) && g.refits.grounded)) {
		text(ctx, `${g.refits.scrapShield ? '#' : ''}${activePlanet(g) && g.refits.grounded ? '◇' : ''}`, W - 6, H - 33, TONES.amber, 8);
	}
	if (g.mods.pointDefense) text(ctx, g.intercept ? '⊙' : '⊘', W - 6, H - 24, TONES.teal, 8);
	ctx.textAlign = 'center';
	ctx.globalAlpha = 0.8;
	text(ctx, roundLabel(g), W / 2, H - 4, TONES.sage, 7);
	if (g.stage.kind === 'wave') {
		const world = activePlanet(g);
		text(ctx, world ? PLANETS[world].name : ROUND_MODIFIERS[roundModifier(g.encounters, g.stage)].name, W / 2, 15, TONES.amber, 8);
	}
	ctx.globalAlpha = 1;
}

/** Where the run is, in words: the HUD says it, not a colour or a bar alone. */
function roundLabel(g: Game): string {
	const st = g.stage;
	const round = st.kind === 'wave' ? st : st.kind === 'banner' && typeof st.next !== 'string' ? st.next : null;
	if (st.kind === 'boss' && isPlanetId(st.boss.id)) return BOSS_SHORT[st.boss.id];
	if (round) return `wave ${round.wave}/${WAVES.length} · formation ${round.formation}/2`;
	return typeof g.reached === 'string' ? BOSS_SHORT[g.reached] : `wave ${g.reached}/${WAVES.length}`;
}

/** How a newcomer looks when it is about to do its thing, shown beside its usual self on its first banner. */
const TELLS: Partial<Record<EnemyKind, { frame: number; skin: Skin }>> = {
	comet: { frame: 2, skin: 'comet' },
	moth: { frame: 2, skin: 'moth' },
	wisp: { frame: 0, skin: 'hurt' },
	warden: { frame: 0, skin: 'hurt' },
	prism: { frame: 3, skin: 'prism' }
};

function drawBanner(view: View, g: Game) {
	const st = g.stage;
	if (st.kind !== 'banner') return;
	const { ctx } = view;
	const a = Math.min(1, st.t * 3, (bannerLength(st.next) - st.t) * 3);
	ctx.globalAlpha = Math.max(0, a);
	if (st.next === 'unwritten') {
		split(ctx, 'WARNING', W / 2, H * 0.4, 16, TONES.coral);
		text(ctx, BOSS_LORE.unwritten, W / 2, H * 0.4 + 16, TONES.cream, 8);
		text(ctx, GUARDIAN_CACHE[g.encounters.guardians.unwritten], W / 2, H * 0.4 + 30, TONES.amber, 8);
		text(ctx, CACHE_TELL, W / 2, H * 0.4 + 42, TONES.cream, 7);
		ctx.globalAlpha = 1;
		return;
	}
	if (typeof st.next === 'string') {
		// A guardian card: its name, how it looks, and the one thing it asks of the pilot.
		const id = st.next;
		const y = H * 0.26;
		split(ctx, 'WARNING', W / 2, y, 16, TONES.coral);
		text(ctx, BOSS_NAME[id].toLowerCase(), W / 2, y + 16, TONES.cream, 9);
		if (isPlanetId(id)) {
			planetBody(view, id, W / 2, y + 51, 'rest');
			text(ctx, BOSS_LORE[id], W / 2, y + 84, TONES.cream, 8);
			text(ctx, 'Fire during recovery.', W / 2, y + 97, PLANETS[id].ink, 8);
		} else {
			sprite(view, id, 0, id, W / 2, y + 50, g.time);
			text(ctx, BOSS_LORE[id], W / 2, y + 84, TONES.sage, 7);
			text(ctx, GUARDIAN_CACHE[g.encounters.guardians[id]], W / 2, y + 99, TONES.amber, 8);
			text(ctx, CACHE_TELL, W / 2, y + 111, TONES.cream, 7);
		}
		ctx.globalAlpha = 1;
		return;
	}
	const { wave, formation } = st.next;
	const fresh = newcomers(st.next);
	// With a newcomer to introduce, the title rises so the whole card sits above the ship's zone.
	const y = H * (fresh.length ? 0.28 : 0.36);
	split(ctx, `WAVE ${wave}`, W / 2, y, 16);
	const world = activePlanet(g);
	const site = world && PLANETS[world];
	text(ctx, site ? `${site.name} · ${site.world}` : WAVES[wave - 1].name.toLowerCase(), W / 2, y + 16, site ? site.ink : TONES.sage, 8);
	text(ctx, `formation ${formation} of 2  ${formation === 1 ? '◆◇' : '◆◆'}`, W / 2, y + 28, TONES.cream, 7);
	fresh.forEach((kind, i) => {
		const at = y + 54 + i * 40;
		const tell = TELLS[kind];
		sprite(view, kind, 0, kind, W / 2 - (tell ? 18 : 0), at, g.time);
		if (tell) {
			text(ctx, '→', W / 2, at, TONES.cream, 8);
			sprite(view, kind, tell.frame, tell.skin, W / 2 + 18, at, g.time);
		}
		text(ctx, `new: ${kind} · ${LORE[kind]}`, W / 2, at + 17, TONES.cream, 7);
	});
	const modifier = ROUND_MODIFIERS[roundModifier(g.encounters, st.next)];
	const note = fresh.length ? y + 82 : y + 47;
	text(ctx, modifier.name, W / 2, note, TONES.amber, 9);
	text(ctx, modifier.tell, W / 2, note + 11, TONES.cream, 7);
	if (site) {
		text(ctx, site.hazard, W / 2, note + 29, site.ink, 9);
		text(ctx, site.advice, W / 2, note + 41, TONES.cream, 8);
	}
	ctx.globalAlpha = 1;
}

function clear(view: View) {
	const { ctx } = view;
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.fillStyle = GROUND;
	ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

export function draw(view: View, g: Game): void {
	const { ctx, scale, scaleY } = view;
	clear(view);
	// Shake moves whole device pixels so baked sprites stay crisp.
	const shake = view.reduced ? 0 : g.shake * 3;
	const ox = shake ? Math.round(Math.sin(g.time * 91) * shake * scale) : 0;
	const oy = shake ? Math.round(Math.cos(g.time * 77) * shake * scale) : 0;
	ctx.setTransform(scale, 0, 0, scaleY, ox, oy);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	const world = activePlanet(g);
	if (world) {
		const field = cached(view, `planet-field-${world}`, W, H, (ctx) => paintPlanet(ctx, world));
		ctx.drawImage(field, 0, 0, W, H);
		drawPlanetWeather(ctx, world, view.reduced ? 0 : g.time);
	} else {
		drawStars(view, view.reduced ? 0 : g.time, g.stage.kind === 'banner' ? 34 : 14);
		drawOrbit(view);
	}
	drawZone(ctx);
	const boss = g.stage.kind === 'boss' ? g.stage.boss : null;
	if (boss) drawBoss(view, g, boss);
	drawHazards(view, g);
	if (g.atmosphere.anomaly) drawAnomaly(ctx, g.atmosphere.anomaly, view.reduced ? 0 : g.time);
	drawSlots(view, g);
	drawEnemies(view, g);
	drawBullets(view, g);
	drawShip(view, g);
	drawParticles(view, g);
	drawBanner(view, g);
	drawSectorCard(view, g);
	ctx.setTransform(scale, 0, 0, scaleY, 0, 0);
	if (boss) drawBossBar(view, boss);
	drawHud(view, g);
	ctx.textAlign = 'start';
}

/** The title screen's cast, in the band below the title panel. */
const CAST: readonly EnemyKind[] = ['moth', 'wisp', 'warden', 'comet', 'prism'];

/** Idle attract loop for the title screen: the same sprites as play, idling under the menu. */
/**
 * `above` is how far down the screen, as a share of its height, text laid over the attract reaches.
 * The cast stands clear of it, and steps off stage a row at a time when there is no room above the ship.
 */
export function drawAttract(view: View, time: number, above = 0): void {
	const { ctx, scale } = view;
	clear(view);
	ctx.setTransform(scale, 0, 0, scale, 0, 0);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	const t = view.reduced ? 0 : time;
	drawStars(view, t, 10);
	const sway = Math.sin(t * 0.5) * 8;
	const ship: Vec = { x: W / 2 + Math.sin(t * 0.7) * 30, y: H - 30 };
	// Half a 7-row sprite plus its bob, half a drone, and the clear space kept around each row.
	const text = above * H;
	const floor = ship.y - 21;
	const castY = Math.max(H * 0.69, text + 19);
	const both = castY + 33 <= floor;
	const droneY = both ? castY + 24 : Math.max(H * 0.69 + 24, text + 15);
	if (both) {
		CAST.forEach((kind, i) => {
			const at: Vec = { x: W / 2 + (i - 2) * 34 + sway, y: castY + Math.sin(t * 1.3 + i) * 2 };
			sprite(view, kind, idleFrame(kind, i, t, view.reduced), kind, at.x, at.y, t, gazeAt(view, at, ship, t, i));
		});
	}
	if (droneY + 9 <= floor) {
		for (let i = 0; i < 4; i++) {
			const at: Vec = { x: W / 2 + (i - 1.5) * 30 - sway, y: droneY };
			sprite(view, 'drone', idleFrame('drone', i + 5, t, view.reduced), 'drone', at.x, at.y, t, gazeAt(view, at, ship, t, i + 5));
		}
	}
	drawHull(view, 'ship', ship.x, ship.y, t);
	ctx.textAlign = 'start';
}
