import { line, oval, rect, type Ink } from './art.ts';
import { BOSSES, executable, finalForm } from './bosses.ts';
import { sealBox } from './finales.ts';
import { bossArt } from './wardens.ts';
import type { Boss } from './world.ts';

export type Cut = { boss: Boss; kind: 'arrival' | 'ascend' | 'fall' | 'execute'; elapsed: number; duration: number };

export function portrait(c: Ink, cut: Cut, width: number, height: number) {
	const { boss: b, kind } = cut;
	const death = kind === 'fall' || kind === 'execute';
	const t = cut.elapsed / cut.duration;
	const edge = death ? '#ff996b' : kind === 'ascend' ? '#e091ff' : '#ffe3a1';
	const cx = Math.round(width / 2),
		cy = Math.round(height / 2) - 9;
	const size = Math.min(2, Math.floor(height / 81));
	c.save();
	c.globalAlpha = Math.min(1, t * 9, (1 - t) * 7);
	rect(c, '#06071dc9', 0, 0, width, height);
	for (const y of [cy - 67, cy + 67]) {
		rect(c, '#090916', 0, y - 2, width, 5);
		rect(c, edge, 0, y, width, 1);
	}
	oval(c, edge, cx, cy - 6, 48, 48);
	oval(c, '#181936', cx, cy - 6, 47, 47);
	oval(c, '#070c1e', cx + 5, cy - 10, 43, 43);
	for (let i = 0; i < 32; i++) {
		const a = (i * Math.PI) / 16 + t * 0.48,
			r = 48 + (death ? t * t * 46 : 0);
		const length = i % 4 ? 3 : 10;
		line(
			c,
			edge,
			cx + Math.cos(a) * r,
			cy - 6 + Math.sin(a) * r,
			cx + Math.cos(a) * (r + length),
			cy - 6 + Math.sin(a) * (r + length)
		);
	}
	c.save();
	c.translate(cx, cy + 32 + (death ? t * t * 12 : (1 - t) ** 4 * -24));
	c.scale(size, size);
	if (death) {
		c.beginPath();
		c.rect(-65, -80, 130, 80 * (1 - Math.max(0, (t - 0.24) * 1.45)));
		c.clip();
	}
	bossArt(c, { ...b, x: -b.w / 2, y: -b.h, floor: 0, phase: 'recover', flash: death && t < 0.18 ? 1 : 0 }, t);
	c.restore();
	if (death) {
		for (let i = 0; i < 48; i++) {
			const drift = Math.sin(i * 17) * t;
			rect(c, i % 2 ? edge : '#fff9c5', cx + drift * 64, cy + 28 - ((i * 7) % 45) - t * 42, 2, 2);
		}
	}
	const name =
		kind === 'execute'
			? 'Execution'
			: death
				? BOSSES[b.id].name + ' falls'
				: finalForm(b)
					? 'The Unbound Sun'
					: BOSSES[b.id].name + (kind === 'ascend' ? ' · II' : '');
	c.font = 'bold 12px Georgia, serif';
	c.textAlign = 'center';
	c.fillStyle = '#ffedbc';
	c.fillText(name, cx, cy + 58, width - 16);
	c.restore();
}

export function battlefield(c: Ink, b: Boss, time: number) {
	for (const side of [0, 1]) {
		const { x, y, h } = sealBox(b, side);
		const hp = b.seals[side];
		// A suspended chain snaps link by link as the cover below it breaks.
		const glow = finalForm(b) ? '#91cfff' : b.furious ? '#ff836e' : '#81eae8';
		for (let i = 0; i < 3 + hp * 3; i++) {
			const dy = y - 89 + i * 7;
			const dx = x + 6 + Math.round((3 - hp) * Math.sin(time * 2 + i * 0.2));
			rect(c, '#18152d', dx - 2, dy, 5, 8);
			rect(c, i % 2 ? '#876a5b' : '#545476', dx - 1, dy + 1, 3, 6);
			rect(c, '#191735', dx, dy + 2, 1, 3);
		}
		if (hp) {
			for (let row = -5; row <= 5; row++) {
				const half = 5 - Math.abs(row);
				rect(c, row < 0 ? '#ffe8ae' : '#9d694b', x + 6 - half, y - 6 + row, half * 2 + 1, 1);
			}
			rect(c, '#14122c', x + 4, y - 8, 5, 5);
			rect(c, glow, x + 5, y - 7, 3, 3);
		}
		if (!hp) {
			for (let i = 0; i < 7; i++) rect(c, i % 2 ? '#756885' : '#393457', x + i * 3 - 4, y + h - 2 - (i % 3), 3, 2 + (i % 3));
			continue;
		}
		rect(c, '#100f24', x, y, 12, h);
		rect(c, '#635579', x + 1, y + 2, 10, h - 3);
		rect(c, '#282047', x + 3, y + 4, 7, h - 5);
		for (const dy of [1, h - 5]) {
			rect(c, '#a16949', x - 1, y + dy, 14, 4);
			rect(c, '#ffda89', x, y + dy, 12, 1);
		}
		for (let i = 0; i < hp; i++) rect(c, glow, x + 5, y + 8 + 5 * i, 3, 3);
		if (hp < 3) {
			line(c, '#100f24', x, y + 9, x + 7, y + 13, 2);
			line(c, '#100f24', x + 7, y + 13, x + 3, y + 19, 2);
		}
		if (hp < 2) line(c, '#100f24', x + 6, y + 14, x + 12, y + 20, 2);
	}
	if (b.ultimate) {
		const elapsed = b.phase === 'tell' ? -b.clock : b.ultimate.duration - b.clock;
		for (const shot of b.ultimate.shots) {
			const until = shot.at - elapsed;
			if (until <= 0 || until > 1.18) continue;
			const ink = until < 0.35 ? '#fff7ad' : '#ff805c';
			const speed = Math.hypot(shot.vx, shot.vy);
			const length = shot.vx === 0 ? 95 : shot.shape === 'wave' ? 110 : 25;
			for (let i = 0; i < length; i += 7) rect(c, ink, shot.x + (shot.vx * i) / speed, shot.y + (shot.vy * i) / speed, 2, 2);
			rect(c, '#39132a', shot.x - 3, shot.y - 3, 6, 6);
			rect(c, ink, shot.x - 2, shot.y - 2, 4, 4);
		}
	}
	if (b.staggered) {
		const x = b.x + b.w / 2,
			y = b.y - 15;
		for (let i = 0; i < 3; i++) {
			const a = time * 6 + i * 2.094;
			const xx = x + Math.cos(a) * 14,
				yy = y + Math.sin(a) * 4;
			const color = executable(b) ? '#ff745d' : '#ffe585';
			rect(c, color, xx - 2, yy, 5, 1);
			rect(c, color, xx, yy - 2, 1, 5);
		}
	}
}
