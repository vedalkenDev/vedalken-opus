/**
 * The twelve wardens. Each one owns a silhouette, a dye and a sheet of key poses.
 * Poses follow the phase clocks the simulation already keeps, so nothing here can move a hitbox.
 */
import type { BossId } from './atlas.ts';
import { ATTACKS, finalForm } from './bosses.ts';
import type { Boss, Pattern } from './world.ts';
import { bleached, dye, heated, limb, line, orb, oval, plate, poly, rect, shaft, shard, sprite, star, type Dye, type Ink } from './art.ts';

type Act = 'thrust' | 'raise' | 'slam' | 'cut';
const acts: Record<Pattern, Act> = {
	lance: 'thrust', blink: 'thrust', crown: 'raise', comet: 'raise', halo: 'raise', wall: 'raise', mines: 'raise', bloom: 'raise', rally: 'raise', quake: 'slam', leap: 'slam', sweep: 'cut'
};

type Stance = {
	/** Loop clock. Zero holds every loop still and skips the in-between poses. */
	t: number;
	act: Act;
	tell: boolean;
	strike: boolean;
	rest: boolean;
	/** Seconds since the phase began, and seconds left in it. */
	since: number;
	left: number;
	/** 0 to 1 over the start of the wind-up. */
	wind: number;
	/** Height above the floor. */
	air: number;
	breath: number;
	fury: boolean;
};

const clamp = (u: number) => Math.max(0, Math.min(1, u));
const ease = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number[], b: number[], u: number) => a.map((v, i) => v + (b[i] - v) * u);
type Sheet = { idle: number[]; rest: number[]; thrust: number[][]; raise: number[][]; slam: number[][]; cut: number[][] };

/** Finds the pose for this frame: settle, wind up, snap through the blow, then slump. */
function hold(s: Stance, sheet: Sheet): number[] {
	const keys = sheet[s.act];
	const flow = (u: number) => (s.t ? ease(clamp(u)) : u > 0 ? 1 : 0);
	if (s.tell) return mix(sheet.idle, keys[0], flow(s.wind));
	const last = keys[keys.length - 1];
	if (s.strike) {
		if (keys[2] && s.since > .5) return mix(keys[1], keys[2], flow((s.since - .5) / .1));
		return mix(keys[0], keys[1], flow((s.since + .02) / .1));
	}
	return mix(mix(last, sheet.rest, flow((s.since + .01) / .3)), sheet.idle, flow((.25 - s.left) / .25));
}

type Painter = (c: Ink, p: Dye, s: Stance) => void;

/** Armoured legs that brace, split into a lunge, or tuck in the air. */
function greaves(c: Ink, p: Dye, s: Stance, hip: number, size = 4, spread = 4) {
	const wide = s.strike && s.act !== 'raise' ? 5 : s.tell ? 2 : s.rest ? 2 : 0;
	const tuck = s.air > 3 ? Math.min(6, s.air * .4) : 0;
	for (const near of [false, true]) {
		const root = near ? 2 : -3, x = near ? spread + wide : -spread - wide * 1.4, y = -3 - (near ? tuck : tuck * .4);
		limb(c, p, [root, hip, (root + x) / 2 + (near ? 3 : 1), (hip + y) / 2 - tuck * .4, x, y], near, size);
		rect(c, p.o, x - 4, y - 1, 10, 5);
		rect(c, near ? p.v : p.s, x - 3, y, 8, 3);
		rect(c, near ? p.h : p.b, x + 1, y, 4, 1);
		if (near) rect(c, p.y, (root + x) / 2 + 1, (hip + y) / 2 - 1 - tuck * .4, 3, 2);
	}
}
/** Draws a sprite with each row slid sideways, so a rigid shape can sway from its top. */
function swayed(c: Ink, p: Dye, rows: string[], x: number, y: number, slant: number) {
	rows.forEach((row, i) => sprite(c, p, [row], Math.round(x + slant * i), Math.round(y) + i));
}

