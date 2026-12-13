/** Twelve bosses built from twelve attacks. Each attack names the dodge it wants. */
import type { BossId } from './atlas.ts';
import { overlaps, STEP } from './physics.ts';
import {
	burns,
	burst,
	connect,
	cue,
	fade,
	hurt,
	middle,
	muster,
	shoot,
	type Boss,
	type Cue,
	type Pattern,
	type Room,
	type World
} from './world.ts';

type BossDesign = {
	name: string;
	hp: number;
	w: number;
	h: number;
	patterns: readonly Pattern[];
	/** Replaces the pattern order below half health. */
	fury?: readonly Pattern[];
	/** Finish the current animation before changing the rotation. */
	finishTurn?: boolean;
	/** Floats out of reach except while it recovers. Grounded bosses block blows from the front instead. */
	floats?: boolean;
};

export const BOSSES: Record<BossId, BossDesign> = {
	marshal: { name: 'The Banner Marshal', hp: 36, w: 22, h: 28, finishTurn: true, patterns: ['lance', 'rally', 'lance'], fury: ['lance', 'quake', 'rally'] },
	vesper: { name: 'Vesper Bell', hp: 40, w: 22, h: 28, finishTurn: true, patterns: ['crown', 'comet'], fury: ['crown', 'comet', 'halo'] },
	kiln: { name: 'The Kiln Warden', hp: 52, w: 24, h: 28, finishTurn: true, patterns: ['quake', 'comet', 'quake'], fury: ['quake', 'mines', 'comet'] },
	orchid: { name: 'The Orchid Regent', hp: 48, w: 22, h: 28, finishTurn: true, patterns: ['bloom', 'rally', 'bloom'], fury: ['bloom', 'rally', 'wall'] },
	castellan: { name: 'Mirror Castellan', hp: 56, w: 20, h: 28, finishTurn: true, patterns: ['lance', 'comet', 'crown'], fury: ['lance', 'comet', 'crown', 'blink'] },
	king: {
		name: 'The Astral King',
		hp: 100,
		w: 24,
		h: 38,
		patterns: ['lance', 'crown', 'comet'],
		fury: ['comet', 'lance', 'quake', 'crown']
	},
	halberd: {
		name: 'Sir Halberd, Gatebreaker',
		hp: 34,
		w: 22,
		h: 30,
		patterns: ['sweep', 'lance', 'leap'],
		fury: ['leap', 'sweep', 'lance', 'sweep']
	},
	choir: {
		name: 'The Choir of Bones',
		hp: 40,
		w: 30,
		h: 24,
		patterns: ['halo', 'wall', 'comet'],
		fury: ['wall', 'halo', 'crown'],
		floats: true
	},
	piston: {
		name: 'The Piston Abbot',
		hp: 52,
		w: 28,
		h: 32,
		patterns: ['leap', 'quake', 'mines'],
		fury: ['leap', 'leap', 'mines', 'quake']
	},
	thorn: {
		name: 'Thornmother',
		hp: 54,
		w: 30,
		h: 30,
		patterns: ['bloom', 'wall', 'sweep'],
		fury: ['wall', 'bloom', 'rally', 'sweep']
	},
	magister: {
		name: 'The Prism Magister',
		hp: 56,
		w: 20,
		h: 30,
		patterns: ['blink', 'halo', 'mines'],
		fury: ['blink', 'crown', 'blink', 'halo'],
		floats: true
	},
	shade: {
		name: "The King's Shadow",
		hp: 72,
		w: 22,
		h: 34,
		patterns: ['blink', 'sweep', 'lance', 'wall'],
		fury: ['blink', 'blink', 'leap', 'comet', 'sweep']
	}
};

type Attack = {
	/** Shown as the attack winds up: what it is, then how to live through it. */
	tell: string;
	strike: number;
	start?: (w: World, b: Boss) => void;
	during?: (w: World, b: Boss, t: number) => void;
	end?: (w: World, b: Boss) => void;
};

