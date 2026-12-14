/** Portraits of the ten guardians, sculpted rather than typed because they are large. All face down. */

import { blank, outlined, sculpt, shift, tone, turned, type Clay, type Pix, type Point, type Ramp } from './pixel.ts';

const TAU = Math.PI * 2;

/** Draws the left half and reflects it, for bodies with one centre line. */
const twin = (w: number, h: number, shape: (c: Clay) => void, after?: (c: Clay) => void): Pix =>
	sculpt(w, h, (c) => { shape(c); c.mirror(); after?.(c); });

const ring = (p: Pix, turns: number): Pix[] => Array.from({ length: turns }, (_, i) => turned(p, (i / turns) * TAU));

/** Rivets, lamps and windows along a line. */
function studs(c: Clay, points: readonly Point[], index: number) {
	for (const [x, y] of points) c.dot(x, y, index);
}

/** A scrap king: two tug hulls bolted to one furnace, with a crown of welded masts. */
const wreckwright = (open: boolean) => twin(75, 52, (c) => {
	c.line(20, 2, 24, 16, tone('rust', 3), 2).line(30, 0, 31, 14, tone('rust', 4), 2).line(12, 6, 18, 18, tone('silver', 2), 2);
	c.plate([[2, 22], [20, 12], [37, 10], [37, 40], [26, 44], [8, 38]], 'rust', { lo: 1, hi: 5 });
	c.plate([[0, 26], [10, 20], [14, 34], [5, 38]], 'silver', { lo: 1, hi: 4 });
	c.plate([[16, 16], [30, 13], [30, 19], [16, 23]], 'amber', { lo: 2, hi: 4 });
	for (let i = 0; i < 4; i++) c.line(17 + i * 4, 22 - i, 20 + i * 4, 15 - i, tone('rust', 1));
	c.line(6, 30, 26, 41, tone('rust', 1)).line(14, 24, 24, 42, tone('rust', 1));
	studs(c, [[8, 25], [13, 23], [11, 35], [17, 39], [22, 41]], tone('amber', 4));
	c.plate([[24, 40], [32, 42], [30, 50], [26, 50]], 'silver', { lo: 1, hi: 3 });
}, (c) => {
	c.ball(37, 27, 16, 15, 'silver', { lo: 1, hi: 4 });
	c.ring(37, 27, 12, 15, 'rust', { lo: 1, hi: 4 });
	for (let i = 0; i < 8; i++) c.dot(37 + Math.cos((i / 8) * TAU) * 13.5, 27 + Math.sin((i / 8) * TAU) * 13, tone('bone', 4));
	c.disc(37, 27, 11, 1);
	if (open) c.ball(37, 27, 10, 10, 'amber', { lo: 2, hi: 5 }).disc(37, 26, 3, tone('amber', 5));
	else {
		c.plate([[27, 20], [47, 20], [44, 27], [30, 27]], 'silver', { lo: 2, hi: 4 }).plate([[30, 28], [44, 28], [47, 35], [27, 35]], 'silver', { lo: 1, hi: 3 });
		c.rect(29, 27, 17, 1, tone('amber', 3)).dot(37, 27, tone('amber', 5));
	}
});

const claw = sculpt(29, 31, (c) => {
	c.plate([[11, 0], [17, 0], [19, 8], [9, 8]], 'silver', { lo: 1, hi: 4 });
	c.ball(14, 12, 9, 7, 'rust', { lo: 1, hi: 5 });
	c.plate([[5, 12], [9, 15], [7, 22], [11, 29], [4, 25], [1, 17]], 'silver', { lo: 2, hi: 5 });
	c.plate([[23, 12], [19, 15], [21, 22], [17, 29], [24, 25], [27, 17]], 'silver', { lo: 1, hi: 4 });
	c.plate([[12, 17], [16, 17], [14, 25]], 'silver', { lo: 2, hi: 4 });
	c.disc(14, 12, 3, 1).disc(14, 12, 2, tone('amber', 4)).dot(13, 11, tone('amber', 5));
});

