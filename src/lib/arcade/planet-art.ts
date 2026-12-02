import { H, W, ZONE_BOTTOM, ZONE_MID, ZONE_TOP, type Vec } from './sim.ts';
import {
	ANOMALY_WARN, CRATER_TIME, PLANETS, POD_R, RAKE_HALF, SLEET_HALF, TOLL_GAP, TOLL_HALF, TRACK, WIND_HALF, attackWarn,
	daysideFlare, rakePass, sleetVolley, sleetX, tollCloud, tollRadius,
	type Anomaly, type PlanetAttack, type PlanetId, type PlanetMove, type Ring
} from './planets.ts';

const FONT = 'ui-monospace, Menlo, Consolas, monospace';
const BODIES = {
	glass: [
		'╲╲                   ╱╱',
		' ╲╲ ╲             ╱ ╱╱ ',
		'  ╲╲ ╲  ▞▀▀▀▀▀▚  ╱ ╱╱  ',
		'╾──╲╲ ╲▞▓▒▓▒▓▒▓▚╱ ╱╱──╼',
		'    ╲╟█▓░●░░░●░▓█╢╱    ',
		'╾═╲╲╱╞▓▓▒╥◇╥▒▓▓╡╲╱╱═╼',
		'   ╳  ╲▓░╚╦╝░▓╱  ╳   ',
		' ╚╲╱╲  ╲██║██╱  ╱╲╱╝ ',
		'     ╲  ╲▙║▟╱  ╱     ',
		'         ╲╨╱         ',
		'          ▾          '
	],
	cinder: [
		'       ▐╲▓▒▓╱▌       ',
		'    ▞▓█▓▒▒╎▒▒▓█▓▚    ',
		' ▟█▓▓▒▓▜█████▛▓▒▓▓█▙ ',
		'▟█▓▒▓▛▀       ▀▜▓▒▓█▙',
		'█▓▒▓█╱▚╱▚╱▚╱▚╱▚█▓▒▓█',
		'▜▓▒▓█╲▓▒░●░▒▓╱█▓▒▓▛',
		' ▜█▓█╲▓▒┋▒▓╱█▓█▛ ',
		'  ░▜██▀▀▀▀▀██▛░  ',
		'    ▓▒╲▓▒▓╱▒▓    ',
		'      ░╲▒╱░      ',
		'        ┋        '
	],
	haze: [
		'            ◇            ',
		'         ╭──┴──╮         ',
		'       ╭─╯░▒▓▒░╰─╮       ',
		'     ╭─╯▒▒▓▓▓▒▒▒▒╰─╮     ',
		'    ╱▒▓████─████▓▒▒╲    ',
		'   ╱▒▓██░●░┼░●░██▓▒▒╲   ',
		'  ╱▒░▓██▓▒╱ ╲▒▓██▓░▒▒╲  ',
		' ╞══╤══╧═══◆═══╧══╤══╡ ',
		'  ╲▒╎▒╲┋╱▒║▒╲┋╱▒╎▒╱  ',
		'   ◌   ◌   ║   ◌   ◌   ',
		'           ◍           '
	]
} satisfies Record<PlanetId, string[]>;

function glyph(ctx: CanvasRenderingContext2D, mark: string, x: number, y: number, ink: string, size = 8) {
	ctx.font = `${size}px ${FONT}`;
	ctx.fillStyle = ink;
	ctx.fillText(mark, x, y);
}

/** Baked by the ASCII renderer. The low-contrast terrain stays behind threat marks. */
export function paintPlanet(ctx: CanvasRenderingContext2D, id: PlanetId): void {
	const { sky, earth } = PLANETS[id];
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H);
	const glow = ctx.createLinearGradient(0, 0, W * 0.35, H);
	glow.addColorStop(0, earth);
	glow.addColorStop(0.65, sky);
	ctx.globalAlpha = 0.6;
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, W, H);
	ctx.globalAlpha = 1;

	for (let row = 0; row < 38; row++) {
		for (let col = 0; col < 42; col++) {
			const x = col * 6;
			const y = row * 8;
			const noise = ((col * 97 + row * 31) ^ (col * row * 13)) & 31;
			let mark: string | undefined;
			switch (id) {
				case 'glass': {
					const band = (row * 3 + Math.floor(col * 0.35) * 2) % 15;
					if (band < 3 && noise > 6) mark = noise > 23 ? '╱' : band < 1 ? '━' : '┄';
					break;
				}
				case 'cinder': {
					const rim = 18 + Math.round(3 * Math.cos(col * 0.18) - col * 0.15);
					if (row === rim) mark = noise > 20 ? '╲' : noise > 9 ? '╱' : '━';
					else if (row > rim && noise > 13) mark = (col + row * 3) % 11 < 3 ? '╳' : noise > 21 ? '░' : '·';
					break;
				}
				case 'haze': {
					const ripple = row + 2 * Math.sin(col * 0.16 + row * 0.22);
					if (Math.floor(ripple) % 9 < 4 && noise > 8) mark = noise > 25 ? '≈' : noise > 16 ? '░' : '·';
					break;
				}
			}
			if (mark) {
				ctx.globalAlpha = 0.24 + noise / 100;
				glyph(ctx, mark, x, y, earth, 8);
			}
		}
	}
	ctx.globalAlpha = 1;
}