const painters: Record<Exclude<BossId, 'king'>, Painter> = {
	// A walking colour party: the banner is also the lance.
	marshal(c, p, s) {
		const [lean, dip, hx, hy, angle, fore, aft, ox, oy] = hold(s, {
			idle: [0, 0, 10, -14, -1.42, 25, 13, -8, -10],
			rest: [3, 4, 12, -8, -1.15, 24, 8, -7, -4],
			thrust: [[-5, 3, -5, -15, -.04, 22, 15, 4, -15], [7, 3, 9, -14, .02, 11, 26, 1, -15]],
			raise: [[-3, 0, 4, -27, -1.8, 18, 16, -9, -17], [2, 1, 9, -24, -1.2, 18, 18, -11, -13]],
			slam: [[-4, -1, -2, -30, -2.2, 18, 12, -8, -22], [7, 6, 14, -9, .62, 13, 22, 4, -8]],
			cut: [[-5, 3, -8, -15, -3.5, 20, 12, 3, -12], [6, 3, 12, -8, .2, 14, 20, 3, -9], [3, 0, 11, -24, -.4, 14, 20, 3, -16]]
		});
		const y = dip + s.breath, wave = Math.round(Math.sin(s.t * 6) * 2), drag = s.strike ? -6 : 0;
		// The standard unfurls into a falcon's pinions.
		if (s.fury) for (let i = 0; i < 5; i++) {
			const x = lean - 27 + i * 2 + drag, tip = y - 42 + i * 6 + wave - (s.tell ? 4 * s.wind : 0);
			plate(c, p, i % 2 ? 'f' : 'r', [lean, y - 25, x, tip, x + 4, tip + 7, lean - 6, y - 15]);
			line(c, p.p, x + 2, tip + 2, lean - 6, y - 22 + i);
			rect(c, p.y, x + 5, tip + 4, 3, 2);
		}
		plate(c, p, 'r', [lean - 4, -24 + y, lean - 13 + drag, -10, -15 + drag + wave, -1, -9 + drag, -3, -5, -1, 0, -12]);
		line(c, p.f, lean - 7, -22 + y, -12 + drag + wave, -4, 2);
		line(c, p.f, lean - 4, -18 + y, -7 + drag, -5);
		limb(c, p, [lean - 6, -21 + y, (lean - 8 + ox) / 2 - 2, (oy - 19) / 2, ox, oy], false, 4);
		greaves(c, p, s, -11 + y);
		sprite(c, p, [
			'..oogyyyyyygoo...', '.osbbvvllhhhhwo..', 'osbbsbvvllhlhhwo.', 'osbbsgyffyylhhho.', 'osbbogrffffyvlho.', '.ossogrfwffpovvo.', '..ooogrwwwfpooo..', '...osgrfwffpyo...', '...osgrrfffpyo...', '...oggyyyyyyyo...', '...osbbvvvlllo...', '..osbbosvvollho..', '..osbooobvoolho..', '..ooo..ooo..ooo..'
		], Math.round(lean * .7) - 8, -23 + y);
		for (let i = 0; i < 4; i++) {
			const back = i * 3 + (s.strike ? i * 2 : 0);
			plate(c, p, i % 2 ? 'f' : 'p', [lean - back + 2, -36 + y + i, lean - 4 - back, -39 + y + i * 2 + (i % 2 ? wave : 0), lean - 5 - back, -33 + y + i * 2]);
		}
		if (s.fury) sprite(c, p, [
			'o..........o....', 'oyo..oooo.oyo...', '.oyyobvllhyo....', '.ogyyyllhhyyo...', '..obvgyyyyyyyo..', '..osbooooaaaoo..', '..osbvvotaoyyyo.', '.osbvvllooooyhyo', 'osbbvllhhho.ogyo', '..osbvlhho...oo.', '...obvlho.......', '....oooo........'
		], lean - 7, y - 36);
		else sprite(c, p, [
			'...ooooooo..', '..osbvlhhwo.', '.osbvvllhhwo', '.osbvvllhhwo', '.ogyyyyyyyyo', '.osoooooooo.', '.osbaaoaaoo.', '.osbooooooo.', '.osbvlolhlo.', '.ossbvolvo..', '..oooooooo..'
		], lean - 5, -35 + y);
		const ax = Math.cos(angle), ay = Math.sin(angle), tx = hx + ax * fore, ty = hy + ay * fore;
		shaft(c, p, hx - ax * aft, hy - ay * aft, tx, ty, 'g');
		// The colours hang from the last third of the shaft and stream behind it.
		const a = [tx - ax * 2, ty - ay * 2], b = [tx - ax * 15, ty - ay * 15];
		const fx = -13 * Math.abs(ay) - 3, fy = 3 + 10 * Math.abs(ax);
		const cx = (a[0] + b[0]) / 2 + fx * .55, cy = (a[1] + b[1]) / 2 + fy * .55;
		plate(c, p, 'f', [a[0], a[1], a[0] + fx, a[1] + fy + wave, cx + fx * .25, cy + fy * .25, b[0] + fx, b[1] + fy - wave, b[0], b[1]]);
		poly(c, p.r, [cx, cy, cx + fx * .25, cy + fy * .25, b[0] + fx, b[1] + fy - wave, b[0], b[1]]);
		line(c, p.y, a[0], a[1], a[0] + fx, a[1] + fy + wave);
		line(c, p.y, b[0], b[1], b[0] + fx, b[1] + fy - wave);
		star(c, p.y, cx - fx * .1, cy - fy * .1, 4);
		star(c, p.w, cx - fx * .1, cy - fy * .1, 1);
		plate(c, p, 'l', [tx - ay * 3, ty + ax * 3, tx + ax * 8, ty + ay * 8, tx + ay * 3, ty - ax * 3]);
		line(c, p.w, tx, ty, tx + ax * 7, ty + ay * 7);
		limb(c, p, [lean + 5, -20 + y, (lean + 8 + hx) / 2 + 1, (hy - 15) / 2 + 2, hx, hy], true, 4);
		orb(c, p, lean + 6, -20 + y, 5, 4);
		rect(c, p.y, lean + 3, -17 + y, 7, 1);
		orb(c, p, hx, hy, 2, 2, 'vl');
	},

	// The bell itself is the body. It swings from its yoke and a drowned ringer looks out of it.
	vesper(c, p, s) {
		const [sway, lift, lx, ly, rx, ry] = hold(s, {
			idle: [0, 0, -15, -13, 15, -13],
			rest: [-.12, 5, -15, -4, 16, -5],
			thrust: [[-.4, -2, -18, -18, 8, -22], [.45, 0, -10, -14, 20, -14]],
			raise: [[-.35, -4, -17, -35, 17, -36], [.3, -1, -19, -19, 20, -20]],
			slam: [[0, -6, -14, -36, 14, -36], [0, 3, -17, -5, 17, -5]],
			cut: [[-.4, 0, -18, -10, -8, -20], [.4, 0, -12, -10, 21, -9], [-.2, 0, -12, -14, 20, -26]]
		});
		const slant = sway + (s.rest ? 0 : Math.sin(s.t * 2.2) * .06), y = lift + s.breath, top = -35 + y;
		const at = (x: number, row: number) => x + slant * row;
		// A belfry grows from the yoke. The two smaller bells swing in counterpoint.
		if (s.fury) for (const d of [-1, 1]) {
			const x = d * 17, swing = Math.sin(s.t * 5 + d) * .32 + slant;
			shaft(c, p, 0, top - 3, x, top - 6);
			plate(c, p, 'f', [d * 6, top - 3, x, top - 12, x + d * 5, top - 4]);
			line(c, p.g, x, top - 5, x, top, 2);
			swayed(c, p, ['....oyo....','..ogyyyo...','.osbvlhho..','.osboooho..','.osotaoho..','.osboooho..','osbbvllhho.','ogyyyyyyyyo','.ooooooooo.','....oto....','....oao....'], x - 5, top, swing);
		}
		// Mourning silk under the rim.
		for (let i = 0; i < 6; i++) {
			const x = at(-9 + i * 3.6, 26), tail = Math.round(Math.sin(s.t * 4 + i * 1.3) * 2);
			plate(c, p, i % 2 ? 'f' : 'r', [x - 2, top + 25, x + 3, top + 25, x + tail + 1, -(i % 3), x + tail - 2, -2 - (i % 2) * 2]);
		}
		const palm = (x: number, yy: number, near: boolean) => {
			const root = at(near ? 9 : -9, 12);
			limb(c, { ...p, b: p.f, s: p.r, l: p.p }, [root, top + 14, (root + x) / 2, (top + 14 + yy) / 2 + 4, x, yy], near, 3);
			for (const j of [-1, 0, 1]) line(c, near ? p.h : p.l, x, yy, x + j * 3 + (near ? 1 : -1), yy - 4 + Math.abs(j));
		};
		palm(lx, ly, false);
		// Headstock and crown of the bell.
		sprite(c, p, ['..o.....o.....o..', '.oyo...oyo...oyo.', '.oyyo.oyhyo.oyyo.', 'ogyyyyyyhyyyyyyyo', 'oggggygyyyygyyyyo', '.ooooooooooooooo.', '.....ogyoogyo....', '.....ogyoogyo....'], -8, top - 7);
		swayed(c, p, [
			'........oooooooo.......', '......oobvvllhhoo......', '.....osbvvvllhhhwo.....', '....osbbvvvlllhhhwo....', '....osbbvvvvlllhhwo....', '....oggyyyyyyyyyyyo....', '....osbbbvvvlllhhho....', '...osbboobvvlloohhwo...', '...osboooovvloooohwo...', '...osboaaovvloaaohwo...',
			'...osbotaovvlotaohho...', '...osbboobvvlloolhho...', '...osbbbvvvvllllhhho...', '...osbbvvvooollllhho...', '..osbbbvvooooollllhwo..', '..osbbbvvooaooollhhwo..', '..oggyyyyoaaaoyyyyyyo..', '..osbbbvvoaaaolllhhho..', '.osbbbbvvvoaovllllhhwo.', '.osssbbbvvvvvvlllllhho.', 'oggyyyyyyyyyyyyyyyyyywo', 'ogggggygyygyyyyyyyyyyyo', '.ooooooooooooooooooooo.'
		], -11, top, slant);
		if (s.fury) {
			const jaw = s.strike ? 5 : 2 + Math.round(Math.sin(s.t * 6));
			swayed(c, p, ['ooooooooooooooo','owovowowowovowo','otototatatototo','otttaaaaaaattto'], at(-7, 13), top + 13, slant);
			swayed(c, p, ['owowowowowowowo','ogyyyyyyyyyyyyo','..ooooooooooo..'], at(-7, 14 + jaw), top + 14 + jaw, slant);
		}
		// A crack lets the light out once it has been struck.
		for (const [x, r] of [[6, 2], [7, 3], [6, 4], [7, 5], [8, 6]]) rect(c, s.fury ? p.a : p.s, at(x, r + 2), top + r + 2, 1, 2);
		const toll = at(Math.sin(s.t * 4.4 - .8) * 3 + slant * 8, 25);
		line(c, p.o, at(0, 22), top + 22, toll, top + 27, 3);
		orb(c, p, toll, top + 28, 3, 3, s.tell || s.strike ? 'tta' : 'bvlh');
		palm(rx, ry, true);
		if (s.strike && s.since < .4) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
			const r = 16 + i * 5 + s.since * 30;
			for (let j = -3; j <= 3; j++) rect(c, i ? p.t : p.a, d * Math.cos(j * .2) * r, top + 14 + Math.sin(j * .2) * r, 2, 2);
		}
	},

	// Brick barrel, iron fists, and a fire that shows how angry it is.
	kiln(c, p, s) {
		const [lean, dip, lx, ly, rx, ry] = hold(s, {
			idle: [0, 0, -16, -9, 16, -9],
			rest: [2, 5, -17, -4, 18, -4],
			thrust: [[-4, 1, -18, -15, -8, -17], [7, 2, -12, -10, 22, -15]],
			raise: [[-2, 2, -19, -22, 18, -23], [0, -2, -20, -29, 20, -30]],
			slam: [[-3, -3, -15, -38, 13, -39], [5, 7, -13, -4, 19, -4]],
			cut: [[-4, 1, -18, -15, -10, -13], [5, 2, -12, -10, 21, -7], [3, 0, -12, -12, 19, -26]]
		});
		const y = dip + s.breath, hot = s.tell || s.strike;
		if (s.fury) for (const d of [-1, 1]) {
			const x = lean + d * 16, top = y - 32 + Math.sin(s.t * 5 + d) * 2;
			plate(c, p, 'b', [lean, y - 19, x - d * 4, top, x + d * 7, top - 4, x + d * 4, y - 19, lean, y - 15]);
			line(c, p.t, x - d * 4, top + 3, x + d * 5, top, 2);
			line(c, p.a, x, top + 2, x + d * 1, y - 20, 2);
		}
		for (const [x, h] of [[-8, 12], [-1, 9]]) {
			const px = lean + x, py = -28 + y - h;
			rect(c, p.o, px - 1, py, 8, h + 4);
			rect(c, p.r, px, py + 1, 6, h + 3);
			rect(c, p.f, px + 2, py + 1, 3, h + 3);
			rect(c, p.p, px + 4, py + 1, 1, h + 3);
			rect(c, p.o, px - 2, py - 2, 10, 4);
			rect(c, p.y, px - 1, py - 1, 8, 2);
			const puff = (s.t * 14 + x * 3) % 14;
			if (hot) {
				plate(c, p, 't', [px, py - 2, px + 2 + Math.sin(s.t * 13 + x) * 2, py - 10 - s.wind * 4, px + 6, py - 2]);
				poly(c, p.a, [px + 1, py - 2, px + 3, py - 7, px + 5, py - 2]);
			} else if (s.t) orb(c, { ...p, s: p.f, b: p.p }, px + 3 - puff * .5, py - 5 - puff, 1 + puff * .2, 1 + puff * .2, 'sb');
		}
		const fist = (x: number, yy: number, near: boolean) => {
			limb(c, { ...p, b: p.f, s: p.r, l: p.y }, [lean + (near ? 10 : -10), -21 + y, lean + (near ? 17 : -17), (-19 + yy) / 2, x, yy], near, 5);
			sprite(c, p, near ? ['.oooooooo.', 'orffpppyyo', 'orffppppyo', 'orfoppopyo', 'orffopopfo', 'orrfopopfo', '.oooooooo.'] : ['.oooooooo.', 'orrrffffpo', 'orrrfffffo', 'orrrffffro', 'orrrfofrro', 'orrrforrro', '.oooooooo.'], Math.round(x) - 5, Math.round(yy) - 3);
			if (hot) rect(c, p.a, x - 3, yy - 2, 6, 1);
		};
		fist(lx, ly, false);
		for (const x of [-7, 6]) {
			const foot = s.air > 3 ? -2 : 0;
			rect(c, p.o, x - 5, -8 + y, 10, 8 - y + foot);
			rect(c, x > 0 ? p.f : p.r, x - 4, -7 + y, 8, 6 - y + foot);
			rect(c, p.o, x - 6, -4 + foot, 13, 4);
			rect(c, x > 0 ? p.p : p.f, x - 5, -3 + foot, 11, 2);
		}
		sprite(c, p, [
			'.......oooooooooooo.......', '.....oosbbvvvlllhhhoo.....', '...oosbbovvvvolllhohhoo...', '..osbbbvovvvvollllohhhwo..', '.ooooooooooooooooooooooo..', '.osbbovvooooovoooooolhwo..', '.osbbovottaaovottaaolhho..', '.ogggygyoooyygyoooyyyyyo..', '.osbvvvvolllllohhhhhohwo..', '.ooooooooooooooooooooooo..',
			'.osbbobbooooooooovlolhho..', '.osbboboogggyyyyyoolohho..', '.oooooogottttttttoyooooo..', '.osbvvogtotaototaoyolhwo..', '.osbbbogtotaotataoyolhho..', '.ooooooggotaotoaoyyooooo..', '.osbbobgtotaototaoyohhho..', '.osbbobgtotaotataoyollho..', '.oogggygttttttttttyyyyoo..', '..oggggygygyyyyyyyyyyyo...', '...ooooooooooooooooooo....'
		], lean - 12, -29 + y);
		// The grate splits into a furnace maw, with molten teeth and a rising fire mane.
		if (s.fury) {
			for (let i = -3; i <= 3; i++) {
				const x = lean + 3 * i, tip = y - 40 + Math.abs(i) * 2 + Math.sin(s.t * 12 + i * 2) * 4;
				plate(c, p, 't', [x - 3, y - 27, x + 2, tip, x + 3, y - 26]);
				poly(c, p.a, [x - 2, y - 28, x + 1, tip + 5, x + 2, y - 28]);
			}
			sprite(c, p, ['..ooooooooooooooo..','.oyyyyyyyyyyyyyyyo.','osoooooooooooooooso','ofwwowwowwowwowwwfo','ofototttattatttotfo','ofottataaaaaattttfo','ofoaaaaaaaaaaaaaofo','ofowowowowowowowofo','.oyyyyyyyyyyyyyyyo.','..ooooooooooooooo..'], lean - 9, y - 19);
		}
		const flame = hot ? p.a : p.t;
		for (let i = 0; i < 3; i++) rect(c, flame, lean - 3 + i * 3, -12 + y - Math.abs(Math.sin(s.t * 9 + i * 2)) * 3, 1, 4);
		if (s.rest) rect(c, p.o, lean - 5, -23 + y, 14, 1);
		fist(rx, ry, true);
	},

	// A court gown made of sepals, and a crown that blooms when it casts.
	orchid(c, p, s) {
		const [lean, dip, lx, ly, rx, ry, angle, bloom] = hold(s, {
			idle: [0, 0, -9, -15, 10, -15, -1.35, .5],
			rest: [3, 5, -9, -6, 12, -6, -.7, 0],
			thrust: [[-5, 2, -10, -20, -2, -16, -.2, .7], [7, 2, -9, -14, 15, -15, 0, .8]],
			raise: [[-2, -1, -13, -30, 12, -31, -1.57, 1], [2, 0, -15, -20, 16, -22, -1, 1.25]],
			slam: [[-3, -2, -10, -32, 7, -33, -1.9, 1], [5, 5, -8, -8, 15, -8, .7, .4]],
			cut: [[-4, 2, -11, -15, -8, -16, -3.4, .7], [5, 2, -9, -14, 15, -8, .2, .8], [3, 0, -9, -14, 14, -25, -.3, 1]]
		});
		const y = dip + s.breath, wave = Math.sin(s.t * 3) * 1.5;
		// Orchid moth. Fold both pairs of wings back on the downstroke.
		if (s.fury) for (const d of [-1, 1]) {
			const span = 23 + bloom * 5 + Math.sin(s.t * 7) * 4;
			for (const upper of [true, false]) {
				const x = lean + d * (upper ? span : span * .8), tip = y - (upper ? 43 : 6);
				plate(c, p, upper ? 'f' : 'r', [lean, y - 21, x - d * 9, tip + (upper ? 2 : -1), x, tip, x - d * 2, y - 22, lean, y - 17]);
				line(c, p.p, lean, y - 20, x - d * 2, tip + (upper ? 2 : -2), 2);
				orb(c, p, x - d * 6, tip + (upper ? 8 : -6), 3, 4, 'ryta');
			}
		}
		// Back petals of the gown, then the front ones.
		for (const [x, w, tone] of [[-13, 6, 'r'], [13, 6, 'r'], [-8, 6, 'b'], [9, 6, 'b'], [-3, 5, 's'], [4, 5, 'v']] as const) {
			const tip = x * (s.rest ? 1.25 : 1) + wave - (s.strike ? 3 : 0);
			plate(c, p, tone, [lean * .4 - 3, -17 + y, lean * .4 + 4, -17 + y, tip + w * .7, -7, tip + 1, 0, tip - 3, -1, tip - w * .7, -6]);
			line(c, tone === 'r' ? p.f : p.l, lean * .4 + x * .15, -15 + y, tip + 1, -3);
			if (tone === 'r') line(c, p.p, tip - w * .7, -6, tip - 3, -1);
		}
		for (const x of [-8, -2, 4, 10]) rect(c, p.p, x + wave, -3, 2, 2);
		const thin = { ...p, b: p.v, s: p.b, l: p.h };
		limb(c, thin, [lean - 3, -24 + y, (lean - 4 + lx) / 2 - 1, (ly - 20) / 2, lx, ly], false, 2);
		sprite(c, p, ['..ooooooo..', '.offppppfo.', 'orffpyppffo', '.orfyhypfo.', '..osvylvo..', '..osvvlo...', '.ogyyyyyo..', '.osbvvllo..', '.orfffppo..'], Math.round(lean * .7) - 5, -25 + y);
		// Five tepals open behind the head.
		for (const [a, tone, size] of [[-2.75, 'r', 15], [-.4, 'r', 15], [-2.1, 'f', 17], [-1.05, 'f', 17], [-1.57, 'p', 19]] as const) {
			const open = a + (-1.57 - a) * (.45 - bloom * .45), long = size * (.62 + bloom * .35), bx = lean, by = -30 + y;
			const ex = bx + Math.cos(open) * long, ey = by + Math.sin(open) * long, nx = -Math.sin(open) * 4.5, ny = Math.cos(open) * 4.5;
			plate(c, p, tone, [bx, by, bx + (ex - bx) * .6 + nx, by + (ey - by) * .6 + ny, ex, ey, bx + (ex - bx) * .6 - nx, by + (ey - by) * .6 - ny]);
			line(c, tone === 'p' ? p.a : p.p, bx, by, ex - Math.cos(open) * 2, ey - Math.sin(open) * 2);
			rect(c, p.t, bx + (ex - bx) * .55, by + (ey - by) * .55, 2, 2);
		}
		if (s.fury) sprite(c, p, [
			'oo.........oo', '.oyo.....oyo.', '..oyo...oyo..', '..obyyyyybo..', '.otoovlhootao', 'otatovlhotato', 'otaaovlhoaaao', '.otoovlhooto.', '..osbvlhhho..', '...oowowo....', '....ovlo.....', '.....oo......'
		], lean - 6, y - 36);
		else sprite(c, p, [
			'...oyoyoyo..', '..oyyyyyyyo.', '..oblhhhhwo.', '.osvlhhhhwo.', '.osvooholoo.', '.obvtaohtao.', '.osvlhhlhho.', '..osvlrrho..', '...osvllo...', '....oooo....'
		], lean - 5, -34 + y);
		limb(c, thin, [lean + 4, -24 + y, (lean + 6 + rx) / 2, (ry - 18) / 2 + 2, rx, ry], true, 2);
		const ax = Math.cos(angle), ay = Math.sin(angle), tx = rx + ax * 12, ty = ry + ay * 12;
		shaft(c, p, rx - ax * 8, ry - ay * 8, tx, ty, 'v');
		for (const d of [-1, 1]) plate(c, p, d > 0 ? 'p' : 'f', [tx, ty, tx + ax * 2 - ay * d * 5, ty + ay * 2 + ax * d * 5, tx + ax * 6 - ay * d * 2, ty + ay * 6 + ax * d * 2]);
		oval(c, p.t, tx + ax * 3, ty + ay * 3, 2, 2);
		oval(c, p.a, tx + ax * 3, ty + ay * 3, 1, 1);
		if (s.tell || s.strike) for (let i = 0; i < 5; i++) {
			const a = s.t * 2 + i * 1.26, r = 20 - s.wind * 5;
			rect(c, i % 2 ? p.p : p.y, lean + Math.cos(a) * r, -24 + Math.sin(a) * r * .7, 2, 2);
		}
	},

	// Polished until it shows you yourself: mirror mask, tall pavise, slim sabre.
	castellan(c, p, s) {
		const [lean, dip, hx, hy, angle, sx, sy] = hold(s, {
			idle: [0, 0, 9, -15, -1.1, -9, -14],
			rest: [3, 4, 12, -9, .36, -10, -8],
			thrust: [[-6, 4, -5, -16, -.06, 8, -14], [7, 5, 10, -15, 0, -13, -13]],
			raise: [[-2, 0, 5, -31, -1.5, -10, -18], [3, 1, 13, -22, -.75, -11, -15]],
			slam: [[-4, -1, 0, -32, -2.3, -8, -20], [6, 5, 15, -10, .6, -10, -12]],
			cut: [[-5, 3, -9, -16, -3.5, 6, -14], [6, 4, 13, -7, .1, -12, -13], [3, 0, 12, -24, -.3, -12, -15]]
		});
		const y = dip + s.breath, wave = Math.round(Math.sin(s.t * 5) * 2), drag = s.strike ? -7 : 0;
		// The mirror fractures into a fan of floating, silvered shards.
		if (s.fury) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
			const x = lean + d * (12 + i * 6), tip = y - 45 + i * 6 + Math.sin(s.t * 4 + i) * 3;
			plate(c, p, 'b', [lean, y - 18, x - d * 5, tip + 6, x, tip, x + d * 2, tip + 12, lean + d * 6, y - 16]);
			poly(c, p.l, [x, tip, x + d * 2, tip + 12, lean + d * 6, y - 16]);
			line(c, p.w, x - d * 4, tip + 7, x, tip + 2);
		}
		plate(c, p, 'r', [lean - 2, -24 + y, lean - 10, -18 + y, -13 + drag, -5 + wave, -11 + drag, -1, -6, -4, 0, -12]);
		line(c, p.f, lean - 5, -21 + y, -11 + drag, -4 + wave);
		line(c, p.p, lean - 8, -19 + y, -12 + drag, -6 + wave);
		const pavise = () => {
			const x = Math.round(sx), top = Math.round(sy) - 13, flip = sx > 0;
			sprite(c, p, [
				'....oo....', '...oyyo...', '..oylhyo..', '.oyllhhyo.', 'oyvllhhhyo', 'oyvvllhhyo', 'oyvvvllhyo', 'oybvvvllyo', 'oybbvvvlyo', 'oybbbvvvyo', 'oysbbbvvyo', 'oysbbbbvyo', 'oyssbbbbyo', 'oygssbbbyo', 'oygsssbbyo', '.oygsssyo.', '.oygsssyo.', '..oygsyo..', '..oyggyo..', '...oyyo...', '....oo....'
			], x - 5, top);
			// The reflection slides across the glass.
			const glint = (s.t * 9 + (flip ? 4 : 0)) % 26;
			for (let i = 0; i < 7; i++) {
				const gy = top + 3 + ((glint + i) % 15);
				rect(c, i % 3 ? p.h : p.w, x - 3 + i, gy, 1, 3);
			}
		};
		limb(c, p, [lean - 4, -22 + y, (lean - 6 + sx) / 2, (sy - 18) / 2, sx, sy], false, 3);
		if (sx < 0) pavise();
		greaves(c, p, s, -11 + y, 3, 3);
		sprite(c, p, [
			'..ooooooooo...', '.osbvllhhwwo..', 'osbbvvllhhhwo.', 'osboyyyyyylho.', '.osobvhwlyoo..', '..oobvlhhyo...', '..ossbvvlyo...', '...osbvllo....', '...oyyyyyo....', '..osbvvllho...', '.osbvolvlhho..', '.osboobvoolho.', '.ooo..oo..ooo.'
		], Math.round(lean * .7) - 6, -24 + y);
		if (s.fury) sprite(c, p, [
			'.......oy.......', '..o...oyyo...o..', '.oyo.oyhhyo.oyo.', 'oylyoyhwwhyoylyo', 'ohllyhlwwlhyllho', 'obvwoovhhvoowvbo', 'osbaaoovvooaabso', '.ovlloaooaollvo.', '..ovwoohhoowvo..', '...olhowwohlo...', '....oowhhwoo....', '......oyyo......', '.......oo.......'
		], lean - 7, y - 37);
		else sprite(c, p, [
			'.....oo.....', '....oyyo....', '...oylhyo...', '.o.oylhyo.o.', 'oyooyyyyooyo', 'oyyobvlhoyyo', '.oyvbvlhwyo.', '.oybvlhhwyo.', '.oyvlhhwhyo.', '.oylhhwhlyo.', '.oyhhwhlvyo.', '..oyhhlvyo..', '...oyyyyo...', '....oooo....'
		], lean - 5, -37 + y);
		if (s.tell || s.strike) { rect(c, p.a, lean - 2, -30 + y, 2, 3); rect(c, p.a, lean + 2, -30 + y, 2, 3); }
		const ax = Math.cos(angle), ay = Math.sin(angle), fore = s.strike && s.act === 'thrust' ? 12 : 20, tx = hx + ax * fore, ty = hy + ay * fore;
		poly(c, p.o, [hx - ay * 2, hy + ax * 2, (hx + tx) / 2 - ay * 4, (hy + ty) / 2 + ax * 4, tx + ax * 2, ty + ay * 2, hx + ay * 3, hy - ax * 3]);
		poly(c, p.l, [hx - ay, hy + ax, (hx + tx) / 2 - ay * 3, (hy + ty) / 2 + ax * 3, tx, ty, hx + ay * 2, hy - ax * 2]);
		line(c, p.w, hx, hy, tx, ty);
		line(c, p.y, hx - ay * 4, hy + ax * 4, hx + ay * 4, hy - ax * 4, 2);
		limb(c, p, [lean + 4, -21 + y, (lean + 7 + hx) / 2, (hy - 16) / 2 + 2, hx, hy], true, 3);
		if (sx >= 0) pavise();
	},

	// A siege engine in a tabard. The axe is taller than the man.
	halberd(c, p, s) {
		const [lean, dip, hx, hy, angle, fore, aft, ox, oy] = hold(s, {
			idle: [0, 0, 11, -15, -1.35, 23, 14, -9, -10],
			rest: [5, 5, 14, -14, -1.3, 20, 13, 9, -9],
			thrust: [[-6, 4, -6, -16, -.03, 22, 13, 5, -16], [8, 4, 8, -15, 0, 14, 26, 0, -15]],
			raise: [[-3, 0, 3, -31, -1.57, 14, 18, -5, -20], [2, 1, 10, -23, -1.2, 18, 16, -10, -13]],
			slam: [[-5, -2, -6, -32, -2.5, 20, 8, -10, -27], [8, 7, 13, -17, .4, 16, 18, 3, -19]],
			cut: [[-6, 4, -8, -20, -3.3, 20, 10, 1, -17], [8, 5, 13, -15, .08, 18, 14, 3, -13], [3, -1, 11, -25, -.45, 20, 12, 3, -21]]
		});
		const y = dip + s.breath;
		plate(c, p, 'r', [lean - 7, -24 + y, lean - 14, -14, -14, -2, -8, -5, -4, -2, 0, -14]);
		line(c, p.f, lean - 9, -22 + y, -12, -5, 2);
		limb(c, p, [lean - 8, -22 + y, (lean - 12 + ox) / 2 - 1, (oy - 18) / 2, ox, oy], false, 5);
		greaves(c, p, s, -11 + y, 5, 5);
		sprite(c, p, [
			'....ooooooooooo......', '..oosbvvllllhhhoo....', '.osbbvvvlllhhhhhwoo..', 'osbbbvvvllhllhhhhhwo.', 'osbbsbvvllvvllhhhhwo.', 'osbbsgyyyyyyyyyvlhho.', '.ossorrffyyfffpobvo..', '..ooorrfyggyffpooo...', '...osrrfyggyffpo.....', '...osbrrfyyffppo.....', '...ogggyyyyyyyyo.....', '...osbbrfffffpvo.....', '..osbbovrfffpolho....', '..osbo.orrffpoolo....', '..ooo...oooooo.oo....'
		], Math.round(lean * .7) - 10, -25 + y);
		if (s.fury) for (const d of [-1, 1]) {
			const x = lean + d * 13, tip = y - 37 - (s.tell ? s.wind * 4 : 0);
			plate(c, p, 'h', [lean, y - 26, x, y - 28, x + d * 4, tip, x + d * 4, y - 26, lean, y - 21]);
			line(c, p.g, lean + d * 3, y - 24, x + d * 1, y - 27, 2);
		}
		// The boar breaks out of its helm. Bristles lift as it braces.
		if (s.fury) for (let i = 0; i < 6; i++) {
			const x = lean - 4 - i * 2, tip = y - 45 + i * 4 + Math.sin(s.t * 6 + i) * 2;
			plate(c, p, 'r', [lean, y - 28, x - 8, tip, x, y - 23 + i]);
			line(c, p.p, x - 6, tip + 2, x, y - 27 + i);
		}
		// Gatebreaker's helm: portcullis visor and boar tusks.
		for (let i = 0; i < 5; i++) plate(c, p, i % 2 ? 'f' : 'p', [lean - 5 + i * 2, -36 + y - (i === 2 ? 1 : 0), lean - 9 + i * 2, -42 + y + Math.abs(i - 2), lean - 3 + i * 2, -37 + y]);
		if (s.fury) sprite(c, p, [
			'o.........o........', 'owo......owo.......', 'ohhwoooohwho.......', '.obvvllhhho........', 'osbbggyyyyyo....o..', 'osbvooooaaao...owo.', 'osbvvvvoooofoo.owo.', 'osbbvworrffpppohho.', '.osbbwhorfopopohho.', '..osbowworrffowho..', '...osbohwwwwwwho...', '....osbbooooooo....', '.....oooo..........'
		], lean - 7, y - 38);
		else sprite(c, p, [
			'..oooooooooo..', '.osbvvllhhhwo.', 'osbbvvlllhhhwo', 'ogyyyyyyyyyyyo', 'osboloolooloo.', 'osbaloalaaloa.', 'osboloolooloo.', 'osbyyyyyyyyyo.', 'osboloolooloo.', '.owoloolooloow', '.owwobbvvlowwo', '..oowooooowoo.'
		], lean - 6, -37 + y);
		const ax = Math.cos(angle), ay = Math.sin(angle), tx = hx + ax * fore, ty = hy + ay * fore;
		const px = (u: number, v: number) => [tx + ax * u - ay * v, ty + ay * u + ax * v];
		shaft(c, p, hx - ax * aft, hy - ay * aft, tx, ty, 'y');
		plate(c, p, 'v', [...px(-11, 1), ...px(-14, 10), ...px(-6, 12), ...px(1, 9), ...px(-2, 1)]);
		poly(c, p.h, [...px(-13, 8), ...px(-14, 10), ...px(-6, 12), ...px(1, 9), ...px(-1, 8), ...px(-6, 10)]);
		poly(c, p.b, [...px(-9, 2), ...px(-10, 5), ...px(-4, 5), ...px(-3, 2)]);
		plate(c, p, 'l', [...px(-8, -1), ...px(-6, -8), ...px(-3, -1)]);
		plate(c, p, 'l', [...px(-1, 2), ...px(9, 0), ...px(-1, -2)]);
		line(c, p.w, tx, ty, tx + ax * 8, ty + ay * 8);
		rect(c, p.f, tx - ax * 13 - 2, ty - ay * 13 - 2, 4, 4);
		limb(c, p, [lean + 7, -21 + y, (lean + 11 + hx) / 2 + 1, (hy - 15) / 2 + 2, hx, hy], true, 5);
		orb(c, p, lean + 8, -21 + y, 6, 5);
		for (const x of [5, 8, 11]) rect(c, p.y, lean + x, -18 + y, 1, 2);
	},

	// Three voices in one vestment, under an arch of their own ribs.
	choir(c, p, s) {
		const [open, lift, lx, ly, rx, ry, spread] = hold(s, {
			idle: [0, 0, -15, -8, 15, -8, 0],
			rest: [0, 5, -14, -2, 14, -2, -2],
			thrust: [[1, 0, -16, -16, 6, -18, 0], [3, 0, -12, -14, 21, -14, 2]],
			raise: [[2, -2, -18, -26, 18, -26, 3], [4, 0, -20, -15, 20, -15, 4]],
			slam: [[1, -4, -12, -30, 12, -30, 2], [4, 3, -17, -2, 17, -2, 3]],
			cut: [[1, 0, -18, -12, -8, -16, 0], [3, 0, -12, -10, 20, -6, 2], [4, 0, -12, -14, 20, -24, 3]]
		});
		const y = lift + s.breath;
		// Ribs sweep up behind the singers like organ pipes.
		for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
			const x = d * (6 + i * 4 + spread), top = -33 + i * 5 + y - (s.tell ? s.wind * 3 : 0) + Math.sin(s.t * 3 + i) * .8;
			limb(c, d < 0 ? { ...p, b: p.b, l: p.v } : p, [d * (3 + i), -8 + y, x + d * 3, top + 11, x, top], d > 0, 2);
			rect(c, p.w, x, top - 1, 1, 2);
		}
		const tail = (i: number) => Math.round(Math.sin(s.t * 4 + i * 1.7) * 2);
		plate(c, p, 'r', [-14, -15 + y, 14, -15 + y, 17, -5 + y, 13 + tail(0), 1, 8, -3 + y, 4 + tail(1), 2, 0, -2 + y, -5 + tail(2), 2, -9, -3 + y, -14 + tail(3), 0, -17, -6 + y]);
		poly(c, p.f, [-6, -14 + y, 13, -14 + y, 15, -5 + y, 11 + tail(0), -1, 7, -5 + y, 3 + tail(1), -1, -1, -5 + y]);
		poly(c, p.p, [6, -14 + y, 12, -14 + y, 14, -6 + y, 10 + tail(0), -2]);
		rect(c, p.g, -3, -14 + y, 7, 12);
		rect(c, p.y, -2, -14 + y, 5, 11);
		star(c, p.a, 0, -9 + y, 2);
		const skull = (x: number, yy: number, sing: number, big: boolean) => {
			const jaw = Math.max(0, Math.round(sing));
			if (big) {
				sprite(c, p, ['......oo......', '.....oyyo.....', '....oyaayo....', '...oyyaayyo...', '..ogyyyyyyyo..', '..ooooooooooo.', '.osbvlllhhhwo.', 'osbvvllhhhhhwo', 'osbooolhooohwo', 'osbotaohotaoho', 'osbooolhooohho', '.osbvvoolhhho.', '..obvoooohho..', '..oowowowoo...'], x - 7, yy - 15);
				sprite(c, p, ['..osvlvlvo..', '...osvlvo...', '....oooo....'], x - 6, yy - 1 + jaw);
				if (jaw) rect(c, p.o, x - 4, yy - 2, 8, jaw + 1);
				if (jaw > 1) rect(c, p.t, x - 2, yy - 1, 4, jaw - 1);
			} else {
				sprite(c, p, ['..oooooo..', '.orfffppo.', 'orfvllhhpo', 'orvoolooho', 'orvoaloaho', 'orvvlolhho', '.orowowoo.'], x - 5, yy - 7);
				if (jaw) rect(c, p.o, x - 3, yy, 6, jaw);
				sprite(c, p, ['.osvlvo.', '..oooo..'], x - 4, yy + jaw);
			}
		};
		// Two new voices grow long vertebral necks above the original trio.
		if (s.fury) for (const d of [-1, 1]) {
			const x = d * (15 + spread) + Math.sin(s.t * 4 + d) * 3, jaw = y - 29 + Math.sin(s.t * 5 + d) * 2;
			limb(c, p, [d * 6, y - 14, x + d * 4, jaw + 8, x, jaw], true, 3);
			for (let i = 1; i <= 3; i++) rect(c, p.y, x + d * i - 2, jaw + i * 2, 5, 1);
			skull(x, jaw, open + 1 + Math.sin(s.t * 9 + d), false);
		}
		const voice = (i: number) => open * (s.strike ? 1 : .6 + .4 * Math.sin(s.t * 8 + i * 2));
		skull(-10 - spread, -13 + y + Math.sin(s.t * 3 + 1) * 1.2, voice(1), false);
		skull(11 + spread, -13 + y + Math.sin(s.t * 3 + 2.4) * 1.2, voice(2), false);
		skull(0, -16 + y, voice(0), true);
		for (const [x, yy, near] of [[lx, ly, false], [rx, ry, true]] as const) {
			const d = near ? 1 : -1;
			limb(c, p, [d * 11, -12 + y, (d * 13 + x) / 2 + d, (yy - 8) / 2, x, yy], near, 2);
			for (const j of [-2, 0, 2]) line(c, near ? p.h : p.v, x, yy, x + j, yy - 4 + Math.abs(j) / 2);
			if (s.tell || s.strike) star(c, p.a, x, yy - 7, 2);
		}
	},

	// Boiler belly, cowl of brass, and two press-rams for legs.
	piston(c, p, s) {
		const [lean, dip, lx, ly, rx, ry, steam] = hold(s, {
			idle: [0, 0, -17, -11, 17, -11, 0],
			rest: [2, 5, -18, -5, 19, -5, 1],
			thrust: [[-5, 2, -18, -16, -8, -18, .6], [7, 1, -12, -12, 23, -16, 1]],
			raise: [[-1, 4, -19, -20, 19, -20, .7], [0, -2, -20, -30, 20, -30, 1]],
			slam: [[-2, 6, -19, -27, 18, -28, .7], [4, 7, -18, -4, 20, -4, 1]],
			cut: [[-5, 2, -18, -14, -10, -14, .6], [5, 2, -12, -10, 22, -7, 1], [3, 0, -12, -14, 21, -27, 1]]
		});
		const y = dip + s.breath - (s.air > 3 ? 4 : 0), beat = Math.round(Math.sin(s.t * 5));
		const iron = { ...p, b: p.f, s: p.r, l: p.y, v: p.p };
		// A second pair of connecting rods drives alternating overhead presses.
		if (s.fury) for (const d of [-1, 1]) {
			const x = lean + d * 18, press = y - 39 + d * beat * 5 + (s.strike ? 8 : 0);
			limb(c, p, [lean, y - 20, x, y - 24, x, press], true, 5);
			orb(c, p, x, y - 24, 4, 4, 'fpyg');
			sprite(c, p, ['.ooooooooooo.','ogyyyyyyyyyyo','ofpffpffpffpo','ofpffpffpffpo','ogyyyyyyyyyyo','.osbvvllhho..','..oooooooo...'], x - 6, press - 5);
		}
		// Exhaust horns behind the cowl.
		for (const d of [-1, 1]) {
			limb(c, iron, [lean + d * 7, -24 + y, lean + d * 12, -31 + y, lean + d * 12, -37 + y], d > 0, 4);
			rect(c, p.o, lean + d * 12 - 4, -41 + y, 8, 4);
			rect(c, p.y, lean + d * 12 - 3, -40 + y, 6, 2);
			if (s.t && steam > .3) for (let i = 0; i < 3; i++) {
				const rise = (s.t * 26 + i * 5) % 15;
				oval(c, i % 2 ? '#e9e2dc' : '#b9b0bd', lean + d * (12 + rise * .4), -43 + y - rise, 3 - rise * .13, 3 - rise * .13);
			}
		}
		const ram = (x: number, yy: number, near: boolean) => {
			const d = near ? 1 : -1, ex = lean + d * 17, ey = (-20 + yy) / 2 - 1;
			limb(c, iron, [lean + d * 11, -22 + y, ex, ey], near, 5);
			line(c, p.o, ex - 1, ey - 1, x - 1, yy - 1, 4);
			line(c, p.h, ex, ey, x, yy, 2);
			sprite(c, p, near ? ['.ooooooooo.', 'osbvvlllhho', 'ogyyyyyyyyo', 'osbvlllhhwo', 'osbovlolhho', 'ossovlovlho', '.ooooooooo.'] : ['.ooooooooo.', 'osssbbbvvvo', 'oggggggyggo', 'osssbbbbvvo', 'ossobbobbvo', 'ossobsobbbo', '.ooooooooo.'], Math.round(x) - 5, Math.round(yy) - 3);
		};
		ram(lx, ly, false);
		for (const [x, near] of [[-7, false], [7, true]] as const) {
			const foot = s.air > 3 ? -Math.min(5, s.air * .3) : 0;
			rect(c, p.o, x - 3, -11 + y, 7, 9 - y + foot);
			rect(c, near ? p.y : p.p, x - 2, -10 + y, 5, 8 - y + foot);
			rect(c, p.w, x, -10 + y, 1, 8 - y + foot);
			rect(c, p.o, x - 6, -5 + foot, 13, 5);
			rect(c, near ? p.v : p.b, x - 5, -4 + foot, 11, 3);
			rect(c, near ? p.h : p.v, x - 4, -4 + foot, 9, 1);
		}
		sprite(c, p, [
			'........ooooooooooo........', '.....ooosbbvvvlllhhooo.....', '...oosbbbvvvvllllhhhhwoo...', '..osbbbbvvvvvllllllhhhhwo..', '.osbbbbvvooooooooollhhhhwo.', '.osbbbvvoggyyyyyygollhhhho.', 'oggyygyyogwwhhwwwgoyyyyyyyo', 'osbbbbvvogwhhhhwtgolllhhhwo', 'osbbbbvvoghhhhhhtgolllhhhho', 'osbbbbvvoghhhhhhhgolllhhhho', 'osbbbbvvogghhhhhggollllhhho',
			'osssbbbvvoggggggoovlllllhho', 'oggyygyyyyooooooyyyyyyyyyyo', '.osssbbbbvvvvvvvvvllllllho.', '.osssbobvbovvbovvlovlollho.', '..osssbbbbbvvvvvvvvvllllo..', '...oossssbbbbbvvvvvvvloo...', '.....ooosssbbbbbvvooo......', '........ooooooooooo........'
		], lean - 13, -28 + y);
		// The needle climbs through the wind-up.
		const turn = -2.5 + (s.tell ? s.wind * 2.6 : s.strike ? 2.6 : steam) + beat * .08;
		line(c, p.o, lean - 1, -19 + y, lean - 1 + Math.cos(turn) * 4, -19 + y + Math.sin(turn) * 3);
		rect(c, p.t, lean - 1, -19 + y, 1, 1);
		if (s.fury) sprite(c, p, [
			'....ooooooooooo....', '..oobvvllllhhwoo...', '.ogyyyyyyyyyyyyo...', 'osbboooooooooobvvo.', 'obbottaaaaaattohho.', 'osbboooooooooobvvo.', '.ogyyyyyyyyyyyyo...', '..ofopopopopofo....', '..ofopopopopofo....', '..ogyyyyyyyyyyo....', '...ooooooooooo.....'
		], lean - 9, y - 38);
		else sprite(c, p, [
			'......ooooo......', '....oosbvlhoo....', '...osbbvvlhhwo...', '..osbbvvvllhhwo..', '..osbvoooooohwo..', '.osbboooooooohwo.', '.osbooooooooooho.', '.osbooaaooaaooho.', '.osbootaootaoovo.', '.osboooooooooovo.', '.ossbogyygyyobvo.', '..osbogoyogyobo..', '...oooooooooooo..'
		], lean - 8, -39 + y);
		rect(c, p.y, lean, -43 + y, 2, 5);
		rect(c, p.y, lean - 2, -41 + y, 6, 2);
		ram(rx, ry, true);
		if (s.air > 3) for (const x of [-7, 7]) {
			const flare = 4 + Math.abs(Math.sin(s.t * 30)) * 4;
			poly(c, p.t, [x - 4, 0, x, flare + 2, x + 4, 0]);
			poly(c, p.a, [x - 2, 0, x, flare - 1, x + 2, 0]);
		}
	},

	// A rose the size of a doorway, with a matron's face in the middle and briars for arms.
	thorn(c, p, s) {
		const [lean, dip, lx, ly, rx, ry, bloom] = hold(s, {
			idle: [0, 0, -19, -18, 19, -18, .6],
			rest: [4, 7, -19, -3, 21, -4, .15],
			thrust: [[-5, 1, -20, -24, -10, -25, .8], [6, 1, -15, -18, 25, -16, 1]],
			raise: [[-1, -1, -20, -36, 20, -37, .85], [0, 2, -23, -24, 24, -25, 1.15]],
			slam: [[-3, -3, -16, -39, 14, -40, .8], [5, 5, -18, -4, 22, -4, .6]],
			cut: [[-6, 2, -20, -22, -15, -12, .8], [6, 2, -14, -20, 26, -6, 1], [3, 0, -14, -22, 25, -31, 1]]
		});
		const y = dip + s.breath;
		// The rose takes root on four jointed, thorn-covered legs.
		if (s.fury) for (const d of [-1, 1]) for (const i of [0, 1]) {
			const x = d * (25 - i * 6), knee = y - 30 + i * 13 + Math.sin(s.t * 5 + i + d) * 3;
			limb(c, p, [lean, y - 17, x, knee, x + d * 4, knee + 10, x + d * 2, -1], true, 3);
			plate(c, p, 'l', [x - d * 4, knee + 3, x + d * 3, knee - 7, x + d * 2, knee + 3]);
		}
		const vine = (x: number, yy: number, near: boolean) => {
			const d = near ? 1 : -1, root = [d * 8, -9], bend = Math.sin(s.t * 3 + d) * 2;
			const path = [root[0], root[1], d * 15 + bend, (root[1] + yy) / 2 + 5, (d * 14 + x) / 2 + d * 3, (yy * 1.6 - 12) / 2.2 + 2, x, yy];
			limb(c, p, path, near, 4);
			for (let i = 0; i + 3 < path.length; i += 2) {
				const mx = (path[i] + path[i + 2]) / 2, my = (path[i + 1] + path[i + 3]) / 2;
				for (const k of [-1, 1]) plate(c, p, 'h', [mx - 1, my, mx + k * 5, my - 3, mx + 1, my + 1]);
			}
			// Each briar ends in a snapping bud.
			const gape = s.tell || s.strike ? 3 : 1;
			plate(c, p, 'f', [x - 3, yy + 2, x + d * 2, yy - 6 - gape, x + d * 8, yy - 2 - gape, x + d * 2, yy]);
			plate(c, p, 'r', [x - 3, yy + 1, x + d * 2, yy + 1, x + d * 8, yy + gape, x + d * 2, yy + 5]);
			line(c, p.p, x - 1, yy - 1, x + d * 5, yy - 3 - gape);
			for (const k of [3, 6]) rect(c, p.w, x + d * k, yy - gape, 1, 2);
		};
		vine(lx, ly, false);
		// Root skirt.
		for (const [x, tone] of [[-15, 's'], [14, 'b'], [-9, 'b'], [10, 'v'], [-3, 'b'], [4, 'v']] as const) {
			plate(c, p, tone, [x * .4 - 4, -12 + y * .5, x * .4 + 4, -12 + y * .5, x + 3, -3, x + (x > 0 ? 4 : -2), 0, x - 3, 0]);
			line(c, p.l, x * .4, -10 + y * .5, x, -2);
		}
		const cx = lean, cy = -21 + y;
		// Three rings of petals, each turned a little from the last.
		for (const [n, r, w, tone, edge, spin] of [[8, 17, 6, 'r', 'f', 0], [7, 14, 6, 'f', 'p', .4], [6, 10.5, 5, 'f', 'p', .1]] as const)
			for (let i = 0; i < n; i++) {
				const a = (i * 2 * Math.PI) / n + spin + Math.sin(s.t * 1.4 + i) * .04, long = r * (.62 + bloom * .38), tx = cx + Math.cos(a) * long, ty = cy + Math.sin(a) * long * .92;
				const nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = cx + Math.cos(a) * long * .62, my = cy + Math.sin(a) * long * .58;
				plate(c, p, tone, [cx, cy, mx + nx, my + ny, tx + nx * .4, ty + ny * .4, tx - nx * .4, ty - ny * .4, mx - nx, my - ny]);
				line(c, p[edge], mx + nx * .8, my + ny * .8, tx + nx * .3, ty + ny * .3);
				line(c, p[edge], tx + nx * .3, ty + ny * .3, tx - nx * .3, ty - ny * .3);
			}
		for (const d of [-1, 1]) for (const k of [0, 1]) plate(c, p, 'l', [cx + d * 2, cy - 10, cx + d * (7 + k * 6), cy - 21 + k * 5 - bloom * 2, cx + d * (5 + k * 3), cy - 9 + k]);
		sprite(c, p, s.rest ? [
			'...ooooooo...', '..osblllhoo..', '.osbvllhhhwo.', 'osbvvllhhhhwo', 'osbvvllhhhhwo', 'osbooolooooho', 'osbvvllhlhhho', '.osbvvllhhho.', '..osborrooo..', '...osbvvvo...', '....ooooo....'
		] : [
			'...ooooooo...', '..osblllhoo..', '.osbvllhhhwo.', 'osboollhhoowo', 'osbooolhoooho', 'osbtaaolotaao', 'osbvvolhlohho', '.oowowowowoo.', '.oorrrtrrroo.', '..owowowowo..', '...ooooooo...'
		], cx - 6, cy - 6);
		if (s.fury) {
			const gape = s.strike ? 5 : 2 + Math.round(Math.sin(s.t * 5));
			oval(c, p.o, cx, cy + 1, 9, 6 + gape);
			oval(c, p.t, cx, cy + 1, 5, 3 + gape);
			oval(c, p.o, cx, cy + 1, 2, gape + 1);
			for (const d of [-1, 1]) for (let i = -2; i <= 2; i++) {
				const x = cx + 3 * i, base = cy + 1 + d * (6 + gape - Math.abs(i));
				poly(c, p.h, [x - 2, base, x + 2, base, x, base - d * 4]);
			}
		}
		if (s.tell || s.strike) for (let i = 0; i < 6; i++) {
			const a = i * 1.05 + s.t * 1.5, r = 8 + ((s.t * 20 + i * 4) % 14);
			rect(c, i % 2 ? p.y : p.a, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2);
		}
		vine(rx, ry, true);
	},

	// The head is a lens, the robe is a night sky, and the lecture never ends.
	magister(c, p, s) {
		const [lean, lift, lx, ly, rx, ry, orbit] = hold(s, {
			idle: [0, 0, -10, -14, 11, -16, 14],
			rest: [2, 4, -10, -5, 11, -5, 9],
			thrust: [[-4, 0, -12, -18, -4, -20, 10], [6, 1, -11, -16, 17, -17, 18]],
			raise: [[-1, -2, -13, -31, 13, -32, 11], [1, 0, -17, -20, 18, -20, 20]],
			slam: [[-2, -3, -9, -33, 9, -34, 10], [4, 3, -10, -7, 15, -7, 17]],
			cut: [[-4, 0, -12, -15, -8, -15, 11], [5, 1, -10, -14, 17, -8, 17], [3, 0, -10, -16, 16, -27, 18]]
		});
		const y = lift + s.breath, wave = (i: number) => Math.round(Math.sin(s.t * 3.6 + i) * 2), drag = s.strike ? -4 : 0;
		const ring = (front: boolean) => {
			for (let i = 0; i < 5; i++) {
				const a = s.t * (s.tell ? 3.4 : 1.3) + i * 1.257, z = Math.sin(a);
				if (z > 0 === front) shard(c, p, lean + Math.cos(a) * orbit, -19 + y + z * 6, front ? 5 : 3, i % 2 ? 'p' : 't');
			}
		};
		ring(false);
		plate(c, p, 'r', [lean - 5, -24 + y, lean + 5, -24 + y, 10, -10, 12 + wave(0) + drag, 0, 7 + drag, -4, 3 + wave(1) + drag, 2, -2 + drag, -4, -7 + wave(2) + drag, 1, -10, -10]);
		poly(c, p.s, [lean - 4, -23 + y, lean + 5, -23 + y, 9, -10, 10 + wave(0) + drag, -2, 7 + drag, -6, 3 + wave(1) + drag, -1, -1, -10]);
		poly(c, p.b, [lean + 1, -22 + y, lean + 5, -22 + y, 8, -10, 9 + wave(0) + drag, -4, 5, -8]);
		line(c, p.v, lean + 4, -21 + y, 8, -9);
		// A slow constellation is stitched into the hem.
		for (const [x, yy] of [[-5, -9], [-2, -14], [2, -7], [5, -11], [-4, -5], [7, -6]]) rect(c, Math.sin(s.t * 3 + x) > 0 ? p.w : p.y, x, yy, 1, 1);
		line(c, p.y, lean, -22 + y, 3, -3);
		const sleeve = (x: number, yy: number, near: boolean) => {
			const d = near ? 1 : -1;
			plate(c, p, near ? 'b' : 'r', [lean + d * 2, -24 + y, lean + d * 7, -21 + y, x + d * 2, yy + 1, x - d * 1, yy + 7, x - d * 3, yy + 2]);
			line(c, near ? p.l : p.f, lean + d * 5, -23 + y, x + d, yy);
			line(c, p.y, x + d * 2, yy + 1, x - d, yy + 6);
			rect(c, p.o, x - 2, yy - 2, 5, 4);
			rect(c, p.h, x - 1, yy - 1, 3, 2);
		};
		sleeve(lx, ly, false);
		plate(c, p, 'f', [lean - 8, -25 + y, lean, -22 + y, lean + 8, -25 + y, lean + 5, -20 + y, lean, -17 + y, lean - 5, -20 + y]);
		line(c, p.p, lean - 7, -25 + y, lean, -22 + y);
		line(c, p.y, lean, -22 + y, lean + 7, -25 + y);
		// A living orrery. The smaller eyes roll independently on their stalks.
		if (s.fury) for (const d of [-1, 1]) for (const i of [0, 1]) {
			const a = s.t * 3 + i * 2 + d, x = lean + d * (13 + i * 8) + Math.cos(a) * 2, eye = y - 42 + i * 12 + Math.sin(a) * 3;
			shaft(c, p, lean, y - 23, x, eye);
			orb(c, p, x, eye, 5, 5, 'gylh');
			oval(c, p.o, x, eye, 4, 3);
			oval(c, p.a, x + Math.sin(a) * 2, eye, 1, 2);
		}
		// Faceted head with the pupil behind the glass.
		const hx = lean, hy = -33 + y;
		plate(c, p, 'v', [hx, hy - 12, hx + 8, hy - 3, hx + 6, hy + 5, hx, hy + 9, hx - 6, hy + 5, hx - 8, hy - 3]);
		poly(c, p.b, [hx, hy - 12, hx - 8, hy - 3, hx - 6, hy + 5, hx, hy + 9, hx - 3, hy - 2]);
		poly(c, p.l, [hx, hy - 12, hx + 8, hy - 3, hx + 2, hy - 2, hx - 3, hy - 2]);
		poly(c, p.h, [hx + 1, hy - 10, hx + 7, hy - 3, hx + 3, hy - 3]);
		poly(c, p.s, [hx - 8, hy - 3, hx - 3, hy - 2, hx - 2, hy + 5, hx - 6, hy + 5]);
		poly(c, p.p, [hx + 2, hy + 4, hx + 6, hy + 4, hx + 1, hy + 8]);
		line(c, p.w, hx, hy - 12, hx - 8, hy - 3);
		const lid = s.rest ? 1 : s.tell || s.strike ? 4 : 2;
		oval(c, p.o, hx + 1, hy, 5, lid);
		oval(c, p.t, hx + 1, hy, 4, lid - 1);
		oval(c, p.a, hx + 2, hy, 2, Math.max(0, lid - 2));
		rect(c, p.w, hx + 2, hy - 1, 2, 1);
		for (const d of [-1, 1]) line(c, p.y, hx + d * 9, hy - 7, hx + d * 11, hy + 4, 1);
		sleeve(rx, ry, true);
		ring(true);
		if (s.tell || s.strike) for (const [x, yy] of [[lx, ly], [rx, ry]]) { star(c, p.t, x, yy - 6, 4); star(c, p.a, x, yy - 6, 2); }
	},

	// What the crown throws on the wall behind it.
	shade(c, p, s) {
		const [lean, dip, hx, hy, angle, fore, ox, oy] = hold(s, {
			idle: [0, 0, 11, -15, .95, 22, -10, -13],
			rest: [4, 6, 13, -10, .42, 20, -9, -6],
			thrust: [[-7, 3, -7, -18, -.08, 26, 7, -18], [8, 3, 10, -15, .02, 28, -12, -16]],
			raise: [[-3, -1, 5, -34, -1.65, 20, -14, -30], [3, 1, 14, -24, -.7, 24, -15, -20]],
			slam: [[-6, -2, -5, -36, -2.5, 24, -13, -28], [8, 7, 16, -12, .55, 24, -8, -14]],
			cut: [[-7, 4, -11, -17, -3.45, 26, 2, -16], [7, 4, 14, -8, .1, 27, -11, -13], [3, -1, 13, -28, -.4, 27, -11, -18]]
		});
		const y = dip + s.breath, drag = s.strike ? -9 : 0;
		// Shadows peel off the mantle and reach back with hooked fingers.
		if (s.fury) for (let i = 0; i < 3; i++) {
			const x = lean - 18 - i * 4 + Math.sin(s.t * 4 + i) * 3, palm = y - 42 + i * 14 + Math.cos(s.t * 5 + i) * 3;
			limb(c, p, [lean, y - 25, x - 3, palm + 9, x, palm], false, 4);
			orb(c, p, x, palm, 3, 3, 'sbv');
			for (let j = -1; j <= 1; j++) limb(c, p, [x + j * 2, palm, x + j * 4, palm - 6, x + j * 4 + 3, palm - 8 + j], true, 1);
		}
		// Smoke pours down where the legs should be.
		for (let i = 0; i < 7; i++) {
			const x = -12 + i * 3.8, curl = Math.sin(s.t * 5 + i * 1.4) * 3;
			plate(c, p, i % 2 ? 'b' : 's', [x * .6 + lean * .4 - 3, -18 + y, x * .6 + lean * .4 + 4, -18 + y, x + 3 + drag * .4, -6, x + curl + drag, 1 - (i % 3) * 2, x - 2 + drag * .6, -6]);
			line(c, p.v, x * .6 + lean * .4, -14 + y, x + curl * .6 + drag * .7, -4);
		}
		for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
			const tip = 15 + i * 2 + (s.tell ? s.wind * 4 : 0), flick = Math.sin(s.t * 4 + i + d) * 2;
			plate(c, p, d < 0 ? 's' : 'b', [lean + d * 4, -26 + y + i * 4, lean + d * tip + drag * .4, -36 + y + i * 9 + flick, lean + d * 8, -20 + y + i * 4]);
			line(c, p.l, lean + d * 6, -26 + y + i * 4, lean + d * (tip - 1) + drag * .4, -35 + y + i * 9 + flick);
		}
		limb(c, p, [lean - 6, -25 + y, (lean - 10 + ox) / 2 - 1, (oy - 20) / 2, ox, oy], false, 3);
		for (const j of [-2, 0, 2]) line(c, p.l, ox, oy, ox - 3 + j, oy + 4);
		sprite(c, p, [
			'..oo.........oo..', '.olho..ooo..olho.', '.obvloosbvooolho.', 'osbbvvbbvvllvlho.', 'osbbbvvbbvlllvlo.', '.osbsobvvlosvlo..', '..osbsotaosvlo...', '..ossotaaaoblo...', '...osbotaosvo....', '...ossbovsbvo....', '....osbvsvbo.....', '....ossbsbvo.....', '.....osbvbo......'
		], Math.round(lean * .8) - 8, -29 + y);
		// Hollow crown over a burning stare.
		if (s.fury) sprite(c, p, [
			'o.............o', 'olo.........olo', '.ovlo.....olvo.', '.osvloooollvso.', '..osbvllhlvso..', '..osoooooooso..', '.osotaaoaatooo.', '.osooooooooovo.', 'osbowowowowovo.', 'osbotttttttovo.', '.osowowowowoho.', '..osoosooovol..', '...obsoosbo....', '....oo..oo.....'
		], lean - 7, y - 42);
		else sprite(c, p, [
			'o.....o......o', 'lo...olo....ol', 'olo..olo...olo', 'oblo.ovo..olvo', '.obvoovoovlvo.', '.osbvvbvvllvo.', '..osbbbvvvlo..', '..ossooooovo..', '..osowaowaoo..', '..osotaotaoo..', '..ossooooobo..', '...osbobobo...', '....obvovo....', '.....o.o......'
		], lean - 6, -42 + y);
		for (let i = 0; i < 3; i++) {
			const rise = s.t ? (s.t * 18 + i * 6) % 17 : i * 4;
			rect(c, i % 2 ? p.t : p.h, lean - 6 + i * 6 + Math.sin(s.t * 3 + i) * 2, -40 + y - rise, 2, 2);
		}
		const ax = Math.cos(angle), ay = Math.sin(angle), tx = hx + ax * fore, ty = hy + ay * fore;
		const at = (u: number, v: number) => [hx + ax * u - ay * v, hy + ay * u + ax * v];
		plate(c, p, 'b', [...at(2, -2), ...at(fore * .4, -3), ...at(fore * .5, -5), ...at(fore * .6, -2), tx, ty, ...at(fore * .75, 3), ...at(fore * .6, 2), ...at(fore * .45, 4), ...at(2, 2)]);
		line(c, p.l, ...(at(3, -1) as [number, number]), tx, ty);
		line(c, p.h, ...(at(3, 1) as [number, number]), ...(at(fore * .7, 1) as [number, number]));
		line(c, p.v, ...(at(1, -5) as [number, number]), ...(at(1, 5) as [number, number]), 2);
		limb(c, p, [lean + 6, -24 + y, (lean + 9 + hx) / 2 + 1, (hy - 18) / 2 + 2, hx, hy], true, 3);
	}
};