/** A mother-of-pearl eel. The head is kept in sixteen turns. */
const leviathanHead = sculpt(35, 31, (c) => {
	c.plate([[0, 4], [13, 8], [9, 14]], 'violet', { lo: 2, hi: 4 }).plate([[0, 26], [13, 22], [9, 16]], 'violet', { lo: 1, hi: 3 });
	c.ball(17, 15, 15, 10, 'teal', { lo: 1, hi: 5 });
	c.ring(17, 15, 7, 9, 'rose', { lo: 2, hi: 4, flat: 0.66, from: 0.45, to: 0.95 });
	c.ring(17, 15, 10.5, 12, 'violet', { lo: 2, hi: 5, flat: 0.66, from: 0.5, to: 0.92 });
	c.plate([[24, 8], [33, 13], [26, 15]], 'bone', { lo: 2, hi: 5 }).plate([[24, 22], [33, 17], [26, 15]], 'bone', { lo: 1, hi: 4 });
	c.rect(25, 14, 8, 2, 1);
	for (const y of [9, 20]) c.disc(22, y, 2.4, 1).disc(22, y, 1.4, tone('amber', 4)).dot(22, y, tone('amber', 5));
});
const coil = (r: number) => sculpt(r * 2 + 3, r * 2 + 3, (c) => {
	const m = r + 1;
	c.ball(m, m, r, r, 'teal', { lo: 1, hi: 5 });
	c.ring(m, m, r * 0.62, r * 0.82, 'violet', { lo: 2, hi: 5, from: 0.5, to: 0.95 });
	c.ring(m, m, r * 0.3, r * 0.46, 'rose', { lo: 3, hi: 5, from: 0.45, to: 1 });
	c.ball(m, m, r * 0.26, r * 0.26, 'silver', { lo: 3, hi: 5 });
});

/** A smelter's ladle with a jaw. Three pictures: shut, ajar, pouring light. */
const crucible = (gape: number) => twin(87, 60, (c) => {
	c.plate([[4, 4], [14, 0], [24, 8], [43, 6], [43, 50], [26, 56], [10, 44], [0, 20]], 'slate', { lo: 2, hi: 5 });
	c.plate([[8, 14], [43, 11], [43, 18], [9, 22]], 'rust', { lo: 1, hi: 4 });
	for (let i = 0; i < 4; i++) c.rect(12 + i * 8, 15, 2, 4, tone('amber', i === 2 ? 4 : 3));
	c.plate([[2, 6], [9, 4], [13, 20], [10, 36], [3, 22]], 'silver', { lo: 1, hi: 4 });
	c.line(16, 26, 20, 50, tone('slate', 1)).line(24, 24, 26, 30, tone('slate', 1));
	c.plate([[14, 26], [22, 24], [24, 46], [18, 46]], 'coral', { lo: 1, hi: 3 });
	for (let i = 0; i < 5; i++) c.rect(16 + i * 0.6, 28 + i * 4, 5, 1, tone('amber', 4));
}, (c) => {
	c.disc(43, 37, 18, 1, 15);
	const heat = 4 + gape * 12;
	if (gape > 0) c.ball(43, 38, 14, heat * 0.85, 'coral', { lo: 2, hi: 5 }).ball(43, 39, 10, heat * 0.6, 'amber', { lo: 3, hi: 5 });
	for (let i = 0; i < 6; i++) {
		const x = 30 + i * 5.2;
		c.plate([[x - 2.6, 23], [x + 2.6, 23], [x, 34 - gape * 7]], 'silver', { lo: 2, hi: 5 });
		c.plate([[x - 2.6, 52], [x + 2.6, 52], [x, 41 + gape * 7]], 'silver', { lo: 1, hi: 4 });
	}
	if (gape === 0) c.rect(30, 37, 27, 1, tone('coral', 3));
	for (const x of [29, 57]) c.disc(x, 10, 4, 1).disc(x, 10, 3, tone('amber', gape > 0 ? 5 : 3)).dot(x, 11, 1).dot(x, 10, 1);
});

/** A hooded figure around a lantern that is the only lit thing for miles. */
const lamplighter = (lit: boolean) => twin(59, 66, (c) => {
	c.plate([[29, 0], [29, 64], [20, 58], [15, 64], [10, 54], [4, 60], [6, 40], [0, 34], [10, 24], [16, 10]], 'violet', { lo: 1, hi: lit ? 4 : 3 });
	c.plate([[29, 4], [29, 20], [18, 24], [20, 13]], 'slate', { lo: 1, hi: lit ? 5 : 3 });
	for (const [x, y, to] of [[13, 30, 52], [19, 34, 56], [24, 44, 58]]) c.line(x, y, x - 2, to, tone('violet', 1));
}, (c) => {
	c.disc(29, 15, 6, 1, 7);
	for (const x of [26, 32]) c.rect(x - 1, 14, 2, 2, tone(lit ? 'amber' : 'violet', lit ? 5 : 4));
	const ramp: Ramp = lit ? 'amber' : 'slate';
	c.rect(27, 24, 5, 2, tone('silver', 4)).rect(23, 26, 13, 2, tone('silver', 3));
	c.ball(29, 36, 9, 9, ramp, { lo: lit ? 2 : 1, hi: lit ? 5 : 3 });
	if (lit) c.disc(29, 36, 4, tone('amber', 5)).disc(29, 36, 2, tone('silver', 5));
	for (const x of [22, 29, 36]) c.line(x, 27, x, 45, tone('silver', lit ? 2 : 3));
	c.rect(21, 45, 17, 2, tone('silver', 3)).rect(26, 47, 7, 2, tone('silver', 2));
});

