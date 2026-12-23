import { battlefield, portrait, type Cut } from './encounter-art.ts';
import { foundations } from './foundations.ts';
import { beacon, belt, bloom, eclipse, lift, magma, portal, spikes } from './relics-art.ts';
import { knightArt, SHOT, type Motion } from './hero.ts';
import { foeArt, line, poly, rect, type Ink } from './art.ts';
import { bossArt } from './wardens.ts';
import { affliction, vortex, boltArt, debris, impactArt, IMPACT, type Impact } from './shots.ts';
import { createBiome, palettes } from './biomes.ts';
import { beamHeat, type Point } from './atlas.ts';
import { airborne, mineOrigin, wallOrigin } from './bosses.ts';
import { sightline } from './foes.ts';
import { EYE_HALF, EYE_REACH, gaze, goalMet, lead, ringOrder } from './tasks.ts';
import { ventHeat } from './sim.ts';
import { blocks, STEP, T, TILE } from './physics.ts';
import { middle, type Tint, type World } from './world.ts';

function ellipse(c: Ink, color: string, x: number, y: number, rx: number, ry: number) {
	for (let row = -ry; row <= ry; row++) {
		const dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (row * row) / (ry * ry))));
		rect(c, color, x - dx, y + row, dx * 2 + 1, 1);
	}
}
export function createScene(canvas: HTMLCanvasElement, w: World, fitLevel = false, touch = () => false) {
	const drawFoundations = foundations(w.level);
	const c = canvas.getContext('2d', { alpha: false })!;
	const theme = w.level.theme,
		p = palettes[theme],
		biome = createBiome(w.level, w.mission.slot);
	const back = new Image();
	back.src = '/arcade/' + theme + '.webp';
	const camera = { x: NaN, y: NaN, time: 0, width: 0, height: 0, lead: 0 };
	const motion: Motion = { stride: 0, landing: 0, recoil: 0, shot: 0, heavy: false };
	const echoes: { x: number; y: number; face: 1 | -1; life: number }[] = [];
	let kick = 0;
	let recovery: { from: Point; camera: Point } | undefined;
	const impacts: Impact[] = [];
	const arcs: { from: Point; to: Point; life: number }[] = [];
	const particles: { x: number; y: number; dx: number; dy: number; gravity: number; life: number; color: string }[] = [];
	const colors: Record<Tint, string> = {
		teal: '#57ffe5', gold: '#ffcd73', ember: '#ff7c68', violet: '#ce91ff', ice: '#b8e7ff', stone: p.edge, green: '#9fff8a'
	};
	function effects(reduced: boolean) {
		const k = w.knight;
		if (k.ground) motion.stride += Math.abs(k.vx) * STEP;
		motion.shot = k.fired ? SHOT : Math.max(0, motion.shot - 1);
		if (k.fired) motion.heavy = k.fired === 'charged' || (k.gear.mastery?.flux === 4 && k.cells === 0);
		const reset = w.fx.find(fx => fx.style === 'return');
		recovery = reset ? { from: reset.from, camera: { x: camera.x, y: camera.y } } : undefined;
		if (reset) motion.shot = motion.stride = camera.lead = 0;
		if (reduced || reset) {
			motion.landing = motion.recoil = kick = arcs.length = impacts.length = echoes.length = particles.length = 0;
			return;
		}
		motion.landing = k.landed ? 5 : Math.max(0, motion.landing - 1);
		motion.recoil = Math.max(0, motion.recoil - 1);
		kick = Math.max(0, kick - 1);
		for (const event of w.events) {
			if (event.cue === 'hit' || event.cue === 'clang') kick = k.attack?.combo === 2 ? 5 : 2;
			if (event.cue === 'counter') {
				const at = middle(k);
				impacts.push({ x: at.x + k.face * 8, y: at.y, life: IMPACT, face: k.face, heavy: true });
			}
			if (event.cue === 'finish' || event.cue === 'quake') kick = 5;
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
			f.dy += f.gravity;
			if (--f.life <= 0) particles.splice(i, 1);
		}
		for (let i = impacts.length - 1; i >= 0; i--)
			if (--impacts[i].life <= 0) impacts.splice(i, 1);
		const hit = w.events.some(e => e.cue === 'hit' || e.cue === 'finish' || e.cue === 'clang');
		for (let i = arcs.length - 1; i >= 0; i--) if (--arcs[i].life <= 0) arcs.splice(i, 1);
		for (const fx of w.fx) {
			if (fx.style === 'return') continue;
			if (fx.style === 'arc') {
				arcs.push({ from: fx.from, to: fx.to, life: 8 });
				continue;
			}
			const { weapon } = fx;
			const profile = weapon && debris[weapon];
			const face = weapon ? Math.sign(fx.x - k.x - k.w/2) || k.face : k.face;
			const spark = fx.style === 'spark';
			if ((weapon || (hit && spark)) && impacts.length < 6) {
				const heavy = fx.tint === 'gold' || (k.attack?.weapon === weapon && (k.attack?.heavy || k.attack?.combo === 2));
				impacts.push({ x: fx.x, y: fx.y, life: IMPACT, face, heavy, weapon });
			}
			for (let i = 0; i < fx.n && particles.length < 180; i++) {
				const angle = i * Math.PI * 2 / fx.n;
				const speed = fx.style === 'ring' ? 1.6 : spark ? 1.5 + i % 4 : 0.4 + i % 5 * 0.35;
				const dx = Math.cos(angle) * speed + (spark ? face : 0);
				const dy = fx.style === 'dust' ? -0.4 : Math.sin(angle) * speed * (profile?.spread ?? 1) - (profile?.lift ?? .4);
				const color = profile && (fx.tint !== 'stone' || i % 2) ? profile.colors[1 + i % 2] : colors[fx.tint];
				const life = spark && weapon !== 'hammer' ? 7 + i % 5 : 14 + i % 9;
				particles.push({ x: fx.x, y: fx.y, dx, dy, gravity: profile?.gravity ?? .045, life, color });
			}
		}
	}
	function draw(reduced: boolean, cut?: Cut, progress = 1) {
		const bounds = canvas.getBoundingClientRect();
		// The window grows on wide displays and gains vertical look-ahead on portrait phones.
		const handheld = touch();
		const ratio = Math.max(handheld ? .45 : .65, Math.min(handheld ? 3.5 : 2.4, bounds.width / Math.max(1, bounds.height)));
		const width = fitLevel ? w.level.w * TILE : handheld
			? Math.max(196, Math.round(166 * ratio))
			: ratio < 1.25 ? 248 : Math.round(192 * ratio);
		const height = fitLevel ? w.level.h * TILE : Math.round(width / ratio);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		c.imageSmoothingEnabled = false;
		const k = w.knight,
			t = reduced ? 0 : w.time;
		// Follow simulation time so a hit stop also holds the camera on high refresh displays.
		const elapsed = (w.time - camera.time) / STEP;
		const snap = reduced || camera.width !== width || camera.height !== height;
		camera.time = w.time;
		camera.width = width;
		camera.height = height;
		const span = w.level.w * TILE - width;
		const ahead = Math.sign(k.vx) * Math.min(Math.abs(k.vx) * .18, width * .09);
		camera.lead = reduced ? 0 : camera.lead + (ahead - camera.lead) * (1 - .91 ** elapsed);
		// Show scenery beyond the level edges so the knight stays clear of the thumb pads.
		const gutter = handheld && ratio > 1 ? Math.round(width * .30) : 0;
		const targetX = span < -2 * gutter ? span / 2 : Math.max(-gutter, Math.min(span + gutter, k.x + k.w / 2 + camera.lead - width * .5));
		const targetY =
			height > w.level.h * TILE
				? (w.level.h * TILE - height) * 0.75
				: Math.max(0, Math.min(w.level.h * TILE - height, k.y - height * 0.57));
		// Hit stop pauses world time. Use the recovery clock to settle the camera
		// before controls return, fading across long gaps instead of panning through walls.
		const phase = reduced ? 1 : progress;
		let fade = 0;
		if (recovery && !snap && phase < .8) {
			const start = recovery.camera;
			const u = phase / .8;
			const far = Math.abs(start.x - targetX) > width / 2 || Math.abs(start.y - targetY) > height / 2;
			const blend = far ? Number(u >= .5) : u * u * (3 - 2 * u);
			if (far) fade = Math.min(1, Math.min(u, 1 - u) * 2.4);
			camera.x = start.x + (targetX - start.x) * blend;
			camera.y = start.y + (targetY - start.y) * blend;
		} else {
			camera.x = snap || recovery || Math.abs(camera.x - targetX) > width
				? targetX : camera.x + (targetX - camera.x) * (1 - .86 ** elapsed);
			camera.y = snap || recovery || Math.abs(camera.y - targetY) > height
				? targetY : camera.y + (targetY - camera.y) * (1 - .84 ** elapsed);
		}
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
		// The full-height foreground towers obscure a court only five tiles tall.
		if (!fitLevel) biome.backdrop(c, x, y, width, height, t);
		else rect(c, '#080e2840', 0, 0, width, height);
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
					belt(c, xx, yy, code === T.BELT_L ? -1 : 1, t);
				} else if (code === T.WIND_L || code === T.WIND_R) {
					const d = code === T.WIND_L ? -1 : 1;
					const at = xx + ((Math.floor(t * 35) * d + ty * 21) % 16 + 16) % 16;
					rect(c, '#a2d9ff99', at, yy + (tx + ty) % 12, 6, 1);
				} else if (code === T.SOLID || code === T.FALSE || code === T.BREAK || code === T.CRUMBLE || code === T.PLATE) {
					biome.masonry(c, w.terrain, tx, ty);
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
					biome.ledge(c, tx, ty);
				} else if (code === T.SPIKE) {
					spikes(c, xx, yy);
				} else if (code === T.LAVA) {
					magma(c, xx, yy, t);
				} else if (code === T.DRAFT || code === T.LOWG) {
					if ((tx + ty) % 3 === 0) {
						const dy = (Math.floor(t * 17) + ty * 3) % 12;
						rect(c, code === T.DRAFT ? '#b29b89' : '#97bfac', xx + 6, yy + 12 - dy, 1, code === T.DRAFT ? 5 : 1);
						if (code === T.DRAFT) rect(c, p.metal, xx + 5, yy + 13 - dy, 3, 1);
					}
				} else if (code === T.BULB || code === T.POD) {
					bloom(c, xx + 8, yy, code === T.POD, t);
				} else if (code === T.SUN || code === T.MOON) {
					eclipse(c, xx, yy, code === T.SUN, blocks(w.terrain, tx, ty));
				}
			}
		}
		drawFoundations(c, x, y, width, height);
		for (const [i, b] of w.level.beacons.entries())
			if (visible(b.x, b.y)) beacon(c, b.x, b.y, w.keep.beacon === i, t);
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
		if (e && visible(e.x, e.y)) portal(c, e.x, e.y, goalMet(w), t, p.edge);
		fixtures(c, w, t);
		if (w.rift) vortex(c, w.rift.x, w.rift.y, t);
		function flinch(target: { flash: number; x: number; w: number }, distance: number) {
			if (reduced || target.flash <= .05) return false;
			const away = Math.sign(target.x + target.w/2 - k.x - k.w/2);
			c.save();
			c.translate(away * Math.round(distance * (target.flash-.05)*10), target.flash > .1 ? -1 : 0);
			return true;
		}
		for (const f of w.foes) if (visible(f.x, f.y)) {
			const recoiling = flinch(f, 3);
			foeArt(c, f, t);
			if (recoiling) c.restore();
			affliction(c, f, t);
			if (f.id === w.astral?.elite) {
				diamond(c, f.x + f.w / 2, f.y - 13, 5, '#451448');
				diamond(c, f.x + f.w / 2, f.y - 13, 3, '#ffb34d');
			}
			if (f.warded) ward(c, f, t);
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
			battlefield(c, b, t);
			if (!airborne(b) && b.phase !== 'recover') aegis(c, b.x + b.w / 2, b.y + 15, b.face, t);
			if (b.phase === 'tell' && !b.ultimate) {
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
			const recoiling = flinch(b, 1);
			bossArt(c, b, t);
			if (recoiling) c.restore();
			affliction(c, b, t);
			for (const xx of [b.x0, b.x1 - 2])
				for (let yy = b.floor - 108; yy < b.floor; yy += 7) rect(c, '#ff99ab', xx, yy, 2, 3);
		}
		for (const b of w.bolts) if (visible(b.x, b.y)) boltArt(c, b, reduced);
		const returning = phase < 1 ? recovery : undefined;
		if (returning) {
			c.save();
			c.globalAlpha = Math.max(0, Math.min(1, (phase - .48) / .34));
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
		if (w.brace > 0) {
			const h = Math.ceil(w.brace * k.h);
			for (const x of [k.x - 4, k.x + k.w + 2])
				rect(c, w.brace >= 1 ? '#ffda73' : '#83eaff', x, k.y + k.h - h, 2, h);
		}
		if (returning) {
			c.restore();
			returnSpark(c, returning.from, middle(k), phase);
		}
		if (w.astral) {
			const { shots, affix, clock } = w.astral;
			const reach = affix === 'hunter' ? 160 : affix === 'shower' ? 70 : 32;
			for (const { x, y, vx, vy } of shots) {
				const length = Math.hypot(vx, vy);
				for (let d = 6; length && d < reach; d += 5)
					rect(c, '#ff8b72', x + vx * d / length, y + vy * d / length, 2, 2);
			}
			for (const { x, y } of affix === 'nova' ? shots.slice(0, 1) : shots) {
				diamond(c, x, y, 4 + 7 * clock, '#ff5a71');
				diamond(c, x, y, 3 + 7 * clock, '#311436');
				diamond(c, x, y, 2, '#ffda7d');
			}
		}
		if (!reduced) for (const { from, to, life } of arcs) {
			let last = from;
			for (let i = 1; i <= 8; i++) {
				const px = from.x + (to.x - from.x) * i / 8;
				const py = from.y + (to.y - from.y) * i / 8;
				const next = i === 8 ? to : { x: px + Math.sin(i * 8 + life) * 3, y: py + Math.cos(i * 3 + life) * 4 };
				if (life > 3) line(c, '#ea8b35', last.x - 1, last.y - 1, next.x - 1, next.y - 1, 3);
				line(c, life > 3 ? '#fffbd1' : '#ffe45e', last.x, last.y, next.x, next.y);
				last = next;
			}
		}
		if (!reduced) for (const impact of impacts) impactArt(c, impact);
		if (!reduced) for (const s of particles) {
			line(c, s.color, s.x, s.y, s.x - s.dx * 1.6, s.y - s.dy * 1.6);
			if (s.life > 6) rect(c, '#fffce4', s.x, s.y, 1, 1);
		}
		if (!reduced && motion.recoil) {
			const rim = motion.recoil * 2;
			for (let i = 0; i < rim; i++) {
				c.globalAlpha = (rim - i) / 28;
				rect(c, '#ff3655', x+i, y, 1, height);
				rect(c, '#ff3655', x+width-i-1, y, 1, height);
			}
			c.globalAlpha = 1;
		}
		pointer(c, w, x, y, width, height);
		c.restore();
		if (fade) {
			c.save();
			c.globalAlpha = fade;
			rect(c, p.night, 0, 0, width, height);
			c.restore();
		}
		if (cut && !reduced) portrait(c, cut, width, height);
	}
	return { draw, effects, back };
}

