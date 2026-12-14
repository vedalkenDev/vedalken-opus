import type { BossId, Point } from './atlas.ts';
import { middle, shoot, cue, burst, type Boss, type Shape, type World } from './world.ts';
import { overlaps, type Rect } from './physics.ts';

type Volley = Point & { at: number; shape: Shape; vx: number; vy: number; spin: number; weight: number };
export type Cast = { name: string; dodge: string; shots: Volley[]; duration: number };
type Score = (b: Boss, aim: number) => Cast;

/** Freeze the entire attack at the tell. The renderer reads the same origins as the simulation. */
function score(b: Boss, name: string, dodge: string) {
	const shots: Volley[] = [];
	const { x, y } = middle(b);
	const left = b.x0 + 9,
		right = b.x1 - 9;
	const add = (at: number, shape: Shape, x: number, y: number, vx: number, vy: number, spin = 0, weight = 0) =>
		shots.push({ at, shape, x, y, vx, vy, spin, weight });
	const rain = (at: number, column: number) => {
		if (column >= left && column <= right) add(at, 'star', column, b.floor - 101, 0, 145);
	};
	const cross = (at: number, side: number, height: number, speed = 132) =>
		add(at, 'wave', side > 0 ? left : right, b.floor - height, side * speed, 0);
	const ring = (at: number, count: number, spin: number, origin = x) => {
		for (let i = 0; i < count; i++) {
			const angle = (i * Math.PI * 2) / count + at;
			add(at, 'star', origin, y, 82 * Math.cos(angle), 82 * Math.sin(angle), spin);
		}
	};
	const finish = (): Cast => ({ name, dodge, shots, duration: Math.max(...shots.map((s) => s.at)) + 0.35 });
	return { add, cross, rain, ring, finish, left, right, x, y };
}

export function wallOrigin(b: Boss, heroX: number, row: number) {
	const left = heroX > (b.x0 + b.x1) / 2;
	if (b.turn % 2 === 0 ? row >= 2 && row <= 4 : row <= 1) return null;
	return { x: left ? b.x0 + 8 : b.x1 - 8, y: b.floor - 6 - row * 13, vx: left ? 84 : -84 };
}

