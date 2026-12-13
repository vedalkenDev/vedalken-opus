import { knightArt, type Motion } from './hero.ts';
import { foeArt, bossArt, line, poly, rect, type Ink } from './art.ts';
import { beamHeat, type Theme, type Point } from './atlas.ts';
import { mineOrigin, wallOrigin } from './bosses.ts';
import { buried, sightline } from './foes.ts';
import { EYE_HALF, EYE_REACH, gaze, goalMet, lead, ringOrder } from './tasks.ts';
import { ventHeat } from './sim.ts';
import { blocks, STEP, T, TILE } from './physics.ts';
import { middle, type Tint, type World } from './world.ts';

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

// Paint a repeating layer once. Only its offset changes as the camera moves.
function lanterns(p: Palette) {
	const sheet = document.createElement('canvas');
	sheet.width = 208;
	sheet.height = 144;
	const c = sheet.getContext('2d')!;
	const glow = c.createRadialGradient(104, 66, 2, 104, 66, 51);
	glow.addColorStop(0, p.edge + 'b0');
	glow.addColorStop(.35, p.haze + '58');
	glow.addColorStop(1, p.haze + '00');
	c.fillStyle = glow;
	c.fillRect(52, 14, 104, 104);
	for (const d of [-1, 1]) {
		const x = 104 + d * 104;
		line(c, p.night + '96', x, 1, 104, 38, 2);
		line(c, p.mid + 'bb', x, 4, 104, 39);
	}
	rect(c, p.night, 103, 38, 2, 24);
	rect(c, p.mid, 100, 60, 8, 12);
	rect(c, p.edge, 102, 62, 4, 8);
	rect(c, '#fff4c9', 103, 63, 2, 5);
	rect(c, p.night, 99, 60, 10, 2);
	rect(c, p.night, 102, 72, 4, 2);
	return sheet;
}

