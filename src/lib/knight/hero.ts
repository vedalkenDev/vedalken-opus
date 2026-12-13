import { line, poly, rect, sprite, type Ink } from './art.ts';
import { stroke, type Knight } from './physics.ts';

const steel = {
	o: '#100d29', s: '#302455', b: '#514882', v: '#887db8', l: '#bfbfee',
	h: '#e2ebff', w: '#fffefa', t: '#11baeb', a: '#72ffff', y: '#ffce67',
	g: '#ca6938', r: '#ae204c', f: '#ff4955', p: '#ff9662'
};
const helm = [
	'oo..............',
	'ohho..ooooo.....',
	'.owlhohwwwho....',
	'..olhhwhhhhlho..',
	'oo.oblhhllhhwho.',
	'.ohvlbvbyyyggyo.',
	'..obvbgoooooooo.',
	'...osbgoaawwao..',
	'....osbogtoooho.',
	'.....oblvbhhlo..',
	'......osvolvo...',
	'.......oooho....'
];
const chest = [
	'...offfpffro.',
	'.oorrfffrroo.',
	'osbhlbbgylho.',
	'osvlvlgayhvo.',
	'.osbbvgylbo..',
	'..osbbvllo...',
	'..oogyggyo...',
	'.orffosbbo...',
	'orrsosvbvo...'
];
const shoulder = [
	'..oooo..',
	'.ohwwho.',
	'ohlhhvlo',
	'olvlvbbo',
	'ogyyyggo',
	'.osbbso.',
	'..oooo..'
];

// Knee and heel offsets from the planted foot line. The second leg runs half a cycle behind.
type Leg = [number, number, number, number];
const strides: Leg[] = [
	[5, -6, 7, -2], [3, -5, 3, -2], [0, -6, -2, -2], [-3, -6, -7, -2],
	[-4, -7, -10, -4], [-2, -7, -9, -7], [2, -8, -5, -8], [5, -10, 0, -6],
	[7, -10, 5, -5], [7, -8, 9, -3]
];
function leg(c: Ink, hip: number, [x, y, foot, heel]: Leg, near: boolean) {
	line(c, steel.o, -2, hip - 2, x - 2, y - 2, 5);
	line(c, steel.o, x - 2, y - 2, foot - 2, heel - 2, 5);
	line(c, near ? steel.b : steel.s, -1, hip - 1, x - 1, y - 1, 3);
	line(c, near ? steel.v : steel.b, x - 1, y - 1, foot - 1, heel - 1, 3);
	rect(c, near ? steel.h : steel.v, x, y - 1, 2, 2);
	rect(c, steel.o, foot - 2, heel - 1, 7, 3);
	rect(c, near ? steel.l : steel.b, foot - 1, heel - 1, 5, 2);
	rect(c, near ? steel.w : steel.v, foot + 2, heel - 1, 2, 1);
}

function mantle(c: Ink, x: number, y: number, time: number, wind: number, fall: number) {
	const dx = 2 + wind * 1.6;
	const dy = (1 - wind) * 2.1 - fall;
	for (let i = 7; i > 0; i--) {
		const at = (j: number) => Math.round(y + dy * j + Math.sin(time * 13 - j * .86) * (j * .35) - 1);
		const a = x - i * dx, b = a + dx, ya = at(i), yb = at(i - 1);
		const width = 9 - i;
		poly(c, '#70194c', [a, ya, b, yb, b, yb + width + 3, a, ya + width]);
		poly(c, i > 4 ? '#d52650' : steel.f, [a, ya, b, yb, b, yb + width, a, ya + width - 1]);
		line(c, i > 4 ? steel.f : steel.p, a, ya, b, yb);
		if (i < 7) line(c, steel.r, a, ya + width + 2, b, yb + width + 1, 2);
	}
}

function blade(c: Ink, x: number, y: number, angle: number, length: number, gold: boolean) {
	const dx = Math.cos(angle), dy = Math.sin(angle);
	const point = (d: number, w = 0) => [x + dx * d - dy * w, y + dy * d + dx * w];
	poly(c, steel.o, [...point(2, -3), ...point(length - 4, -2), ...point(length + 1), ...point(length - 4, 2), ...point(2, 3)]);
	poly(c, gold ? steel.y : '#23e0ff', [...point(2, -2), ...point(length - 4, -1.5), ...point(length), ...point(length - 4, 1.5), ...point(2, 2)]);
	poly(c, steel.w, [...point(3, -2), ...point(length), ...point(3, .5)]);
	line(c, steel.g, x - 4 * dx, y - 4 * dy, x + 3 * dx, y + 3 * dy, 2);
	line(c, steel.y, x + 2 * dx - 3 * dy, y + 2 * dy + 3 * dx, x + 2 * dx + 3 * dy, y + 2 * dy - 3 * dx, 2);
	rect(c, steel.o, x - 2, y - 2, 5, 5);
	rect(c, steel.l, x - 1, y - 1, 3, 3);
	rect(c, steel.w, x - 1, y - 1, 3, 1);
}

