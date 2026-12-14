import type { EnemyKind } from './atlas.ts';
import { tellTime } from './foes.ts';
import { BESTIARY, type Foe } from './world.ts';

export type Ink = CanvasRenderingContext2D;
export function rect(c: Ink, color: string, x: number, y: number, w: number, h: number) {
	c.fillStyle = color;
	c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/** Horizontal scanlines keep silhouettes on the same pixel grid as the tiles. */
export function poly(c: Ink, color: string, points: number[]) {
	c.fillStyle = color;
	let lo = Infinity,
		hi = -Infinity;
	for (let i = 1; i < points.length; i += 2) {
		lo = Math.min(lo, points[i]);
		hi = Math.max(hi, points[i]);
	}
	for (let y = Math.floor(lo); y < hi; y++) {
		const row: number[] = [];
		for (let i = 0; i < points.length; i += 2) {
			const j = (i + 2) % points.length,
				y0 = points[i + 1],
				y1 = points[j + 1],
				mid = y + 0.5;
			if ((y0 <= mid && mid < y1) || (y1 <= mid && mid < y0))
				row.push(points[i] + ((mid - y0) * (points[j] - points[i])) / (y1 - y0));
		}
		row.sort((a, b) => a - b);
		for (let i = 0; i < row.length; i += 2)
			c.fillRect(Math.round(row[i]), y, Math.round(row[i + 1]) - Math.round(row[i]), 1);
	}
}
export function line(c: Ink, color: string, x: number, y: number, ex: number, ey: number, size = 1) {
	const steps = Math.max(1, Math.abs(ex - x), Math.abs(ey - y));
	for (let i = 0; i <= steps; i++) rect(c, color, x + ((ex - x) * i) / steps, y + ((ey - y) * i) / steps, size, size);
}

export function sprite(c: Ink, palette: Record<string, string>, rows: readonly string[], x: number, y: number) {
	rows.forEach((row, i) => {
		for (let col = 0; col < row.length;) {
			const key = row[col];
			let end = col + 1;
			while (row[end] === key) end++;
			if (palette[key]) rect(c, palette[key], x + col, y + i, end - col, 1);
			col = end;
		}
	});
}

/**
 * One alphabet dyes the whole cast, the knight included: outline, five metals, white,
 * then dark and bright pairs for glow and trim, then three tones of cloth.
 */
export type Dye = Record<string, string>;
export const dye = (tones: string): Dye =>
	Object.fromEntries(tones.split(' ').map((hex, i) => ['osbvlhwtagyrfp'[i], '#' + hex]));
/** Glow and rim light burn amber through every wind-up, so each tell reads the same way. */
export const heated = (p: Dye): Dye => ({ ...p, t: '#ff7a35', a: '#fff2ac', h: '#ffdca0', y: '#ffd66e' });
export const bleached = (p: Dye): Dye =>
	Object.fromEntries(Object.keys(p).map((key) => [key, key === 'o' ? p.o : 'sbtgr'.includes(key) ? '#ffc9a6' : '#fff6e2']));

/** A filled oval centred on a pixel. */
export function oval(c: Ink, color: string, x: number, y: number, rx: number, ry: number) {
	for (let row = -Math.round(ry); row <= ry; row++) {
		const dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (row * row) / (ry * ry + ry || 1))));
		rect(c, color, Math.round(x) - dx, Math.round(y) + row, dx * 2 + 1, 1);
	}
}
/** An outlined ball lit from the upper front. */
export function orb(c: Ink, p: Dye, x: number, y: number, rx: number, ry: number, tones = 'sbvl') {
	oval(c, p.o, x, y, rx + 1, ry + 1);
	for (let i = 0; i < tones.length; i++) {
		const k = 1 - i / (tones.length + .4);
		oval(c, p[tones[i]], x + rx * (1 - k) * .4, y - ry * (1 - k) * .55, rx * k, ry * k);
	}
}
/** An outlined flat shape. */
export function plate(c: Ink, p: Dye, tone: string, points: number[]) {
	for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poly(c, p.o, points.map((v, i) => v + (i % 2 ? dy : dx)));
	poly(c, p[tone], points);
}
/** A jointed limb through any number of points, with its lit edge on top. */
export function limb(c: Ink, p: Dye, path: number[], near = true, size = 3) {
	const half = Math.floor(size / 2);
	const pass = (color: string, grow: number, dx: number, dy: number) => {
		for (let i = 0; i + 3 < path.length; i += 2)
			line(c, color, path[i] - half - grow + dx, path[i + 1] - half - grow + dy, path[i + 2] - half - grow + dx, path[i + 3] - half - grow + dy, size + grow * 2);
	};
	pass(p.o, 1, 0, 0);
	pass(near ? p.b : p.s, 0, 0, 0);
	for (let i = 0; i + 3 < path.length; i += 2)
		line(c, near ? p.l : p.b, path[i] - half + 1, path[i + 1] - half, path[i + 2] - half + 1, path[i + 3] - half);
}
/** A shaft with a dark underside. */
export function shaft(c: Ink, p: Dye, x: number, y: number, ex: number, ey: number, tone = 'y') {
	line(c, p.o, x - 1, y - 1, ex - 1, ey - 1, 3);
	line(c, p[tone], x, y, ex, ey);
}

/** What a creature's body is doing on this frame. */
export type Pose = {
	t: number;
	/** Off-beat clock, so a pack never moves as one. */
	beat: number;
	/** Walk cycle in radians, standing still at zero. */
	gait: number;
	/** 0 to 1 over the first frames of a wind-up, and 1 until the blow lands. */
	wind: number;
	tell: boolean;
	strike: boolean;
	rest: boolean;
	stun: boolean;
};
type Painter = (c: Ink, p: Dye, s: Pose) => void;

/** Two armoured legs under a hip. Feet stay planted while the body crouches. */
function march(c: Ink, p: Dye, s: Pose, hip: number, spread = 3, size = 3) {
	const step = (turn: number, home: number) => {
		const swing = Math.sin(s.gait + turn) * (s.gait ? 4 : 0), lift = s.gait ? Math.max(0, Math.cos(s.gait + turn)) * 3 : 0;
		return [home + swing, -2 - lift] as const;
	};
	const wide = s.strike ? 3 : s.tell ? 1 : 0;
	for (const [turn, home, near] of [[Math.PI, -spread - wide * 2, false], [0, spread + wide, true]] as const) {
		const [x, y] = step(turn, home);
		const root = near ? 1 : -2;
		limb(c, p, [root, hip, (root + x) / 2 + 2, (hip + y) / 2, x, y], near, size);
		rect(c, p.o, x - 2, y - 1, 7, 3);
		rect(c, near ? p.v : p.s, x - 1, y - 1, 5, 2);
		if (near) rect(c, p.h, x + 2, y - 1, 2, 1);
	}
}

/** Bat or insect wings: a membrane hung from three fingers. */
function membrane(c: Ink, p: Dye, x: number, y: number, tips: number[], tones = 'rfp') {
	plate(c, p, tones[0], [x, y, ...tips]);
	for (let i = 0; i < tips.length; i += 2) line(c, p[tones[i ? 1 : 2]], x, y, tips[i], tips[i + 1]);
}