/** A hole with a bright rim. Its ring is drawn by the game. */
const accretor = (open: boolean) => sculpt(57, 43, (c) => {
	c.ring(28, 21, 20, 27, 'violet', { lo: 1, hi: 4, flat: 0.42 });
	c.ring(28, 21, 22, 24, 'blue', { lo: 3, hi: 5, flat: 0.42 });
	c.ring(28, 21, 14, 17, open ? 'amber' : 'violet', { lo: 2, hi: 5 });
	c.disc(28, 21, 14, 1);
	c.ring(28, 21, 12.4, 13.4, open ? 'rose' : 'blue', { lo: 2, hi: 5, from: 0.5, to: 0.98 });
	if (open) c.ball(28, 21, 8, 8, 'amber', { lo: 2, hi: 5 }).disc(28, 21, 3, tone('silver', 5));
	c.ring(28, 21, 20, 25, 'rose', { lo: 2, hi: 4, flat: 0.42, from: 0.02, to: 0.48 });
});
const accretorShard = (i: number) => {
	const r = (n: number) => 0.72 + (((i * 7 + n * 13) % 10) / 10) * 0.4;
	return sculpt(23, 23, (c) => {
		const points = Array.from({ length: 7 }, (_, n): Point => [11 + Math.cos((n / 7) * TAU) * 10 * r(n), 11 + Math.sin((n / 7) * TAU) * 10 * r(n)]);
		c.plate(points, 'slate', { lo: 2, hi: 5 });
		c.plate([points[4], points[5], [11, 11]], 'silver', { lo: 2, hi: 4 }).plate([points[0], points[1], [11, 11]], 'violet', { lo: 2, hi: 4 });
		c.line(points[2][0], points[2][1], 11, 11, tone('blue', 4));
	});
};

/** A faceted mask in profile. The same face looking the other way is the lie. */
const parallax = sculpt(39, 45, (c) => {
	c.plate([[20, 0], [35, 8], [38, 24], [30, 40], [18, 44], [12, 36], [14, 30], [5, 27], [1, 24], [8, 17], [9, 8]], 'silver', { lo: 2, hi: 5, tilt: 0.1 });
	c.plate([[20, 0], [35, 8], [26, 16], [14, 12]], 'blue', { lo: 2, hi: 5 });
	c.plate([[35, 8], [38, 24], [26, 16]], 'violet', { lo: 2, hi: 4 });
	c.plate([[38, 24], [30, 40], [24, 28]], 'rose', { lo: 1, hi: 4 });
	c.plate([[30, 40], [18, 44], [24, 28]], 'teal', { lo: 1, hi: 4 });
	c.plate([[26, 16], [38, 24], [24, 28]], 'blue', { lo: 1, hi: 3 });
	c.plate([[9, 17], [20, 15], [21, 21], [12, 22]], 'slate', { lo: 1, hi: 2 });
	c.rect(11, 18, 6, 3, tone('amber', 4)).rect(11, 18, 2, 3, tone('amber', 5)).dot(12, 19, 1);
	c.line(8, 33, 17, 32, 1).line(1, 24, 8, 17, tone('silver', 5)).line(14, 12, 26, 16, tone('silver', 5)).line(26, 16, 24, 28, tone('silver', 5));
});
const flipped = (p: Pix): Pix => {
	const out = blank(p.w, p.h);
	for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) out.data[y * p.w + x] = p.data[y * p.w + p.w - 1 - x];
	return out;
};

