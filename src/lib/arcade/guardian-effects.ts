import { REMNANTS } from './boss-art.ts';
import { fallen, INTRO, TRANSFORM, type Boss, type BossId } from './bosses.ts';
import { along } from './formations.ts';
import { PALETTE, RAMPS, type Ramp } from './pixel.ts';
import { clamp, ease, type Game, type Vec } from './world.ts';

type Brush = CanvasRenderingContext2D;
const TAU = 2 * Math.PI;
const CREST: Record<BossId, [ramp: Ramp, points: number, radius: number]> = {
	wreckwright: ['rust', 6, 41], leviathan: ['teal', 3, 19], crucible: ['coral', 8, 44],
	lamplighter: ['amber', 5, 34], accretor: ['violet', 9, 28], parallax: ['blue', 3, 25],
	choir: ['rose', 4, 22], broodmatron: ['green', 6, 39], escapement: ['bone', 12, 20], unwritten: ['silver', 11, 46]
};

/** Only the portrait moves during the truce. The simulation already knows the landing positions. */
export function guardianPose(b: Boss, clock: number): Boss {
	if (!clock || b.t >= 0) return b;
	const u = ease(clamp(1 + b.t / INTRO, 0, 1));
	const left = 1 - u;
	const arch = Math.sin(u * Math.PI);
	const pose = { ...b, parts: b.parts.map(p => ({ ...p })) };
	switch (b.id) {
		case 'wreckwright':
			pose.y -= left * 104;
			for (const p of pose.parts) if (p.key === 'claw') { p.x += p.angle * left * 92; p.y -= left * 34 + arch * 46; }
			break;
		case 'leviathan':
			for (const [i, p] of pose.parts.entries()) {
				p.x -= left * (162 + i * 12);
				p.y += arch * Math.sin(i * 0.48 - u * TAU) * 44;
			}
			break;
		case 'crucible':
			pose.y -= left ** 3 * 124 - arch ** 6 * 12;
			pose.parts[0].t = arch;
			break;
		case 'lamplighter':
			pose.x += arch * 66;
			pose.y -= left * 116;
			pose.parts[0].open = u > 0.55;
			break;
		case 'accretor':
			for (const p of pose.parts) if (p.key === 'shard') {
				p.x = b.x + Math.cos(p.angle + left * TAU) * (44 + left * 144);
				p.y = b.y + Math.sin(p.angle + left * TAU) * (34 + left * 108);
			}
			break;
		case 'parallax':
			for (const p of pose.parts) { p.x += (b.x - p.x) * left; p.y -= left * 110 - arch * p.t * 18; }
			break;
		case 'choir':
			for (const [i, p] of pose.parts.entries()) p.y -= (p.y + 26) * (1 - ease(clamp(u * 1.6 - i * 0.2, 0, 1)));
			break;
		case 'broodmatron':
			pose.y -= left * 100;
			for (const p of pose.parts) { p.x -= p.angle * left; p.y -= left * 100 - arch * Math.abs(p.angle); }
			break;
		case 'escapement':
			pose.angle = left * TAU;
			pose.y -= left * 154;
			pose.parts[0].y = pose.y;
			break;
		case 'unwritten':
			pose.parts[0].t = arch ** 2;
			pose.parts[0].x += left * Math.sin(u * TAU * 2) * 52;
			break;
	}
	return pose;
}

function halo(c: Brush, at: Vec, r: number, color: string, spin: number, count: number) {
	c.strokeStyle = color;
	for (let i = 0; i < count; i++) {
		const a = spin + i * TAU / count;
		c.beginPath();
		c.arc(at.x, at.y, r, a, a + 3.8 / count);
		c.stroke();
	}
}

function shatter(c: Brush, id: BossId, at: Vec, t: number) {
	const pix = REMNANTS[id];
	const light = RAMPS[CREST[id][0]];
	c.globalAlpha = 1 - t;
	halo(c, at, 12 + t * 94, light[3], t, 8);
	halo(c, at, 8 + t * 65, light[4], -t, 4);
	for (let i = 0; i < 5; i++) {
		const u = (t - 0.08 * (i + 1)) * 3;
		if (u <= 0 || u >= 1) continue;
		const burst = { x: at.x + Math.cos(i * 2.4) * 28, y: at.y + Math.sin(i * 2.4) * 20 };
		c.globalAlpha = 1 - u;
		halo(c, burst, u * 22, light[4], i, 6);
	}
	c.globalAlpha = 1 - t;
	for (let y = 0; y < pix.h; y += 3) for (let x = 0; x < pix.w; x += 3) {
		const index = pix.data[y * pix.w + x];
		if (!index) continue;
		const dx = x - pix.w / 2, dy = y - pix.h / 2;
		const seed = (x * 17 + y * 31) % 37;
		const flight = Math.max(0, t - seed * 0.004);
		const angle = Math.atan2(dy, dx) + Math.sin(seed) * 0.45;
		const r = flight * (48 + seed * 3);
		c.fillStyle = flight < 0.07 ? light[4] : PALETTE[index];
		c.fillRect(Math.round(at.x + dx + Math.cos(angle) * r), Math.round(at.y + dy + Math.sin(angle) * r + flight ** 2 * 88), 3, 3);
	}
}

export function drawGuardianEffects(c: Brush, g: Game, clock: number): void {
	c.save();
	c.lineWidth = 1;
	for (const f of g.foes) {
		const m = f.mode;
		if (m.k !== 'dive' || f.t > m.time * 0.6) continue;
		c.fillStyle = '#ffb077aa';
		for (let i = 1; i <= 16; i++) {
			const p = along(m.path, f.t / m.time + i * 0.024);
			c.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
		}
	}
	const b = g.boss;
	const down = fallen.get(g);
	if (!b && clock && down && g.t - down.start < 1) shatter(c, down.id, down.at, g.t - down.start);
	if (b && (b.t < 0 || b.change || b.phase > 1)) {
		const [ramp, points, radius] = CREST[b.id];
		const light = RAMPS[ramp];
		const u = b.t < 0 ? 1 + b.t / INTRO : Math.min(1, b.change / TRANSFORM);
		const pulse = clock ? Math.sin(u * Math.PI) : 0;
		for (const p of b.parts) {
			if (!p.vital || p.hp <= 0) continue;
			const r = (p.key === 'claw' ? 17 : radius) + pulse * 18;
			const spin = clock * 0.7 + pulse * 1.4;
			c.globalAlpha = 0.52 + pulse * 0.45;
			halo(c, p, r, light[3], spin, points);
			if (b.phase === 3 || pulse) halo(c, p, r + 4, light[4], -spin, points);
			if (b.phase < 2) continue;
			const length = (b.phase === 3 ? 9 : 5) + pulse * 12;
			c.fillStyle = light[3];
			for (let i = 0; i < points; i++) {
				const a = spin + i * TAU / points;
				const x = Math.cos(a), y = Math.sin(a);
				c.beginPath();
				c.moveTo(p.x + x * r, p.y + y * r);
				c.lineTo(p.x + x * (r + length), p.y + y * (r + length));
				c.lineTo(p.x + x * r - y * 4, p.y + y * r + x * 4);
				c.fill();
			}
		}
	}
	c.restore();
}