/** A boss body's stance follows its move: at rest it idles on two frames; a warning and a strike each hold a pose. */
export type Stance = PlanetMove['kind'];
export type BodyFrame = 0 | 1;
export const BODY_W = 86;
export const BODY_H = 46;
const LEG = '╲╱╾╼═╳╚╝─';

/** How far one cell moves for a stance. Only limbs move, so the body and its hit ellipse stay where they are. */
function limb(id: PlanetId, mark: string, row: number, dx: number, stance: Stance, frame: BodyFrame): [number, number] {
	switch (id) {
		case 'glass': {
			// Legs step in turn at rest, crouch while the storm gathers, and fling wide as the glass flies.
			if (Math.abs(dx) <= 4 || !LEG.includes(mark)) return [0, 0];
			const out = Math.sign(dx);
			if (stance === 'warning') return [-out * 0.6, 1];
			if (stance === 'strike') return [out, -1.2];
			return [0, frame && (row + (out > 0 ? 1 : 0)) % 2 ? -0.8 : 0];
		}
		case 'cinder': {
			// The lower jaw hangs open wider as the eruption nears; the drip falls on the second frame.
			if (row < 4) return [0, 0];
			const drop = stance === 'strike' ? 2.4 : stance === 'warning' ? 1.6 : frame * 0.6;
			return [0, drop + (mark === '┋' && frame ? 0.8 : 0)];
		}
		case 'haze': {
			// The skirt swings and the clapper swings twice as far: drawn back to warn, struck through to toll.
			if (row < 8) return [0, 0];
			const swing = stance === 'warning' ? -1.6 : stance === 'strike' ? 1.6 : frame ? 0.7 : -0.7;
			return [mark === '◍' ? swing * 2 : swing, 0];
		}
	}
}

export function paintPlanetBoss(ctx: CanvasRenderingContext2D, id: PlanetId, stance: Stance, phase: number, frame: BodyFrame): void {
	const { ink, earth } = PLANETS[id];
	const exposed = stance === 'rest';
	const rows = BODIES[id];
	const cell = (mark: string, x: number, y: number, color: string) => {
		glyph(ctx, mark, x + 0.8, y + 0.5, '#231729', 5.9);
		glyph(ctx, mark, x, y, color, 5.6);
	};
	if (id === 'cinder' && !exposed) {
		// Magma shows in the open mouth: a dim glow to warn, white heat to strike.
		const y = -1.5 * 3.15 + (stance === 'strike' ? 1.2 : 0.8);
		cell(stance === 'warning' ? '·░▒░·' : '▒▓█▓▒', 0, y, ink);
	}
	for (let row = 0; row < rows.length; row++) {
		const cells = rows[row];
		for (let col = 0; col < cells.length; col++) {
			let mark = cells[col];
			if (mark === ' ') continue;
			const dx = col - (cells.length - 1) / 2;
			const [ox, oy] = limb(id, mark, row, dx, stance, frame);
			const eye = mark === '●' || mark === '◆';
			if (eye && !exposed) mark = '─';
			if (mark === '┋' && frame) mark = '╎';
			const color = eye && exposed ? (phase === 2 ? '#fff4cf' : '#f0e3d5') : '░▒▓█'.includes(mark) ? earth : ink;
			cell(mark, dx * 2.8 + ox, (row - (rows.length - 1) / 2) * 3.15 + oy, color);
		}
	}
	if (id === 'haze' && stance === 'strike') {
		// The ring of sound leaves the bell.
		for (const side of [-1, 1]) cell(side < 0 ? '((' : '))', side * 38, -1.5, ink);
	}
}