export function createScene(canvas: HTMLCanvasElement, w: World) {
	const c = canvas.getContext('2d', { alpha: false })!;
	const theme = w.level.theme,
		p = palettes[theme],
		tiles = tileSet(theme),
		lamps = lanterns(p);
	const back = new Image();
	back.src = '/arcade/' + theme + '.webp';
	const camera = { x: NaN, y: NaN };
	const motion: Motion = { stride: 0, landing: 0, recoil: 0, shot: 0 };
	const echoes: { x: number; y: number; face: 1 | -1; life: number }[] = [];
	let kick = 0;
	const impacts: { x: number; y: number; life: number; face: number; heavy: boolean }[] = [];
	const particles: { x: number; y: number; dx: number; dy: number; life: number; color: string }[] = [];
	const colors: Record<Tint, string> = {
		teal: '#57ffe5', gold: '#ffcd73', ember: '#ff7c68', violet: '#ce91ff', ice: '#b8e7ff', stone: p.edge, green: '#9fff8a'
	};
	function effects(reduced: boolean) {
		const k = w.knight;
		if (k.ground) motion.stride += Math.abs(k.vx) * STEP;
		motion.shot = k.fired ? 6 : Math.max(0, motion.shot - 1);
		if (reduced) {
			motion.landing = motion.recoil = kick = impacts.length = echoes.length = particles.length = 0;
			return;
		}
		motion.landing = k.landed ? 5 : Math.max(0, motion.landing - 1);
		motion.recoil = Math.max(0, motion.recoil - 1);
		kick = Math.max(0, kick - 1);
		for (const event of w.events) {
			if (event.cue === 'hit' || event.cue === 'clang') kick = k.attack?.combo === 2 ? 5 : 2;
			if (event.cue === 'finish') kick = 5;
			if (event.cue === 'hurt') { kick = 5; motion.recoil = 6; }
		}
		for (let i = echoes.length - 1; i >= 0; i--) if (--echoes[i].life === 0) echoes.splice(i, 1);
		if (k.dash > 0 && (!echoes.length || echoes[echoes.length - 1].life <= 4)) {
			echoes.push({ x: k.x, y: k.y, face: k.face, life: 6 });
		}
		for (let i = particles.length - 1; i >= 0; i--) {
			const f = particles[i];
			f.x += f.dx;
			f.y += f.dy;
			f.dy += 0.045;
			if (--f.life <= 0) particles.splice(i, 1);
		}
		for (let i = impacts.length - 1; i >= 0; i--)
			if (--impacts[i].life <= 0) impacts.splice(i, 1);
		const hit = w.events.some(e => e.cue === 'hit' || e.cue === 'finish' || e.cue === 'clang');
		for (const fx of w.fx) {
			if (hit && fx.style === 'spark' && impacts.length < 6)
				impacts.push({ x: fx.x, y: fx.y, life: 5, face: k.face, heavy: fx.tint === 'gold' || k.attack?.combo === 2 });
			for (let i = 0; i < fx.n && particles.length < 180; i++) {
				const spark = fx.style === 'spark';
				const angle = i * Math.PI * 2 / fx.n;
				const speed = fx.style === 'ring' ? 1.6 : spark ? 1.5 + i % 4 : 0.4 + i % 5 * 0.35;
				const dx = Math.cos(angle) * speed + (spark ? k.face : 0);
				const dy = fx.style === 'dust' ? -0.4 : Math.sin(angle) * speed - 0.4;
				particles.push({ x: fx.x, y: fx.y, dx, dy, life: spark ? 7 + i % 5 : 14 + i % 9, color: colors[fx.tint] });
			}
		}
	}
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
		const span = w.level.w * TILE - width;
		const targetX = span < 0 ? span / 2 : Math.max(0, Math.min(span, k.x - width * 0.43));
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
			rect(c, '#090d2d40', 0, 0, width, height);
		}
		const offset = Math.round(x * .52) % lamps.width;
		for (let left = -offset; left < width; left += lamps.width)
			c.drawImage(lamps, left, -Math.min(42, Math.round(y * .12)));
		// Sparse foreground motes move independently of the distant plate and lanterns.
		for (let i = 0; i < 15; i++) {
			const rising = theme === 'foundry' || theme === 'catacombs';
			const px = ((i * 113 - x * .76 + Math.sin(t + i) * 6) % width + width) % width;
			const py = ((i * 61 - y * .42 + t * (rising ? -13 : 6)) % height + height) % height;
			rect(c, theme === 'foundry' ? '#ff995f' : p.edge + 'a0', px, py, theme === 'gardens' ? 3 : 1, rising ? 2 : 1);
		}
		const visible = (px: number, py: number) =>
			px > x - 40 && px < x + width + 40 && py > y - 55 && py < y + height + 40;
		c.save();
		const jolt = reduced ? 0 : Math.ceil(kick / 2) * (kick % 2 ? 1 : -1);
		c.translate(-x + jolt, -y + Math.trunc(jolt / 2));
		for (let ty = Math.max(0, Math.floor(y / TILE)); ty < Math.min(w.level.h, (y + height) / TILE + 1); ty++) {
			for (let tx = Math.max(0, Math.floor(x / TILE)); tx < Math.min(w.level.w, (x + width) / TILE + 1); tx++) {
				const i = ty * w.level.w + tx,
					code = w.terrain.tiles[i],
					xx = tx * TILE,
					yy = ty * TILE;
				if (!code || w.terrain.gone[i]) continue;
				if (code === T.GATE) {
					rect(c, '#1d1938', xx, yy, 16, 16);
					for (const offset of [2, 7, 12]) rect(c, '#fb9772', xx + offset, yy, 2, 16);
				} else if (code === T.BELT_L || code === T.BELT_R) {
					const d = code === T.BELT_L ? -1 : 1;
					rect(c, p.seam, xx, yy, 16, 16);
					rect(c, '#ffa45d', xx, yy, 16, 2);
					for (let n = 0; n < 2; n++) {
						const at = xx + n * 8 + 2 + d * (Math.floor(t * 24) % 4);
						line(c, '#ffd18f', at, yy + 5, at + d * 3, yy + 8);
						line(c, '#ffd18f', at, yy + 11, at + d * 3, yy + 8);
					}
				} else if (code === T.WIND_L || code === T.WIND_R) {
					const d = code === T.WIND_L ? -1 : 1;
					const at = xx + ((Math.floor(t * 35) * d + ty * 21) % 16 + 16) % 16;
					rect(c, '#a2d9ff99', at, yy + (tx + ty) % 12, 6, 1);
				} else if (code === T.SOLID || code === T.FALSE || code === T.BREAK || code === T.CRUMBLE || code === T.PLATE) {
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
				const lit = w.keep.beacon === i;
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
				ellipse(c, w.lamps.includes(i) ? '#3a6870' : '#63d4c9', l.x, l.y + 2, 3, 5);
				rect(c, p.metal, l.x - 3, l.y + 7, 6, 1);
			}
		for (const [i, s] of w.level.shards.entries())
			if (!w.taken.includes(i) && visible(s.x, s.y)) {
				const yy = s.y + Math.round(Math.sin(t * 3 + i) * 2);
				poly(c, '#6ce6df', [s.x, yy - 4, s.x + 3, yy, s.x, yy + 4, s.x - 3, yy]);
				rect(c, '#ecffdd', s.x - 1, yy - 2, 2, 2);
			}
		for (const [i, s] of w.level.tonics.entries())
			if (!w.drunk.includes(i) && visible(s.x, s.y)) {
				rect(c, p.edge, s.x - 2, s.y - 11, 4, 3);
				rect(c, '#dc8f88', s.x - 4, s.y - 8, 8, 7);
				rect(c, '#fff2cc', s.x - 2, s.y - 6, 1, 3);
			}
		for (const s of w.level.upgrades)
			if (!w.keep.upgrades.includes(s.id) && visible(s.x, s.y)) {
				poly(c, '#553a56', [s.x, s.y - 21, s.x + 8, s.y - 12, s.x, s.y - 3, s.x - 8, s.y - 12]);
				line(c, '#ffdd7d', s.x, s.y - 21, s.x + 8, s.y - 12);
				rect(c, '#ffcd7d', s.x - 4, s.y - 14, 8, 3);
				rect(c, '#ffedac', s.x - 1, s.y - 17, 2, 10);
			}
		for (const v of w.level.vents)
			if (visible(v.x, v.y)) {
				rect(c, p.metal, v.x - 8, v.y - 3, 16, 3);
				const beat = ventHeat(v.x, w.time);
				if (beat > 0)
					for (let j = 0; j < 3; j++) {
						const h = beat === 1 ? 25 + j * 6 : 4 + j;
						poly(c, beat === 1 ? '#f8ad78' : '#e3c499', [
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
			const ink = goalMet(w) ? '#95efda' : '#bb8b69';
			poly(c, p.seam, [e.x - 13, e.y, e.x - 13, e.y - 26, e.x, e.y - 39, e.x + 13, e.y - 26, e.x + 13, e.y]);
			line(c, ink, e.x - 13, e.y - 26, e.x, e.y - 39, 2);
			line(c, ink, e.x, e.y - 39, e.x + 13, e.y - 26, 2);
			for (const side of [-1, 1]) rect(c, p.edge, e.x + side * 12, e.y - 25, 3, 25);
			if (goalMet(w)) {
				rect(c, ink, e.x - 6, e.y - 17, 9, 2);
				line(c, ink, e.x + 2, e.y - 20, e.x + 6, e.y - 16);
				line(c, ink, e.x + 6, e.y - 16, e.x + 2, e.y - 12);
			}
		}
		fixtures(c, w, t);
		for (const f of w.foes) if (visible(f.x, f.y)) {
			if (buried(f)) rect(c, '#ff995b', f.x, f.y + f.h - 3, f.w, 3);
			else foeArt(c, f, t);
			if (f.warded) rect(c, '#eb97ff', f.x, f.y - 3, f.w, 2);
			if (f.kind === 'prism' && (f.phase === 'tell' || f.phase === 'strike')) {
				const ray = sightline(f);
				for (let d = 0; d < 260; d += 2) {
					const px = ray.x + d * ray.dx, py = ray.y + d * ray.dy;
					if (blocks(w.terrain, Math.floor(px / TILE), Math.floor(py / TILE))) break;
					if (f.phase === 'strike') rect(c, '#ff687e', px, py, 4, 4);
					else if (d % 6 === 0) rect(c, '#ffc669', px, py, 1, 1);
				}
			}
		}
		const b = w.boss;
		if (b) {
			if (b.phase !== 'recover') {
				const sx = b.x + (b.face > 0 ? b.w + 2 : -5);
				poly(c, '#537993', [sx, b.y + 5, sx + 4, b.y + 7, sx + 4, b.y + 20, sx, b.y + 25]);
				line(c, '#a0ede6', sx + 2, b.y + 7, sx + 2, b.y + 20);
			}
			if (b.phase === 'tell') {
				if (b.pattern === 'mines' || b.pattern === 'wall') {
					const mines = b.pattern === 'mines';
					for (let i = 0; i < (mines ? 4 : 8); i++) {
						const mark = mines ? mineOrigin(b, i) : wallOrigin(b, middle(k).x, i);
						if (mark) {
							diamond(c, mark.x, mark.y, 3, '#ffbc61');
							diamond(c, mark.x, mark.y, 2, p.night);
						}
					}
				}
				if (b.pattern === 'halo') {
					const center = middle(b);
					for (let i = 0; i < 8; i++) {
						const a = .2 + i * Math.PI / 4;
						line(c, '#ffca80', center.x + 21 * Math.cos(a), center.y + 21 * Math.sin(a),
							center.x + 27 * Math.cos(a), center.y + 27 * Math.sin(a));
					}
				}
				if (b.targets.length)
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
			bossArt(c, b, t);
			for (const xx of [b.x0, b.x1 - 2])
				for (let yy = b.floor - 108; yy < b.floor; yy += 7) rect(c, '#ff99ab', xx, yy, 2, 3);
		}
		for (const b of w.bolts) {
			const ink = b.owner === 'knight' ? '#52dce2' : '#ff937c';
			rect(c, ink, b.x - 1, b.y, b.w + 2, b.h);
			rect(c, '#fff3c0', b.x, b.y + 1, b.w, Math.max(1, b.h - 3));
		}
		if (k.ground) ellipse(c, '#100b2ba8', k.x + k.w / 2, k.y + k.h, 11, 2);
		if (!reduced) {
			c.save();
			c.globalCompositeOperation = 'lighter';
			for (const e of echoes) {
				c.globalAlpha = e.life * .072;
				knightArt(c, { ...k, ...e, dash: 1, attack: null }, t, motion, false, false);
			}
			c.restore();
		}
		knightArt(c, k, t, motion, w.immune > 0, reduced);
		if (!reduced) for (const impact of impacts) {
			const { x, y, face, life, heavy } = impact;
			const r = life * (heavy ? 4 : 3);
			const ink = heavy ? '#ffc265' : '#67faff';
			poly(c, ink, [x - face * r, y + r, x - face * 2, y - 1, x + face * r, y - r, x + face * 2, y + 1]);
			line(c, '#fff6db', x - face * r, y - r / 3, x + face * r, y + r / 3);
			diamond(c, x, y, life, '#fffce4');
		}
		if (!reduced) for (const s of particles) {
			line(c, s.color, s.x, s.y, s.x - s.dx * 1.6, s.y - s.dy * 1.6);
			if (s.life > 6) rect(c, '#fffce4', s.x, s.y, 1, 1);
		}
		pointer(c, w, x, y, width, height);
		c.restore();
	}
	return { draw, effects };
}

function diamond(c: Ink, x: number, y: number, r: number, color: string) {
	poly(c, color, [x, y - r, x + r, y, x, y + r, x - r, y]);
}

function fixtures(c: Ink, w: World, t: number) {
	const l = w.level, task = w.task;
	const gold = '#ffc678', cyan = '#65fff2', red = '#ff506d';
	for (const [i, ride] of w.terrain.rides.entries()) {
		const { from, to } = l.tracks[i];
		line(c, '#cad6ff55', from.x, from.y - TILE, to.x, to.y - TILE);
		rect(c, '#0c1836', ride.x, ride.y, ride.w, ride.h);
		rect(c, cyan, ride.x, ride.y, ride.w, 2);
		for (const offset of [2, ride.w - 8]) rect(c, '#74abff', ride.x + offset, ride.y + 4, 6, 2);
	}
	for (const b of l.beams) {
		const heat = beamHeat(b, w.time);
		rect(c, '#271d43', b.x - 5, b.y0 - 3, 10, 6);
		rect(c, heat ? red : cyan, b.x - 3, b.y0 + 1, 6, 2);
		if (heat === 1) {
			rect(c, '#ff356781', b.x - 4, b.y0, 9, b.y1 - b.y0);
			rect(c, red, b.x - 2, b.y0, 5, b.y1 - b.y0);
			rect(c, '#ffe5d6', b.x, b.y0, 1, b.y1 - b.y0);
		} else if (heat) for (let y = b.y0; y < b.y1; y += 5) rect(c, gold, b.x, y, 1, 3);
	}
	for (const { x, y } of l.warps) {
		ellipse(c, '#8e71fb', x, y - 14, 9, 16);
		ellipse(c, '#18102d', x, y - 14, 7, 14);
		diamond(c, x, y - 14, 4 + Math.round(Math.sin(t * 4)), '#eac6ff');
	}
	if (task.kind === 'relays') l.relays.forEach(({ x, y }, i) => {
		const color = task.lit.includes(i) ? cyan : gold;
		rect(c, '#16203c', x - 6, y - 20, 12, 20);
		rect(c, color, x - 7, y - 3, 14, 3);
		diamond(c, x, y - 14, 8, color);
		diamond(c, x, y - 14, 4, task.lit.includes(i) ? '#fff' : '#69244e');
	});
	if (task.kind === 'race') ringOrder(w).forEach(({ x, y }, i) => {
		if (i < task.next) return;
		for (let j = 0; j < 24; j++) {
			const angle = Math.PI * j / 12 + t * 2;
			rect(c, i === task.next ? gold : '#b8caff88', x + Math.cos(angle) * 11, y + Math.sin(angle) * 11, 2, 2);
		}
		if (i === task.next) diamond(c, x, y, 3, '#fff');
	});
	if (task.kind === 'stealth') l.eyes.forEach(({ x, y }, i) => {
		const color = task.blind[i] ? '#514a72' : task.seen === i ? red : gold;
		if (!task.blind[i]) {
			const cone = [x, y];
			for (let j = -10; j <= 10; j++) {
				const a = gaze(i, w.time) + j * EYE_HALF / 10;
				let d = 8;
				for (; d < EYE_REACH; d += 6)
					if (blocks(w.terrain, Math.floor((x + d * Math.cos(a)) / TILE), Math.floor((y + d * Math.sin(a)) / TILE))) break;
				cone.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
			}
			poly(c, color + '55', cone);
		}
		ellipse(c, color, x, y, 8, 5);
		ellipse(c, '#190f2e', x, y, 3, 4);
	});
	if (l.socket) {
		const { x, y } = l.socket;
		rect(c, '#201735', x - 12, y - 6, 24, 6);
		for (const d of [-1, 1]) rect(c, gold, x + d * 10, y - 16, 3, 16);
		diamond(c, x, y - 13, 6, '#ffffff88');
	}
	if (task.kind === 'guard' || task.kind === 'courier' || task.kind === 'escort') {
		const p = task.kind === 'guard' ? l.ward! : task.at;
		const y = p.y - (task.kind === 'guard' ? 15 : task.kind === 'escort' || task.placed ? 0 : 10);
		const r = task.kind === 'guard' ? 13 : 8;
		diamond(c, p.x, y, r + 3, '#10152e');
		diamond(c, p.x, y, r, gold);
		diamond(c, p.x, y, r - 3, '#ff6b42');
		diamond(c, p.x, y, r - 5, '#fffeca');
	}
	if (task.kind === 'flee' && w.mission.goal.kind === 'flee') {
		const wide = l.w * TILE, tall = l.h * TILE;
		if (w.mission.goal.from === 'left') {
			rect(c, '#470655eb', 0, 0, task.edge, tall);
			rect(c, '#ff4ca0', task.edge - 3, 0, 3, tall);
		} else {
			rect(c, '#470655eb', 0, task.edge, wide, tall - task.edge);
			rect(c, '#ff4ca0', 0, task.edge, wide, 3);
		}
	}
}

function pointer(c: Ink, w: World, x: number, y: number, width: number, height: number) {
	const hero = middle(w.knight);
	const arrow = (p: Point | null, color: string) => {
		if (!p || (p.x > x && p.x < x + width && p.y > y && p.y < y + height)) return;
		c.save();
		c.translate(Math.max(x + 10, Math.min(p.x, x + width - 10)), Math.max(y + 12, Math.min(p.y, y + height - 12)));
		c.rotate(Math.atan2(p.y - hero.y, p.x - hero.x));
		poly(c, '#081028', [-6, -6, 8, 0, -6, 6]);
		poly(c, color, [-4, -4, 5, 0, -4, 4]);
		c.restore();
	};
	arrow(lead(w), '#ffdb8f');
	if (w.charms.includes('survey')) {
		const distance = (p: Point) => Math.hypot(hero.x - p.x, hero.y - p.y);
		const shards = w.level.shards.filter((_, i) => !w.taken.includes(i));
		arrow(shards.sort((a, b) => distance(a) - distance(b))[0], '#66ffe8');
	}
}