const clampX = (b: Boss, x: number, pad = 9) => Math.max(b.x0 + pad, Math.min(b.x1 - pad, x));
const ringOf = (n: number, speed: number, phase = 0) =>
	Array.from({ length: n }, (_, i) => {
		const a = phase + (i * 2 * Math.PI) / n;
		return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
	});
const waves = (w: World, b: Boss, speed: number) => {
	for (const side of [-1, 1]) shoot(w, 'foe', 'wave', { x: middle(b).x, y: b.floor - 5 }, { vx: side * speed, vy: 0 });
	cue(w, 'blast');
	burst(w, { x: middle(b).x, y: b.floor }, 'stone', 16, 'dust');
};
/** Whether this step crossed a moment in the strike. */
const at = (t: number, when: number) => t >= when && t - STEP < when;

export function wallOrigin(b: Boss, heroX: number, row: number) {
	const left = heroX > (b.x0 + b.x1) / 2;
	if (b.turn % 2 === 0 ? row >= 2 && row <= 4 : row <= 1) return null;
	return { x: left ? b.x0 + 8 : b.x1 - 8, y: b.floor - 6 - row * 13, vx: left ? 84 : -84 };
}

export function mineOrigin(b: Boss, i: number) {
	const x = b.x0 + ((i + .5 + (b.turn % 2) * .25) * (b.x1 - b.x0)) / 4.3;
	return { x, y: b.floor - (i % 2 ? 46 : 12) };
}