/** `due` is how much of the warning has passed: a solid arc closes around the dashed outline like a clock. */
function drawRing(ctx: CanvasRenderingContext2D, ring: Ring, ink: string, warning: boolean, symbol: string, due = 0, fade = 1) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
	ctx.fillStyle = ink;
	ctx.globalAlpha = fade * (warning ? 0.08 : 0.24);
	ctx.fill();
	ctx.globalAlpha = fade * (warning ? 0.9 : 1);
	ctx.strokeStyle = ink;
	ctx.lineWidth = warning ? 1.25 : 2;
	ctx.setLineDash(warning ? [3, 3] : []);
	ctx.stroke();
	if (warning && due > 0) {
		ctx.beginPath();
		ctx.arc(ring.x, ring.y, ring.radius, -Math.PI / 2, -Math.PI / 2 + Math.min(1, due) * Math.PI * 2);
		ctx.setLineDash([]);
		ctx.lineWidth = 1.5;
		ctx.stroke();
	}
	glyph(ctx, symbol, ring.x, ring.y, ink, warning ? 10 : 14);
	ctx.restore();
}

/** `t` is the decorative clock, held at 0 for reduced motion. */
export function drawAnomaly(ctx: CanvasRenderingContext2D, anomaly: Anomaly, t: number): void {
	const warning = anomaly.t < ANOMALY_WARN;
	if (anomaly.kind === 'wind') {
		const top = anomaly.y - WIND_HALF;
		const ink = PLANETS.glass.ink;
		ctx.globalAlpha = warning ? 0.08 : 0.16;
		ctx.fillStyle = ink;
		ctx.fillRect(0, top, W, WIND_HALF * 2);
		ctx.globalAlpha = warning ? 0.65 : 0.92;
		// The arrows travel with the gust once it blows.
		const drift = warning ? 0 : ((t * 30) % 16) * anomaly.dir;
		for (let x = 8; x < W; x += 16) {
			glyph(ctx, warning ? '·' : '━', x, top, ink);
			glyph(ctx, anomaly.dir === 1 ? '›' : '‹', (x + drift + W) % W, anomaly.y, ink, 11);
			glyph(ctx, warning ? '·' : '━', x, top + WIND_HALF * 2, ink);
		}
		ctx.globalAlpha = 1;
		return;
	}
	const isCover = anomaly.kind === 'condensate';
	drawRing(ctx, anomaly.ring, isCover ? PLANETS.haze.ink : PLANETS.cinder.ink, warning, isCover ? '≈' : warning ? '!' : '✷', anomaly.t / ANOMALY_WARN);
}

/** Faint weather above the baked field. It drifts with `t` and holds still when `t` is 0. */
export function drawPlanetWeather(ctx: CanvasRenderingContext2D, id: PlanetId, t: number): void {
	const { ink, earth } = PLANETS[id];
	switch (id) {
		case 'glass':
			// Sideways glass rain on the jet stream, kept above the flight zone.
			ctx.globalAlpha = 0.16;
			for (let i = 0; i < 18; i++) {
				const x = ((i * 53 + t * (70 + (i % 4) * 14)) % (W + 24)) - 12;
				glyph(ctx, '╌', x, 14 + ((i * 41) % (ZONE_TOP - 30)), ink, 7);
			}
			break;
		case 'cinder':
			// Embers rise off the crust and fade before the boss.
			for (let i = 0; i < 14; i++) {
				const rise = (i * 47 + t * (9 + (i % 3) * 4)) % 150;
				ctx.globalAlpha = 0.34 * (1 - rise / 150);
				glyph(ctx, i % 3 ? '·' : '˙', (i * 67) % W + Math.sin(t * 0.8 + i) * 3, H - 12 - rise, ink, 8);
			}
			break;
		case 'haze':
			// Two banks of salt haze slide past slowly.
			ctx.globalAlpha = 0.09;
			for (const [y, speed] of [[132, 5], [226, -3.5]] as const) {
				const shift = ((t * speed) % 12 + 12) % 12;
				for (let x = -12; x < W + 12; x += 6) {
					if (Math.sin(x * 0.045 + y) > -0.2) glyph(ctx, '░', x + shift, y + Math.sin(x * 0.06) * 3, earth, 9);
				}
			}
			break;
	}
	ctx.globalAlpha = 1;
}