const royalMetal: Dye = {
	o: '#261d31', s: '#4a354b', b: '#85574c', g: '#b58a67', h: '#e5bf89', w: '#fff0bc', v: '#484460', i: '#87809a', r: '#813c57', c: '#c86771', a: '#91e9e2', t: '#59a8bc'
};
/** The same metal, spelled in the shared alphabet for limbs and blades. */
const royalDye = dye('261d31 4a354b 85574c b58a67 e5bf89 fff0bc ffffff 59a8bc 91e9e2 a97966 ffe29a 552a43 813c57 c86771');

const crown = [
	'...........w.......', '.....h.....h....h..', '.....hg...gh...gh..', '.....bgh..wh..hg...', '.....bghghghghgb...', '.....owghhhahhgo...', '.....obwhwgtghgo...', '......ogbhhhgbgo...', '......ogivvsiigs...', '......obstaaaaso...', '......ogiissggo....', '.......gihgghbo....', '.......obgibgbo....', '........osbgbo.....'
];
const cuirass = [
	'.........ossssoo.........', '......obghhhgghgbo.......', '....ohwhhghhhhhghhbo.....', '...ghggbbhgwggghwwhbo....', '.oghwhggsghhhhhhbbghgo...', 'oghghhgbshwwghgbghwhgbo..', 'osbgghgssghgatahssghgbo..', '..osgbssbgghataghbssgbo..', '...obgssbgwhgtghhgbso....', '...ovisbghgggghhghso.....',
	'...oiisbghghhhhggbso.....', '...osvssbghgwwhgbso......', '....ovssbgghghgbgso......', '....osssggbhhgbhso.......', '......oshgsbbgghso.......', '......oghghwwhghgo.......', '.....obgghhggghggbo......', '.....osgbggrcgbggso......', '....obghgsrrcrbghgbo.....', '....osbgbsrccrsbgbso.....'
];