export const ATTACKS: Record<Pattern, Attack> = {
	lance: {
		tell: 'Lance · jump the marked line',
		strike: 0.65,
		during: (w, b) => {
			b.x = Math.max(b.x0 + 2, Math.min(b.x1 - b.w - 2, b.x + b.face * 248 * STEP));
			const reach = b.h > 30 ? 26 : 8;
			if (overlaps(w.knight, { x: b.face > 0 ? b.x + b.w : b.x - reach, y: b.floor - 17, w: reach, h: 4 })) hurt(w, 'Caught by the lance. Jump over the marked line.');
		}
	},
	crown: {
		tell: 'Crown volley · slip between the stars',
		strike: 0.45,
		start: (w, b) => {
			const n = b.furious ? 7 : 5;
			const from = { x: middle(b).x, y: b.y + 16 };
			const p = middle(w.knight);
			const centre = Math.atan2(p.y - from.y, p.x - from.x);
			for (let i = 0; i < n; i++) {
				const a = centre + (i - (n - 1) / 2) * 0.29;
				shoot(w, 'foe', 'star', from, { vx: Math.cos(a) * 99, vy: Math.sin(a) * 99 });
			}
		}
	},
	comet: {
		tell: 'Starfall · leave the marked columns',
		strike: 0.45,
		start: (w, b) => {
			for (const x of b.targets) shoot(w, 'foe', 'star', { x, y: b.floor - 101 }, { vx: 0, vy: 140 });
		}
	},
	quake: { tell: 'Fault line · jump the ground wave', strike: 0.45, start: (w, b) => waves(w, b, 110) },
	bloom: {
		tell: 'Spore bloom · pass under the rising seeds',
		strike: 0.45,
		start: (w, b) => {
			for (const vx of [-108, -71, -38, 38, 71, 108])
				shoot(w, 'foe', 'seed', { x: middle(b).x, y: b.y + 5 }, { vx, vy: -90 }, { weight: 110 });
		}
	},
	rally: {
		tell: 'War horn · a guard is joining the fight',
		strike: 0.45,
		start: (w, b) => {
			const company = w.foes.filter((f) => f.x >= b.x0 && f.x <= b.x1 && Math.abs(f.y - b.y) < 90).length;
			const kind = b.id === 'marshal' ? 'sentry' : 'moth';
			if (company < 3) muster(w, [kind], [{ x: b.x0 + 15, y: b.floor }]);
		}
	},
	leap: {
		tell: 'Hammer leap · leave the mark, then jump the shock',
		strike: 0.7,
		start: (w) => cue(w, 'jump'),
		during: (_, b, t) => {
			const s = Math.min(1, t / 0.7);
			b.x = b.from.x + (clampX(b, b.targets[0], b.w / 2 + 2) - b.w / 2 - b.from.x) * s;
			b.y = b.floor - b.h - Math.sin(Math.PI * s) * 66;
		},
		end: (w, b) => {
			b.y = b.floor - b.h;
			waves(w, b, 104);
		}
	},
	sweep: {
		tell: 'Long sweep · jump the first cut, stand under the second',
		strike: 0.95,
		during: (w, b, t) => {
			const cut = (height: number) => {
				shoot(w, 'foe', 'wave', { x: middle(b).x, y: b.floor - height }, { vx: b.face * 150, vy: 0 });
				cue(w, 'slash');
			};
			if (at(t, STEP)) cut(5);
			if (at(t, 0.6)) cut(33);
		}
	},
	wall: {
		tell: 'Star wall · pass through the gap',
		strike: 0.5,
		start: (w, b) => {
			for (let i = 0; i < 8; i++) {
				const p = wallOrigin(b, middle(w.knight).x, i);
				if (p) shoot(w, 'foe', 'star', p, { vx: p.vx, vy: 0 }, { life: 4 });
			}
		}
	},
	halo: {
		tell: 'Halo · ride the space between the arms',
		strike: 0.7,
		during: (w, b, t) => {
			const volley = (phase: number, spin: number) => {
				for (const v of ringOf(8, 74, phase)) shoot(w, 'foe', 'star', middle(b), v, { spin });
				cue(w, 'shot');
			};
			if (at(t, STEP)) volley(0.2, 0.7);
			if (at(t, 0.55) && b.furious) volley(0.6, -0.7);
		}
	},
	mines: {
		tell: 'Mines · keep away as they swell',
		strike: 0.45,
		start: (w, b) => {
			for (let i = 0; i < 4; i++) {
				shoot(w, 'foe', 'mine', mineOrigin(b, i), { vx: 0, vy: 0 }, { life: 1.5 + i * 0.16 });
			}
		}
	},
	blink: {
		tell: 'Blink · the mark is where it returns',
		strike: 0.75,
		start: (w, b) => {
			burst(w, middle(b), 'violet', 16, 'ghost');
			b.x = clampX(b, b.targets[0], b.w / 2 + 2) - b.w / 2;
			b.y = b.floor - b.h;
			b.face = middle(w.knight).x >= middle(b).x ? 1 : -1;
			burst(w, middle(b), 'violet', 16, 'ring');
			cue(w, 'warp');
		},
		during: (_, b, t) => {
			if (t > 0.3) b.x = Math.max(b.x0 + 2, Math.min(b.x1 - b.w - 2, b.x + b.face * 210 * STEP));
		}
	}
};

export function wake(w: World, id: BossId, room: Room) {
	const d = BOSSES[id];
	const offset = w.knight.x < (room.x0 + room.x1) / 2 ? 0.78 : 0.22;
	const x = room.x0 + (room.x1 - room.x0) * offset - d.w / 2;
	w.boss = {
		id,
		...room,
		x,
		y: room.floor - d.h,
		w: d.w,
		h: d.h,
		hp: d.hp,
		max: d.hp,
		face: -1,
		turn: 0,
		pattern: d.patterns[0],
		phase: 'tell',
		clock: 1,
		targets: [],
		flash: 0,
		from: { x, y: room.floor - d.h },
		furious: false
	};
	w.foes = w.foes.filter((f) => f.x < room.x0 || f.x > room.x1 || Math.abs(f.y - room.floor) > 95);
	w.bolts = [];
	warn(w, w.boss);
}

