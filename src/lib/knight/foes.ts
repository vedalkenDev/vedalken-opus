/** How each kind of foe moves, warns and strikes. A tactic is a small table row, not a branch. */
import type { Point } from './atlas.ts';
import { blocks, GRAVITY, moveX, moveY, overlaps, STEP, T, TILE, tileAt, type Rect } from './physics.ts';
import {
	aim,
	BESTIARY,
	burns,
	burst,
	connect,
	charge,
	cue,
	fade,
	flies,
	harmCharge,
	hurt,
	middle,
	newFoe,
	scaleFoe,
	shoot,
	type Cue,
	type Foe,
	type TacticId,
	type World
} from './world.ts';

type Tactic = {
	/** Seconds of warning, of the blow, and of open rest after it. */
	tell: number;
	strike: number;
	rest: number;
	/** How far above or below it will still attack. */
	sight: number;
	roam?: (w: World, f: Foe, prey: Point) => void;
	attack: (w: World, f: Foe) => void;
	during?: (w: World, f: Foe) => void;
};

const LOB_WEIGHT = 420;

function hover(w: World, f: Foe) {
	const a = w.time * 1.95 + f.id;
	f.vx = (f.home.x + Math.sin(a) * (f.vertical ? 4 : 22) - f.x) * 3;
	f.vy = (f.home.y + Math.cos(a) * (f.vertical ? 27 : 9) - f.y) * 3;
}

function pitAhead(w: World, f: Foe) {
	const feet = f.y + f.h;
	if (feet % TILE !== 0) return false;
	const x = Math.floor((middle(f).x + f.vx * STEP) / TILE);
	for (let y = feet / TILE; y < w.terrain.h; y++) {
		const tile = tileAt(w.terrain, x, y);
		if (tile === T.SPIKE || tile === T.LAVA) return true;
		if (tile === T.ONEWAY || blocks(w.terrain, x, y)) return false;
	}
	return true;
}

function clearLane(w: World, from: Point, to: Point) {
	const dx = to.x - from.x, dy = to.y - from.y;
	const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (TILE / 4));
	for (let i = 1; i < steps; i++) {
		const x = Math.floor((from.x + dx * i / steps) / TILE);
		const y = Math.floor((from.y + dy * i / steps) / TILE);
		if (blocks(w.terrain, x, y)) return false;
	}
	return true;
}

function march(w: World, f: Foe, prey: Point) {
	const dx = prey.x - middle(f).x;
	const leash = w.task.kind === 'guard' || w.task.kind === 'hold' ? 900 : 140;
	f.vx = Math.abs(dx) > 17 && Math.abs(dx) < leash ? f.face * BESTIARY[f.kind].speed : 0;
	const nose = f.x + f.w / 2 + f.face * (f.w / 2 + 2);
	if (!blocks(w.terrain, Math.floor(nose / TILE), Math.floor((f.y + f.h + 4) / TILE))) f.vx = 0;
}

/** Drifts toward its prey instead of circling home. */
function drift(w: World, f: Foe, prey: Point, above: number) {
	const speed = BESTIARY[f.kind].speed;
	const c = middle(f);
	const dx = prey.x - c.x;
	const dy = prey.y - above - c.y;
	if (Math.abs(dx) > 190) return hover(w, f);
	f.vx += (Math.sign(dx) * Math.min(speed, Math.abs(dx) * 3) - f.vx) * 0.06;
	f.vy += (Math.sign(dy) * Math.min(speed * 0.7, Math.abs(dy) * 3) + Math.sin(w.time * 3 + f.id) * 6 - f.vy) * 0.06;
}

const fire = (speed: number) => (w: World, f: Foe) => shoot(w, 'foe', 'ember', middle(f), aim(middle(f), f.target, speed));