function line(ctx: CanvasRenderingContext2D, a: Vec, b: Vec) {
	ctx.beginPath();
	ctx.moveTo(a.x, a.y);
	ctx.lineTo(b.x, b.y);
	ctx.stroke();
}

type Strike<K extends PlanetAttack['kind']> = Extract<PlanetAttack, { kind: K }>;

/**
 * The Widow's rake: a column of shards crosses the zone and leaves one gap. Before each pass the column waits at
 * its wall with the gap already cut, so the next pass is readable while the last one is still leaving.
 */
function drawRake(ctx: CanvasRenderingContext2D, attack: Strike<'rake'>, warning: boolean, t: number, fade: number) {
	const ink = PLANETS.glass.ink;
	const pass = rakePass(attack, warning ? 0 : t);
	const armed = warning || !pass.live;
	const x = armed ? (pass.dir === 1 ? RAKE_HALF : W - RAKE_HALF) : pass.x;
	const [lo, hi] = [pass.gap - attack.halfGap, pass.gap + attack.halfGap];
	ctx.fillStyle = ink;
	ctx.globalAlpha = fade * (armed ? 0.18 : 0.5);
	ctx.fillRect(x - RAKE_HALF, ZONE_TOP, 2 * RAKE_HALF, lo - ZONE_TOP);
	ctx.fillRect(x - RAKE_HALF, hi, 2 * RAKE_HALF, H - hi);
	ctx.globalAlpha = fade;
	for (let y = ZONE_TOP + 4; y < H; y += 8) {
		if (y >= lo && y <= hi) continue;
		glyph(ctx, armed ? (pass.dir === 1 ? '›' : '‹') : '╳', x, y, ink, 10);
	}
	ctx.globalAlpha = fade * (armed ? 1 : 0.6);
	for (let at = 14; at < W; at += 16) {
		glyph(ctx, '·', at, lo, ink);
		glyph(ctx, '·', at, hi, ink);
	}
	if (armed) glyph(ctx, 'GAP', W / 2, pass.gap, ink, 9);
}

/** Glass rain: dashed slants that fill in from the top as the warning runs out, then streaming shards. */
function drawSleet(ctx: CanvasRenderingContext2D, attack: Strike<'sleet'>, warning: boolean, due: number, t: number, clock: number, fade: number) {
	const ink = PLANETS.glass.ink;
	const top = ZONE_TOP - 22;
	const volley = sleetVolley(attack, warning ? 0 : t);
	const armed = warning || !volley.live;
	const at = (lane: number, y: number) => ({ x: sleetX(lane, volley.dir, y), y });
	const shard = volley.dir === 1 ? '╲' : '╱';
	ctx.save();
	ctx.strokeStyle = ink;
	ctx.fillStyle = ink;
	for (const lane of attack.lanes) {
		if (armed) {
			ctx.globalAlpha = fade * 0.45;
			ctx.lineWidth = 1;
			ctx.setLineDash([2, 4]);
			line(ctx, at(lane, top), at(lane, H));
			ctx.globalAlpha = fade * 0.85;
			ctx.setLineDash([]);
			if (warning) line(ctx, at(lane, top), at(lane, top + (H - top) * due));
			const head = at(lane, top - 6);
			glyph(ctx, '!', head.x, head.y, ink, 8);
			continue;
		}
		const [a, b] = [at(lane, top), at(lane, H)];
		ctx.globalAlpha = fade * 0.3;
		ctx.beginPath();
		ctx.moveTo(a.x - SLEET_HALF, a.y);
		ctx.lineTo(a.x + SLEET_HALF, a.y);
		ctx.lineTo(b.x + SLEET_HALF, b.y);
		ctx.lineTo(b.x - SLEET_HALF, b.y);
		ctx.fill();
		ctx.globalAlpha = fade;
		for (let y = top + ((clock * 260) % 14); y < H; y += 14) {
			const p = at(lane, y);
			glyph(ctx, shard, p.x, p.y, ink, 10);
		}
	}
	if (armed) {
		ctx.globalAlpha = fade;
		glyph(ctx, 'LULL', attack.lull, ZONE_MID, ink, 8);
	}
	ctx.restore();
}

