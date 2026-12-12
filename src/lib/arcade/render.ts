import { BOSS_ART } from './boss-art.ts';
import { chorusLinks, chorusLive, gapOf, HAND_REACH, HAND_WARN, laneHot, LANE_W, RING_R, vigor, type Boss } from './bosses.ts';
import { shut, solid, wire, wires } from './foes.ts';
import { coreOpen } from './goals.ts';
import { FLARE_R, flying, WALL_REACH, WALL_Y, wingmen } from './pilot.ts';
import { banked, INK, PALETTE, RAMPS, type Pix } from './pixel.ts';
import { sky } from './skies.ts';
import { ALLY_ART, FOE_ART, PICKUP_ART, SHIP_ART, WRECK_ART } from './sprites.ts';
import { POD_LIFE, STRIKE_W, STRIKE_WARN, VENT_W, ventState, voidState, WALL_H } from './terrain.ts';
import { clamp, H, W, type Event, type Game, type Vec } from './world.ts';
import type { CampaignId } from './campaigns.ts';
import type { ShipId } from './ships.ts';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const blue = '#82deff', hot = '#ff6067', green = '#72ffcb', gold = '#ffd16f', white = '#effaff';
const cache = new WeakMap<Pix, HTMLCanvasElement>();
const banks = new WeakMap<Pix, Pix[]>();

function bitmap(p: Pix) {
	const cached = cache.get(p);
	if (cached) return cached;
	const canvas = document.createElement('canvas');
	canvas.width = p.w;
	canvas.height = p.h;
	const ctx = canvas.getContext('2d')!;
	const pixels = ctx.createImageData(p.w, p.h);
	const rgb = PALETTE.map((hex) => parseInt(hex.slice(1), 16));
	p.data.forEach((index, i) => {
		if (!index) return;
		const n = rgb[index];
		pixels.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], i * 4);
	});
	ctx.putImageData(pixels, 0, 0);
	cache.set(p, canvas);
	return canvas;
}

export function paintIcon(canvas: HTMLCanvasElement, pix: Pix) {
	canvas.width = pix.w;
	canvas.height = pix.h;
	canvas.getContext('2d')!.drawImage(bitmap(pix), 0, 0);
}

function sprite(c: Ctx, p: Pix, x: number, y: number, scale = 1) {
	c.drawImage(bitmap(p), Math.round(x - p.w * scale / 2), Math.round(y - p.h * scale / 2), p.w * scale, p.h * scale);
}

function box(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
	c.fillStyle = color;
	c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function line(c: Ctx, x: number, y: number, x2: number, y2: number, color: string, width = 1) {
	c.strokeStyle = color;
	c.lineWidth = width;
	c.beginPath();
	c.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5);
	c.lineTo(Math.round(x2) + 0.5, Math.round(y2) + 0.5);
	c.stroke();
}

function arc(c: Ctx, x: number, y: number, r: number, color: string, width = 1, start = 0, end = TAU) {
	c.beginPath();
	c.arc(x, y, r, start, end);
	c.strokeStyle = color;
	c.lineWidth = width;
	c.stroke();
}

function label(c: Ctx, x: number, y: number, text: string, color: string) {
	c.font = 'bold 8px monospace';
	c.textAlign = 'center';
	c.fillStyle = INK;
	c.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
	c.fillStyle = color;
	c.fillText(text, Math.round(x), Math.round(y));
}

function bar(c: Ctx, x: number, y: number, width: number, fraction: number, color: string) {
	box(c, x - width / 2 - 1, y - 1, width + 2, 4, INK);
	box(c, x - width / 2, y, width, 2, '#424256');
	box(c, x - width / 2, y, width * clamp(fraction, 0, 1), 2, color);
}

function link(c: Ctx, a: Vec, b: Vec, state: 'off' | 'warm' | 'live') {
	if (state === 'off') return;
	if (state === 'warm') c.setLineDash([3, 3]);
	else line(c, a.x, a.y, b.x, b.y, hot, 5);
	line(c, a.x, a.y, b.x, b.y, state === 'warm' ? gold : white);
	c.setLineDash([]);
}