/** One voice of the Choir: a tesla coil with a face. The second picture sings. */
const pylon = (sings: boolean) => twin(33, 43, (c) => {
	c.line(16, 0, 16, 8, tone('silver', 4), 2);
	c.ring(16, 9, 5, 9, 'amber', { lo: 2, hi: 5, flat: 0.4 });
	c.plate([[8, 13], [16, 12], [16, 36], [7, 34], [4, 24]], 'violet', { lo: 1, hi: 5 });
	c.plate([[0, 20], [6, 16], [7, 34], [2, 30]], 'silver', { lo: 2, hi: 4 });
	c.plate([[9, 36], [16, 36], [16, 42], [12, 42]], 'silver', { lo: 1, hi: 3 });
	c.plate([[7, 19], [13, 20], [13, 22], [8, 22]], 'slate', { lo: 1, hi: 1 }).rect(10, 20, 2, 2, tone('amber', sings ? 5 : 3));
}, (c) => {
	c.ball(16, 5, 4, 4, 'amber', { lo: sings ? 3 : 2, hi: 5 });
	if (sings) c.disc(16, 29, 4, 1, 5).disc(16, 29, 2.6, tone('rose', 4), 3.6).disc(16, 29, 1.2, tone('amber', 5), 2);
	else c.rect(13, 29, 7, 1, 1).rect(13, 30, 7, 1, tone('violet', 4));
});

/** The queen. Plates cover her until her sacs are gone. */
const broodmatron = (soft: boolean) => twin(79, 62, (c) => {
	for (const [x, y, tip] of [[18, 20, 4], [16, 30, 14], [20, 40, 26]]) c.line(x + 10, y, x - 8, y - 6, tone('green', 2), 2).line(x - 8, y - 6, x - 14, y + tip, tone('green', 4), 2);
	c.ball(39, 22, 24, 20, 'green', { lo: 1, hi: 4 });
	c.plate([[39, 2], [39, 16], [24, 20], [18, 12], [28, 4]], 'bone', { lo: 2, hi: 5 });
	if (!soft) c.plate([[39, 17], [39, 30], [22, 32], [16, 22], [24, 21]], 'bone', { lo: 2, hi: 4 }).plate([[39, 31], [39, 42], [26, 42], [22, 33]], 'bone', { lo: 1, hi: 4 });
	c.plate([[31, 42], [36, 46], [34, 58], [29, 50]], 'bone', { lo: 2, hi: 5 });
}, (c) => {
	if (soft) {
		c.ball(39, 28, 15, 13, 'rose', { lo: 2, hi: 5 });
		for (const [x, y] of [[33, 24], [45, 25], [39, 32], [31, 33], [46, 34]]) c.ball(x, y, 3, 3, 'amber', { lo: 3, hi: 5 });
	}
	c.ball(39, 45, 9, 8, 'green', { lo: 1, hi: 4 });
	for (const [x, y, r] of [[34, 43, 2], [44, 43, 2], [36, 48, 1.4], [42, 48, 1.4], [31, 47, 1], [47, 47, 1]]) c.disc(x, y, r + 0.6, 1).disc(x, y, r, tone(soft ? 'rose' : 'amber', 4)).dot(x - 0.6, y - 0.6, tone('amber', 5));
});
const sac = (stage: number) => {
	const r = 6 + stage * 1.5;
	return sculpt(23, 25, (c) => {
		c.line(11, 0, 11, 8, tone('green', 2), 2);
		c.ball(11, 14, r, r * 1.06, stage > 1 ? 'amber' : 'green', { lo: 2, hi: stage > 1 ? 5 : 4 });
		c.ring(11, 14, r * 0.55, r * 0.72, 'green', { lo: 1, hi: 3, from: 0.02, to: 0.5 });
		c.disc(11, 15, 1.5 + stage, tone('rose', stage > 1 ? 4 : 2)).dot(10, 14, tone('rose', 5));
	});
};

/** The clock's heart. Its ring and hands are drawn by the game, because they turn. */
const escapement = [0, 1].map((beat) => sculpt(33, 33, (c) => {
	for (let i = 0; i < 12; i++) {
		const a = ((i + beat * 0.5) / 12) * TAU;
		c.line(16 + Math.cos(a) * 11, 16 + Math.sin(a) * 11, 16 + Math.cos(a) * 15, 16 + Math.sin(a) * 15, tone('amber', i % 3 ? 3 : 4), 3);
	}
	c.ball(16, 16, 12.5, 12.5, 'amber', { lo: 1, hi: 4 }).ring(16, 16, 8, 10, 'bone', { lo: 2, hi: 5 }).disc(16, 16, 7, 1);
	c.ball(16, 16, 5.5 + beat, 5.5 + beat, 'coral', { lo: 2, hi: 5 }).disc(15, 14, 1.4, tone('coral', 5));
}));