function warn(w: World, b: Boss) {
	const hero = middle(w.knight);
	const d = BOSSES[b.id];
	const order = b.furious && d.fury ? d.fury : d.patterns;
	b.pattern = order[b.turn % order.length];
	b.face = hero.x >= middle(b).x ? 1 : -1;
	b.phase = 'tell';
	b.clock = b.furious ? 0.78 : 1.05;
	b.from = { x: b.x, y: b.y };
	const behind = w.knight.face > 0 ? -40 : 40;
	if (b.pattern === 'blink') b.targets = [clampX(b, hero.x + behind)];
	else if (b.pattern === 'leap') b.targets = [clampX(b, hero.x)];
	else if (b.pattern === 'comet') b.targets = [hero.x, hero.x - 59, hero.x + 59].map((x) => clampX(b, x));
	else b.targets = [];
	cue(w, 'warning', ATTACKS[b.pattern].tell);
}

/** Returns whether the blow got through. */
export function harmBoss(w: World, damage: number, pierces = false, sound: Cue = 'hit'): boolean {
	const b = w.boss;
	if (!b) return false;
	const d = BOSSES[b.id];
	const front = (middle(w.knight).x - middle(b).x) * b.face >= 0;
	if (front && !d.floats && b.phase !== 'recover' && !pierces) {
		burst(w, { x: middle(b).x + b.face * 12, y: b.y + 12 }, 'ice', 5);
		cue(w, 'clang');
		return false;
	}
	if (sound !== 'burn') connect(w);
	b.hp = Math.max(0, b.hp - damage);
	b.flash = 0.15;
	burst(w, middle(b), 'gold', 8);
	cue(w, sound);
	if (!b.furious && b.hp <= b.max / 2) {
		b.furious = true;
		if (b.hp > 0) {
			burst(w, middle(b), 'ember', 18, 'ring');
			cue(w, 'blast', d.name + ' · Phase II');
		}
		if (d.fury && b.hp > 0 && !d.finishTurn) {
			b.turn = 0;
			warn(w, b);
		}
	}
	if (b.hp > 0) return true;
	for (const n of [0, 1, 2]) burst(w, { x: b.x + (b.w * n) / 2, y: b.y + (n * b.h) / 3 }, n === 1 ? 'gold' : 'violet', 20, n === 1 ? 'ring' : 'spark');
	w.boss = null;
	w.tally.kills++;
	w.hp = Math.min(w.knight.gear.hearts, w.hp + 2);
	// A bolt may have landed the final hit while stepBolts is iterating.
	for (const bolt of w.bolts) if (bolt.owner === 'foe') bolt.life = 0;
	if (w.mission.goal.kind === 'keep') {
		w.keep.ward = true;
		w.saved = true;
	}
	cue(w, 'clear', `${d.name} falls.`);
	return true;
}

export function stepBoss(w: World) {
	const b = w.boss;
	if (!b) return;
	if (burns(w, b)) {
		harmBoss(w, 1, true, 'burn');
		if (!w.boss) return;
	}
	fade(b);
	const d = BOSSES[b.id];
	const attack = ATTACKS[b.pattern];
	// Chill only holds a boss in its opening. Its attacks keep their rhythm.
	b.clock -= b.phase === 'recover' && b.chill ? STEP * 0.6 : STEP;
	b.flash = Math.max(0, b.flash - STEP);
	if (b.phase === 'tell' && b.clock <= 0) {
		b.phase = 'strike';
		b.clock = attack.strike;
		b.from = { x: b.x, y: b.y };
		attack.start?.(w, b);
	} else if (b.phase === 'strike') {
		attack.during?.(w, b, attack.strike - b.clock);
		if (b.clock <= 0) {
			attack.end?.(w, b);
			b.phase = 'recover';
			b.clock = b.furious ? 0.95 : 1.28;
		}
	} else if (b.phase === 'recover' && b.clock <= 0) {
		b.turn++;
		warn(w, b);
	}
	if (d.floats && !(b.phase === 'strike' && b.pattern === 'blink')) {
		const lift = b.phase === 'recover' ? 0 : 34 + Math.sin(w.time * 2.2) * 6;
		b.y += (b.floor - b.h - lift - b.y) * 0.12;
	}
	if (overlaps(w.knight, b)) hurt(w, `${d.name} caught you. Dash past and strike during recovery.`);
}