function danger(c: Ctx, x: number, y: number, w: number, h: number, live: boolean) {
	box(c, x, y, w, h, live ? '#ed37448c' : '#fc644728');
	c.strokeStyle = live ? white : gold;
	c.lineWidth = 1;
	if (!live) c.setLineDash([3, 4]);
	c.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, w, h);
	c.setLineDash([]);
	if (live) {
		if (w > h) box(c, x, y + h / 2 - 1, w, 3, '#ffe896');
		else box(c, x + w / 2 - 1, y, 3, h, '#ffe896');
	}
}

function environment(c: Ctx, g: Game, clock: number) {
	for (const t of g.terrain) {
		switch (t.k) {
			case 'wreck': {
				const frames = WRECK_ART[t.art];
				const angle = (t.turn / TAU % 1 + 1) % 1;
				sprite(c, frames[Math.floor(angle * frames.length)], t.x, t.y, 1.5);
				break;
			}
			case 'vent': {
				const { warn, hot } = ventState(t);
				if (warn) danger(c, t.x - VENT_W / 2, -1, VENT_W, H + 2, hot > 0.12);
				box(c, t.x - VENT_W / 2, H - 4, VENT_W, 4, warn ? gold : '#93452f');
				break;
			}
			case 'storm':
				for (const s of t.strikes) if (s.t >= 0) {
					const start = s.at - STRIKE_W / 2;
					if (s.axis === 'x') danger(c, start, -1, STRIKE_W, H + 2, s.t > STRIKE_WARN);
					else danger(c, -1, start, W + 2, STRIKE_W, s.t > STRIKE_WARN);
				}
				break;
			case 'void': {
				const v = voidState(t);
				for (const z of v.zones) {
					if (v.gone) box(c, z.x, z.y, z.w, z.h, '#020105');
					else danger(c, z.x, z.y, z.w, z.h, false);
					for (let y = z.y; y < z.y + z.h; y += 7) {
						box(c, z.x, y, z.w * v.warn, 1, v.gone ? '#381133' : '#fb6a6755');
					}
					label(c, z.x + z.w / 2, z.y + z.h / 2, v.gone ? 'VOID' : 'LEAVE', hot);
				}
				break;
			}
			case 'current':
				for (let i = 0; i < 32; i++) {
					const x = ((i * 67 + clock * t.now) % W + W) % W;
					const y = (i * 47) % H;
					line(c, x, y, x - Math.sign(t.now) * 8, y, '#77eaff68');
					line(c, x, y, x - Math.sign(t.now) * 2, y - 2, '#77eaff90');
				}
				break;
			case 'lamp': arc(c, t.x, t.y, t.r, '#b7d9fe65'); box(c, t.x - 1, t.y - 1, 3, 3, gold); break;
			case 'well':
				for (let i = 0; i < 3; i++) {
					const a = i * TAU / 3 + clock * 1.5;
					arc(c, t.x, t.y, 15 + i * 5, '#d27fffaa', 1, a, a + 2);
				}
				arc(c, t.x, t.y, 5, INK, 10);
				arc(c, t.x, t.y, 9, '#fc8cc9', 2);
				break;
			case 'mirror': {
				const dx = Math.cos(t.angle) * t.len / 2, dy = Math.sin(t.angle) * t.len / 2;
				line(c, t.x - dx, t.y - dy, t.x + dx, t.y + dy, '#6672ec', 4);
				line(c, t.x - dx, t.y - dy, t.x + dx, t.y + dy, white, t.flash ? 3 : 1);
				break;
			}
			case 'pod':
				arc(c, t.x, t.y, 5, t.flash ? white : '#814675', 8);
				arc(c, t.x, t.y, 8, hot, 2, 0, TAU * t.swell / POD_LIFE);
				box(c, t.x - 2, t.y - 2, 4, 4, '#ffb8cc');
				break;
			case 'wall': {
				const y = t.y - WALL_H / 2;
				for (const [x, width] of [[0, t.gapX - t.gap / 2], [t.gapX + t.gap / 2, W - t.gapX - t.gap / 2]]) {
					box(c, x, y, width, WALL_H, '#694636');
					box(c, x, y + WALL_H - 2, width, 2, gold);
					for (let i = 4; i < width - 5; i += 8) line(c, x + i, y + 1, x + i - 4, y + 6, '#c79970', 3);
				}
				break;
			}
		}
	}
	for (const m of g.marks) danger(c, m.x - m.w / 2, m.y - m.h / 2, m.w, m.h, false);
}