const TACTICS: Record<TacticId, Tactic> = {
	march: { tell: 0.52, strike: 0.36, rest: 0.65, sight: 35, roam: march, attack: (_, f) => void (f.vx = f.face * 99) },
	fence: { tell: 0.52, strike: 0.36, rest: 0.65, sight: 35, roam: march, attack: (_, f) => void (f.vx = f.face * 205) },
	pounce: {
		tell: 0.52,
		strike: 0.36,
		rest: 0.65,
		sight: 35,
		roam: march,
		attack: (_, f) => {
			f.vx = f.face * 99;
			f.vy = -115;
		}
	},
	shield: { tell: 0.6, strike: 0.42, rest: 1.1, sight: 35, roam: march, attack: (_, f) => void (f.vx = f.face * 150) },
	crush: {
		tell: 0.8,
		strike: 0.36,
		rest: 0.65,
		sight: 35,
		roam: march,
		attack: (w, f) => {
			const y = f.y + f.h - 5;
			for (const side of [-1, 1]) shoot(w, 'foe', 'wave', { x: middle(f).x, y }, { vx: 94 * side, vy: 0 });
			cue(w, 'blast');
			burst(w, { x: middle(f).x, y: f.y + f.h }, 'stone', 10, 'dust');
		}
	},
	burrow: {
		tell: 0.55,
		strike: 0.7,
		rest: 1.2,
		sight: 70,
		roam: (w, f, prey) => {
			march(w, f, prey);
			if (f.vx !== 0 && Math.floor(w.time * 60) % 8 === 0) burst(w, { x: middle(f).x, y: f.y + f.h }, 'stone', 2, 'dust');
		},
		attack: (w, f) => {
			f.vx = f.face * 30;
			f.vy = -235;
			burst(w, { x: middle(f).x, y: f.y + f.h }, 'stone', 12, 'dust');
		}
	},
	shoot: { tell: 0.52, strike: 0.36, rest: 0.65, sight: 110, attack: fire(96) },
	orbit: { tell: 0.52, strike: 0.36, rest: 0.65, sight: 110, roam: hover, attack: fire(77) },
	lob: {
		tell: 0.6,
		strike: 0.3,
		rest: 1.15,
		sight: 120,
		attack: (w, f) => {
			const from = { x: middle(f).x, y: f.y + 2 };
			const flight = 0.95;
			const vx = (f.target.x - from.x) / flight;
			const vy = (f.target.y - from.y) / flight - (LOB_WEIGHT * flight) / 2;
			shoot(w, 'foe', 'bone', from, { vx, vy }, { weight: LOB_WEIGHT });
		}
	},
	dive: {
		tell: 0.52,
		strike: 0.36,
		rest: 0.65,
		sight: 110,
		roam: hover,
		attack: (_, f) => void Object.assign(f, aim(middle(f), f.target, 146))
	},
	bomb: {
		tell: 0.3,
		strike: 0.2,
		rest: 0.75,
		sight: 150,
		roam: (w, f, prey) => drift(w, f, prey, 66),
		attack: (w, f) => shoot(w, 'foe', 'bomb', { x: middle(f).x, y: f.y + f.h }, { vx: 0, vy: 30 }, { weight: 360 })
	},
	burst: {
		tell: 0.75,
		strike: 0.25,
		rest: 1.5,
		sight: 62,
		roam: (w, f, prey) => drift(w, f, prey, 4),
		attack: (w, f) => {
			for (let i = 0; i < 8; i++) {
				const a = (i * Math.PI) / 4;
				shoot(w, 'foe', 'spore', middle(f), { vx: Math.cos(a) * 82, vy: Math.sin(a) * 82 }, { life: 0.75 });
			}
			cue(w, 'blast');
		}
	},
	snipe: {
		tell: 1.05,
		strike: 0.22,
		rest: 1.1,
		sight: 120,
		roam: hover,
		attack: (w) => cue(w, 'blast'),
		during: (w, f) => {
			const line = sightline(f);
			for (let d = 0; d < 260; d += 5) {
				const p = { x: line.x + line.dx * d, y: line.y + line.dy * d };
				if (blocks(w.terrain, Math.floor(p.x / TILE), Math.floor(p.y / TILE))) return;
				if (overlaps({ x: p.x - 2, y: p.y - 2, w: 4, h: 4 }, w.knight)) return void hurt(w, 'Caught by a prism. Break its line of sight.');
			}
		}
	},
	ward: {
		tell: 0.7,
		strike: 0.3,
		rest: 1.3,
		sight: 110,
		roam: (w, f) => {
			hover(w, f);
			const c = middle(f);
			for (const ally of w.foes)
				if (ally.kind !== 'acolyte' && Math.hypot(middle(ally).x - c.x, middle(ally).y - c.y) < 84) ally.warded = 0.2;
		},
		attack: (w, f) => {
			for (const turn of [-0.4, 0.4]) {
				const v = aim(middle(f), f.target, 70);
				shoot(w, 'foe', 'star', middle(f), { vx: v.vx - v.vy * turn, vy: v.vy + v.vx * turn }, { spin: -turn * 0.9 });
			}
		}
	}
};

