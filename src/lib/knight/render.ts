import { foeArt, kingArt, knightArt, line, poly, rect, type Ink } from './art.ts';
import type { Theme } from './levels.ts';
import { blocks, T, TILE } from './physics.ts';
import type { World } from './sim.ts';

type Palette = {
	night: string;
	haze: string;
	far: string;
	mid: string;
	light: string;
	rock: string;
	seam: string;
	edge: string;
	metal: string;
};
const palettes: Record<Theme, Palette> = {
	ramparts: {
		night: '#12152e',
		haze: '#bb7669',
		far: '#55445c',
		mid: '#37374e',
		light: '#948096',
		rock: '#464858',
		seam: '#2a2c41',
		edge: '#c7ad8a',
		metal: '#807481'
	},
	catacombs: {
		night: '#081926',
		haze: '#255053',
		far: '#193844',
		mid: '#152e38',
		light: '#4c827c',
		rock: '#354958',
		seam: '#1b293b',
		edge: '#80b5a5',
		metal: '#556b72'
	},
	foundry: {
		night: '#261c30',
		haze: '#974f46',
		far: '#653a3e',
		mid: '#432f3a',
		light: '#bc7659',
		rock: '#54434a',
		seam: '#302936',
		edge: '#e3a16b',
		metal: '#86706a'
	},
	gardens: {
		night: '#122b40',
		haze: '#508784',
		far: '#315963',
		mid: '#25464b',
		light: '#84aa84',
		rock: '#465451',
		seam: '#2e3742',
		edge: '#b7d490',
		metal: '#7a916f'
	},
	citadel: {
		night: '#191733',
		haze: '#665076',
		far: '#403855',
		mid: '#302d4c',
		light: '#9282a2',
		rock: '#4e455d',
		seam: '#30293e',
		edge: '#d0b3ba',
		metal: '#86768c'
	},
	throne: {
		night: '#1c1630',
		haze: '#88566e',
		far: '#553a56',
		mid: '#372c49',
		light: '#ab8091',
		rock: '#4e4258',
		seam: '#2a273e',
		edge: '#e8c08d',
		metal: '#9c7e84'
	}
};
function ellipse(c: Ink, color: string, x: number, y: number, rx: number, ry: number) {
	for (let row = -ry; row <= ry; row++) {
		const dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (row * row) / (ry * ry))));
		rect(c, color, x - dx, y + row, dx * 2 + 1, 1);
	}
}
function tileSet(theme: Theme) {
	const p = palettes[theme],
		sheet = document.createElement('canvas');
	sheet.width = 8 * 16;
	sheet.height = 32;
	const c = sheet.getContext('2d')!;
	for (let n = 0; n < 8; n++)
		for (let cap = 0; cap < 2; cap++) {
			c.save();
			c.translate(n * 16, cap * 16);
			rect(c, p.rock, 0, 0, 16, 16);
			const joints = [(n % 3) * 3 + 2, (n % 4) * 2 + 5];
			for (let row = 0; row < 2; row++) {
				const y = row * 8;
				rect(c, p.seam, 0, y + 7, 16, 1);
				rect(c, p.seam, joints[row], y, 1, 8);
				rect(c, p.metal, joints[row] + 2, y + 1, 3 + ((n + row) % 4), 1);
				if (n % 2) rect(c, p.seam, 11 - row * 4, y + 4, 2, 1);
			}
			if (theme === 'foundry') {
				rect(c, p.metal, 1, 2, 2, 2);
				rect(c, p.metal, 13, 12, 2, 2);
				rect(c, p.seam, 8, 0, 2, 16);
			}
			if (theme === 'catacombs' && n % 3 === 1) {
				rect(c, p.metal, 4, 5, 6, 4);
				rect(c, p.seam, 5, 6, 1, 2);
				rect(c, p.seam, 8, 6, 1, 2);
			}
			if (cap) {
				rect(c, p.edge, 0, 0, 16, 2);
				rect(c, p.metal, 0, 2, 16, 2);
				rect(c, p.seam, 0, 4, 16, 1);
				if (theme === 'gardens') for (let j = 0; j < 3; j++) rect(c, '#7f9965', j * 6 + (n % 3), 3, 2, 3 + (j % 2));
			}
			c.restore();
		}
	return sheet;
}