// The last crown is a living eclipse. The two lower hands still follow the attack sheet.
function eclipse(c: Ink, p: Dye, s: Stance, x: number, y: number, hx: number, hy: number, ox: number, oy: number, angle: number, fore: number) {
	const cy = y - 27, pulse = Math.sin(s.t * 4), reach = s.strike ? 5 : s.tell ? 3 * s.wind : 0;
	for (const d of [-1, 1]) {
		const palm = x + d * (20 + reach), lift = cy - 11 + pulse * 3 - reach;
		limb(c, p, [x, cy, palm - d * 2, cy + 4, palm, lift], false, 3);
		orb(c, p, palm, lift, 4, 4, 'gyl');
		for (let i = -1; i <= 1; i++) shaft(c, p, palm + i * 2, lift, palm + i * 4, lift - 7 + Math.abs(i) * 2);
		star(c, p.a, palm, lift, 2);
	}
	for (let i = -2; i <= 2; i++) {
		const tip = i * 5 + Math.sin(s.t * 4 + i) * 4;
		plate(c, p, i % 2 ? 'b' : 'f', [x + i * 4 - 4, cy, x + i * 4 + 4, cy, tip + 3, -9, tip, -2 - Math.abs(i) * 2, tip - 3, -8]);
		line(c, p.l, x + i * 4, cy, tip, -8);
	}
	limb(c, p, [x - 7, cy, x - 16, cy + 8, ox, oy], false, 4);
	for (let i = 0; i < 12; i++) {
		const a = i * Math.PI / 6 + s.t * .6, dx = Math.cos(a), dy = Math.sin(a), r = 17 + (i % 2) * 4 + pulse;
		plate(c, p, i % 2 ? 'y' : 'l', [x + dx * 10 - dy * 4, cy + dy * 10 + dx * 4, x + dx * r, cy + dy * r, x + dx * 10 + dy * 4, cy + dy * 10 - dx * 4]);
	}
	for (const [radius, tone] of [[14, 'o'], [13, 'y'], [12, 'w'], [11, 's']] as const) oval(c, p[tone], x, cy, radius, radius);
	const lid = s.rest ? 2 : 5 + pulse;
	oval(c, p.a, x, cy, 9, lid);
	oval(c, p.o, x + 1, cy, 4, lid);
	star(c, p.w, x + 1, cy, 3);
	sprite(c, p, ['o......o......o','oyo...owo...oyo','oyyo.oyhyo.oyyo','.ogyoyyayoyygo.','.ogyyyyyyyyyyo.','..ooooooooooo..'], x - 7, cy - 22 + pulse);
	// The blade breaks into a train of stars, retaining the original reach and angle.
	const dx = Math.cos(angle), dy = Math.sin(angle);
	for (let i = 1; i <= 5; i++) {
		const u = fore * i / 5, px = hx + dx * u, py = hy + dy * u;
		star(c, p.t, px, py, i === 5 ? 6 : 4);
		star(c, p.a, px, py, i === 5 ? 4 : 2);
	}
	limb(c, p, [x + 8, cy + 6, x + 14, cy + 12, hx, hy], true, 4);
	orb(c, p, hx, hy, 4, 4, 'gyhl');
}