/** The dayside: a hatch that thickens through the warning over the burning side, then a solid flare. */
function drawDayside(ctx: CanvasRenderingContext2D, attack: Strike<'dayside'>, warning: boolean, due: number, t: number, clock: number, fade: number) {
	const ink = PLANETS.cinder.ink;
	const top = ZONE_TOP - 6;
	const { flare, live } = daysideFlare(attack, warning ? 0 : t);
	const armed = warning || !live;
	const [lo, hi] = flare.side === -1 ? [0, flare.edge] : [flare.edge, W];
	ctx.save();
	ctx.beginPath();
	ctx.rect(lo, top, hi - lo, H - top);
	ctx.save();
	ctx.clip();
	ctx.fillStyle = ink;
	ctx.globalAlpha = fade * (armed ? 0.05 + 0.12 * (warning ? due : 0.6) : 0.3);
	ctx.fillRect(lo, top, hi - lo, H - top);
	// The flare is a staggered, rising shimmer, kept dim enough that the hull stays readable inside it.
	const shimmer = armed ? 0 : (clock * 18) % 12;
	ctx.globalAlpha = fade * (armed ? 0.3 + 0.3 * (warning ? due : 0.6) : 0.42);
	for (let y = top + 6, row = 0; y < H + 12; y += 12, row++) {
		const stagger = armed ? 0 : (row % 2) * 6;
		for (let x = lo + 6 + stagger; x < hi - 3; x += 12) glyph(ctx, armed ? '╱' : '▒', x, y - shimmer, ink, 9);
	}
	ctx.restore();
	ctx.globalAlpha = fade;
	ctx.strokeStyle = ink;
	ctx.lineWidth = armed ? 1.25 : 2;
	ctx.setLineDash(armed ? [3, 3] : []);
	line(ctx, { x: flare.edge, y: top }, { x: flare.edge, y: H });
	if (armed) {
		// Chevrons point away from the sun; remixed flares never burn the dusk band in the middle.
		const night = -flare.side;
		for (let y = top + 18; y < H; y += 32) glyph(ctx, night === 1 ? '»' : '«', flare.edge + night * 9, y, ink, 10);
		const dusk = attack.flares.length > 1;
		glyph(ctx, dusk ? 'DUSK' : 'NIGHT', dusk ? W / 2 : flare.edge + night * 30, ZONE_MID, '#c9d5f2', 8);
	}
	ctx.restore();
}

/** Maw craters: the first opens under the pilot; chained ones are marked where the pilot flew and erupt on their own clocks. */
function drawCraters(ctx: CanvasRenderingContext2D, attack: Strike<'craters'>, warning: boolean, due: number, t: number, fade: number) {
	const ink = PLANETS.cinder.ink;
	for (const ring of attack.rings) {
		if (warning) {
			drawRing(ctx, ring, ink, true, '!', due, fade);
			continue;
		}
		if (t >= ring.at + CRATER_TIME) continue;
		if (t >= ring.at) drawRing(ctx, ring, ink, false, '✷', 1, fade);
		else drawRing(ctx, ring, ink, true, '!', 1 - (ring.at - t) / attack.chainWarn, fade);
	}
}

/** Salt pods fall in rows, each with one open lane; the guides show the lowest row's drop before it moves. */
function drawPods(ctx: CanvasRenderingContext2D, attack: Strike<'pods'>, warning: boolean, fade: number) {
	const live = attack.pods.filter((pod) => pod.hp > 0);
	const low = Math.max(...live.map((pod) => pod.y));
	for (const pod of live) {
		if (warning && pod.y === low) {
			ctx.globalAlpha = fade;
			for (let y = pod.y + 15; y < ZONE_BOTTOM; y += 13) glyph(ctx, '┊', pod.x, y, '#80ab9c');
		}
		drawRing(ctx, { ...pod, radius: POD_R }, PLANETS.haze.ink, warning, '◆', 0, fade);
	}
}

/**
 * The toll: the cloud and its shadow are marked first; then fronts of salt sweep out from the clapper and skip the
 * shadow. A remixed toll pans the cloud, so its destination is ghosted during the warning.
 */
