import { line, oval, poly, rect, star, type Ink } from './art.ts';
import { gunArt, modColors } from './gun-art.ts';
import type { Rect } from './physics.ts';
import type { Bolt, Shape, Status } from './world.ts';

/** Deep glow, body, highlight and core. The knight's fire is always cold and the enemy's always warm. */
type Heat = [deep: string, body: string, light: string, core: string];
const cold: Heat = ['#1b4fae', '#22c5ee', '#8ff6ff', '#ffffff'];
const charged: Heat = ['#1b4fae', '#22c5ee', '#ffe08a', '#ffffff'];
const warm: Heat = ['#a3283f', '#ff6b4a', '#ffc46b', '#fff6d8'];
const heats: Partial<Record<Shape, Heat>> = {
	seed: ['#8c2f4a', '#ff7d5e', '#d8f27c', '#fbffe0'],
	spore: ['#8a2f6b', '#ff6f9c', '#ffc1c9', '#fff4ea'],
	star: ['#9a2a5c', '#ff5f7c', '#ffc07d', '#fff8e2'],
	wave: ['#a3283f', '#ff7a3c', '#ffd56b', '#fffbe6']
};
/** How far each shape drags its light, in seconds of flight. */
const wakes: Partial<Record<Shape, number>> = { bolt: .1, arc: .12, blade: .1, ember: .16, star: .13, seed: .1, bone: .07, spore: .08 };