const painters: Record<EnemyKind, Painter> = {
	// Rampart guard: kettle helm, scarlet tabard and a long partisan.
	sentry(c, p, s) {
		const lean = s.strike ? 4 : s.tell ? -2 * s.wind : s.stun ? -3 : 0;
		const dip = s.tell ? 2 * s.wind : s.rest || s.stun ? 2 : Math.round(Math.abs(Math.sin(s.gait)));
		const [bx, by, tx, ty] = s.strike ? [-9, -11, 17, -11] : s.tell ? [-14, -16, 8, -14] : s.rest ? [3, -1, 10, -22] : [4, -2, 7, -29];
		march(c, p, s, -8 + dip);
		const tail = Math.round(Math.sin(s.beat * 6) * 1.5);
		plate(c, p, 'r', [lean - 2, -25 + dip, lean - 9, -25 + dip + tail, lean - 8, -21 + dip + tail, lean - 2, -22 + dip]);
		line(c, p.f, lean - 8, -24 + dip + tail, lean - 2, -24 + dip);
		limb(c, p, [lean - 3, -15 + dip, lean - 1, -11 + dip, s.strike ? 2 : s.tell ? -6 : 3, (by + ty) / 2], false);
		sprite(c, p, [
			'..ogyyyygo..', '.osvlffplbo.', 'osbvrffpvlbo', 'osbbrfwprvo.', '.osbrwwwrbo.', '..osrfwprbo.', '..oggyyygo..', '..orrffpro..', '..orrffpfo..', '...orrfpo...'
		], Math.round(lean / 2) - 6, -16 + dip);
		sprite(c, p, [
			'.....of.....', '....offpo...', '...osbvlo...', '..osbvlhwo..', '.osbvvlhhwo.', 'osbbvvllhhwo', 'ooooooooooo.', '..osoaawoo..', '..obsooooo..', '...obvvlo...'
		], lean - 6, -26 + dip);
		shaft(c, p, bx, by, tx, ty, 'g');
		const a = Math.atan2(ty - by, tx - bx), ax = Math.cos(a), ay = Math.sin(a);
		plate(c, p, 'l', [tx - ay * 3, ty + ax * 3, tx + ax * 7, ty + ay * 7, tx + ay * 3, ty - ax * 3, tx - ax * 2, ty - ay * 2]);
		line(c, s.tell || s.strike ? p.a : p.w, tx, ty, tx + ax * 6, ty + ay * 6);
		rect(c, p.f, tx - ax * 3 - 1, ty - ay * 3 - 1, 3, 3);
		const hand = s.strike ? [8, -11] : s.tell ? [0, -15] : [(bx + tx) / 2, (by + ty) / 2 + 2];
		limb(c, p, [lean + 2, -15 + dip, lean + 5, -12 + dip, hand[0], hand[1]]);
	},
	// Fencer: feathered hat, half cape and a needle of a rapier.
	duelist(c, p, s) {
		const lean = s.strike ? 6 : s.tell ? -4 * s.wind : s.stun ? -4 : 1;
		const dip = s.strike ? 4 : s.tell ? 3 * s.wind : s.rest ? 2 : Math.round(Math.abs(Math.sin(s.gait)));
		const flap = Math.round(Math.sin(s.beat * 7) * 2);
		const tail = s.strike ? -16 : -11;
		plate(c, p, 'r', [lean - 1, -19 + dip, tail, -12 + flap, tail - 2, -5 + flap, tail + 4, -7 + flap, lean - 1, -6 + dip]);
		line(c, p.f, lean - 3, -18 + dip, tail, -11 + flap);
		line(c, p.f, lean - 3, -13 + dip, tail + 2, -7 + flap);
		if (s.strike) {
			limb(c, p, [-1, -6, -6, -4, -11, -2], false);
			limb(c, p, [2, -6, 9, -7, 10, -2]);
			rect(c, p.o, 8, -3, 7, 3);
			rect(c, p.v, 9, -3, 5, 2);
		} else march(c, p, s, -8 + dip, 3);
		// The free hand is thrown high behind the head.
		limb(c, p, s.rest || s.stun ? [lean - 3, -16 + dip, -7, -11, -6, -8] : [lean - 3, -16 + dip, lean - 8, -18 + dip, lean - 9, -23 + dip], false, 2);
		sprite(c, p, [
			'..owwlho...', '.osbvlhvo..', 'osbvvyvlbo.', 'osbbvvylbo.', '.osbvyvbo..', '.oggyyygo..', '.osbbvvlo..', 'osbbobvvlo.', 'osbo.obvlo.', 'oso...obbo.'
		], Math.round(lean * .6) - 5, -17 + dip);
		sprite(c, p, [
			'..ppo..........', '.pffpo.........', 'offrrpooooo....', '.orrrobvvlho...', '..oosbbvvlhho..', 'osssbbvvlllhhwo', '.ooooyyyyyoooo.', '....osllhwo....', '....ooaowo.....', '....osllho.....', '.....osso......'
		], lean - 8, -28 + dip);
		const [hx, hy, angle] = s.strike ? [lean + 5, -12, .02] : s.tell ? [lean + 4, -14 + dip, -.95] : s.rest ? [lean + 6, -8, .75] : s.stun ? [lean + 5, -9, 1] : [lean + 6, -11 + dip, -.42];
		limb(c, p, [lean + 2, -15 + dip, (lean + 3 + hx) / 2, hy + 2, hx, hy], true, 2);
		const tx = hx + Math.cos(angle) * 15, ty = hy + Math.sin(angle) * 15;
		line(c, p.o, hx, hy - 1, tx, ty - 1, 3);
		line(c, s.tell || s.strike ? p.a : p.h, hx + 1, hy, tx, ty);
		rect(c, p.w, tx - 1, ty, 2, 1);
		rect(c, p.g, hx, hy - 2, 3, 5);
		rect(c, p.y, hx + 1, hy - 2, 1, 4);
	},
	// Shield bearer: a door of blue iron with a ram's helm behind it. Resting, the door falls open.
	bulwark(c, p, s) {
		const open = s.rest || s.stun;
		const lean = s.strike ? 4 : s.tell ? -3 * s.wind : open ? -2 : 0;
		const dip = s.tell ? 2 * s.wind : open ? 3 : Math.round(Math.abs(Math.sin(s.gait)));
		march(c, p, s, -8 + dip, 3, 4);
		// Mace over the far shoulder.
		const high = s.tell ? -5 : open ? 8 : 0;
		shaft(c, p, lean - 5, -10 + dip, lean - 12, -21 + high, 'g');
		orb(c, p, lean - 12, -22 + high, 3, 3);
		for (const [x, y] of [[-16, -22], [-12, -27], [-8, -23]]) rect(c, p.h, lean + x, y + high, 2, 2);
		sprite(c, p, [
			'...ogyyyygo...', '.oosbvvllhoo..', 'osbbsbvvllhvo.', 'osbbbsffplvlo.', 'osbbsrffplvo..', '.osbsrrfplo...', '..oggyyyygo...', '..osbbvvllo...', '..osbsbvvlo...', '...oso.obvo...'
		], lean - 8, -17 + dip);
		sprite(c, p, [
			'.oo......oo..', 'oyyo.ooooyyo.', 'oygoobvlogyo.', '.ogsbvvlhgo..', '..osbvlhhwo..', '..osbvvllho..', '..oooooooooo.', '..osoaaoaao..', '..osbooooo...', '...osbvvlo...', '....ooooo....'
		], lean - 7, -27 + dip);
		// The shield keeps the side that turns blows.
		c.save();
		if (open) c.translate(6, 0); else c.translate(lean + (s.strike ? 6 : 4), 0);
		const top = open ? -15 : -23 + (s.tell ? -1 : 0);
		const slab = open ? ['.oooooooooo.', 'osbbvvllhhwo', 'osgyyyyyyglo', 'osbbrffpvvlo', 'osbrfwwfpvlo', 'osbrfwwfpvlo', 'osbbrffpvvlo', 'osgyyyyyyglo', '.oooooooooo.'] : [
			'.oooooo.', 'ogyyyyyo', 'oglhhhwo', 'ogvlllho', 'ogbvvvlo', 'ogbrfflo', 'ogrfffpo', 'ogrfwwpo', 'orfwaawo', 'orfwaawo', 'ogrfwwpo', 'ogrfffpo', 'ogbrfflo', 'ogbvvvlo', 'ogsbvvlo', 'ogsbbvlo', 'ogssbbvo', '.ogssbvo', '.ogyyygo', '..oooo..'
		];
		sprite(c, p, slab, open ? -2 : 0, open ? -9 : top);
		if (!open && (s.tell || s.strike)) line(c, p.a, 7, top + 2, 7, top + 17);
		c.restore();
		if (!open) rect(c, p.l, lean + 3, -12 + dip, 2, 3);
	},
	// Boulder giant: moss on the shoulders, a furnace behind the ribs.
	golem(c, p, s) {
		const heave = s.gait ? Math.round(Math.sin(s.gait)) : Math.round(Math.sin(s.beat * 2) * .6);
		const dip = s.strike ? 5 : s.rest || s.stun ? 4 : s.tell ? -s.wind : heave;
		const fists = s.strike ? [[-13, -3], [14, -3]] : s.tell ? [[-11, -31 + 6 * (1 - s.wind)], [12, -32 + 6 * (1 - s.wind)]] : s.rest ? [[-13, -3], [13, -3]] : [[-13 - heave, -7], [13 + heave, -8]];
		const arm = ([x, y]: number[], near: boolean) => {
			const side = near ? 1 : -1;
			limb(c, p, [side * 8, -19 + dip, side * 13, (-17 + y) / 2, x, y], near, 5);
			orb(c, p, x, y, 5, 4, near ? 'sbvl' : 'ssb');
			for (const j of [-3, 0, 3]) rect(c, p.o, x + j, y + 1, 1, 3);
			if (s.tell || s.strike) rect(c, p.a, x - 2, y - 1, 5, 1);
		};
		arm(fists[0], false);
		for (const x of [-6, 5]) {
			orb(c, p, x, -4, 4, 4, x < 0 ? 'ssb' : 'sbv');
			rect(c, p.o, x - 5, -1, 11, 1);
		}
		sprite(c, p, [
			'......ooooooooooo......', '...oosbbvvvllllhhoo....', '.oosbbvvvlllllhhhhwoo..', 'osbbbvvvvvllllllhhhhwo.', 'osbbbbvvotttovvlllhhho.', 'osssbbbottaattovvlllho.', '.osssboottaaattoovvlo..',
			'..osssbotaawaatobvvo...', '..osssbottaaattobbvo...', '...osssbotttttobbbo....', '...ossssbooooobbbvo....', '....osssbbbbbbbbvo.....', '....ossssobbbobbbo.....', '.....ooooooooooooo.....'
		], -12, -22 + dip);
		sprite(c, p, [
			'...oooooo...', '..osbvllho..', '.osbvvllhwo.', '.osoooooolo.', '.osoaaotaoo.', '.ossoooobvo.', '..osbobobo..', '...oooooo...'
		], -4, -27 + dip);
		sprite(c, p, ['..pp.p...', '.fpffpfp.', 'rffrffrrp', '.r.rr..r.'], -13, -23 + dip);
		sprite(c, p, ['.p.pp..', 'fpffpfp', 'r.rrf.r'], 6, -22 + dip);
		// Cracks carry the heat outward as it winds up.
		const glow = s.tell || s.strike ? p.a : p.t;
		line(c, glow, -4, -12 + dip, -8, -15 + dip);
		line(c, glow, 4, -12 + dip, 8, -10 + dip);
		line(c, glow, 1, -10 + dip, 3, -7 + dip);
		arm(fists[1], true);
		if (s.strike) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) rect(c, p.l, d * (17 + i * 2), -2 - i * 2, 2, 2);
	},
	// Reef louse: overlapping shell plates over a skirt of legs.
	crawler(c, p, s) {
		const lift = s.strike ? -3 : s.tell ? 2 * s.wind : s.rest || s.stun ? 1 : 0;
		const coil = s.tell ? -2 * s.wind : s.strike ? 3 : 0;
		for (let i = 0; i < 5; i++) {
			const x = -8 + i * 4, kick = s.strike ? (i - 2) * 2 : Math.sin(s.gait * 1.5 + i * 1.9) * (s.gait ? 2 : .4);
			line(c, p.o, x + coil / 2, -5 + lift, x + kick - 1, -1, 3);
			line(c, p.b, x + coil / 2, -5 + lift, x + kick, -2);
			rect(c, p.v, x + kick, -2, 1, 2);
		}
		for (const [x, y] of [[8, -12], [11, -10]]) {
			const sway = Math.round(Math.sin(s.beat * 5 + x) * 1);
			line(c, p.o, 5 + coil, -7 + lift, x + coil + 1, y + sway + lift, 2);
			line(c, p.p, 5 + coil, -7 + lift, x + coil + 1, y + sway + lift);
			rect(c, p.a, x + coil + 1, y + sway + lift, 2, 2);
		}
		sprite(c, p, [
			'........oooooo..........', '.....oovllolhhoo........', '...oovlloblhwobvoo......', '..osvlosbvlhobvlhho.....', '.osbvosbbvlobbvllhwoo...', 'osbbosbbvvobbbvvllohwo..', 'ossbosbbbvobbbbvvlowaao.',
			'.ossosssbbossbbbvvottao.', '..oooooooooooooooooooo..', '....oggygoggygoggyo.....'
		], -13 + coil, -11 + lift);
		const jaw = s.tell || s.strike ? 2 : 0;
		plate(c, p, 'f', [9 + coil, -5 + lift, 14 + coil, -6 + lift - jaw, 13 + coil, -4 + lift]);
		plate(c, p, 'r', [9 + coil, -3 + lift, 14 + coil, -1 + lift + jaw, 11 + coil, -1 + lift]);
	},
	// Leaf panther: bramble mane, long tail, and a spine that coils before it springs.
	stalker(c, p, s) {
		const leap = s.strike, low = s.tell ? 3 * s.wind : s.rest || s.stun ? 2 : 0;
		const bob = s.gait ? Math.round(Math.sin(s.gait * 2)) : 0;
		const sway = Math.round(Math.sin(s.beat * 4) * 2);
		const hip = leap ? -10 : -10 + (s.tell ? 0 : low) + bob, neck = leap ? -12 : -10 + low - bob;
		limb(c, p, leap ? [-8, hip, -15, -12, -21, -9] : [-8, hip, -14, hip - 3 + sway, -15, hip - 9 + sway], false, 2);
		sprite(c, p, ['.op.', 'ofpo', 'orfo', '.oo.'], leap ? -24 : -17, leap ? -11 : hip - 12 + sway);
		const paw = (hipX: number, y: number, turn: number, near: boolean, front: boolean) => {
			const swing = Math.sin(s.gait * 1.4 + turn) * (s.gait ? 4 : 0), up = s.gait ? Math.max(0, Math.cos(s.gait * 1.4 + turn)) * 3 : 0;
			const x = leap ? hipX + (front ? 8 : -7) : hipX + (front ? 1 : -1) + swing, foot = leap ? (front ? -8 : -3) : -2 - up;
			limb(c, p, [hipX, y, hipX + (front ? 2 : -3), (y + foot) / 2, x, foot], near);
			rect(c, p.o, x - 1, foot - 1, 5, 3);
			rect(c, near ? p.l : p.b, x, foot - 1, 3, 2);
			rect(c, p.w, x + 3, foot, 1, 1);
		};
		paw(-6, hip + 2, 2.6, false, false);
		paw(5, neck + 3, 5.4, false, true);
		plate(c, p, 'b', [-10, hip - 3, -6, hip - 5, 1, (hip + neck) / 2 - 3, 7, neck - 4, 9, neck + 2, 3, neck + 5, -4, hip + 3, -9, hip + 3]);
		poly(c, p.v, [-9, hip - 3, -5, hip - 4, 1, (hip + neck) / 2 - 2, 7, neck - 3, 6, neck, 0, (hip + neck) / 2 + 1, -8, hip]);
		line(c, p.l, -7, hip - 4, 1, (hip + neck) / 2 - 3);
		for (const [x, y] of [[-6, -1], [-3, 1], [1, 0], [-1, 3]]) rect(c, p.s, x, hip + y, 2, 1);
		paw(-5, hip + 2, 0, true, false);
		paw(6, neck + 3, 3.1, true, true);
		// Bramble mane, then the mask.
		for (let i = 0; i < 4; i++) plate(c, p, i % 2 ? 'f' : 'r', [3 + i, neck - 2, 1 + i * 3 - (leap ? 6 : 0), neck - 9 + i, 7 + i, neck - 4]);
		sprite(c, p, [
			'oo....oo....', 'olo..olho...', 'obvoovlhwo..', '.obvvllhho..', '.obaabvaawo.', '.osbtbvvlhwo', '..osbbvvoogo', leap || s.tell ? '..osowowoo..' : '..ossbbvvo..', leap || s.tell ? '...orrrfo...' : '...oooooo...', leap ? '...osbvo....' : '............'
		], 3 + (leap ? 4 : s.tell ? 1 : 0), neck - 8);
	},
	// Cathedral gargoyle: folded stone, ram horns, violet membranes.
	gargoyle(c, p, s) {
		const flap = Math.sin(s.beat * 11);
		const up = s.tell ? -13 : s.strike ? 1 : s.rest || s.stun ? -2 : Math.round(flap * 7) - 4;
		const far = s.strike ? -19 : -15, y = s.strike ? -8 : -9;
		for (const d of [1, -1]) {
			const reach = d > 0 && s.strike ? -13 : d > 0 ? 15 : far;
			const tip = d > 0 && s.strike ? -12 : y + up;
			membrane(c, p, d * 2, y, [reach * .6, tip - 1, reach, tip + 1, reach * .95, tip + 8, reach * .62, y + 3 + up * .3, reach * .4, y + 6], d > 0 ? 'rfp' : 'rrf');
			rect(c, p.l, reach * .6, tip - 2, 2, 2);
		}
		const dive = s.strike ? 3 : 0;
		limb(c, p, s.strike ? [-3, -5, -9, -6, -13, -3] : [-3, -4, -5, -2, -4, 1], false, 2);
		sprite(c, p, [
			'...osbvlo...', '..osbvvllo..', '.osbbvllhlo.', '.osbbvvlhlo.', '.ossbbvvlo..', '..osssbbo...', '...oooooo...'
		], -6 + dive, -10);
		sprite(c, p, [
			'.gg......yg.', 'gyoooooooyyg', 'ygosbvllhogy', 'ggobvvllhwog', '..oaabvaao..', '..osbbvvlo..', '..osowwowo..', '...osbvlo...', '....oooo....'
		], -5 + dive * 2, s.strike ? -13 : -16);
		for (const x of s.strike ? [10, 7] : [-3, 3]) {
			const foot = s.strike ? -4 : 1;
			limb(c, p, [dive + 1, -5, x - 1, foot - 3, x, foot], true, 2);
			rect(c, p.w, x - 1, foot + 1, 1, 2);
			rect(c, p.w, x + 1, foot + 1, 1, 2);
		}
	},
	// Lion cannon: a bronze maw bolted to a stone plinth.
	turret(c, p, s) {
		const kick = s.strike ? -3 : s.tell ? -1 * s.wind : 0, droop = s.rest || s.stun ? 2 : 0;
		sprite(c, p, [
			'....osbbvvlo....', '....osbbvvlo....', '...oggyyyyygo...', '...osbbvvvllo...', '..osbbsbvvllho..', '.osbbbsbbvvllho.', '.oggyyyyyyyyygo.', 'ossbbbbvvvvllhwo', 'osssbbbbbvvvvllo'
		], -8, -9);
		limb(c, p, [-5 + kick, -10, -9 + kick, -6, -8, -2], false, 2);
		const y = -18 + droop;
		// Barrel first, so the mane reads as its collar.
		plate(c, p, 'b', [2 + kick, y + 4, 11 + kick, y + 3, 11 + kick, y + 10, 2 + kick, y + 10]);
		rect(c, p.l, 4 + kick, y + 4, 7, 2);
		rect(c, p.s, 4 + kick, y + 9, 7, 1);
		rect(c, p.o, 10 + kick, y + 1, 4, 11);
		rect(c, p.y, 11 + kick, y + 2, 2, 9);
		rect(c, p.g, 11 + kick, y + 8, 2, 3);
		const heat = s.tell ? 1 + 2 * s.wind : 0;
		rect(c, p.o, 13 + kick, y + 4, 1, 5);
		if (heat || s.strike) {
			oval(c, p.t, 14 + kick, y + 6, s.strike ? 5 : heat, s.strike ? 4 : heat);
			oval(c, p.a, 14 + kick, y + 6, s.strike ? 3 : heat - 1, s.strike ? 2 : heat - 1);
		}
		sprite(c, p, [
			'...oggggyo....', '.oggyyyyyyoo..', 'oggrrffpyyyyo.', 'ogroosvlooppyo', 'ogrsoovloohpyo', 'ogrsaobloahpyo', 'ogrsbbvvllhpyo', 'ogrsboowoohpyo', '.ogrwoooowpyo.', '.oggrrffppyyo.', '..oogggyyyoo..'
		], -8 + kick, y);
	},
	// Will-o'-wisp: a cold candle flame wearing a drowned face.
	wisp(c, p, s) {
		const puff = s.tell ? 1.5 * s.wind : s.strike ? -1 : s.rest ? -1 : 0;
		const y = -7 + Math.round(Math.sin(s.beat * 3));
		for (let i = 0; i < 5; i++) {
			const lick = Math.sin(s.beat * 9 + i * 1.7) * 2, x = -5 + i * 2.5, long = [7, 10, 13, 10, 6][i] + puff * 2;
			const drag = s.strike ? -7 : -2;
			plate(c, p, 'b', [x - 2, y - 2, x + drag + lick, y - long, x + 3, y - 2]);
		}
		orb(c, p, 0, y, 6 + puff, 6 + puff, 'bvlh');
		for (let i = 0; i < 4; i++) {
			const lick = Math.sin(s.beat * 9 + i * 1.7) * 2, x = -3.5 + i * 2.5;
			poly(c, p[i % 2 ? 'h' : 'l'], [x - 1, y - 2, x + (s.strike ? -5 : -1) + lick, y - [6, 9, 8, 5][i] - puff, x + 2, y - 2]);
		}
		sprite(c, p, s.rest || s.stun ? ['........', 'ooo..ooo', '........', '...oo...', '..o..o..'] : ['oo....oo', 'ooo..ooo', 'oao..oao', '.o....o.', '...oo...', s.tell || s.strike ? '..oooo..' : '..o..o..', s.tell || s.strike ? '..oooo..' : '........'], -3, y - 3);
		for (let i = 0; i < 3; i++) {
			const a = s.beat * 2.4 + i * 2.1, r = s.tell ? 12 - 4 * s.wind : 10;
			rect(c, p.t, Math.cos(a) * r - 1, y + Math.sin(a) * r * .6 - 1, 3, 3);
			rect(c, p.a, Math.cos(a) * r, y + Math.sin(a) * r * .6, 1, 1);
		}
	},
	// Grave wraith: a torn cowl over nothing, with hooked hands.
	phantom(c, p, s) {
		const lean = s.strike ? 6 : s.tell ? -3 * s.wind : 0, y = Math.round(Math.sin(s.beat * 3));
		const trail = s.strike ? -12 : -3;
		const hem = [0, 1, 2, 3, 4].flatMap((i) => [lean * .3 + trail + 12 - i * 5, (i % 2 ? -5 : 1) + Math.round(Math.sin(s.beat * 6 + i) * 1.5)]);
		plate(c, p, 'r', [lean - 5, -18 + y, lean + 5, -18 + y, lean + 7, -10 + y, ...hem, lean - 8, -9 + y]);
		poly(c, p.f, [lean - 3, -17 + y, lean + 5, -17 + y, lean + 5, -9 + y, lean * .3 + trail + 7, -3, lean * .3 + trail + 2, -5, lean - 3, -10 + y]);
		poly(c, p.p, [lean + 2, -16 + y, lean + 5, -16 + y, lean + 5, -10 + y, lean * .3 + trail + 9, -5]);
		const claw = (x: number, yy: number, near: boolean) => {
			limb(c, p, [lean + (near ? 3 : -3), -14 + y, (lean + x) / 2 + 1, (yy - 12) / 2, x, yy], near, 2);
			for (const j of [-2, 0, 2]) line(c, near ? p.h : p.v, x, yy + (j ? 0 : 1), x + 4, yy + j + 1);
		};
		claw(s.strike ? 13 : s.tell ? -10 : -8, s.strike ? -13 : s.tell ? -24 : -9, false);
		sprite(c, p, [
			'....ooooo....', '..oosbvvloo..', '.osbbvvlllho.', 'osbbvoooolhwo', 'osbbooooooolo', 'osbooaaoaaoho', 'osbootaoatovo', '.osbooooooovo', '.ossboooooblo', '..ossbbbbvlo.', '...osssbbvo..', '....oooooo...'
		], lean - 6, -25 + y);
		sprite(c, p, ['.oyo.', 'oyyyo', '.ogo.'], lean, -14 + y);
		claw(s.strike ? 14 : s.tell ? 7 : 10, s.strike ? -8 : s.tell ? -25 : -8, true);
	},
	// Storm seed: a caged star throwing arcs between its spikes.
	spark(c, p, s) {
		const y = -6, spin = s.beat * (s.tell ? 7 : 2.6), far = s.tell ? 10 + s.wind * 2 : s.strike ? 13 : 10;
		for (let i = 0; i < 6; i++) {
			const a = spin + (i * Math.PI) / 3, n = a + .45, b = a - .45, long = i % 2 ? far - 3 : far;
			plate(c, p, i % 2 ? 'b' : 'v', [Math.cos(n) * 4, y + Math.sin(n) * 4, Math.cos(a) * long, y + Math.sin(a) * long, Math.cos(b) * 4, y + Math.sin(b) * 4]);
			line(c, p.h, Math.cos(a) * 4, y + Math.sin(a) * 4, Math.cos(a) * (long - 1), y + Math.sin(a) * (long - 1));
		}
		orb(c, p, 0, y, 5, 5, 'bvlh');
		sprite(c, p, s.rest || s.stun ? ['.......', 'oo...oo', '..ooo..'] : ['oo...oo', '.ooooo.', 'oao.oao', '..ooo..', '..oao..'], -2, y - 3);
		// Short arcs hop between neighbouring spikes every few frames.
		const hop = Math.floor(s.beat * 14);
		for (let j = 0; j < (s.tell || s.strike ? 3 : 1); j++) {
			const a = spin + ((hop + j * 2) % 6) * 1.047, b = a + 1.047, mid = far + 2 + (hop + j) % 3;
			const at = (turn: number, r: number) => [Math.cos(turn) * r, y + Math.sin(turn) * r] as const;
			const path = [at(a, far - 1), at(a * .65 + b * .35, mid - 4), at(a * .4 + b * .6, mid), at(b, far - 1)];
			for (let i = 0; i < 3; i++) line(c, i === 1 ? p.a : p.t, ...path[i], ...path[i + 1]);
		}
	},
	// Snapdragon: a toothed bloom on a spiny stalk.
	spitter(c, p, s) {
		const sway = Math.round(Math.sin(s.beat * 2) * 1.5);
		const hx = s.strike ? 4 : s.tell ? -4 * s.wind : s.rest || s.stun ? 5 : sway, hy = s.strike ? -15 : s.tell ? -17 : s.rest || s.stun ? -10 : -16;
		for (const [d, w, h] of [[-1, 12, 6], [1, 12, 5], [-1, 7, 8], [1, 8, 7]]) {
			plate(c, p, h > 6 ? 'b' : 'v', [0, -1, d * w * .5, -h, d * w, -h + 3, d * w * .7, -1]);
			line(c, p.l, d, -2, d * w * .8, -h + 2);
		}
		limb(c, p, [0, -2, -3 - hx * .3, -7, hx - 2, hy + 3], true, 3);
		rect(c, p.l, -5 - hx * .3, -8, 2, 1);
		rect(c, p.l, 1 - hx * .3, -5, 2, 1);
		// Petals open behind the jaws.
		const open = s.strike ? 4 : s.tell ? 2 * s.wind : 0;
		for (let i = 0; i < 5; i++) {
			const a = -2.7 + i * .78 + Math.sin(s.beat * 2 + i) * .06, long = 10 + (s.tell ? s.wind * 2 : 0) - (s.rest ? 3 : 0);
			const px = hx + Math.cos(a) * long - 2, py = hy + Math.sin(a) * long * .9 + i * .8;
			plate(c, p, i % 2 ? 'f' : 'r', [hx - 4, hy - 2, (hx + px) / 2 + 2, (hy + py) / 2 - 3, px, py, (hx + px) / 2 - 2, (hy + py) / 2 + 3]);
			line(c, p.p, hx - 2, hy - 1, px, py);
		}
		orb(c, p, hx, hy, 6 + (s.tell ? s.wind : 0), 6, 'rfpp');
		rect(c, p.y, hx - 3, hy - 4, 2, 2);
		rect(c, p.w, hx - 1, hy - 5, 2, 1);
		plate(c, p, 'l', [hx + 1, hy - 2 - open, hx + 9, hy - 3 - open, hx + 10, hy - open * .5, hx + 2, hy]);
		plate(c, p, 'v', [hx + 1, hy + 2, hx + 9, hy + 2 + open * .6, hx + 7, hy + 5 + open, hx + 1, hy + 5]);
		for (let i = 0; i < 3; i++) {
			rect(c, p.w, hx + 3 + i * 3, hy - open * .5, 1, 2);
			rect(c, p.w, hx + 4 + i * 2, hy + 1 + open * .4, 1, 1);
		}
		if (s.tell || s.strike) {
			oval(c, p.t, hx + 6, hy + 1, 2 + open * .4, 2);
			oval(c, p.a, hx + 6, hy + 1, 1, 1);
		}
		rect(c, p.o, hx + 2, hy - 5 - open, 4, 3);
		rect(c, p.a, hx + 3, hy - 4 - open, 2, 1);
	},
	// Veil moth: eyespots on the wings do the staring.
	moth(c, p, s) {
		const flap = s.tell ? -1 : s.strike ? .5 : s.rest || s.stun ? .1 : Math.sin(s.beat * 14);
		const lift = Math.round(flap * 7), fold = 1 - Math.abs(flap) * .2, y = -8;
		for (const d of [-1, 1]) {
			const x = (v: number) => d * v * fold - (s.strike ? v * .35 : 0);
			plate(c, p, 'r', [x(2), y + 1, x(9), y + 3 + lift * .3, x(13), y + 9 + lift * .2, x(8), y + 8, x(5), y + 10, x(2), y + 5]);
			line(c, p.f, x(3), y + 3, x(10), y + 6 + lift * .2);
			plate(c, p, 'b', [x(2), y + 1, x(7), y - 6 + lift, x(16), y - 8 + lift, x(17), y - 2 + lift, x(11), y + 4 + lift * .5]);
			poly(c, p.v, [x(3), y, x(8), y - 5 + lift, x(15), y - 7 + lift, x(14), y - 2 + lift, x(9), y + 2 + lift * .5]);
			line(c, p.h, x(3), y - 1, x(15), y - 8 + lift);
			line(c, p.l, x(4), y + 1, x(14), y - 1 + lift);
			const ex = x(11), ey = y - 3 + lift * .9;
			oval(c, p.o, ex, ey, 3, 3);
			oval(c, p.t, ex, ey, 2, 2);
			rect(c, p.a, ex - 1, ey - 1, 2, 2);
		}
		for (const d of [0, 1]) {
			const ax = 6 + d * 5, ay = y - 12 + d * 4 + Math.round(Math.sin(s.beat * 6 + d));
			line(c, p.o, 3 + d, y - 4, ax, ay, 3);
			line(c, p.y, 4 + d, y - 4, ax, ay);
			rect(c, p.a, ax, ay, 2, 2);
		}
		sprite(c, p, [
			'...oooooo..', '..olhhwwwo.', '.ovlhhooho.', '.ovllhoaoho', '.osvllooho.', '.ogyyyyyo..', 'osbvvlloo..', 'osgygygo...', '.osbvlo....', '.osgygo....', '..osso.....', '...oo......'
		], -5, y - 5);
	},
	// Brass oracle: one lidded eye on a claw-footed stand.
	sentinel(c, p, s) {
		const y = -10 + (s.rest || s.stun ? 1 : 0), open = s.rest || s.stun ? 0 : s.tell || s.strike ? 3 : 2;
		sprite(c, p, ['.....oyyo.....', '....oggyyo....', '...osgyygbo...', '.oosbvvvllhoo.', 'osbbovvvvlohwo', 'oso.oosbvo.owo'], -7, -6);
		const tilt = s.beat * (s.tell ? 4 : 1);
		// Half the ring passes behind the eye, half in front.
		const ring = (front: boolean) => {
			for (const [grow, color] of [[1, p.o], [0, front ? p.y : p.g]] as const)
				for (let i = 0; i <= 20; i++) {
					const a = (i * Math.PI) / 20 + (front ? 0 : Math.PI);
					rect(c, color, Math.cos(a) * 11 - 1 - grow, y + Math.sin(a) * 4 + Math.cos(a) * Math.sin(tilt) * 4 - grow, 2 + grow * 2, 2 + grow * 2);
				}
		};
		ring(false);
		orb(c, p, 0, y, 7, 7, 'sbvl');
		if (open) {
			oval(c, p.o, 2, y, 5, open + 1);
			oval(c, p.w, 2, y, 4, open);
			oval(c, p.t, 3, y, 2, open);
			oval(c, p.a, 3, y, 1, open - 1);
			rect(c, p.o, 3, y - 1, 1, 3);
		} else {
			line(c, p.o, -2, y, 6, y);
			line(c, p.o, -1, y + 1, 5, y + 1);
			for (const x of [0, 3, 5]) rect(c, p.o, x, y + 2, 1, 1);
		}
		rect(c, p.w, -2, y - 5, 3, 1);
		ring(true);
		const star = Math.cos(tilt) * 11, sy = y + Math.sin(tilt) * 4;
		rect(c, p.o, star - 1, sy - 2, 5, 5);
		rect(c, p.a, star, sy - 1, 3, 3);
		if (s.strike) for (let i = 0; i < 4; i++) line(c, p.a, 3 + Math.cos(i * 1.57 + .78) * 7, y + Math.sin(i * 1.57 + .78) * 7, 3 + Math.cos(i * 1.57 + .78) * 12, y + Math.sin(i * 1.57 + .78) * 12);
	},
	// Tunnel drake: a moving mound below ground, a drill-snouted eel above it.
	burrower(c, p, s) {
		if (!s.strike && !s.rest && !s.stun) {
			const heave = s.tell ? 2 + Math.round(Math.sin(s.beat * 40)) : Math.round(Math.sin(s.beat * 12));
			plate(c, p, 'b', [-11, 0, -7, -4 - heave, -1, -7 - heave, 5, -5 - heave, 11, 0]);
			poly(c, p.v, [-5, -3 - heave, -1, -6 - heave, 5, -4 - heave, 3, -2]);
			line(c, p.l, -3, -6 - heave, 2, -6 - heave);
			for (const [x, y] of [[-8, -2], [-3, -4], [6, -3], [2, -2]]) rect(c, p.s, x, y - (heave >> 1), 2, 2);
			for (let i = 0; i < 4; i++) rect(c, p.l, -9 + i * 6 + Math.sin(s.beat * 15 + i * 2) * 2, -8 - heave - ((s.beat * 22 + i * 5) % 6), 2, 2);
			if (s.tell) {
				for (const d of [-1, 1]) line(c, p.t, d, -5 - heave, d * 6, -1, 2);
				line(c, p.a, -4, -4 - heave, 5, -5 - heave);
			} else for (const x of [0, 4]) rect(c, p.a, x, -5 - heave, 2, 1);
			return;
		}
		const wave = (i: number) => (s.strike ? Math.sin(s.beat * 12 - i * .9) * 2 : Math.sin(i * 1.3) * 3 - 1);
		for (let i = s.strike ? 5 : 6; i > 0; i--) {
			const x = s.strike ? wave(i) - i * .6 : -i * 2 + 5, y = s.strike ? -18 + i * 3 : -5 + Math.round(wave(i) * .6);
			orb(c, p, x, y, 5.5 - i * .5, 4 - i * .25, 'sbvl');
			rect(c, p.y, x - 1, y + 2, 4, 1);
			plate(c, p, 'f', [x - 5 + i * .5, y, x - 9 + i * .6, y - 3, x - 3 + i * .4, y - 2]);
		}
		const hx = s.strike ? 1 : 6, hy = s.strike ? -19 : -6;
		c.save();
		c.translate(hx, hy);
		if (s.strike) {
			for (const d of [-1, 1]) {
				limb(c, p, [d * 3, 5, d * 9, 3, d * 10, -3], d > 0, 2);
				for (const j of [-1, 1]) rect(c, p.w, d * 10 + j, -6, 1, 3);
			}
			sprite(c, p, ['.....w.....', '....oyo....', '....ogwo...', '...ogyywo..', '...oggyyo..', '..osbvlhwo.', '.osaavlaao.', '.osotvlotho', '.osbbvvllho', '..oowowowo.', '..orrrfro..', '...oooooo..'], -5, -12);
		} else {
			sprite(c, p, ['..oooooo......', '.osbvvlhoo....', 'osbvoolhhyyo..', 'osbvvvllhgyyw.', '.osbbvvllggo..', '..ooowowooo...', '...oooooo.....'], -5, -6);
			limb(c, p, [-2, 1, 1, 3, 5, 4], true, 2);
		}
		c.restore();
	},
	// Ossuary deacon: antlered skull, long robe, a staff that throws its own bones.
	caster(c, p, s) {
		const y = s.rest || s.stun ? 2 : 0, sway = Math.round(Math.sin(s.beat * 3));
		const lean = s.strike ? 3 : s.tell ? -2 * s.wind : 0;
		plate(c, p, 'r', [-3 + lean, -17 + y, 3 + lean, -17 + y, 6, -8, 9, 0, 5, -1, 3, 0, 0, -1, -3, 0, -6, -1, -9 + sway, 0, -7, -8]);
		poly(c, p.b, [-2 + lean, -16 + y, 3 + lean, -16 + y, 5, -7, 7, -1, 2, -1, 0, -6, -3, -1, -6, -2, -5, -8]);
		poly(c, p.v, [lean, -16 + y, 3 + lean, -16 + y, 4, -8, 5, -2, 2, -5]);
		line(c, p.l, 2 + lean, -15 + y, 5, -3);
		for (let i = 0; i < 3; i++) rect(c, p.y, 1 + lean * .5 - 2, -12 + y + i * 3, 4 - i, 1);
		rect(c, p.g, lean * .5 - 1, -13 + y, 1, 8);
		const [hx, hy] = s.strike ? [11, -13] : s.tell ? [2, -22] : [8, -12 + y];
		const [bx, by, tx, ty] = s.strike ? [2, -5, 18, -19] : s.tell ? [-5, -13, 7, -29] : [8, 0, 8, -25 + y];
		limb(c, p, [-3 + lean, -14 + y, -7, -10 + y, -5 + sway, -6 + y], false, 2);
		shaft(c, p, bx, by, tx, ty, 'g');
		line(c, p.y, (bx + tx) / 2, (by + ty) / 2, tx, ty);
		sprite(c, p, [
			'y..g......g..y', '.ygy......ygy.', '..yyo....oyy..', '...ogoooogo...', '..osyyyywwyo..', '..ogyyyywwwo..', '..ogoooyooyo..', '..ogoaoyaoyo..', '..ogyooyooyo..', '...ogyyoyyo...', '...oogogogo...', '....ogyyyo....', '.....oooo.....'
		], -7 + lean, -28 + y);
		plate(c, p, 'b', [-6 + lean, -16 + y, 5 + lean, -16 + y, 3 + lean, -13 + y, -5 + lean, -12 + y]);
		line(c, p.l, -4 + lean, -16 + y, 4 + lean, -16 + y);
		limb(c, p, [2 + lean, -14 + y, (hx + 4) / 2, hy + 4, hx, hy], true, 2);
		// Ribs cup the charge at the head of the staff.
		for (const d of [-1, 1]) line(c, p.y, tx, ty, tx + d * 3, ty - 4, 1);
		const r = s.tell ? 2 + s.wind : s.rest ? 1 : 2;
		if (!s.strike) {
			oval(c, p.t, tx, ty - 4, r, r);
			oval(c, p.a, tx, ty - 4, r - 1, r - 1);
		}
	},
	// Bombardier beetle: brass carapace, blurred wings, a live charge in its arms.
	bomber(c, p, s) {
		const y = -9 + Math.round(Math.sin(s.beat * 4)), blur = Math.floor(s.beat * 24) % 2;
		for (const d of [-1, 1]) {
			const tip = blur ? -7 : -2;
			for (const [far, rise] of [[17, tip], [14, tip + 4]]) {
				poly(c, p.t + '70', [d * 2, y - 2, d * far * .6, y + rise - 3, d * far, y + rise, d * far * .7, y + rise + 3]);
				line(c, p.a, d * 2, y - 2, d * far, y + rise);
			}
		}
		// The charge hangs low through the tell, then it is gone.
		const drop = s.tell ? 3 * s.wind : 0;
		for (const d of [-1, 1]) line(c, p.o, d * 4, y + 3, d * (s.strike || s.rest ? 8 : 4), y + 8 + drop, 2);
		if (!s.strike && !s.rest && !s.stun) {
			const by = y + 8 + drop;
			line(c, p.o, 2, by - 4, 5, by - 6, 2);
			const lit = Math.floor(s.beat * 12) % 2;
			rect(c, lit ? '#ff7a35' : '#fff2ac', 5, by - 7, 2, 2);
			orb(c, { ...p, s: '#1c1830', b: '#2b2638', v: '#464058', l: '#8b84a8' }, 0, by, 4, 4, 'sbvl');
			rect(c, p.w, 1, by - 3, 1, 1);
			if (s.tell) rect(c, p.a, -3, by, 7, 1);
		}
		sprite(c, p, [
			'.....oooooooo.......', '...oosbvolhhwoo.....', '..osbbvvollhhhho....', '.osbbbvvovllhhhwoo..', 'osbbbbvvobvllhhovlo.', 'ossbbbbvobvvlllobvlo', 'osssbbbbobbvvlloaawo', '.ossssbbosbbvvvotabo',
			'..ooooooooooooooooo.', '....ogygogygogyo....'
		], -11, y - 5);
		for (const [x, yy] of [[10, -9], [13, -7]]) {
			line(c, p.o, 7, y - 2, x, y + yy, 2);
			line(c, p.l, 7, y - 2, x, y + yy);
		}
	},
	// Furnace slug: cooled plates drifting over a bright melt.
	slag(c, p, s) {
		const ooze = Math.sin(s.gait || s.beat * 2), squash = s.tell ? -3 * s.wind : s.strike ? 3 : s.rest || s.stun ? -2 : Math.round(ooze);
		const top = -15 - (s.tell ? -2 * s.wind : s.strike ? -1 : Math.round(ooze)), reach = 11 + squash * .6;
		plate(c, p, 'r', [-reach - 1, 0, -reach, -6, -7, top + 3, -1, top, 6, top + 2, reach, -8, reach + 3, 0]);
		poly(c, p.f, [-reach + 1, -1, -reach + 2, -6, -6, top + 4, 0, top + 1, 6, top + 4, reach - 1, -7, reach + 1, -1]);
		poly(c, p.t, [-5, -3, -2, top + 5, 5, top + 5, 8, -3]);
		poly(c, p.a, [-2, -4, 0, top + 7, 4, top + 7, 6, -4]);
		const heave = Math.round(ooze);
		// Each plate of crust rides the swell on its own beat.
		sprite(c, p, ['..ooooo..', '.osbvlho.', 'osbbvvlho', 'ossbbvvlo', '.oosssoo.'], -10, top + 4 + heave);
		sprite(c, p, ['..oooooo.', '.osbvllho', 'osbbvvlho', '.osssbbo.', '..ooooo..'], -5, top - 2 - heave);
		sprite(c, p, ['.oooo..', 'osbvlo.', 'ossbvlo', '.ossso.', '..ooo..'], 3, top + 1 + heave);
		sprite(c, p, ['.ooooo.', 'osbvvlo', '.ooooo.'], -8, -5);
		const eye = top + 7 + heave;
		for (const x of [5, 9]) {
			rect(c, p.o, x - 1, eye - 1, 4, 4);
			rect(c, s.rest || s.stun ? p.t : p.y, x, eye, 2, s.rest ? 1 : 2);
		}
		plate(c, p, s.tell || s.strike ? 'y' : 't', [4, eye + 5, 11, eye + 5, 10, eye + (s.strike ? 10 : s.tell ? 8 : 6), 5, eye + (s.strike ? 9 : 6)]);
		for (let i = 0; i < 4; i++) {
			const x = -9 + i * 6, fall = (s.beat * 9 + i * 3) % 6;
			rect(c, p.f, x, -2, 2, 2);
			rect(c, p.a, x, -8 + fall, 1, 2);
		}
	},
	// Cinder imp: a coal with legs and its hair on fire.
	cinder(c, p, s) {
		const hop = s.gait ? Math.round(Math.abs(Math.sin(s.gait * 1.5)) * -2) : 0, y = (s.strike ? -2 : s.tell ? 1 : 0) + hop;
		for (let i = 0; i < 3; i++) {
			const lick = Math.sin(s.beat * 12 + i * 2) * 2, x = -3 + i * 3;
			plate(c, p, i === 1 ? 'h' : 'l', [x - 2, -6 + y, x + (s.strike ? -8 : -2) + lick, -12 + y - (i === 1 ? 2 : 0) - (s.tell ? 2 : 0), x + 2, -6 + y]);
		}
		for (const [x, turn] of [[-2, 0], [3, Math.PI]]) {
			const step = s.gait ? Math.sin(s.gait * 2 + turn) * 2 : 0;
			line(c, p.o, x, -3 + y, x + step - 1, -1, 3);
			rect(c, p.b, x + step, -2, 2, 1);
		}
		orb(c, p, 0, -5 + y, 5, 4, 'sbvl');
		for (const x of [0, 4]) {
			rect(c, p.o, x - 1, -7 + y, 3, 3);
			rect(c, p.w, x, -6 + y, 1, s.rest || s.stun ? 1 : 2);
		}
		rect(c, p.o, 0, -3 + y, 5, s.strike || s.tell ? 2 : 1);
		if (s.strike || s.tell) rect(c, p.w, 1, -3 + y, 3, 1);
		line(c, p.h, -4, -5 + y, -2, -3 + y);
	},
	// Spore puffer: swells until every thorn stands straight out.
	puffer(c, p, s) {
		const r = s.tell ? 7 + 3 * s.wind : s.strike ? 6 : s.rest || s.stun ? 5 : 7 + Math.sin(s.beat * 3) * .5;
		const y = -8 + Math.round(Math.sin(s.beat * 2.4)), limp = s.rest || s.stun;
		for (let i = 0; i < 12; i++) {
			const a = (i * Math.PI) / 6 + .26, long = r + (s.tell ? 5 : s.strike ? 7 : 3);
			const droop = limp ? 3 : 0;
			line(c, p.o, Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(a) * long, y + Math.sin(a) * long + droop, 3);
			line(c, i % 2 ? p.y : p.h, Math.cos(a) * r + 1, y + Math.sin(a) * r + 1, Math.cos(a) * long + 1, y + Math.sin(a) * long + droop + 1);
		}
		const fin = Math.round(Math.sin(s.beat * 8) * 2);
		plate(c, p, 't', [-r + 1, y, -r - 5, y - 4 + fin, -r - 4, y + 1, -r - 5, y + 5 + fin]);
		line(c, p.a, -r, y, -r - 4, y - 3 + fin);
		orb(c, p, 0, y, r, limp ? r - 1 : r, 'sbvl');
		oval(c, p.h, 1, y + r * .5, r * .55, r * .28);
		for (const [x, yy] of [[-4, -4], [-1, -6], [-5, 1], [2, -4]]) rect(c, p.b, x * r / 8, y + yy * r / 8, 2, 2);
		rect(c, p.o, 1, y - 4, 6, 5);
		rect(c, p.w, 2, y - 3, 4, limp ? 1 : 3);
		rect(c, s.tell || s.strike ? p.t : p.o, 4, y - 3, 2, limp ? 1 : 3);
		plate(c, p, 't', [r * .55, y + 1, r + 2, y + (s.strike ? 0 : 2), r + 2, y + (s.strike ? 5 : 3), r * .55, y + 5]);
		if (s.strike) rect(c, p.o, r, y + 1, 2, 4);
		if (s.tell) oval(c, p.a, r * .2 - 3, y + 2, 2, 1);
		const pec = Math.round(Math.sin(s.beat * 9) * 2);
		plate(c, p, 'l', [-1, y + 3, -6, y + 5 + pec, -2, y + 7]);
	},
	// Lens crystal: facets turn round a red pupil that fixes on its mark.
	prism(c, p, s) {
		const y = -9 + Math.round(Math.sin(s.beat * 2)), spread = s.tell ? 2 + 3 * s.wind : s.strike ? 6 : s.rest ? 0 : 2;
		for (let i = 0; i < 4; i++) {
			const a = s.beat * (s.tell ? 4 : 1.2) + (i * Math.PI) / 2, x = Math.cos(a) * (8 + spread), yy = y + 2 + Math.sin(a) * 7;
			if (Math.sin(a) < 0) shard(c, p, x, yy, 4, 'f');
		}
		plate(c, p, 'b', [0, y - 12, 7, y - 3, 5, y + 5, 0, y + 12, -5, y + 5, -7, y - 3]);
		poly(c, p.s, [0, y - 12, -7, y - 3, -5, y + 5, 0, y + 12, -2, y]);
		poly(c, p.v, [0, y - 12, 7, y - 3, 2, y - 2, -2, y - 3]);
		poly(c, p.l, [0, y - 11, 6, y - 4, 3, y - 4]);
		poly(c, p.b, [-7, y - 3, -2, y - 3, -2, y + 4, -5, y + 5]);
		poly(c, p.f, [2, y + 4, 5, y + 4, 1, y + 10]);
		line(c, p.h, 0, y - 12, -7, y - 3);
		line(c, p.l, 0, y - 12, -2, y - 3);
		line(c, p.l, 6, y - 3, 4, y + 5);
		const lid = s.rest || s.stun ? 1 : s.tell || s.strike ? 4 : 3;
		oval(c, p.o, 1, y, 5, lid);
		oval(c, p.t, 1, y, 4, lid - 1);
		oval(c, p.a, 2, y, 2, Math.max(0, lid - 2));
		rect(c, p.w, 2, y - 1, 2, 1);
		rect(c, p.w, -3, y - 7, 1, 3);
		for (let i = 0; i < 4; i++) {
			const a = s.beat * (s.tell ? 4 : 1.2) + (i * Math.PI) / 2, x = Math.cos(a) * (8 + spread), yy = y + 2 + Math.sin(a) * 7;
			if (Math.sin(a) >= 0) shard(c, p, x, yy, 4, 'p');
		}
	},
	// Star acolyte: halo, long sleeves, and a ward held between open palms.
	acolyte(c, p, s) {
		const y = Math.round(Math.sin(s.beat * 2.2)) + (s.rest || s.stun ? 2 : 0), wave = Math.round(Math.sin(s.beat * 5) * 2);
		const lean = s.strike ? 3 : s.tell ? -1 : 0;
		// A turning halo of eight stars.
		oval(c, p.g, lean - 1, -20 + y, 9, 9);
		oval(c, p.o, lean - 1, -20 + y, 7, 7);
		for (let i = 0; i < 8; i++) {
			const a = s.beat + (i * Math.PI) / 4;
			rect(c, i % 2 ? p.y : p.a, lean - 2 + Math.cos(a) * 9, -21 + y + Math.sin(a) * 9, 3, 3);
		}
		plate(c, p, 'b', [-4 + lean, -15 + y, 4 + lean, -15 + y, 6, -7, 4 + wave, -1, 1, -4, -2 + wave, 1, -4, -4, -9 + wave, -1, -6, -8]);
		poly(c, p.v, [0 + lean, -14 + y, 4 + lean, -14 + y, 5, -7, 3 + wave, -2, 0, -6]);
		poly(c, p.s, [-4 + lean, -14 + y, -1 + lean, -13 + y, -3, -5, -7 + wave, -2, -6, -8]);
		line(c, p.l, 3 + lean, -13 + y, 4, -6);
		rect(c, p.y, lean - 1, -13 + y, 2, 9);
		rect(c, p.g, lean - 1, -5 + y, 2, 3);
		sprite(c, p, [
			'....oo.....', '...olho....', '..osvlho...', '.osbvllho..', '.osbooooho.', 'osboaaoaao.', 'osbootoot..', '.osbooooo..', '.ossbvvlo..', '..oooooo...'
		], lean - 6, -25 + y);
		const arms = s.strike ? [[12, -15], [12, -10]] : s.tell ? [[-8, -24], [9, -24]] : s.rest || s.stun ? [[-6, -5], [6, -5]] : [[-8, -11 + wave / 2], [9, -12 - wave / 2]];
		arms.forEach(([x, yy], i) => {
			const root = i ? 3 : -3;
			plate(c, p, i ? 'v' : 's', [root + lean - 1, -15 + y, root + lean + 2, -13 + y, x + (i ? -1 : 2), yy + 5, x - 1, yy + 1]);
			line(c, i ? p.h : p.b, root + lean, -15 + y, x, yy);
			rect(c, p.o, x - 1, yy - 1, 4, 4);
			rect(c, p.y, x, yy, 2, 2);
		});
		const [wx, wy, r] = s.strike ? [14, -13, 4] : s.tell ? [1, -32, 2 + s.wind * 2] : [10, -17, 1];
		if (!s.rest && !s.stun) {
			star(c, p.t, wx, wy + y, r + 2);
			star(c, p.a, wx, wy + y, r);
		}
	}
};