function drawToll(ctx: CanvasRenderingContext2D, attack: Strike<'toll'>, warning: boolean, due: number, t: number, fade: number) {
	const ink = PLANETS.haze.ink;
	const o = attack.origin;
	const cloud = tollCloud(attack, warning ? 0 : t);
	const toCloud = Math.hypot(cloud.x - o.x, cloud.y - o.y);
	const aim = Math.atan2(cloud.y - o.y, cloud.x - o.x);
	const half = Math.asin(cloud.radius / toCloud);
	const reach = Math.hypot(W, H);
	const ray = (a: number, d: number) => ({ x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d });
	ctx.save();
	// The shadow is darker than the field, so the safe place reads as shade.
	ctx.beginPath();
	const near = Math.sqrt(toCloud ** 2 - cloud.radius ** 2);
	const [l0, r0] = [ray(aim - half, near), ray(aim + half, near)];
	ctx.moveTo(l0.x, l0.y);
	const [l1, r1] = [ray(aim - half, reach), ray(aim + half, reach)];
	ctx.lineTo(l1.x, l1.y);
	ctx.lineTo(r1.x, r1.y);
	ctx.lineTo(r0.x, r0.y);
	ctx.fillStyle = '#02080d';
	ctx.globalAlpha = fade * (warning ? 0.25 + 0.2 * due : 0.5);
	ctx.fill();
	ctx.globalAlpha = fade * 0.8;
	for (const a of [aim - half, aim + half]) {
		for (let d = near + 8; d < reach; d += 9) {
			const p = ray(a, d);
			if (p.y > H) break;
			glyph(ctx, '·', p.x, p.y, ink, 8);
		}
	}
	if (warning) {
		glyph(ctx, 'SHADE', ray(aim, (ZONE_MID - o.y) / Math.sin(aim)).x, ZONE_MID, ink, 8);
		if (attack.to !== attack.from) {
			// Where the cloud will drift while the bell rings: a ghost ring and an arrow along its path.
			const end = tollCloud(attack, Infinity);
			ctx.globalAlpha = fade * 0.5;
			ctx.strokeStyle = ink;
			ctx.setLineDash([2, 3]);
			ctx.beginPath();
			ctx.arc(end.x, end.y, end.radius, 0, Math.PI * 2);
			ctx.stroke();
			glyph(ctx, end.x > cloud.x ? '→' : '←', (end.x + cloud.x) / 2, cloud.y, ink, 10);
		}
	}
	ctx.restore();
	drawRing(ctx, cloud, ink, warning, '≈', due, fade);
	if (warning) return;
	ctx.save();
	ctx.strokeStyle = ink;
	ctx.fillStyle = ink;
	for (let k = 0; k < attack.rings; k++) {
		if (t < k * TOLL_GAP) break;
		// Each front: a soft band as wide as the hit, a crisp crest, and salt glyphs riding it.
		const r = tollRadius(t - k * TOLL_GAP);
		if (r > reach) continue;
		const [from, to] = r > toCloud ? [aim + half, aim - half + Math.PI * 2] : [0, Math.PI * 2];
		ctx.beginPath();
		ctx.arc(o.x, o.y, r, from, to);
		ctx.globalAlpha = fade * 0.22;
		ctx.lineWidth = TOLL_HALF * 2;
		ctx.stroke();
		ctx.globalAlpha = fade * 0.9;
		ctx.lineWidth = 1;
		ctx.stroke();
		for (let a = from; a < to; a += 14 / Math.max(r, 14)) {
			const p = ray(a, r);
			if (p.y > H + 6 || p.x < -6 || p.x > W + 6 || p.y < -6) continue;
			glyph(ctx, '∗', p.x, p.y, ink, 7);
		}
	}
	ctx.restore();
}

/**
 * `clock` is the decorative clock, held at 0 for reduced motion; warning and strike timers follow the move, so
 * they run either way. Marks are faint while the boss still tracks the pilot and solid once it commits.
 */
export function drawPlanetAttack(ctx: CanvasRenderingContext2D, move: PlanetMove, clock: number, fade = 1): void {
	if (move.kind === 'rest') return;
	const warning = move.kind === 'warning';
	const { attack, t } = move;
	const due = warning ? t / attackWarn(attack) : 1;
	const ink = fade * (warning && t < TRACK ? 0.5 : 1);
	ctx.save();
	switch (attack.kind) {
		case 'rake':
			drawRake(ctx, attack, warning, t, ink);
			break;
		case 'sleet':
			drawSleet(ctx, attack, warning, due, t, clock, ink);
			break;
		case 'craters':
			drawCraters(ctx, attack, warning, due, t, ink);
			break;
		case 'dayside':
			drawDayside(ctx, attack, warning, due, t, clock, ink);
			break;
		case 'pods':
			drawPods(ctx, attack, warning, ink);
			break;
		case 'toll':
			drawToll(ctx, attack, warning, due, t, ink);
			break;
	}
	ctx.restore();
}