export function boltArt(c: Ink, b: Bolt, reduced: boolean) {
	const colors = b.gun && gunArt[b.gun].colors;
	const [deep, body, light, core] = colors ? [colors[0], colors[1], b.shape === 'arc' ? charged[2] : colors[2], cold[3]] : b.owner === 'knight' ? (b.shape === 'arc' ? charged : cold) : heats[b.shape] ?? warm;
	// Remaining life is the only clock a shot needs, and reduced motion simply stops it.
	const t = reduced ? 0 : b.life, speed = Math.hypot(b.vx, b.vy);
	const ux = speed ? b.vx / speed : 1, uy = speed ? b.vy / speed : 0, half = b.h / 2;
	c.save();
	c.translate(Math.round(b.x + b.w / 2), Math.round(b.y + half));
	/** Points along the flight path: forward, then to its right. */
	const along = (...points: number[]) => points.map((_, i) => (i % 2 ? uy * points[i - 1] + ux * points[i] : ux * points[i] - uy * points[i + 1]));
	const wake = reduced ? 0 : Math.min(26, speed * (wakes[b.shape] ?? 0));
	if (wake > 3) {
		const sway = Math.sin(t * 34) * 1.2;
		poly(c, deep, along(0, -half, -wake * .5, -half * .5 + sway, -wake, sway, -wake * .5, half * .5 + sway, 0, half));
		poly(c, body, along(0, -half * .6, -wake * .7, sway * .5, 0, half * .6));
		poly(c, light, along(0, -1, -wake * .4, 0, 0, 1));
		for (let i = 0; i < 3; i++) {
			const back = wake * (.45 + ((t * 3 + i * .37) % 1) * .8), off = Math.sin(i * 2.4 + t * 9) * half;
			const [x, y] = along(-back, off);
			rect(c, i ? body : light, x, y, 1, 1);
		}
	}
	if (b.mods) {
		for (const [i, mod] of b.mods.entries()) {
			const [x, y] = along(-5 - i * 4, (i ? 1 : -1) * (2 + Math.sin(t * 22)));
			rect(c, modColors[mod], x, y, 2, 2);
		}
	}
	const turn = t * 11;
	const radius = b.shape === 'arc' ? 7 : 4;
	if (b.gun === 'disc') {
		oval(c, deep, 0, 0, radius, radius);
		oval(c, body, 0, 0, radius - 1, radius - 1);
		oval(c, deep, 0, 0, radius - 2, radius - 2);
		for (let i = 0; i < 3; i++) {
			const a = turn * 2 + i * Math.PI * 2 / 3;
			line(c, light, Math.cos(a) * radius, Math.sin(a) * radius, Math.cos(a + .72) * (radius + 1), Math.sin(a + .72) * (radius + 1));
		}
		star(c, core, 0, 0, 2);
	} else if (b.gun === 'wisp') {
		oval(c, deep, 0, 0, radius, radius);
		star(c, body, 0, 0, radius + 2);
		star(c, light, 0, 0, radius);
		star(c, core, 0, 0, radius - 2);
	} else if (b.gun === 'rail') {
		poly(c, body, along(9,0, -4,-radius*.7, -22,0, -4,radius*.7));
		poly(c, core, along(8,0, -3,-1, -19,0, -3,1));
		for (const d of [-1,1]) poly(c, light, along(0,0, -6,d*radius, -4,0));
	} else if (b.gun === 'scatter') {
		poly(c, body, along(radius,0, -1,-radius, -radius*1.5,0, -1,radius));
		poly(c, light, along(radius,0, 0,-2, -3,0, 0,2));
		rect(c, core, 0, -1, 2, 2);
	} else switch (b.shape) {
		case 'bolt':
			poly(c, deep, along(8, 0, 2, -3, -5, -2, -5, 2, 2, 3));
			poly(c, body, along(7, 0, 1, -2, -4, -1, -4, 1, 1, 2));
			poly(c, core, along(6, 0, 0, -1, -2, 0, 0, 1));
			break;
		case 'arc':
			poly(c, deep, along(8, 0, 5, -7, -3, -10, 1, -4, 1, 4, -3, 10, 5, 7));
			poly(c, body, along(7, 0, 4, -6, -1, -8, 3, -3, 3, 3, -1, 8, 4, 6));
			poly(c, core, along(7, 0, 4, -4, 5, 0, 4, 4));
			star(c, light, 0, 0, 3);
			break;
		case 'blade':
			poly(c, deep, along(7, 0, 3, -6, -5, -8, 0, -3, 0, 3, -5, 8, 3, 6));
			poly(c, light, along(6, 0, 2, -5, -3, -6, 2, 0, -3, 6, 2, 5));
			poly(c, core, along(6, 0, 3, -3, 4, 0, 3, 3));
			break;
		case 'wave': {
			// A breaking crest that hugs the floor and throws grit off its lip.
			const d = Math.sign(b.vx) || 1, lip = Math.sin(t * 22);
			poly(c, deep, [-d * 14, 4, -d * 6, 0, -d * 2, -7, d * 5, -8 - lip, d * 3, -4, d * 8, 4]);
			poly(c, body, [-d * 9, 4, -d * 3, 0, 0, -5, d * 4, -6 - lip, d * 2, -2, d * 6, 4]);
			poly(c, light, [-d * 3, 4, d, -3, d * 3, -5, d * 2, 0, d * 5, 4]);
			rect(c, core, d * 2 - 1, -5 - lip, 2, 2);
			for (let i = 0; i < 3; i++) rect(c, i ? body : light, -d * (5 + i * 4), 1 - Math.abs(Math.sin(t * 15 + i * 2)) * 7, 2, 1);
			break;
		}
		case 'ember':
			oval(c, deep, 0, 0, 4, 4);
			oval(c, body, 0, 0, 3, 3);
			poly(c, light, along(3, 0, 0, -2, -4, Math.sin(t * 30), 0, 2));
			rect(c, core, -1, -1, 2, 2);
			break;
		case 'star': {
			const spokes = (r: number, color: string) => {
				for (let i = 0; i < 4; i++) {
					const a = turn * .5 + (i * Math.PI) / 2, x = Math.cos(a), y = Math.sin(a);
					poly(c, color, [x * r, y * r, -y * r * .34, x * r * .34, -x * r * .2, -y * r * .2, y * r * .34, -x * r * .34]);
				}
			};
			spokes(7, deep);
			spokes(5.5, body);
			spokes(3.5, light);
			rect(c, core, -1, -1, 2, 2);
			break;
		}
		case 'seed':
			poly(c, '#3a1230', along(6, 0, 1, -4, -5, -2, -5, 2, 1, 4));
			poly(c, body, along(5, 0, 1, -3, -4, -1, -4, 1, 1, 3));
			poly(c, light, along(4, 0, 0, -2, -3, 0));
			line(c, '#a7d65c', ...(along(-4, 0, -7, Math.sin(turn) * 3) as [number, number, number, number]));
			break;
		case 'bone': {
			const x = Math.cos(turn) * 5, y = Math.sin(turn) * 5;
			for (const [color, size] of [['#8f2338', 4], ['#fff0d2', 2]] as const) {
				line(c, color, -x - size / 2, -y - size / 2, x - size / 2, y - size / 2, size);
				for (const d of [-1, 1]) for (const n of [-1, 1])
					rect(c, color, d * x + n * y * .35 - size / 2, d * y - n * x * .35 - size / 2, size, size);
			}
			line(c, '#d9a68c', -x * .7, -y * .7 + 1, x * .7, y * .7 + 1);
			break;
		}
		case 'bomb': {
			const beat = Math.sin(t * 26) > 0;
			oval(c, deep, 0, 1, 6, 6);
			oval(c, '#1a1030', 0, 1, 5, 5);
			oval(c, '#4b3a6b', -1, 0, 3, 3);
			rect(c, '#c9bdf0', -3, -2, 2, 2);
			rect(c, body, -4, 2, 9, 1);
			rect(c, '#8f7a4a', -1, -6, 3, 2);
			star(c, beat ? light : body, 2, -8, beat ? 3 : 2);
			rect(c, core, 2, -8, 1, 1);
			break;
		}
		case 'spore': {
			const puff = Math.round(Math.sin(t * 16) * .8);
			for (let i = 0; i < 5; i++) {
				const a = i * 1.257 + t * 3;
				oval(c, deep, Math.cos(a) * 3, Math.sin(a) * 3, 2, 2);
			}
			oval(c, body, 0, 0, 3 + puff, 3 + puff);
			oval(c, light, -1, -1, 1, 1);
			rect(c, core, -1, -2, 1, 1);
			break;
		}
		case 'mine': {
			// The fuse quickens as it runs out.
			const lit = reduced || Math.sin((2.4 - b.life) ** 2 * 14) > 0;
			for (let i = 0; i < 8; i++) {
				const a = (i * Math.PI) / 4 + t * .8;
				line(c, i % 2 ? '#b9a5da' : light, Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * 8, Math.sin(a) * 8);
			}
			oval(c, '#160d2b', 0, 0, 6, 6);
			oval(c, '#57406f', 0, 0, 5, 5);
			oval(c, '#8c6f9f', -1, -2, 3, 2);
			oval(c, lit ? body : deep, 0, 0, 2, 2);
			if (lit) rect(c, core, 0, -1, 1, 1);
		}
	}
	c.restore();
}