function king(c: Ink, metal: Dye, p: Dye, edge: Dye, s: Stance, finalForm: boolean) {
	const [lean, dip, hx, hy, angle, fore, ox, oy] = hold(s, {
		idle: [0, 0, 11, -17, -.28, 21, -11, -15],
		rest: [4, 6, 14, -9, .42, 19, -9, -8],
		thrust: [[-7, 3, -8, -20, -.04, 26, 9, -20], [8, 4, 13, -15, 0, 26, -12, -17]],
		raise: [[-3, -1, 8, -33, -1.5, 22, -13, -27], [3, 1, 16, -26, -.6, 23, -14, -18]],
		slam: [[-6, -2, -3, -37, -2.4, 23, 5, -36], [8, 8, 16, -13, .6, 21, 10, -14]],
		cut: [[-6, 3, -11, -17, -3.45, 24, 3, -17], [7, 4, 14, -9, .1, 24, -11, -14], [3, 0, 13, -28, -.35, 24, -11, -18]]
	});
	const y = dip + s.breath, wave = Math.round(Math.sin(s.t * 4) * 2);
	if (finalForm) return eclipse(c, p, s, lean, y, hx, hy, ox, oy, angle, fore);
	// The gilded mantle unfolds into two tiers of articulated solar wings.
	if (s.fury) for (const d of [-1, 1]) {
		const elbow = lean + d * (16 + wave), lift = y - 39 - wave - (s.tell ? 4 * s.wind : 0);
		for (let i = 4; i >= 0; i--) {
			const x = elbow + d * (15 - i * 2), tip = lift - 10 + i * 9;
			plate(c, p, i % 2 ? 'g' : 'y', [lean, y - 23, elbow, lift + i * 4, x, tip, x - d * 4, tip + 8, lean, y - 15]);
			line(c, p.h, elbow, lift + i * 4, x - d * 2, tip + 3);
		}
		orb(c, p, elbow, lift, 4, 4, 'gyta');
	}
	const train = s.strike && s.act !== 'raise' ? -27 : s.tell ? -18 : -20;
	// The mantle is anchored under the pauldrons; its train trails the lunge.
	plate(c, p, 'r', [lean - 6, -31 + y, lean - 13, -24 + y, train, -4, train - 2 + wave, 0, -13, -2, -10, 0, -4, -3, 5, -3, lean + 8, -24 + y]);
	poly(c, p.f, [lean - 8, -28 + y, lean - 13, -21 + y, train + 1, -5 + wave, -13, -7, -8, -3, lean + 1, -15 + y]);
	line(c, p.p, lean - 11, -24 + y, train + 2, -6 + wave);
	line(c, p.p, lean - 7, -23 + y, -12, -6);
	for (let i = 0; i < 4; i++) rect(c, p.y, train + 2 + i * 5, -2 - (i % 2), 2, 1);
	// Off hand: steadies the hilt, or opens for the stars.
	limb(c, p, [lean - 9, -25 + y, (lean - 12 + ox) / 2 - 1, (oy - 21) / 2 + 1, ox, oy], false, 4);
	const wide = s.strike && s.act !== 'raise' ? 6 : s.tell || s.rest ? 2 : 0;
	for (const [root, foot, near] of [[-4, -6 - wide * 1.5, false], [4, 5 + wide, true]] as const) {
		limb(c, p, [root, -12 + y, (root + foot) / 2 + 3, -7 + y * .5, foot, -3], near, 5);
		sprite(c, metal, near ? ['.oghwgo.', 'oghwwhgo', 'osggggho', 'obhhhghg'] : ['.osgbso.', 'osbggbso', 'ossbgbbo', 'osbbgbbb'], Math.round(foot) - 3, -4);
	}
	sprite(c, metal, cuirass, Math.round(lean * .8) - 13, -29 + y);
	const flame = s.tell || s.strike || s.fury;
	if (flame) for (let i = 0; i < 5; i++) {
		const lick = Math.sin(s.t * 11 + i * 2) * 1.5;
		poly(c, p.t, [lean - 3 + i * 2.6, -37 + y, lean - 3 + i * 2.6 + lick, -44 + y - (i % 2) * 3, lean + i * 2.6, -37 + y]);
	}
	if (s.fury) sprite(c, p, [
		'o.......o.......o', 'oyo....owo....oyo', 'oyho..oyhyo..ohyo', '.ogyooyyayyooygo.', '.ogyyyyyyyyyyyyo.', '..obghhhwhhhgbo..', '...ogooooooogo...', '...ohotaaaatoho..', '...ohgooooogho...', '...obhygygyhbo...', '....obygygybo....', '.....oygygyo.....', '......oygyo......', '.......oyo.......'
	], lean - 8, y - 42);
	else sprite(c, metal, crown, lean - 9, -41 + y);
	const ax = Math.cos(angle), ay = Math.sin(angle), tx = hx + ax * fore, ty = hy + ay * fore;
	const at = (u: number, v: number) => [hx + ax * u - ay * v, hy + ay * u + ax * v] as [number, number];
	plate(c, edge, 'b', [...at(1, -3), ...at(fore * .8, -2), tx, ty, ...at(fore * .75, 3), ...at(1, 3)]);
	poly(c, edge.l, [...at(1, -3), ...at(fore * .8, -2), tx, ty, ...at(1, 0)]);
	line(c, edge.w, ...at(2, -2), tx, ty);
	line(c, flame ? p.a : p.y, ...at(4, 1), ...at(fore * .65, 1));
	line(c, p.o, ...at(0, -6), ...at(0, 6), 4);
	line(c, p.y, ...at(0, -5), ...at(0, 5), 2);
	orb(c, p, ...at(-5, 0), 2, 2, 'ta');
	limb(c, p, [lean + 7, -24 + y, (lean + 11 + hx) / 2 + 1, (hy - 19) / 2 + 3, hx, hy], true, 4);
	sprite(c, metal, ['..osggso..', '.oghwwhgo.', 'oghwhhwhgo', 'osghgghgbo', '.osbbbbso.'], lean + 3, -28 + y);
	sprite(c, metal, ['.ohggbo', 'ogwhhgo', 'osghbso', '.oibso.'], Math.round(hx) - 3, Math.round(hy) - 2);
	if (s.tell && s.act === 'raise') {
		star(c, p.t, tx, ty, 3 + 3 * s.wind);
		star(c, p.a, tx, ty, 1 + 2 * s.wind);
	}
}