function sweep(c: Ink, x: number, y: number, start: number, end: number, radius: number, heavy: boolean) {
	function ribbon(outer: number, width: number, color: string) {
		const path: number[] = [];
		for (let i = 0; i <= 32; i++) {
			const u = 1 - Math.abs(16 - i) / 16;
			const r = outer - (i > 16 ? Math.sin(u * 2.5) * width : 0);
			const a = start + (end - start) * u;
			path.push(x + r * Math.cos(a), y + r * Math.sin(a) * .75);
		}
		poly(c, color, path);
	}
	ribbon(radius + 2, heavy ? 16 : 12, heavy ? '#ff56397a' : '#2088e676');
	ribbon(radius, heavy ? 10 : 7, heavy ? '#ffb13a' : '#37e5f7');
	ribbon(radius, 3, '#faffef');
	ribbon(radius + 4, 1, heavy ? steel.y : steel.a);
}

export type Motion = { stride: number; landing: number; recoil: number; shot: number };

export function knightArt(c: Ink, k: Knight, time: number, motion: Motion, immune: boolean, reduced: boolean) {
	c.save();
	c.translate(Math.round(k.x + k.w / 2), Math.round(k.y + k.h));
	c.scale(k.face, 1);
	const dash = k.dash > 0, run = k.ground && Math.abs(k.vx) > 12;
	const a = k.attack;
	const i = Math.floor(motion.stride / 3) % strides.length;
	let front: Leg = [4, -6, 4, -2], back: Leg = [-3, -6, -5, -2];
	let lean = 0, dip = reduced ? 0 : Math.round(Math.sin(time * 3) * .7);
	let fist = 5, lift = 7;
	let hx = 6, hy = -10, angle = -.91, length = 20;
	if (dash) {
		front = [6, -6, 4, -2];
		back = [-6, -5, -12, -3];
		fist = 10; lift = 6;
		lean = 7;
		dip = 5;
		hx = -5; hy = -7; angle = -2.96;
	} else if (!k.ground) {
		const rising = k.vy < -45, falling = k.vy > 55;
		if (rising) {
			front = [7, -12, 4, -7]; back = [-4, -6, -8, -3];
			lean = 3; dip = -1; fist = 7; lift = 1;
			hx = -6; hy = -9; angle = 2.79;
		} else if (!falling) {
			front = [7, -10, 8, -6]; back = [-3, -8, -9, -10];
			lean = 1; dip = 1; fist = 9; lift = 5;
			hx = -7; hy = -11; angle = -3.02;
		} else if (k.wall && k.gear.grip && k.wall === k.face) {
			front = [1, -11, 4, -7]; back = [-4, -6, 4, -2];
			lean = -2; dip = 1; fist = 6; lift = -3;
			hx = -6; hy = -9; angle = -2.34;
		} else {
			front = [6, -7, 7, -2]; back = [-3, -7, -8, -5];
			lean = -1; dip = -1; fist = 9; lift = 2;
			hx = -7; hy = -13; angle = -2.55;
		}
	} else if (run) {
		front = strides[i];
		back = strides[(i + 5) % strides.length];
		lean = [4, 5, 5, 4, 3][i % 5];
		dip = [1, 2, 2, 1, 0][i % 5];
		const swing = Math.round((front[0] - back[0]) / 3);
		fist = 5 + swing; lift = 6 - swing;
		hx = -4 - swing; hy = -11 + dip - Math.abs(swing); angle = -3.08 + swing * .09;
	}
	if (motion.landing && !dash && k.ground) {
		const sink = Math.ceil(motion.landing / 2);
		dip += sink; lean += sink; hy += sink;
		if (!run) {
			front = [5 + sink, -5, 5, -2]; back = [-4, -5, -7, -2];
			angle += sink * .18;
		}
	}
	const heavy = a?.combo === 2;
	if (a) {
		const move = stroke(a);
		const u = Math.min(1, Math.max(0, (a.t - move.start) / (move.end - move.start)));
		const elapsed = Math.min(1, Math.max(0, (a.t - move.end) / Math.max(.001, move.duration - move.end)));
		const recovery = elapsed * elapsed * (3 - 2 * elapsed);
		const runningLean = lean, runningDip = dip, readyAngle = angle;
		const readyX = hx, readyY = hy;
		const force = Math.sin(Math.PI * u);
		const thrust = Math.round(force * (heavy ? 6 : 4) + 2 - recovery * 2);
		lean = a.t < move.start ? -Math.round(2 * a.t / move.start) : thrust;
		dip = heavy ? 3 : 1;
		hx = 5 + thrust;
		hy = -11;
		length = move.reach - 6 + k.gear.reach;
		if (k.ground && !run) {
			front = [6, -6, 6, -2];
			back = [-3, -5, -8, -2];
		}
		if (a.kind === 'plunge') {
			hx = 3; hy = -6; angle = Math.PI / 2; length = 20;
			front = [5, -9, 6, -5]; back = [-5, -8, -8, -5];
			if (u > 0) poly(c, '#50eaff9c', [-6, -15, 3, 14, 10, -16, 4, -7, 1, -7]);
		} else {
			const up = a.kind === 'up', reverse = a.combo === 1;
			const from = up ? -.24 : reverse ? .65 : heavy ? -2.1 : -1.5;
			const to = up ? -2.73 : reverse ? -1.6 : .52;
			if (up) { hx = 3; hy = -18; length = 25 + k.gear.reach; lean = -1; }
			const progress = 1 - (1 - u) ** 2;
			angle = from + (to - from) * progress;
			if (u > 0 && recovery < .5) {
				sweep(c, up ? 1 : 4, hy, from + (to - from) * recovery * 2, angle, up ? length + 8 : length + 4, heavy);
			}
			// Return by the short arc, even when the running pose trails behind the shoulder.
			angle += Math.atan2(Math.sin(readyAngle - angle), Math.cos(readyAngle - angle)) * recovery;
			if (!up && angle > 0) hy -= 3;
		}
		if (recovery && a.kind !== 'plunge') {
			const settle = (from: number, to: number) => Math.round(from + (to - from) * recovery);
			lean = settle(lean, runningLean); dip = settle(dip, runningDip);
			hx = settle(hx, readyX); hy = settle(hy, readyY);
			length = settle(length, 20);
		}
	}
	if (motion.recoil && !dash && !a) {
		lean = -4; dip = 2; angle = -.38;
	}
	const neck = -18 + dip;
	mantle(c, lean - 3, neck, time, dash ? 1.7 : run || a ? 1 : k.ground ? 0 : .5, !k.ground ? Math.max(-1, Math.min(2.4, k.vy / 105)) : 0);
	if (!k.laden && !motion.shot && k.charge <= .2) {
		const x = lean + fist, y = neck + lift;
		line(c, steel.o, lean + 1, neck + 3, x - 2, y, 4);
		line(c, steel.b, lean + 2, neck + 4, x - 1, y + 1, 2);
		rect(c, steel.v, x - 1, y, 3, 2);
		rect(c, steel.y, x, y, 2, 1);
	}
	leg(c, -9 + dip, back, false);
	leg(c, -9 + dip, front, true);
	if (!k.laden && hx < 0) blade(c, hx, hy, angle, length, false);
	if (motion.shot || k.charge > .2) {
		rect(c, steel.s, lean + 2, neck + 4, 10, 5);
		rect(c, steel.h, lean + 3, neck + 4, 9, 2);
		rect(c, steel.a, lean + 11, neck + 5, 3, 3);
	}
	sprite(c, steel, chest, Math.round(lean / 2) - 6, neck);
	sprite(c, steel, helm, lean - 8, neck - 10);
	sprite(c, steel, ['.rffffppfr.', 'offrrfffro.', '.orrroooo..'], lean - 7, neck);
	if (!k.laden) {
		const sx = lean - 3;
		line(c, steel.o, sx - 2, neck + 2, hx - 2, hy - 2, 5);
		line(c, steel.b, sx - 1, neck + 3, hx - 1, hy - 1, 3);
		sprite(c, steel, shoulder, sx - 4, neck + 1);
		if (hx >= 0) blade(c, hx, hy, angle, length, heavy);
	}
	if (immune) {
		rect(c, steel.y, lean - 9, neck - 3, 1, 4);
		rect(c, steel.y, lean + 8, neck - 7, 1, 3);
	}
	c.restore();
}