/** Where a cut or shot lands: a slash of light through the target, then a ring thrown outward. */
export type Impact = { x: number; y: number; life: number; face: number; heavy: boolean };
export const IMPACT = 9;
export function impactArt(c: Ink, { x, y, face, life, heavy }: Impact) {
	const age = IMPACT - life, size = heavy ? 1.5 : 1, [deep, body, light] = heavy ? ['#c4452d', '#ffb13d', '#ffe38f'] : ['#2358c4', '#4fe0ff', '#b9fbff'];
	if (age < 5) {
		const long = [13, 19, 21, 18, 12][age] * size, wide = [4, 4, 3, 2, 1][age] * size;
		const lens = (color: string, l: number, w: number) => poly(c, color, [x - face * l, y + l * .55, x - w * .5, y - w, x + face * l, y - l * .55, x + w * .5, y + w]);
		lens(deep, long, wide + 1);
		lens(body, long * .85, wide);
		star(c, light, x, y, Math.round((8 - age * 1.3) * size));
		lens('#fffdf0', long * .6, wide * .5);
	}
	if (age > 0) for (let i = 0; i < (heavy ? 10 : 7); i++) {
		const a = (i * Math.PI * 2) / (heavy ? 10 : 7) + .3, near = (4 + age * 2.2) * size, far = near + Math.max(0, 5 - age * .6) * size;
		line(c, age < 5 ? light : body, x + Math.cos(a) * near, y + Math.sin(a) * near, x + Math.cos(a) * far, y + Math.sin(a) * far);
	}
}

export function affliction(c: Ink, target: Status & Rect, t: number) {
	const { x, y, w, h, burn, chill } = target;
	if (chill) {
		for (const at of [x, x+w-3]) {
			poly(c, '#52b4fa', [at-2,y+h,at+1,y+h-8,at+5,y+h]);
			line(c, '#e4ffff', at+1,y+h-8,at+3,y+h-2);
		}
	}
	if (burn) for (let i=0;i<4;i++) {
		const rise = (t*2.8+i*.28)%1;
		const at = x+i*w/4, top = y+h*.6-rise*h*.8;
		poly(c, '#ff5037', [at,top+4,at+2,top-5,at+4,top+3]);
		rect(c, '#ffde6a',at+1,top,2,3);
	}
}

export function vortex(c: Ink, x: number, y: number, t: number) {
	for (let i=0;i<4;i++) {
		for (let j=0;j<14;j++) {
			const angle = i*Math.PI/2 + t*12 + j*.13, r = 5+j*1.4;
			rect(c, j<6 ? '#e7c8ff' : '#a970ff', x+Math.cos(angle)*r,y+Math.sin(angle)*r*.7,j<8?2:1,1);
		}
	}
	oval(c, '#9354e6',x,y,8,7);
	oval(c, '#10081f',x,y,6,5);
}