export const tellTime = (f: Foe) => TACTICS[BESTIARY[f.kind].tactic].tell;

/** The line a prism will burn, fixed once its warning is nearly over. */
export function sightline(f: Foe): Point & { dx: number; dy: number } {
	const c = middle(f);
	const v = aim(c, f.target, 1);
	return { ...c, dx: v.vx, dy: v.vy };
}

/** A burrower underground can neither hit nor be hit. */
export const buried = (f: Foe) => f.kind === 'burrower' && (f.phase === 'patrol' || f.phase === 'tell');

const deflects = (w: World, f: Foe, from: Point, pierces: boolean) =>
	f.warded > 0 ||
	(f.kind === 'bulwark' && !pierces && f.phase !== 'rest' && f.phase !== 'stagger' && (from.x - middle(f).x) * f.face >= 0 && from.y > f.y - 4);

/** Deals damage from a point. Returns whether it got through. */
export function harmFoe(w: World, f: Foe, damage: number, from: Point, pierces = false, sound: Cue = 'hit'): boolean {
	if (deflects(w, f, from, pierces)) {
		burst(w, { x: middle(f).x + f.face * 8, y: middle(f).y }, f.warded > 0 ? 'violet' : 'ice', 5);
		cue(w, 'clang');
		return false;
	}
	if (sound !== 'burn') damage += connect(w, f);
	f.hp -= damage;
	f.flash = 0.15;
	burst(w, middle(f), f.hp <= 0 ? 'gold' : 'teal', f.hp <= 0 ? 14 : 5);
	cue(w, f.hp <= 0 ? 'finish' : sound);
	if (f.hp > 0) return true;
	w.tally.kills++;
	if (w.charms.includes('siphon') && w.tally.kills % 5 === 0 && w.hp < w.knight.gear.hearts) {
		w.hp++;
		burst(w, middle(w.knight), 'green', 10, 'ring');
	}
	const shard = BESTIARY[f.kind].splits;
	if (shard) {
		for (const side of [-1, 1] as const) {
			const piece = newFoe({ kind: shard, x: middle(f).x + side * 7, y: f.y + f.h - 1, face: side, vertical: false }, w.nextId++);
			if (w.astral) scaleFoe(piece, w.astral.scale);
			piece.vy = -120;
			piece.vx = side * 60;
			w.foes.push(piece);
		}
	}
	return true;
}

/** Breaks a light foe's wind-up. A crushing blow does the same to shields and golems. */
export function interruptWindup(w: World, f: Foe, from: Point, crushing = false) {
	if (f.hp <= 0 || f.phase !== 'tell') return;
	const tactic = BESTIARY[f.kind].tactic;
	const light = tactic === 'march' || tactic === 'fence' || tactic === 'pounce';
	if (!light && !(crushing && (tactic === 'shield' || tactic === 'crush'))) return;
	f.phase = 'stagger';
	f.clock = 0.32;
	f.vx = (middle(f).x < from.x ? -1 : 1) * 112;
	burst(w, middle(f), 'gold', 5, 'ring');
}

/** What a foe goes after: the knight, or whatever the knight protects when that is closer. */
function preyOf(w: World, f: Foe, hero: Point, ward: Rect | null): Point {
	if (!ward) return hero;
	const c = middle(f);
	const target = middle(ward);
	const away = Math.abs(hero.x - c.x) + Math.abs(hero.y - c.y);
	if (w.task.kind === 'guard') return away < 56 ? hero : target;
	return away < Math.abs(target.x - c.x) + Math.abs(target.y - c.y) ? hero : target;
}

// Give a committed attacker the lane. Ground allies hold back while divers cross overhead.
function covering(w: World, f: Foe, prey: Point) {
	return w.foes.some(other => {
		if (other === f || other.hp <= 0 || (other.phase !== 'tell' && other.phase !== 'strike')) return false;
		if (Math.abs(other.target.x - prey.x) > 44 || Math.abs(other.target.y - prey.y) > 30) return false;
		const role = BESTIARY[other.kind].tactic;
		return role === 'march' || role === 'pounce' || role === 'shield' || role === 'fence' || role === 'dive';
	});
}