/** A hole in the page with an eye in it. Four pictures from shut to wide. */
const unwritten = (open: number) => sculpt(91, 63, (c) => {
	const edge = (i: number, r: number): Point => {
		const a = (i / 22) * TAU;
		const jag = 1 + (i % 2 ? -0.12 : 0.06) + Math.sin(i * 5.3) * 0.06;
		return [45 + Math.cos(a) * 43 * r * jag, 31 + Math.sin(a) * 29 * r * jag];
	};
	c.plate(Array.from({ length: 22 }, (_, i) => edge(i, 1)), 'silver', { lo: 2, hi: 5, tilt: 0.2 });
	c.plate(Array.from({ length: 22 }, (_, i) => edge(i + 0.5, 0.86)), 'bone', { lo: 2, hi: 4, tilt: 0.7 });
	for (let i = 0; i < 7; i++) c.rect(14 + (i % 3) * 3, 8 + i * 7, 60 - (i % 3) * 8, 1, tone('silver', 2));
	const tall = 2 + open * 17;
	for (let x = -29; x <= 29; x++) {
		const h = Math.max(1, tall * (1 - (x / 29) ** 2) ** 0.8);
		c.rect(45 + x, Math.round(31 - h), 1, Math.round(h * 2) + 1, 1);
		c.dot(45 + x, 31 - h - 1, tone('rose', 3)).dot(45 + x, 31 + h + 1, tone('rose', 2));
	}
	if (open <= 0) return;
	const r = Math.min(15, 4 + open * 11);
	for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
		const d = Math.hypot(x, y);
		if (d > r || Math.abs(y) > tall * (1 - (x / 29) ** 2) ** 0.8 - 1) continue;
		const spoke = Math.sin(Math.atan2(y, x) * 9) > 0.1;
		const ramp: Ramp = d > r * 0.72 ? 'blue' : d > r * 0.45 ? 'violet' : 'rose';
		c.dot(45 + x, 31 + y, d < r * 0.3 ? 1 : tone(ramp, spoke ? 4 : 3));
	}
	c.rect(40, 25, 3, 2, tone('silver', 5));
});
const falseEye = sculpt(33, 27, (c) => {
	c.ball(16, 13, 15, 12, 'silver', { lo: 1, hi: 4 }).disc(16, 13, 11, 1, 7);
	c.ball(16, 13, 6, 6, 'coral', { lo: 2, hi: 5 }).disc(16, 13, 2, 1).dot(14, 11, tone('silver', 5));
});

const bright = (p: Pix, by: number): Pix => ({ ...p, data: p.data.map((index) => shift(index, by)) });

export const BOSS_ART = {
	wreckwright: { body: [wreckwright(false), wreckwright(true)], claw: [claw, outlined(flipped(claw), 0)] },
	leviathan: { head: ring(leviathanHead, 16), coils: [coil(9), coil(8), coil(7), coil(5)], lit: [coil(9), coil(8), coil(7), coil(5)].map((p) => bright(p, 1)) },
	crucible: { body: [crucible(0), crucible(0.5), crucible(1)] },
	lamplighter: { body: [lamplighter(false), lamplighter(true)] },
	accretor: { body: [accretor(false), accretor(true)], shards: [0, 1, 2, 3].map(accretorShard) },
	parallax: { true: parallax, false: flipped(parallax) },
	choir: { pylon: [pylon(false), pylon(true)] },
	broodmatron: { body: [broodmatron(false), broodmatron(true)], sacs: [sac(0), sac(1), sac(2)] },
	escapement: { core: escapement },
	unwritten: { eye: [unwritten(0), unwritten(0.35), unwritten(0.7), unwritten(1)], false: falseEye }
} as const;

/** The last intact silhouette supplies the pixels that fly apart on the killing blow. */
export const REMNANTS = {
	wreckwright: BOSS_ART.wreckwright.body[1],
	leviathan: leviathanHead,
	crucible: BOSS_ART.crucible.body[2],
	lamplighter: BOSS_ART.lamplighter.body[1],
	accretor: BOSS_ART.accretor.body[1],
	parallax,
	choir: BOSS_ART.choir.pylon[1],
	broodmatron: BOSS_ART.broodmatron.body[1],
	escapement: escapement[1],
	unwritten: BOSS_ART.unwritten.eye[3]
};