const wardrobe: Record<Exclude<BossId, 'king'>, string> = {
	marshal: '11142e 24305f 3b4f93 5f7ec4 97b6ee d6e7ff ffffff c7472a ffb35c 8d5a2b f5c463 7d1c2e d63c35 ff9354',
	vesper: '160f2e 33285c 574a8e 8474bd b7a6e6 e2d9ff ffffff 3a8fb8 a9f4ff 7a5a3c e6bd78 2a2050 4f4493 8e83dc',
	kiln: '1f1118 4a2128 7a332f ad5040 d97f5a f5b98a ffe9c9 f0601e ffe06a 3a3644 a5a0b4 26222f 4a4658 6f6a82',
	orchid: '121c1f 1f4236 2f6a4c 559a5c 93cc74 d6f2a4 fbffe6 c23f7d ffd0e2 8a6a2e ffe08a 5c1c58 b23a92 ff8fd0',
	castellan: '151531 30345f 535b8f 8088b8 b3bbdf dfe6fa ffffff 4a8fd0 c9f4ff 5e4a86 c6a8ff 2d2152 5b429a 9a7fe0',
	halberd: '17151f 35343f 565763 82858f b3b5b6 e0ddd0 fffdf0 c8502a ffc576 6b4426 d99a4e 4a1f26 9c3630 e8743f',
	choir: '16102a 5b5560 8c8478 b9ae94 ddd3b4 f4eed6 ffffff 1f9e97 b4fff2 6b5a74 d8c58a 241848 47307e 7a58b8',
	piston: '201419 4a2c25 7d4a2c b5722f e3a544 ffdc86 fff8d0 e0561f ffe08a 3b3a46 a09fae 2a2630 4e4854 78707e',
	thorn: '17181c 2a4028 476b31 6f9a3e a6ca5c e0f09a fdffe0 d0417a ffc2d8 7a5a2e e8c46a 6b1638 c52f5f ff8fae',
	magister: '10142f 1f3a6b 2f62a0 4c94cf 86c8f0 c9f0ff ffffff 3bb6d8 d8ffff 7a5a86 f0cf8a 2b1f5a 5a3fa0 9f7be0',
	shade: '2f1a5c 140d26 2a1b4c 4c2f80 8353c4 c893f5 f6e6ff 8a2be2 f0b0ff 4a2a5e a86fd0 120b22 241539 4a2a78'
};
/** Below half health the glow turns blood red and stays that way. */
const enraged = (p: Dye): Dye => ({ ...p, t: '#d4234a', a: '#ffc0a8' });
const suit = (calm: Dye) => ({ calm, fury: enraged(calm), hot: heated(calm), hurt: bleached(calm) });
const suits = Object.fromEntries(Object.entries(wardrobe).map(([id, tones]) => [id, suit(dye(tones))])) as Record<Exclude<BossId, 'king'>, ReturnType<typeof suit>>;
const eclipseDye = suit(dye('170f34 221547 493585 7655ba 99aaff d0f5ff ffffff 3886dc 8cf7ff bc6036 ffc85c 301464 532e9c a382ff'));
const regal = { metal: suit(royalMetal), dye: suit(royalDye), edge: suit(dye('261d31 35324e 56537c 8d8ab0 b4b2da e6e5ff ffffff 59a8bc 91e9e2 a97966 ffe29a 552a43 813c57 c86771')) };
/** Height above the feet where the warning floats. */
const brow: Record<BossId, number> = { marshal: -52, vesper: -56, kiln: -58, orchid: -62, castellan: -54, king: -62, halberd: -56, choir: -50, piston: -60, thorn: -60, magister: -60, shade: -60 };