export function stepFoes(w: World) {
	const hero = middle(w.knight);
	const ward = charge(w);
	const roaming = w.task.kind === 'guard' || w.task.kind === 'hold';
	// Foes split mid-step join on the next one.
	const count = w.foes.length;
	for (let n = 0; n < count; n++) {
		const f = w.foes[n];
		if (f.hp <= 0) continue;
		f.warded = Math.max(0, f.warded - STEP);
		f.flash = Math.max(0, f.flash - STEP);
		if (burns(w, f) && f.warded <= 0) {
			harmFoe(w, f, 1, middle(f), true, 'burn');
			if (f.hp <= 0) continue;
		}
		fade(f);
		// A chilled foe acts on every other step.
		if (f.chill && Math.round(f.chill / STEP) % 2) continue;
		if (!roaming && (Math.abs(f.x - hero.x) > 365 || Math.abs(f.y - hero.y) > 235)) continue;
		const design = BESTIARY[f.kind];
		const tactic = TACTICS[design.tactic];
		const air = flies(f.kind);
		f.clock -= STEP;
		const prey = preyOf(w, f, hero, ward);
		if (f.phase === 'patrol') {
			const c = middle(f);
			const dx = prey.x - c.x;
			f.face = dx >= 0 ? 1 : -1;
			if (f.flank && f.clock > 0) drift(w, f, f.flank, 38);
			else {
				f.flank = undefined;
				tactic.roam?.(w, f, prey);
			}
			if (f.clock <= 0 && Math.abs(dx) < design.range && Math.abs(prey.y - c.y) < tactic.sight) {
				const direct = design.tactic === 'shoot' || design.tactic === 'orbit' || design.tactic === 'snipe';
				const visible = !direct || clearLane(w, c, prey) ||
					clearLane(w, { x: c.x, y: f.y + 1 }, { x: prey.x, y: (prey === hero ? w.knight.y : ward!.y) + 1 });
				// Sentries initiate. Specialists wait for a clear lane outside timed defence waves.
				const melee = design.tactic === 'fence' || design.tactic === 'shield' ||
					design.tactic === 'pounce' || design.tactic === 'crush' || design.tactic === 'dive';
				if (melee && Math.abs(dx) < 32 && !roaming && covering(w, f, prey)) {
					if (air) {
						f.flank = { x: prey.x + f.face * 38, y: prey.y };
						f.vx = f.face * design.speed;
						f.vy = -design.speed;
					} else f.vx = 0;
					f.clock = air ? .55 : .18 + (f.id % 3) * .05;
				} else if (!visible) {
					f.clock = 0.1;
				} else {
					f.phase = 'tell';
					f.clock = tactic.tell;
					f.target = prey;
					f.vx = 0;
					if (air) f.vy = 0;
				}
			}
		} else {
			if (f.phase === 'tell') {
				const lock = design.tactic === 'snipe' ? 0.38 : 0.32;
				if ((design.tactic === 'snipe' || design.tactic === 'shoot') && f.clock > lock && clearLane(w, middle(f), prey)) {
					f.target = prey;
					f.face = prey.x < middle(f).x ? -1 : 1;
				}
			}
			if (f.phase === 'stagger') f.vx = f.clock <= 0 ? 0 : f.vx * 0.85;
			if (f.phase === 'strike') tactic.during?.(w, f);
			if (f.clock <= 0) advance(w, f, tactic, air);
		}
		if (!air) f.vy = Math.min(280, f.vy + GRAVITY * STEP);
		if (f.phase === 'strike' && design.tactic === 'fence' && f.vx && pitAhead(w, f)) {
			advance(w, f, tactic, air);
		}
		if (moveX(w.terrain, f, f.vx * STEP)) f.vx = 0;
		if (moveY(w.terrain, f, f.vy * STEP)) f.vy = 0;
		if (!buried(f) && f.phase !== 'stagger') {
			if (overlaps(w.knight, f)) hurt(w, `Defeated by the ${f.kind}. Dash through it and strike from behind.`);
			if (ward && overlaps(ward, f)) harmCharge(w);
		}
		if (f.y > w.level.h * TILE + 32) f.hp = 0;
	}
}

function advance(w: World, f: Foe, tactic: Tactic, air: boolean) {
	if (f.phase === 'tell') {
		f.phase = 'strike';
		f.clock = tactic.strike;
		tactic.attack(w, f);
	} else if (f.phase === 'strike') {
		f.phase = 'rest';
		f.clock = tactic.rest;
		f.vx = 0;
		if (air) f.vy = 0;
	} else {
		f.phase = 'patrol';
		f.clock = 0.4 + (f.id % 4) * 0.16;
	}
}