function objectives(c: Ctx, g: Game) {
	const { goal, wave } = g;
	const zone = goal.zones[goal.done];
	if (zone) {
		arc(c, zone.x, zone.y, zone.r, '#57ffce77', 3);
		arc(c, zone.x, zone.y, zone.r, green, 3, -Math.PI / 2, TAU * zone.fill - Math.PI / 2);
		label(c, zone.x, zone.y - 10, 'HOLD', green);
	}
	if (wave.goal.k === 'gates') for (const gate of goal.gates) {
		const half = wave.goal.width / 2;
		const color = gate.result === 'missed' ? hot : green;
		line(c, gate.x - half, gate.y, gate.x + half, gate.y, color);
		for (const sign of [-1, 1]) box(c, gate.x + half * sign - 2, gate.y - 7, 4, 14, color);
		label(c, gate.x, gate.y - 4, String(gate.n), color);
	}
	for (const ally of goal.allies) if (ally.hull > 0) {
		sprite(c, ALLY_ART[ally.kind], ally.x, ally.y);
		bar(c, ally.x, ally.y - ally.h / 2 - 5, ally.w, ally.hull / ally.max, ally.flash ? hot : green);
	}
	const core = goal.core;
	if (core) {
		sprite(c, BOSS_ART.escapement.core[0], core.x, core.y);
		if (!coreOpen(g)) arc(c, core.x, core.y, 19, blue, 2);
		bar(c, core.x, core.y - 21, 36, core.hp / core.max, core.flash ? white : hot);
	}
}

function guardian(c: Ctx, b: Boss) {
	const art = BOSS_ART[b.id];
	const live = b.parts.filter((p) => p.hp > 0);
	const vital = live.find((p) => p.vital && p.key !== 'claw');
	for (const l of b.lanes) if (l.t >= 0) danger(c, l.x - LANE_W / 2, -1, LANE_W, H + 2, laneHot(l));
	for (const h of b.hands) {
		const at = (r: number) => ({ x: b.x + Math.cos(h.angle) * r, y: b.y + Math.sin(h.angle) * r });
		link(c, at(18), at(HAND_REACH), h.t > HAND_WARN ? 'live' : 'warm');
	}
	if (b.id === 'choir') for (const [a, d] of chorusLinks(b)) link(c, a, d, chorusLive(b));
	if (b.id === 'escapement') {
		for (const [r, color] of [[RING_R - 2, '#84523b'], [RING_R + 1, gold]] as const)
			arc(c, b.x, b.y, r, color, 4, b.angle + gapOf(b), b.angle + TAU - gapOf(b));
	}
	if (b.id === 'wreckwright' || b.id === 'broodmatron') for (const p of live) {
		line(c, b.x, b.y, p.x, p.y, b.id === 'wreckwright' ? '#8b6951' : '#578a37', 5);
	}
	if ('body' in art && vital) {
		const frame = b.id === 'crucible' ? Math.round(vital.t * 2) : Number(vital.open);
		sprite(c, art.body[frame], b.x, b.y);
	}
	for (const [i, p] of [...live].reverse().entries()) {
		switch (p.key) {
			case 'claw': sprite(c, BOSS_ART.wreckwright.claw[Number(p.angle > 0)], p.x, p.y); break;
			case 'head': sprite(c, BOSS_ART.leviathan.head[(Math.round(p.angle / TAU * 16) + 16) % 16], p.x, p.y); break;
			case 'coil': sprite(c, (p.t > 0 ? BOSS_ART.leviathan.lit : BOSS_ART.leviathan.coils)[Math.max(0, 3 - i)], p.x, p.y); break;
			case 'shard': sprite(c, BOSS_ART.accretor.shards[i % 4], p.x, p.y); break;
			case 'pylon': sprite(c, BOSS_ART.choir.pylon[Number(chorusLive(b) !== 'off')], p.x, p.y); break;
			case 'sac': sprite(c, BOSS_ART.broodmatron.sacs[Math.min(2, Math.floor(p.t / 2))], p.x, p.y); break;
			case 'core': if (b.id === 'escapement') sprite(c, BOSS_ART.escapement.core[b.phase % BOSS_ART.escapement.core.length], p.x, p.y); break;
			case 'eye': sprite(c, BOSS_ART.unwritten.eye[Math.round(p.t * 3)], p.x, p.y); break;
			case 'true': sprite(c, BOSS_ART.parallax.true, p.x, p.y); break;
			case 'false': sprite(c, b.id === 'parallax' ? BOSS_ART.parallax.false : BOSS_ART.unwritten.false, p.x, p.y); break;
		}
		if (p.flash) arc(c, p.x, p.y, p.r, p.open ? white : blue, 2);
		if (p.open && p.hp < p.max && live.length > 1) bar(c, p.x, p.y - p.r - 3, p.r * 2, p.hp / p.max, gold);
	}
	bar(c, W / 2, 4, W - 14, vigor(b), hot);
}