/** A four-pointed pixel star. */
export function star(c: Ink, color: string, x: number, y: number, r: number) {
	poly(c, color, [x, y - r, x + r * .3, y - r * .3, x + r, y, x + r * .3, y + r * .3, x, y + r, x - r * .3, y + r * .3, x - r, y, x - r * .3, y - r * .3]);
	rect(c, color, x - r, y, r * 2 + 1, 1);
	rect(c, color, x, y - r, 1, r * 2 + 1);
}
/** A splinter of crystal with one bright face. */
export function shard(c: Ink, p: Dye, x: number, y: number, r: number, tone: string) {
	plate(c, p, tone, [x, y - r, x + r * .6, y, x, y + r, x - r * .6, y]);
	line(c, p.w, x, y - r + 1, x, y);
}

const wardrobe: Record<EnemyKind, string> = {
	sentry: '14132e 2c3058 475687 6f85b6 a6bbe0 dbe9fb ffffff c8502f ffb45c 8f5a2f f0bd63 7c1f3c d3493f ff9a5e',
	duelist: '1d0f2b 43204f 733a78 a95d9e dc97bf ffd2da ffffff b83a35 ffa05c 8a5a35 ffd27a 4c1742 b02c5c ff6b70',
	bulwark: '10122c 262f5c 3f5190 6580c4 9fbcf2 dceaff ffffff c2431f ff8a3c 7d5a36 e8bd6b 6b2138 c2443c ff8a4f',
	golem: '1d1420 3d2b36 644850 8f6c62 bf9777 ecc893 fff2cf d0551f ffb13d 7a4a2c dfa152 33543a 5f8a4c a8cc6a',
	gargoyle: '14142f 2d3460 4b5990 7489bd a9bde6 dcebff ffffff c95a2c ffc06a 6b5a66 c9b89b 3a2a63 5f4a99 8f7ad0',
	turret: '1f1622 433340 6f5a5c 9b8275 cbb28e f0dcae fff7d8 d14a2c ff9c55 7d4a2c e0a052 5c2b3a a3483f ee8159',
	crawler: '0d1c2a 1c3d4b 2f6a6c 4d9c8b 8ccfa6 d2f2bf ffffe6 c7503d ff9c7c 7c6b3c d9c074 5e2f45 a64e58 ef8a78',
	wisp: '07202f 0f4a5c 17807f 2fb9a6 79ecc9 cbffe2 ffffff 1c8fb0 7ff5ff 2c6a78 9fe8dc 0f4a5c 17807f 79ecc9',
	phantom: '150d2c 33204f 563881 8257b4 b58ae2 e3c6ff ffffff 1f9e97 84ffdf 6b5a74 cbb7d0 2a1a4c 47307a 7150ad',
	spark: '2b1420 6b2c25 b0542b e98f3c ffc765 ffedae ffffff 3a8fd8 a8f3ff 8a4a24 ffd27a 6b2c25 b0542b ffc765',
	spitter: '14201c 2a4a2b 4a7538 77a548 addb62 e3f79a ffffe0 b13a63 ff8fb0 8a7a3a ffe27a 7c1f45 cf3f68 ff8fa6',
	moth: '1e1734 463a66 75639a a593c9 d4c7ec f5eeff ffffff b84a5c ffc09c 8a5f52 f2c08a 56306e 8f5aa6 d79ad6',
	stalker: '0f1c1c 213c34 3a604a 5f8a5e 98b86f d6dc92 fff6c8 cc6a2c ffd06a 6d5238 cfa76a 6b2f3a b04e4c ee8f63',
	sentinel: '1b1430 3b2f5a 625086 9177b0 c8a4d0 f3d3e6 ffffff d9741f ffcb55 84522f eeb35c 48213f 93405c e58072',
	burrower: '201419 452b2b 724a3c a37255 d6a374 f6d3a0 fff3d4 7fa327 d8ff70 6c5a44 d6c49a 5a2733 a14648 ec8068',
	caster: '170f2b 352050 5a357f 8652ae b983dc e8c3ff ffffff 2a9d8f aaffe6 8b7b6b ece0c2 2b1540 542a63 8e4a86',
	bomber: '23121c 562430 94402f d06a36 f7a24c ffd98a fff6cf 7fb8d8 dffaff 7d4a2c ffd27a 562430 94402f d06a36',
	slag: '241322 4b2637 754050 a05c62 cd8877 f0b996 ffe3bd f0761f ffc63f b5501f fff7b0 8f241d d9481c ffa32b',
	cinder: '2a1018 7a2417 c3421a f0721f ffa931 ffdc6a fffbd0 f0721f ffdc6a 7a2417 ffdc6a 7a2417 c3421a ffa931',
	puffer: '1a2216 3a4f22 637f2e 91b03f c2e05f ecfb9c fffff0 bf3b72 ff8bb8 7d6b34 dccb7c 3a4f22 637f2e c2e05f',
	prism: '190e33 3f2573 6a3fb0 9768df c5a0ff ecdcff ffffff c9264c ff8f8a 4a3a7a c5a0ff 27407f 4a86d6 9fe2ff',
	acolyte: '0e1533 1e2f68 3152a4 4f7cd6 8fb6f7 d3e8ff ffffff 2aa8c9 a8f8ff 96613b f6c27a 3a2350 6f4488 ba86c9'
};
const dyes = Object.fromEntries(
	Object.entries(wardrobe).map(([kind, tones]) => {
		const calm = dye(tones);
		return [kind, { calm, hot: heated(calm), hurt: bleached(calm) }];
	})
) as Record<EnemyKind, { calm: Dye; hot: Dye; hurt: Dye }>;
/** Height above the feet where the warning floats. */
const brow: Partial<Record<EnemyKind, number>> = { crawler: -16, cinder: -18, slag: -22, golem: -42, bomber: -24, burrower: -18, sentinel: -24, caster: -39, acolyte: -41, gargoyle: -28, bulwark: -33 };