export function createScene(canvas: HTMLCanvasElement, w: World) {
	const c = canvas.getContext('2d', { alpha: false })!;
	const theme = w.level.stage.theme,
		p = palettes[theme],
		tiles = tileSet(theme);
	const back = new Image();
	back.src = '/arcade/' + theme + '.webp';
	const camera = { x: NaN, y: NaN };
	function draw(reduced: boolean) {
		const bounds = canvas.getBoundingClientRect();
		// The window grows on wide displays and gains vertical look-ahead on portrait phones.
		const ratio = Math.max(0.65, Math.min(2.4, bounds.width / Math.max(1, bounds.height)));
		const width = ratio < 1.25 ? 248 : Math.round(192 * ratio);
		const height = Math.round(width / ratio);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		c.imageSmoothingEnabled = false;
		const k = w.knight,
			t = reduced ? 0 : w.time;
		const targetX = Math.max(0, Math.min(w.level.w * TILE - width, k.x - width * 0.43));
		const targetY =
			height > w.level.h * TILE
				? (w.level.h * TILE - height) * 0.75
				: Math.max(0, Math.min(w.level.h * TILE - height, k.y - height * 0.57));
		camera.x =
			reduced || !Number.isFinite(camera.x) || Math.abs(camera.x - targetX) > width
				? targetX
				: camera.x + (targetX - camera.x) * 0.16;
		camera.y =
			reduced || !Number.isFinite(camera.y) || Math.abs(camera.y - targetY) > height
				? targetY
				: camera.y + (targetY - camera.y) * 0.18;
		const x = Math.round(camera.x),
			y = Math.round(camera.y);
		rect(c, p.night, 0, 0, width, height);
		if (back.naturalWidth) {
			const skyWidth = Math.max(width, Math.round((height * back.naturalWidth) / back.naturalHeight));
			const travel = Math.max(1, w.level.w * TILE - width);
			const shift = Math.round((skyWidth - width) * Math.min(1, Math.max(0, x / travel)));
			c.drawImage(back, -shift, 0, skyWidth, height);
			rect(c, '#11152636', 0, 0, width, height);
		}
		const visible = (px: number, py: number) =>
			px > x - 40 && px < x + width + 40 && py > y - 55 && py < y + height + 40;
		c.save();
		c.translate(-x, -y);
		for (let ty = Math.max(0, Math.floor(y / TILE)); ty < Math.min(w.level.h, (y + height) / TILE + 1); ty++) {
			for (let tx = Math.max(0, Math.floor(x / TILE)); tx < Math.min(w.level.w, (x + width) / TILE + 1); tx++) {
				const i = ty * w.level.w + tx,
					code = w.terrain.tiles[i],
					xx = tx * TILE,
					yy = ty * TILE;
				if (!code || w.terrain.gone[i]) continue;
				if (code === T.SOLID || code === T.FALSE || code === T.BREAK || code === T.CRUMBLE || code === T.PLATE) {
					const cap = !blocks(w.terrain, tx, ty - 1);
					c.drawImage(tiles, ((tx * 7 + ty * 3) % 8) * 16, cap ? 16 : 0, 16, 16, xx, yy, 16, 16);
					if (code === T.BREAK || code === T.CRUMBLE || code === T.FALSE) {
						line(c, p.edge, xx + 4, yy + 2, xx + 8, yy + 5);
						line(c, p.seam, xx + 8, yy + 5, xx + 5, yy + 9);
						line(c, p.seam, xx + 5, yy + 9, xx + 11, yy + 14);
					}
					if (code === T.PLATE) {
						rect(c, '#537a89', xx + 2, yy + 1, 12, 14);
						line(c, '#8ce2e1', xx + 10, yy + 3, xx + 5, yy + 9);
						rect(c, '#d2ffff', xx + 6, yy + 8, 4, 2);
					}
				} else if (code === T.ONEWAY) {
					rect(c, p.seam, xx, yy + 1, 16, 5);
					rect(c, p.edge, xx, yy, 16, 2);
					rect(c, p.metal, xx + 2, yy + 3, 10, 1);
					rect(c, p.rock, xx + 4, yy + 5, 4, 2);
				} else if (code === T.SPIKE) {
					for (let j = 0; j < 2; j++) {
						poly(c, '#a1a2ab', [xx + j * 8, yy + 16, xx + j * 8 + 5, yy + 4, xx + j * 8 + 8, yy + 16]);
						line(c, '#f8bfc0', xx + j * 8 + 5, yy + 4, xx + j * 8 + 2, yy + 12);
					}
				} else if (code === T.LAVA) {
					rect(c, '#a94746', xx, yy + 5, 16, 11);
					for (let j = 0; j < 4; j++)
						rect(c, j % 2 ? '#ffb862' : '#e97850', xx + j * 4, yy + 4 + Math.sin(t * 5 + j + tx) * 1.5, 4, 3);
				} else if (code === T.DRAFT || code === T.LOWG) {
					if ((tx + ty) % 3 === 0) {
						const dy = (Math.floor(t * 17) + ty * 3) % 12;
						rect(c, code === T.DRAFT ? '#b29b89' : '#97bfac', xx + 6, yy + 12 - dy, 1, code === T.DRAFT ? 5 : 1);
						if (code === T.DRAFT) rect(c, p.metal, xx + 5, yy + 13 - dy, 3, 1);
					}
				} else if (code === T.BULB || code === T.POD) {
					const py = yy + (code === T.POD ? 1 : 6);
					ellipse(c, '#486855', xx + 8, py + 6, 7, 5);
					ellipse(c, code === T.POD ? '#b0d075' : '#73d5ce', xx + 8, py + 4, 7, 4);
					rect(c, '#e1e3ae', xx + 5, py + 1, 5, 2);
					rect(c, p.mid, xx + 5, py + 7, 6, 4);
				} else if (code === T.SUN || code === T.MOON) {
					const solid = blocks(w.terrain, tx, ty),
						color = code === T.SUN ? '#e8b772' : '#8ab8e8';
					if (solid) rect(c, code === T.SUN ? '#795650' : '#435876', xx, yy, 16, 16);
					rect(c, solid ? color : p.metal, xx + 1, yy + 1, 14, solid ? 2 : 1);
					rect(c, p.metal, xx + 2, yy + 14, 12, 1);
					if (code === T.SUN) {
						rect(c, color, xx + 7, yy + 6, 3, 3);
						rect(c, color, xx + 8, yy + 4, 1, 7);
					} else {
						rect(c, color, xx + 6, yy + 5, 2, 6);
						rect(c, color, xx + 8, yy + 10, 3, 1);
					}
				}
			}
		}
		for (const [i, b] of w.level.beacons.entries())
			if (visible(b.x, b.y)) {
				rect(c, p.seam, b.x - 8, b.y - 3, 16, 3);
				rect(c, p.metal, b.x - 3, b.y - 24, 6, 23);
				rect(c, p.edge, b.x - 2, b.y - 24, 1, 23);
				const lit = w.save.beacon === i;
				poly(c, lit ? '#8affdc' : '#eab865', [b.x, b.y - 32, b.x + 5, b.y - 25, b.x, b.y - 18, b.x - 5, b.y - 25]);
				rect(c, '#fff0be', b.x - 1, b.y - 27, 2, 4);
				line(c, p.edge, b.x + 3, b.y - 23, b.x + 15, b.y - 23);
				poly(c, lit ? '#449b96' : '#a84f5c', [
					b.x + 5,
					b.y - 22,
					b.x + 14,
					b.y - 22,
					b.x + 14,
					b.y - 10,
					b.x + 10,
					b.y - 13,
					b.x + 5,
					b.y - 9
				]);
			}
		for (const [i, l] of w.level.lamps.entries())
			if (visible(l.x, l.y)) {
				line(c, p.metal, l.x, l.y - 13, l.x, l.y);
				rect(c, p.edge, l.x - 4, l.y - 3, 8, 2);
				ellipse(c, w.lamps.has(i) ? '#3a6870' : '#63d4c9', l.x, l.y + 2, 3, 5);
				rect(c, p.metal, l.x - 3, l.y + 7, 6, 1);
			}
		for (const [i, s] of w.level.shards.entries())
			if (!w.taken.has(i) && visible(s.x, s.y)) {
				const yy = s.y + Math.round(Math.sin(t * 3 + i) * 2);
				poly(c, '#6ce6df', [s.x, yy - 4, s.x + 3, yy, s.x, yy + 4, s.x - 3, yy]);
				rect(c, '#ecffdd', s.x - 1, yy - 2, 2, 2);
			}
		for (const [i, s] of w.level.tonics.entries())
			if (!w.tonics.has(i) && visible(s.x, s.y)) {
				rect(c, p.edge, s.x - 2, s.y - 11, 4, 3);
				rect(c, '#dc8f88', s.x - 4, s.y - 8, 8, 7);
				rect(c, '#fff2cc', s.x - 2, s.y - 6, 1, 3);
			}
		for (const s of w.level.upgrades)
			if (!w.save.upgrades.includes(s.id) && visible(s.x, s.y)) {
				poly(c, '#553a56', [s.x, s.y - 21, s.x + 8, s.y - 12, s.x, s.y - 3, s.x - 8, s.y - 12]);
				line(c, '#ffdd7d', s.x, s.y - 21, s.x + 8, s.y - 12);
				rect(c, '#ffcd7d', s.x - 4, s.y - 14, 8, 3);
				rect(c, '#ffedac', s.x - 1, s.y - 17, 2, 10);
			}
		for (const v of w.level.vents)
			if (visible(v.x, v.y)) {
				rect(c, p.metal, v.x - 8, v.y - 3, 16, 3);
				const beat = (w.time + v.x / 93) % 3.4;
				if (beat > 1.75)
					for (let j = 0; j < 3; j++) {
						const h = beat > 2.5 ? 25 + j * 6 : 4 + j;
						poly(c, beat > 2.5 ? '#f8ad78' : '#e3c499', [
							v.x - 6 + j * 4,
							v.y - 3,
							v.x - 4 + j * 4,
							v.y - h,
							v.x - 2 + j * 4,
							v.y - 3
						]);
					}
			}
		const e = w.level.exit;
		if (e && visible(e.x, e.y)) {
			const ink = w.arena === 'open' ? '#95efda' : '#bb8b69';
			poly(c, p.seam, [e.x - 13, e.y, e.x - 13, e.y - 26, e.x, e.y - 39, e.x + 13, e.y - 26, e.x + 13, e.y]);
			line(c, ink, e.x - 13, e.y - 26, e.x, e.y - 39, 2);
			line(c, ink, e.x, e.y - 39, e.x + 13, e.y - 26, 2);
			for (const side of [-1, 1]) rect(c, p.edge, e.x + side * 12, e.y - 25, 3, 25);
			if (w.arena === 'open') {
				rect(c, ink, e.x - 6, e.y - 17, 9, 2);
				line(c, ink, e.x + 2, e.y - 20, e.x + 6, e.y - 16);
				line(c, ink, e.x + 6, e.y - 16, e.x + 2, e.y - 12);
			}
		}
		for (const f of w.foes) if (visible(f.x, f.y)) foeArt(c, f, t);
		const b = w.king;
		if (b) {
			if (b.phase !== 'recover') {
				const sx = b.x + (b.face > 0 ? b.w + 2 : -5);
				poly(c, '#537993', [sx, b.y + 5, sx + 4, b.y + 7, sx + 4, b.y + 20, sx, b.y + 25]);
				line(c, '#a0ede6', sx + 2, b.y + 7, sx + 2, b.y + 20);
			}
			if (b.phase === 'tell') {
				if (b.pattern === 'comet')
					for (const target of b.targets) {
						for (let dy = b.y - 65; dy < b.y + b.h; dy += 6) rect(c, '#e7a07f', target, dy, 1, 3);
						rect(c, '#ffcf88', target - 6, b.y + b.h - 2, 13, 2);
					}
				if (b.pattern === 'lance' || b.pattern === 'quake')
					for (let i = 1; i < 19; i++) rect(c, '#efb575', b.x + b.w / 2 + b.face * i * 8, b.y + b.h - 8, 4, 1);
				if (b.pattern === 'crown' || b.pattern === 'bloom' || b.pattern === 'rally')
					for (let i = 0; i < 5; i++)
						rect(c, '#ffcb8e', b.x + b.w / 2 + (i - 2) * 7, b.y - 4 - Math.sin((i * Math.PI) / 4) * 8, 3, 3);
			}
			if (b.guise === 'king') kingArt(c, b, t);
			else {
				foeArt(c, { ...b, kind: b.guise, vx: 0, id: 0, phase: b.phase === 'tell' ? 'tell' : 'strike' }, t, 1.5);
				for (const xx of [b.x0, b.x1 - 2])
					for (let yy = b.y - 32; yy < b.y + b.h; yy += 7) rect(c, '#bfa88b', xx, yy, 2, 3);
			}
		}
		for (const b of w.bolts) {
			const ink = b.owner === 'knight' ? '#52dce2' : '#ff937c';
			rect(c, ink, b.x - 1, b.y, b.w + 2, b.h);
			rect(c, '#fff3c0', b.x, b.y + 1, b.w, Math.max(1, b.h - 3));
		}
		knightArt(c, k, t, w.immune > 0, reduced);
		if (!reduced) for (const s of w.sparks) rect(c, s.color, s.x, s.y, 2, 1);
		c.restore();
	}
	return draw;
}