function fleet(c: Ctx, g: Game, clock: number) {
	for (const [a, b] of wires(g)) link(c, a, b, wire(g));
	for (const f of g.foes) {
		if (f.mode.k === 'wait') continue;
		const { x, y, kind, r } = f;
		const frames = FOE_ART[kind];
		const frame = clock ? Math.floor(clock * 5 + f.id * 0.7) % frames.length : 0;
		if (f.mode.k === 'warp') arc(c, x, y, r + 6, '#b195fd');
		c.globalAlpha = solid(f) ? 1 : 0.32;
		sprite(c, frames[frame], x, y);
		c.globalAlpha = 1;
		if (f.flash > 0) arc(c, x, y, r, white, 2);
		if (shut(g, f)) arc(c, x, y, r + 2, blue, 2);
		else if (kind === 'node' || f.quarry || f.cargo) arc(c, x, y, r + 3, gold);
		if (kind === 'node' && g.wave.goal.k === 'sequence') label(c, x, y - 11, String(f.order + 1), shut(g, f) ? blue : gold);
		if (kind === 'turret') line(c, x, y, x + Math.cos(f.heading) * 10, y + Math.sin(f.heading) * 10, hot, 2);
		if (kind === 'gunner' && f.gauge > 0) arc(c, x, y + 5, 1 + f.gauge * 3, gold, 2);
		if (kind === 'mender' && f.gauge > 0) {
			const mate = g.foes.find((m) => m.id === f.mate);
			if (mate) line(c, x, y, mate.x, mate.y, green, 2);
		}
		if (f.hp < f.max && f.max > 3) bar(c, x, y + r + 2, r * 2, f.hp / f.max, hot);
	}
}

function pilot(c: Ctx, g: Game, clock: number) {
	if (!flying(g)) return;
	const s = g.ship;
	const { x, y, id } = s;
	const hull = SHIP_ART[id];
	if (!banks.has(hull)) banks.set(hull, [banked(hull, -1), hull, banked(hull, 1)]);
	if (s.special > 0) {
		if (id === 'basic') arc(c, x, y, clock ? FLARE_R * (1 - s.special * 2) : FLARE_R, blue, 2);
		if (id === 'heavy') line(c, x - WALL_REACH, y - WALL_Y, x + WALL_REACH, y - WALL_Y, green, 4);
		if (id === 'twin') sprite(c, hull, W - x, y);
		if (s.decoy) sprite(c, hull, s.decoy.x, s.decoy.y);
		if (id === 'swift' && clock) line(c, x, y, x - s.dash.x * 28, y - s.dash.y * 28, '#92deff99', 7);
	}
	for (const p of wingmen(g)) sprite(c, SHIP_ART.basic, p.x, p.y, 0.5);
	if (g.mods.static) arc(c, x, y, 34, '#62bff344');
	if (s.shield || s.safe > 0) arc(c, x, y, 14, s.safe ? white : blue);
	box(c, x - 1, y + 9, 3, 4 + Math.sin(clock * 36) * 2, blue);
	c.globalAlpha = s.decoy ? 0.6 : 1;
	sprite(c, banks.get(hull)![clock ? Math.round(s.lean) + 1 : 1], x, y);
	c.globalAlpha = 1;
	box(c, x - 1, y - 1, 3, 3, white);
}