/** Draws a foe from its feet up. A time of zero holds every loop still for reduced motion. */
export function foeArt(c: Ink, f: Foe, time: number) {
	const tell = f.phase === 'tell', stun = f.phase === 'stagger';
	const beat = time ? time + f.id * .73 : 0;
	const pose: Pose = {
		t: time,
		beat,
		gait: time && Math.abs(f.vx) > 3 ? time * (6 + Math.abs(f.vx) * .1) + f.id : 0,
		wind: tell && time ? Math.min(1, Math.max(0, (tellTime(f) - f.clock) / .12)) : 1,
		tell,
		strike: f.phase === 'strike',
		rest: f.phase === 'rest',
		stun
	};
	const { calm, hot, hurt } = dyes[f.kind];
	c.save();
	c.translate(Math.round(f.x + f.w / 2), Math.round(f.y + f.h));
	const top = brow[f.kind] ?? -f.h - 10;
	c.save();
	c.scale(f.face, 1);
	painters[f.kind](c, f.flash > 0 ? hurt : tell || pose.strike ? hot : calm, pose);
	c.restore();
	// Leave the space above a threat clear for its warning.
	const max = f.max ?? BESTIARY[f.kind].hp;
	if (!tell && !stun && f.hp < max && f.hp > 0 && !f.warded) {
		const width = Math.max(1, Math.round(14 * f.hp / max));
		rect(c, '#100c24', -8, top + 1, 16, 4);
		rect(c, '#643450', -7, top + 2, 14, 2);
		rect(c, f.flash > 0 ? '#fff7cf' : '#ff8964', -7, top + 2, width, 2);
	}
	if (tell) {
		sprite(c, hot, ['ooooo', 'oyayo', 'oyayo', 'oyayo', 'ooyoo', '.ooo.', '.oao.', '.ooo.'], -2, top - 3 - Math.round(2 * (1 - pose.wind)));
	} else if (stun) {
		for (let i = 0; i < 3; i++) star(c, i ? '#ffca72' : '#fff1ad', Math.cos(time * 7 + i * 2.1) * 9, top + 6 + Math.sin(time * 7 + i * 2.1) * 2, 2);
	}
	c.restore();
}