/** A curved pane of light on the side a warden guards. It is gone whenever they can be hurt from the front. */
function aegis(c: Ink, x: number, y: number, face: number, t: number) {
	for (let i = -5; i <= 5; i++) {
		const bow = Math.round(19 - i * i * .22), yy = y + i * 3;
		rect(c, '#2d5fa8', x + face * bow - 1, yy, 3, 3);
		rect(c, Math.abs(i) === 5 ? '#5fb4d8' : '#a0ede6', x + face * (bow + 1), yy, 1, 3);
		if ((i + Math.floor(t * 9) + 99) % 6 === 0) rect(c, '#ffffff', x + face * (bow + 1), yy, 1, 3);
	}
	for (const d of [-1, 1]) diamond(c, x + face * 14, y + d * 17, 2, '#ffdc8b');
}
/** A warded foe sits inside a turning violet cage. */
function ward(c: Ink, f: { x: number; y: number; w: number; h: number }, t: number) {
	const x = f.x + f.w / 2, y = f.y + f.h / 2, rx = f.w / 2 + 6, ry = f.h / 2 + 6;
	for (let i = 0; i < 28; i++) {
		const a = (i * Math.PI) / 14 + t * .7;
		rect(c, i % 7 < 2 ? '#fbe2ff' : '#b45cff', x + Math.cos(a) * rx, y + Math.sin(a) * ry, i % 7 < 2 ? 2 : 1, i % 7 < 2 ? 2 : 1);
	}
	for (const d of [-1, 1]) diamond(c, x + d * rx, y, 2, '#eb97ff');
	diamond(c, x, y - ry, 3, '#eb97ff');
}

function returnSpark(c: Ink, from: Point, to: Point, phase: number) {
	const u = Math.min(1, phase / .65);
	const x = from.x + (to.x - from.x) * u;
	const y = from.y + (to.y - from.y) * u - Math.sin(u * Math.PI) * 18;
	const radius = 4 + Math.sin(phase * Math.PI) * 10;
	c.save();
	c.globalAlpha = Math.min(1, (1 - phase) * 4);
	for (let i = 0; i < 10; i++) {
		const a = i * Math.PI / 5 + phase * 2;
		diamond(c, x + radius * Math.cos(a), y + radius * Math.sin(a), 1 + i % 2, phase < .2 ? '#ff8666' : '#65fff2');
	}
	diamond(c, x, y, 5, '#60cfff');
	diamond(c, x, y, 3, '#fff');
	c.restore();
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
		lift(c, ride, t);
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