function shots(c: Ctx, g: Game, clock: number) {
	for (const p of g.pickups) {
		const art = PICKUP_ART[p.kind];
		sprite(c, 'data' in art ? art : art[Math.floor(clock * 4) % art.length], p.x, p.y);
		if (p.needed) arc(c, p.x, p.y, 10, green);
	}
	for (const s of g.shots) {
		const w = s.look === 'slug' ? 4 : 2;
		box(c, s.x - w / 2 - 1, s.y - 4, w + 2, 9, '#1168ad');
		box(c, s.x - w / 2, s.y - 4, w, 6, s.look === 'seeker' ? green : white);
	}
	for (const a of g.arcs) line(c, a.from.x, a.from.y, a.to.x, a.to.y, blue, 2);
	for (const b of g.bolts) {
		const { x, y, r, look } = b;
		if (look === 'needle') line(c, x, y, x - b.vx * 0.05, y - b.vy * 0.05, hot, 3);
		if (look === 'mine') {
			line(c, x - 5, y - 5, x + 5, y + 5, gold, 2);
			line(c, x + 5, y - 5, x - 5, y + 5, gold, 2);
		}
		arc(c, x, y, r, '#320e28', 3);
		arc(c, x, y, r - 0.75, look === 'split' ? '#ff77e0' : hot, 2);
		box(c, x - 1, y - 1, 2, 2, gold);
		if (look === 'bomb') arc(c, x, y, 6, gold, 1, 0, Math.min(1, b.fuse) * TAU);
	}
}

type Burst = Vec & { start: number; size: number; color: string };
export function createView(canvas: HTMLCanvasElement, reduced: boolean) {
	const c = canvas.getContext('2d')!;
	c.imageSmoothingEnabled = false;
	const mask = document.createElement('canvas');
	mask.width = W;
	mask.height = H;
	const shade = mask.getContext('2d')!;
	let bursts: Burst[] = [];
	function light(p: Vec, r: number) {
		const fade = shade.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 1.4);
		fade.addColorStop(0, '#000');
		fade.addColorStop(1, '#0000');
		shade.fillStyle = fade;
		shade.fillRect(0, 0, W, H);
	}
	return {
		event(e: Event, t: number) {
			if (e.kind === 'kill' || e.kind === 'blast' || e.kind === 'bossDown' || e.kind === 'graze' || e.kind === 'blocked') {
				const color = e.kind === 'blast' ? RAMPS[e.hue][3] : e.kind === 'kill' ? gold : blue;
				bursts.push({ x: e.x, y: e.y, start: t, size: 'r' in e ? e.r : e.kind === 'bossDown' ? 46 : 4, color });
			}
		},
		draw(g: Game) {
			const clock = reduced ? 0 : g.t;
			c.save();
			c.drawImage(bitmap(sky(g.legs[g.leg].campaign)), 0, 0);
			box(c, 0, 0, W, H, '#0306149e');
			if (clock && g.shake) c.translate(Math.round(Math.sin(clock * 91) * 1.6), Math.round(Math.cos(clock * 80)));
			for (let i = 0; i < 60; i++) box(c, (i * 197) % W, (i * 43 + clock * (6 + i % 9)) % H, 1, 1, '#bedfff77');
			environment(c, g, clock);
			fleet(c, g, clock);
			if (g.boss) guardian(c, g.boss);
			const dark = g.terrain.find((t) => t.k === 'dark');
			if (dark) {
				shade.globalCompositeOperation = 'source-over';
				shade.clearRect(0, 0, W, H);
				box(shade, 0, 0, W, H, '#02020aef');
				shade.globalCompositeOperation = 'destination-out';
				light(g.ship, dark.sight);
				for (const t of g.terrain) if (t.k === 'lamp') light(t, t.r);
				if (g.boss) light(g.boss, 56);
				c.drawImage(mask, 0, 0);
			}
			objectives(c, g);
			shots(c, g, clock);
			pilot(c, g, clock);
			bursts = bursts.filter((b) => g.t - b.start < 0.35);
			for (const b of bursts) {
				const u = (g.t - b.start) / 0.35;
				c.globalAlpha = 1 - u;
				const r = b.size * (reduced ? 0.7 : 0.3 + u);
				arc(c, b.x, b.y, r, b.color, 2);
				if (!reduced) for (let i = 0; i < 11; i++) {
					const d = r * (1.1 + 0.3 * (i % 3));
					box(c, b.x + Math.cos(i * 4) * d, b.y + Math.sin(i * 4) * d, 2, 2, white);
				}
			}
			c.globalAlpha = 1;
			for (const f of g.floats) label(c, f.x, f.y, f.text, f.warm ? gold : white);
			c.restore();
		}
	};
}