export function bossArt(c: Ink, b: Boss, time: number) {
	const tell = b.phase === 'tell', strike = b.phase === 'strike';
	const span = tell ? (b.ultimate ? 1.16 : b.furious ? .78 : 1.05)
		: strike ? b.ultimate?.duration ?? ATTACKS[b.pattern].strike : b.staggered ? 1.65 : b.furious ? .95 : 1.28;
	const past = Math.max(0, span - b.clock);
	const pose: Stance = {
		t: time,
		act: b.ultimate ? 'raise' : acts[b.pattern],
		tell,
		strike,
		rest: b.phase === 'recover',
		// A leap holds its wind-up in the air and swings on the way down.
		since: strike && !b.ultimate && b.pattern === 'leap' ? past - .58 : past,
		left: b.clock,
		wind: tell ? (time ? clamp((past + .02) / .32) : 1) : 1,
		air: Math.max(0, b.floor - b.y - b.h),
		breath: time ? Math.round(Math.sin(time * (b.phase === 'recover' ? 7 : 3)) * .6) : 0,
		fury: b.furious
	};
	const mood = b.flash > 0 ? 'hurt' : tell || strike ? 'hot' : b.furious ? 'fury' : 'calm';
	c.save();
	c.translate(Math.round(b.x + b.w / 2), Math.round(b.y + b.h));
	const embers = (front: boolean) => {
		for (let n = 0; n < 8; n++) {
			const angle = time * 1.8 + (n * Math.PI) / 4, z = Math.sin(angle);
			if (z > 0 !== front) continue;
			const x = Math.cos(angle) * (b.w / 2 + 13), y = -b.h / 2 + z * 7 - (n % 2) * 8;
			star(c, '#e44262', x, y, 2);
			rect(c, '#fff1ab', x, y, 1, 1);
		}
	};
	if (b.furious) embers(false);
	c.save();
	c.scale(b.face, 1);
	if (b.id === 'king') {
		const eclipse = finalForm(b);
		king(c, regal.metal[mood], eclipse ? eclipseDye[mood] : regal.dye[mood], regal.edge[mood], pose, eclipse);
	}
	else painters[b.id](c, suits[b.id][mood], pose);
	c.restore();
	if (b.furious) embers(true);
	if (tell) {
		const y = brow[b.id] - Math.round(3 * (1 - pose.wind));
		sprite(c, { o: '#2b1420', y: '#ffb13d', a: '#fff2ac', t: '#ff5f35' }, ['..ooooo..', '.oyaaayo.', '.oyaaayo.', '.oyaaayo.', '.otyayto.', '..otyto..', '..otyto..', '..ooooo..', '..oyayo..', '..otyto..', '..ooooo..'], -4, y - 8);
		for (const d of [-1, 1]) star(c, '#ffb13d', d * 9, y - 3, 1 + Math.round(pose.wind));
	}
	c.restore();
}
