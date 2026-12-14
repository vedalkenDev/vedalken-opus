import { poly, rect, type Ink } from './art.ts';
import { RUNES, type WeaponId } from './armory.ts';

export type Edge = { x: number; y: number; dx: number; dy: number; length: number };
export const glints = {
	sword: ['#1b4fae', '#22c5ee', '#8ff6ff'],
	lance: ['#075a77', '#18dcaf', '#afffe8'],
	hammer: ['#9c2846', '#ff723b', '#ffe496'],
	twins: ['#9f2062', '#ff508a', '#ffd0db'],
	scythe: ['#5625b4', '#a77aff', '#f0dbff']
} as const;

export const restLength = { sword: 20, lance: 28, hammer: 21, twins: 14, scythe: 26 };

/** Draw in grip coordinates so the same facets follow the hand, even on a foreshortened cut. */
export function weaponArt(c: Ink, id: WeaponId, { x, y, dx, dy, length }: Edge, heavy: boolean, gems: string[] = [], time = 0) {
	const size = Math.hypot(dx, dy) || 1, ux = dx / size, uy = dy / size;
	const n = Math.max(9, length * size);
	const point = (d: number, w = 0) => [x + ux * d - uy * w, y + uy * d + ux * w];
	const face = (color: string, ...coords: number[]) => {
		const points = [];
		for (let i = 0; i < coords.length; i += 2) points.push(...point(coords[i], coords[i + 1]));
		poly(c, color, points);
	};
	const bar = (color: string, a: number, b: number, w: number, h: number) =>
		face(color, a,w, b,w, b,h, a,h);
	const dark = '#100d29', shade = '#534278', silver = '#bfbfee', white = '#fffefa', gold = '#ffce67';
	const [low, mid, light] = glints[id];
	const glow = heavy ? gold : gems[0] ?? mid;
	const pulse = Math.sin(time * 5);
	const core = (d: number, r: number, color = glow) => {
		const gem = (ink: string, size: number) => face(ink, d-size,0, d,-size, d+size,0, d,size);
		gem(dark, r+1);
		gem(color, r);
		gem(white, r * (.48 + pulse * .18));
	};
	if (id === 'sword') {
		bar(dark,-6,4,-2,2);
		bar('#ca6938',-5,3,-1,1);
		bar(gold,-5,-4,-2,2);
		face(dark, 1,-4, n-6,-3, n+2,0, n-6,3, 1,4);
		face(low, 3,-3, n-6,-2, n,0, n-6,2, 3,3);
		face(white, 3,-3, n-6,-2, n,0, n-6,-1, 4,-1);
		face(gems[1] ?? light, 3,3, n-6,2, n,0, n-6,1, 4,1);
		face(glow, 4,-1, n,0, 4,1);
		for (const side of [-1,1]) {
			face(dark, 0,0, 1,side*5, 7,side*7, 5,side*3, 7,0);
			face(gold, 1,0, 2,side*4, 6,side*6, 4,side*3, 6,0);
			face('#b96236', 2,side*3, 6,side*6, 4,side*3);
		}
		core(4, 2);
		for (const [i, color] of gems.entries()) {
			const d = 8 + i * 5, w = i ? 1 : -1;
			if (color === RUNES.ember.color)
				face(color, d-2,w, d-3,w*5, d,w*4, d+1,w*6, d+3,w);
			else if (color === RUNES.frost.color)
				face(color, d,w, d-2,w*4, d,w*7, d+2,w*4);
			else if (color === RUNES.storm.color)
				face(color, d-2,w, d,w*5, d+1,w*4, d+5,w*6, d+1,w*2, d,w*3);
			else {
				face(color, d-3,w*4, d,w*7, d+3,w*4, d,w);
				face(dark, d-1,w*4, d,w*5, d+1,w*4, d,w*3);
			}
			core(d, 2, color);
		}
	} else if (id === 'twins') {
		face(dark, -4,1, -3,-2, 2,-2, 1,-5, 5,-3, n-4,-3, n+2,-6, n,0, n-5,3, 4,3, 2,5, 2,2);
		face(glow, 3,-2, n-4,-2, n+1,-5, n-2,0, n-6,2, 3,2);
		face(white, 4,1, n-3,-1, n+1,-5, n-1,0, n-5,2);
		face(gold, 2,-4, 5,-2, 4,2, 2,4, 3,0);
		bar(low, -4,2,-1,1);
		face(low, 4,-2, n-3,-2, n,-4, n-5,0, 4,1);
		face(light, 4,-2, n-3,-2, n-6,-1);
		face(gold, -4,-1, -6,2, -2,1);
		core(5, 1.8);
	} else {
		bar(dark, -9,n-3,-2,2);
		bar(shade, -8,n-3,-1,1);
		bar(silver, -8,n-4,-1,0);
		for (const d of [-8,-5,3,n-9]) bar(gold,d,d+1,-1.5,1.5);
		for (let d = 4; d < n-11; d += 3) {
			face(low, d,-1, d+1,-1, d+3,1, d+2,1);
			bar(mid,d,d+1,0,1);
		}
		face(dark, -11,0, -8,-3, -5,0, -8,3);
		face(gold, -10,0, -8,-2, -6,0, -8,2);
		bar(light,-9,-7,-1,0);
		if (id === 'lance') {
			face(dark, n-14,-5, n-8,-3, n-9,-5, n+1,0, n-9,5, n-8,3, n-14,5, n-11,0);
			face(glow, n-12,-4, n-7,-1, n-7,-3, n,0, n-7,3, n-7,1, n-12,4, n-9,0);
			face(white, n-8,-3, n,0, n-10,0);
			face(low, n-10,0, n-7,2, n,0);
			face(light, n-13,-4, n-9,0, n-7,-1);
			for (const side of [-1,1])
				face(gold, n-15,side*2, n-11,0, n-8,side*3, n-12,side);
			core(n-8, 2);
			face('#ab254e', n-11,1, n-17,5, n-21,4, n-19,7, n-23,8, n-16,8, n-10,2);
			face('#ff5957', n-11,1, n-18,6, n-16,6);
		} else if (id === 'hammer') {
			face(dark, n-11,-9, n-1,-9, n+1,-6, n-1,-4, n+1,0, n-1,4, n+1,6, n-1,10, n-11,10, n-12,6, n-10,3, n-10,-4, n-12,-6);
			bar(shade,n-9,n-2,-7,8);
			for (const s of [-1,1]) {
				bar(silver,n-11,n,s*6,s*8);
				bar(white,n-10,n-2,s*7,s*8);
				bar(glow,n-10,n-1,s*4,s*5);
				for (const d of [n-10,n-3]) {
					bar('#b96236',d,d+2,s*5,s*9);
					bar(gold,d,d+1,s*5,s*8);
				}
				bar(light,n-8,n-4,s*5,s*6);
			}
			face(low, n-11,0, n-6,-5, n,0, n-6,5);
			face(glow, n-10,0, n-6,-4, n-1,0, n-6,4);
			core(n-6, 2.8);
			face(gold, n-2,-3, n+2,0, n-2,3, n-1,0);
		} else {
			face(dark, n-9,-6, n-3,-4, n,-6, n+1,2, n-3,9, n-10,14, n-19,15, n-10,10, n-6,4, n-6,-1);
			face(low, n-8,-5, n-3,-2, n-1,-4, n,2, n-4,8, n-10,13, n-16,14, n-9,10, n-5,4, n-5,0);
			face(glow, n-2,-2, n,2, n-4,8, n-10,13, n-16,14, n-8,10, n-4,5);
			face(light, n,1, n-3,8, n-10,13, n-16,14, n-9,11, n-4,7);
			face(gold, n-8,0, n-5,-3, n-2,0, n-5,3);
			face(white, n,1, n-3,8, n-10,13, n-4,8);
			face(low, n-4,7, n-9,11, n-7,6, n-7,9);
			face(gold, n-9,-6, n-4,-3, n,-6, n-1,-2, n-6,-1);
			core(n-5, 2);
			face(gold, n-5,5, n-3,6, n-5,8);
		}
	}
	const shine = id === 'hammer' ? n-6 : id === 'scythe' ? n-5 : n * (.7 + .16 * Math.sin(time * 3));
	const [sx, sy] = point(shine, id === 'hammer' ? -5 : -1);
	rect(c, white, sx-1, sy, 3, 1);
	if (pulse > 0) rect(c, white, sx, sy-1, 1, 3);
	rect(c, dark, x - 2, y - 2, 5, 5);
	rect(c, silver, x - 1, y - 1, 3, 3);
	rect(c, white, x - 1, y - 1, 3, 1);
}