export const signatures: Record<BossId, Score> = {
	marshal(b) {
		const s = score(b, 'Banner charge', 'Jump the low ranks, land under the high one');
		s.cross(0, b.face, 6);
		s.cross(0.58, b.face, 41);
		s.cross(1.04, b.face, 6);
		return s.finish();
	},
	vesper(b, aim) {
		const s = score(b, 'Midnight toll', 'Leave the bell marks between chimes');
		for (let i = 0; i < 3; i++) for (let j = -2; j <= 2; j++) s.rain(i * 0.55, aim + 58 * j + (i % 2) * 29);
		return s.finish();
	},
	kiln(b) {
		const s = score(b, 'Crucible', 'Stand between the rising jets');
		for (let i = 0; i < 7; i++)
			s.add(Math.abs(3 - i) * 0.25, 'ember', s.left + ((s.right - s.left) * i) / 6, b.floor - 6, 0, -175, 0, 180);
		return s.finish();
	},
	orchid(b, aim) {
		const s = score(b, 'Glasshouse', 'Slip through the vines, then dodge the seeds');
		for (let i = 0; i < 8; i++) {
			const origin = wallOrigin(b, aim, i);
			if (origin) s.add(0, 'star', origin.x, origin.y, origin.vx, 0);
		}
		for (const vx of [-98, -52, 52, 98]) s.add(0.82, 'seed', s.x, s.y, vx, -96, 0, 140);
		return s.finish();
	},
	castellan(b, aim) {
		const s = score(b, 'Mirror court', 'Sidestep the twin reflections');
		for (let i = 0; i < 4; i++) {
			s.rain(i * 0.26, aim + b.face * i * 22);
			s.rain(i * 0.26, s.left + s.right - aim - b.face * i * 22);
		}
		return s.finish();
	},
	halberd(b) {
		const s = score(b, 'Crossguard', 'Jump the crossing blades, then stay low');
		for (const side of [-1, 1]) {
			s.cross(0, side, 6, 149);
			s.cross(0.67, side, 44, 149);
		}
		return s.finish();
	},
	choir(b) {
		const s = score(b, 'Antiphon', 'Thread the two spirals');
		s.ring(0, 9, 0.86, s.left + 18);
		s.ring(0.78, 9, -0.86, s.right - 18);
		return s.finish();
	},
	piston(b, aim) {
		const s = score(b, 'Stamping press', 'Leave the anvils, jump the piston');
		for (const x of [aim - 50, aim, aim + 50]) {
			s.rain(0, x);
			if (x >= s.left && x <= s.right) s.add(0.58, 'wave', x, b.floor - 5, 0, -125);
		}
		return s.finish();
	},
	thorn(b) {
		const s = score(b, 'Briar cage', 'Move inside the seed arcs');
		for (const sign of [-1, 1])
			for (let i = 0; i < 4; i++)
				s.add(0.28 * i, 'seed', sign > 0 ? s.left : s.right, b.floor - 9, sign * (64 + i * 15), -158 + i * 20, 0, 190);
		return s.finish();
	},
	magister(b) {
		const s = score(b, 'Refraction', 'Follow the gap down the prism');
		for (let i = 0; i < 7; i++) {
			if (i !== 2 && i !== 3) s.cross(0, b.face, 6 + i * 14, 102);
			if (i > 1) s.cross(1, -b.face, 6 + i * 14, 102);
		}
		return s.finish();
	},
	shade(b, aim) {
		const s = score(b, 'Afterimage', 'Leave your shadow, jump the returning cut');
		for (let i = 0; i < 3; i++) s.rain(i * 0.24, aim - b.face * i * 27);
		s.cross(0.68, -b.face, 6, 185);
		s.cross(1.12, b.face, 42, 155);
		return s.finish();
	},
	king(b, aim) {
		const s = score(b, 'Crownfall', 'Step between stars, then jump the shock');
		for (let i = -3; i <= 3; i++) s.rain(Math.abs(i) * 0.18, aim + i * 43);
		for (const side of [-1, 1]) s.add(0.85, 'wave', s.x, b.floor - 6, side * 140, 0);
		return s.finish();
	}
};

export const eclipse: Score = (b, aim) => {
	const s = score(b, 'Total eclipse', 'Cross the spiral, leave the dark columns');
	s.ring(0, 10, 0.7);
	for (let i = -3; i <= 3; i++) s.rain(0.72, aim + i * 50);
	s.ring(1.4, 10, -0.7);
	return s.finish();
};

export function castStep(w: World, cast: Cast, before: number, now: number) {
	let sounded = false;
	for (const shot of cast.shots) {
		if (shot.at <= before || shot.at > now) continue;
		shoot(w, 'foe', shot.shape, shot, shot, { spin: shot.spin, weight: shot.weight });
		if (!sounded) cue(w, 'storm');
		sounded = true;
	}
}

/** Two stone seals serve as temporary cover. Their broken halves stay on the arena floor. */
export function sealBox(b: Boss, side: number) {
	return { x: (side ? b.x1 - 42 : b.x0 + 32) - 6, y: b.floor - 29, w: 12, h: 29 };
}
export function hitSeal(w: World, box: Rect, force: number) {
	const b = w.boss;
	if (!b) return false;
	for (const side of [0, 1]) {
		const stone = sealBox(b, side);
		if (!b.seals[side] || !overlaps(box, stone)) continue;
		b.seals = [...b.seals];
		b.seals[side] = Math.max(0, b.seals[side] - force);
		const broken = !b.seals[side];
		burst(w, middle(stone), 'stone', broken ? 14 : 3, 'dust');
		cue(w, broken ? 'quake' : 'clang');
		if (broken && force > 1 && b.pressure < 99) b.pressure = Math.min(99, b.pressure + 36);
		return true;
	}
	return false;
}
