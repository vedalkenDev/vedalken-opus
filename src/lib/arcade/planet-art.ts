import { H, W, ZONE_BOTTOM, ZONE_TOP } from './sim.ts';
import {
	ANOMALY_WARN, PLANETS, POD_R, RAKE_HALF, WIND_HALF, rakeX,
	type Anomaly, type PlanetId, type PlanetMove, type Ring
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

export function paintPlanetBoss(ctx: CanvasRenderingContext2D, id: PlanetId, exposed: boolean, phase: number): void {
	const ink = PLANETS[id].ink;
	const rows = BODIES[id];
	for (let row = 0; row < rows.length; row++) {
		const cells = rows[row];
		for (let col = 0; col < cells.length; col++) {
			const mark = cells[col];
			if (mark === ' ') continue;
			const x = (col - (cells.length - 1) / 2) * 2.8;
			const y = (row - (rows.length - 1) / 2) * 3.15;
			const eye = mark === '●' || mark === '◆';
			glyph(ctx, eye && !exposed ? '─' : mark, x + 0.8, y + 0.5, '#231729', 5.9);
			glyph(ctx, eye && !exposed ? '─' : mark, x, y,
				eye ? (exposed ? (phase === 2 ? '#fff4cf' : '#f0e3d5') : ink) : '░▒▓█'.includes(mark) ? PLANETS[id].earth : ink, 5.6);
		}
	}
}

function drawRing(ctx: CanvasRenderingContext2D, ring: Ring, ink: string, warning: boolean, symbol: string) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
	ctx.fillStyle = ink;
	ctx.globalAlpha = warning ? 0.08 : 0.24;
	ctx.fill();
	ctx.globalAlpha = warning ? 0.9 : 1;
	ctx.strokeStyle = ink;
	ctx.lineWidth = warning ? 1.25 : 2;
	ctx.setLineDash(warning ? [3, 3] : []);
	ctx.stroke();
	glyph(ctx, symbol, ring.x, ring.y, ink, warning ? 10 : 14);
	ctx.restore();
}

export function drawAnomaly(ctx: CanvasRenderingContext2D, anomaly: Anomaly): void {
	const warning = anomaly.t < ANOMALY_WARN;
	if (anomaly.kind === 'wind') {
		const top = anomaly.y - WIND_HALF;
		const ink = PLANETS.glass.ink;
		ctx.globalAlpha = warning ? 0.08 : 0.16;
		ctx.fillStyle = ink;
		ctx.fillRect(0, top, W, WIND_HALF * 2);
		ctx.globalAlpha = warning ? 0.65 : 0.92;
		for (let x = 8; x < W; x += 16) {
			glyph(ctx, warning ? '·' : '━', x, top, ink);
			glyph(ctx, anomaly.dir === 1 ? '›' : '‹', x, anomaly.y, ink, 11);
			glyph(ctx, warning ? '·' : '━', x, top + WIND_HALF * 2, ink);
		}
		ctx.globalAlpha = 1;
		return;
	}
	const isCover = anomaly.kind === 'condensate';
	drawRing(ctx, anomaly.ring, isCover ? PLANETS.haze.ink : PLANETS.cinder.ink, warning, isCover ? '≈' : warning ? '!' : '✷');
}

export function drawPlanetAttack(ctx: CanvasRenderingContext2D, move: PlanetMove): void {
	if (move.kind === 'rest') return;
	const warning = move.kind === 'warning';
	const attack = move.attack;
	switch (attack.kind) {
		case 'rake': {
			const x = warning ? (attack.dir === 1 ? RAKE_HALF : W - RAKE_HALF) : rakeX(attack, move.t);
			const ink = PLANETS.glass.ink;
			const [lo, hi] = [attack.gap - attack.halfGap, attack.gap + attack.halfGap];
			ctx.fillStyle = ink;
			ctx.globalAlpha = warning ? 0.18 : 0.5;
			ctx.fillRect(x - RAKE_HALF, ZONE_TOP, 2 * RAKE_HALF, lo - ZONE_TOP);
			ctx.fillRect(x - RAKE_HALF, hi, 2 * RAKE_HALF, H - hi);
			ctx.globalAlpha = 1;
			for (let y = ZONE_TOP + 4; y < H; y += 8) {
				if (y >= lo && y <= hi) continue;
				glyph(ctx, warning ? (attack.dir === 1 ? '›' : '‹') : '╳', x, y, ink, 10);
			}
			for (let at = 14; at < W; at += 16) {
				glyph(ctx, '·', at, lo, ink);
				glyph(ctx, '·', at, hi, ink);
			}
			if (warning) glyph(ctx, 'GAP', W / 2, attack.gap, ink, 9);
			return;
		}
		case 'craters':
			for (const ring of attack.rings) drawRing(ctx, ring, PLANETS.cinder.ink, warning, warning ? '!' : '✷');
			return;
		case 'pods':
			for (const pod of attack.pods) {
				if (pod.hp <= 0) continue;
				if (warning) {
					for (let y = pod.y + 15; y < ZONE_BOTTOM; y += 13) glyph(ctx, '┊', pod.x, y, '#80ab9c');
				}
				drawRing(ctx, { ...pod, radius: POD_R }, PLANETS.haze.ink, warning, pod.hp === 2 ? '◎' : '◆');
			}
			return;
	}
}