/** The flight deck uses the same sector art and selected hull as the mission. */
export function attract(canvas: HTMLCanvasElement, sector: CampaignId, ship: ShipId, t: number) {
	const c = canvas.getContext('2d')!;
	c.imageSmoothingEnabled = false;
	c.drawImage(bitmap(sky(sector)), 0, 0);
	const y = 200 + Math.sin(t * 1.6) * 3;
	for (let i = 0; i < 70; i++) {
		const x = (i * 113) % W;
		box(c, x, (i * 57 + t * (13 + i % 24)) % H, 1, i % 9 === 0 ? 4 : 1, '#c7eaffad');
	}
	for (let i = 0; i < 3; i++) {
		const w = 9 - i * 3;
		box(c, 120 - w / 2, y + 22, w, 45 + i * 10 + 3 * Math.sin(t * 17), ['#366fe4', blue, white][i]);
	}
	wordmark(c);
	sprite(c, SHIP_ART[ship], 120, y, 3);
	for (let i = 0; i < 2; i++) sprite(c, SHIP_ART.basic, i ? 183 : 57, y + 37 + Math.cos(t * 1.7 + i) * 3, 1.5);
}

const letters: Record<string, number[]> = {
	C: [15, 17, 16, 16, 16, 17, 15], O: [14, 17, 17, 17, 17, 17, 14],
	S: [15, 16, 16, 14, 1, 1, 30], M: [17, 27, 31, 21, 17, 17, 17],
	I: [31, 4, 4, 4, 4, 4, 31], A: [14, 17, 17, 31, 17, 17, 17],
	R: [30, 17, 17, 30, 20, 18, 17], D: [30, 17, 17, 17, 17, 17, 30],
	E: [31, 16, 16, 30, 16, 16, 31]
};

function wordmark(c: Ctx) {
	const chrome = ['#f4ffff', '#cee8f5', '#acbadb', '#7194b5', '#284b7a', '#79d3ff', '#d1ffff'];
	const iris = ['#edffff', '#85ffdc', '#58daf7', '#55a7fd', '#7f75ee', '#b992f4', '#ffc2ef'];
	for (const [row, word] of ['COSMIC', 'ARCADE'].entries()) {
		for (const depth of [4, 2, 0]) [...word].forEach((ch, i) => {
			let y = 0;
			for (const bits of letters[ch]) {
				for (let x = 0; x < 5; x++) if (bits & (16 >> x)) {
					const color = depth === 4 ? '#020611' : depth ? '#26355d' : (row ? iris : chrome)[y];
					box(c, 27 + i * 31 + x * 5 + (6 - y), 33 + row * 41 + y * 5 + depth, 6, 5, color);
				}
				y++;
			}
		});
	}
}
