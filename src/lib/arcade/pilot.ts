/** The player's ship: how it moves, fires, spends its special, and what happens when it is struck. */

import { apex, TREES } from './mastery.ts';
import { bossHarms, strikeBoss } from './bosses.ts';
import { kill, multiplier, shut, solid, wired, wound } from './foes.ts';
import { coreOpen, unarmed } from './goals.ts';
import { SHIPS, type ShipId } from './ships.ts';
import { blocks, drag, harms, prick, reflect } from './terrain.ts';
import { evolved } from './weapons.ts';
import { CEILING, FLOOR, H, STEP, W, award, charge, clamp, lerp, near, type Foe, type Game, type Ship, type Shot, type Vec } from './world.ts';

export type Input = {
	/** -1 to 1 on each axis. */
	x: number;
	y: number;
	fire: boolean;
	/** Hold to focus, release to fire. */
	alt?: boolean;
	/** True for the one step on which the special was pressed. */
	special: boolean;
	/** Where a finger wants the ship. It wins over the axes. */
	to: Vec | null;
};

export const IDLE: Input = { x: 0, y: 0, fire: false, special: false, to: null };

const SPEED = 122;
/** A finger may outrun the keys, but it cannot teleport. */
export const DRAG_SPEED = 250;
const RATE = 6.5;
const SHOT_SPEED = 330;
const TRAIL = 66;
const EDGE = 9;
const HOME: Vec = { x: W / 2, y: H - 42 };

export const FLARE_R = 104;
export const WALL_REACH = 30;
export const WALL_Y = 20;
/** Seconds each special lasts. */
export const SPECIAL_LIFE: Record<ShipId, number> = { basic: 0.5, swift: 0.5, heavy: 3.4, dodger: 2.8, twin: 6, rook: 2, moth: 4 };

export const hitRadius = (g: Game) => (g.assist ? 2.4 : 3.1);
export const flying = (g: Game) => g.ship.gone <= 0;
const acting = (g: Game, id: ShipId) => g.ship.id === id && g.ship.special > 0;

export const freshShip = (id: ShipId): Ship => ({
	id, ...HOME, anchor: 0, vx: 0, lean: 0, safe: 0, gone: 0, shield: 0, cool: 0, volley: 0, focus: 0, altCool: 0, charge: 0, special: 0,
	dash: { x: 0, y: -1 }, decoy: null, trail: [], firing: false
});

export const wingmen = (g: Game): Vec[] =>
	Array.from({ length: g.mods.wing }, (_, i) => ({ x: g.ship.x + (i ? -1 : 1) * 19 - g.ship.lean * 3, y: g.ship.y + 9 + Math.sin(g.t * 3 + i * 2) * 2 }));

function move(g: Game, input: Input) {
	const s = g.ship;
	const was = s.x;
	if (acting(g, 'swift')) {
		s.x += s.dash.x * 430 * STEP;
		s.y += s.dash.y * 430 * STEP;
		s.y = clamp(s.y, 22, FLOOR);
	} else {
		const top = SPEED * SHIPS[s.id].speed * g.mods.speed;
		let vx = input.x;
		let vy = input.y;
		let speed = top;
		if (input.to) {
			const dx = input.to.x - s.x;
			const dy = input.to.y - s.y;
			const d = Math.hypot(dx, dy);
			speed = Math.min(d / STEP, DRAG_SPEED * SHIPS[s.id].speed * g.mods.speed);
			vx = d ? dx / d : 0;
			vy = d ? dy / d : 0;
		}
		const size = Math.max(1, Math.hypot(vx, vy));
		const tug = drag(g, s.x, s.y);
		const b = g.boss;
		if (b?.pull) {
			const d = Math.hypot(b.x - s.x, b.y - s.y) || 1;
			tug.x += ((b.x - s.x) / d) * b.pull;
			tug.y += ((b.y - s.y) / d) * b.pull;
		}
		s.x += ((vx / size) * speed + tug.x * 0.8) * STEP;
		s.y += ((vy / size) * speed + tug.y * 0.8) * STEP;
		// A dash can end above the ceiling. It sinks back instead of snapping.
		s.y = s.y < CEILING ? Math.min(CEILING, s.y + 190 * STEP) : s.y;
		s.y = Math.min(s.y, FLOOR);
	}
	s.x = clamp(s.x, EDGE, W - EDGE);
	s.vx = (s.x - was) / STEP;
	s.lean += (clamp(s.vx / 110, -1, 1) - s.lean) * STEP * 11;
}

function shoot(g: Game, x: number, y: number, angle: number, damage: number, look: Shot['look'], power?: Shot['power']) {
	const shot: Shot = {
		x, y, vx: Math.sin(angle) * SHOT_SPEED, vy: -Math.cos(angle) * SHOT_SPEED, damage, pierce: look === 'seeker' ? 0 : g.mods.pierce,
		hits: [], look, bounce: g.mods.ricochet && look !== 'seeker' ? 1 : 0, t: 0, power
	};
	if (g.relics?.fire) shot.damage *= 1 + g.relics.fire / 100;
	g.shots.push(shot);
	return shot;
}

function volley(g: Game, x: number, y: number) {
	const { id, volley: count } = g.ship;
	const damage = SHIPS[id].damage;
	const twin = g.mods.twin;
	const upgraded = evolved(g);
	const side = count % 2 ? 1 : -1;
	if (id === 'basic' || id === 'dodger') {
		for (const at of twin ? [-4, 4] : [0]) shoot(g, x + at, y - 9, 0, damage * (twin ? 0.7 : 1), 'bolt');
	}
	switch (id) {
		case 'rook':
			for (const dx of twin ? [-4,4] : [0]) shoot(g, x + dx, y - 8, 0, damage * (twin ? .7 : 1), 'slug');
			for (const sign of [-1,1]) {
				const dart = shoot(g, x + 8 * sign, y, sign * .34, .6, 'needle', upgraded ? 'evolved' : undefined);
				if (upgraded) dart.bounce += 2;
			}
			break;
		case 'moth':
			shoot(g, x + 7 * side, y, side * .24, damage, 'seeker');
			if (twin || upgraded) shoot(g, x - 7 * side, y, -side * .24, .65, 'seeker', upgraded ? 'evolved' : undefined);
			break;
		case 'dodger':
			shoot(g, x + side * 6, y - 4, side * 0.48, 0.55, 'side').bounce++;
			if (upgraded && count % 2) shoot(g, x - side * 6, y - 4, -side * 0.48, 1, 'seeker', 'evolved');
			break;
		case 'basic':
			if (upgraded) shoot(g, x, y - 12, 0, 0.65, 'bolt', 'evolved');
			break;
		case 'swift':
			for (const wing of twin || upgraded ? [-1, 1] : [side]) {
				shoot(g, x + wing * 7, y - 7, -wing * 0.045, damage * (twin && !upgraded ? 0.7 : 1), 'needle', upgraded ? 'evolved' : undefined);
			}
			break;
		case 'heavy':
			for (const at of twin ? [-4, 4] : [0]) shoot(g, x + at, y - 9, 0, damage * (twin ? 0.7 : 1), 'slug').pierce++;
			if (upgraded) for (const wing of [-1, 1]) shoot(g, x + wing * 3, y - 6, wing * 0.08, 0.65, 'slug', 'evolved');
			break;
		case 'twin':
			for (const at of twin ? [-10, -4, 4, 10] : [-7, 7]) shoot(g, x + at, y - 8, 0, damage * (twin ? 0.45 : 0.62), 'bolt');
			if (upgraded) for (const wing of [-1, 1]) shoot(g, x + wing * 9, y - 6, -wing * 0.1, 0.45, 'needle', 'evolved');
	}
	for (let i = 1; i <= g.mods.spread; i++) for (const wing of [-1, 1]) shoot(g, x + wing * 5, y - 5, wing * 0.17 * i, damage * 0.5, 'side');
}

function secondary(g: Game, held: boolean) {
	const s = g.ship;
	s.altCool = Math.max(0, (s.altCool ?? 0) - STEP);
	const focus = s.focus ?? 0;
	if (g.stage.kind !== 'play' || unarmed(g)) {
		s.focus = 0;
		return;
	}
	if (held) {
		s.focus = Math.min(1, focus + STEP / 0.8);
		if (focus < 0.25 && s.focus >= 0.25) g.events.push({ kind: 'focus' });
		if (focus < 1 && s.focus === 1) g.events.push({ kind: 'focused' });
		return;
	}
	s.focus = 0;
	if (!focus || s.altCool > 0) return;
	s.altCool = 0.32;
	const full = focus === 1;
	if (full) activate(g, 1);
	const power = full ? 'charged' : 'alt';
	const damage = 0.65 + focus * 1.35;
	const y = s.y - 8;
	switch (s.id) {
		case 'rook':
			for (const sign of [-1,1]) for (const angle of full ? [.43,.75,1.05] : [.75]) {
				shoot(g, s.x, y, angle * sign, damage, 'side', power).bounce += 2;
			}
			break;
		case 'moth':
			for (const sign of full ? [-1,1] : [s.lean < 0 ? -1 : 1]) {
				for (let i = 0; i < 5; i++) shoot(g, s.x + sign * i * 3, y + i * i * .5, sign * i * .1, damage * .7, 'needle', power);
			}
			break;
		case 'basic': {
			const width = full ? 4 : 1;
			for (let i = -width; i <= width; i++) shoot(g, s.x, y, i * 0.14, damage, 'side', power);
			break;
		}
		case 'swift':
			for (let i = 0; i < (full ? 6 : 2); i++) shoot(g, s.x, y + i * 4, 0, damage, 'needle', power).pierce++;
			break;
		case 'heavy': {
			const width = full ? 2 : 0;
			for (let i = -width; i <= width; i++) shoot(g, s.x + i * 13, y, 0, damage * 2, 'slug', power).pierce += 4;
			break;
		}
		case 'dodger':
			for (const angle of full ? [-0.9, -0.45, 0, 0.45, 0.9] : [0]) shoot(g, s.x, y, angle, damage * 1.3, 'seeker', power);
			break;
		case 'twin': {
			const left = Math.min(s.x, W - s.x, W / 2 - 8);
			for (const x of [left, W - left]) {
				const aim = Math.atan2(W / 2 - x, 140);
				for (const offset of full ? [-0.18, -0.06, 0.06, 0.18] : [0]) shoot(g, x, y, aim + offset, damage, 'bolt', power);
			}
		}
	}
	g.events.push({ kind: full ? 'chargedShot' : 'alt' });
}

function trigger(g: Game, input: Input) {
	const s = g.ship;
	s.cool -= STEP;
	s.firing = input.fire && !unarmed(g) && !acting(g, 'swift');
	if (!s.firing || s.cool > 0) return;
	s.cool = 1 / (RATE * SHIPS[s.id].rate * (1 + g.mods.rapid * 0.22));
	s.volley += 1;
	const r = g.relics;
	if (r?.fan && s.volley % r.fan === 0) {
		for (const side of [-1,1]) shoot(g, s.x, s.y, side * .38, .75, 'side', 'evolved');
	}
	if (r?.shards && s.volley % 6 === 0) {
		for (let i = 0; i < r.shards; i++) shoot(g, s.x, s.y, (i - (r.shards-1)/2)*.45, 1, 'seeker', 'evolved');
	}
	if (s.volley % 8 === 0) activate(g, 0);
	volley(g, s.x, s.y);
	if (acting(g, 'twin')) volley(g, W - s.x, s.y);
	if (s.volley % 2) for (const w of wingmen(g)) shoot(g, w.x, w.y - 5, 0, 0.6, 'needle');
	if (s.volley % 6 === 0) for (let i = 0; i < g.mods.seeker; i++) shoot(g, s.x + (i ? -8 : 8), s.y, i ? -0.7 : 0.7, 1.6, 'seeker');
	g.events.push({ kind: 'shot' });
}

export function clearBolts(g: Game, x: number, y: number, r: number) {
	g.bolts = g.bolts.filter((b) => !near(b.x, b.y, x, y, r));
}

/** Hurts every foe in reach. Used by specials, which do not care about armour. */
function slam(g: Game, x: number, y: number, r: number, damage: number) {
	for (const f of [...g.foes]) {
		if (!solid(f) || f.kind === 'node' || !near(f.x, f.y, x, y, r + f.r)) continue;
		f.hp -= damage;
		f.flash = 0.1;
		if (f.hp <= 0) kill(g, f);
	}
	g.foes = g.foes.filter((f) => f.hp > 0);
}

function unleash(g: Game, input: Input) {
	const s = g.ship;
	if (!input.special || s.charge < 1 || s.special > 0) return;
	s.charge = 0;
	s.special = SPECIAL_LIFE[s.id];
	activate(g, 2);
	g.events.push({ kind: 'special', ship: s.id });
	if (s.id === 'basic') {
		s.safe = Math.max(s.safe, 0.7);
		clearBolts(g, s.x, s.y, FLARE_R);
		slam(g, s.x, s.y, FLARE_R * 0.75, 2);
		g.shake = Math.max(g.shake, 0.16);
	} else if (s.id === 'swift') {
		const size = Math.hypot(input.x, input.y);
		s.dash = size > 0.2 ? { x: input.x / size, y: input.y / size } : { x: 0, y: -1 };
		s.safe = Math.max(s.safe, SPECIAL_LIFE.swift + 0.35);
	} else if (s.id === 'dodger') {
		s.safe = Math.max(s.safe, SPECIAL_LIFE.dodger);
		s.decoy = { x: s.x, y: s.y };
	}
}

function sustain(g: Game) {
	const s = g.ship;
	if (s.special <= 0) return;
	const previous = s.special;
	s.special = Math.max(0, s.special - STEP);
	if (s.id === 'rook') clearBolts(g, s.x, s.y, 35);
	if (s.id === 'moth' && Math.ceil(previous * 3) !== Math.ceil(s.special * 3)) {
		for (const angle of [-1.1,-.5,.5,1.1]) shoot(g, s.x, s.y, angle, .8, 'seeker');
	}
	if (s.id === 'swift') {
		clearBolts(g, s.x, s.y, 18);
		slam(g, s.x, s.y, 9, 30 * STEP);
		if (g.boss) strike(g, s.x, s.y, 8, 26 * STEP);
	}
	if (s.id === 'heavy') {
		g.bolts = g.bolts.filter((b) => {
			if (Math.abs(b.x - s.x) > WALL_REACH || Math.abs(b.y - (s.y - WALL_Y)) > 6 || b.vy <= 0) return true;
			shoot(g, b.x, b.y, Math.atan2(b.vx, b.vy), 1, 'side');
			return false;
		});
	}
	if (s.special === 0) s.decoy = null;
}

/** One hit. A shield takes it first, then the ship is lost. */
export function struck(g: Game) {
	const s = g.ship;
	if (g.relics?.ghost || s.safe > 0 || s.gone > 0 || g.stage.kind !== 'play') return;
	g.tally.hits += 1;
	g.chain = 0;
	if (s.shield > 0) {
		s.shield -= 1;
		s.safe = 1.5;
		clearBolts(g, s.x, s.y, 46);
		g.events.push({ kind: 'shielded', left: s.shield });
		g.shake = Math.max(g.shake, 0.18);
		return;
	}
	g.lives -= 1;
	s.anchor = 0;
	s.gone = 1.4;
	s.special = 0;
	s.decoy = null;
	s.firing = false;
	s.focus = 0;
	s.altCool = 0;
	clearBolts(g, s.x, s.y, 110);
	g.events.push({ kind: 'blast', x: s.x, y: s.y, r: 22, hue: 'blue' }, { kind: 'down', left: g.lives });
	g.shake = Math.max(g.shake, 0.4);
	if (g.lives <= 0) {
		g.stage = { kind: 'failed', t: 0, why: 'No ships left' };
		g.events.push({ kind: 'failed', why: 'No ships left' });
	}
}

export function returnFire(g: Game) {
	const s = g.ship;
	s.anchor = 0;
	s.safe = .35;
	if (!unarmed(g)) shoot(g, s.x, s.y, 0, 4, 'seeker');
	g.events.push({ kind: 'blast', x: s.x, y: s.y, r: 15, hue: 'blue' });
}

export function stepShip(g: Game, input: Input) {
	const s = g.ship;
	s.safe = Math.max(0, s.safe - STEP);
	if (g.relics) g.relics.ghost = Math.max(0, g.relics.ghost - STEP);
	if (s.gone > 0) {
		s.gone -= STEP;
		if (s.gone > 0 || g.lives <= 0) return;
		Object.assign(s, HOME, { gone: 0, safe: 2.4, shield: g.mods.shields, lean: 0 });
	}
	const { x, y } = s;
	unleash(g, input);
	move(g, input);
	// Bank one return shot by committing to a firing position. A completed charge travels with you.
	if (s.anchor < 1 && g.stage.kind === 'play')
		s.anchor = input.fire && Math.hypot(s.x - x, s.y - y) < .15 ? Math.min(1, s.anchor + STEP / .8) : 0;
	sustain(g);
	trigger(g, input);
	secondary(g, Boolean(input.alt));
	s.trail.push(s.x);
	if (s.trail.length > TRAIL) s.trail.shift();
	if (g.stage.kind !== 'play' || g.relics?.ghost) return;

	const r = hitRadius(g);
	for (const f of g.foes) {
		if (!solid(f) || !near(f.x, f.y, s.x, s.y, f.r + r - 2)) continue;
		if (s.safe <= 0 && !shut(g, f)) wound(g, f, 3);
		struck(g);
	}
	const core = g.goal.core;
	if (harms(g, s.x, s.y, r) || wired(g, s.x, s.y, r) || bossHarms(g, s.x, s.y, r) || (core && near(core.x, core.y, s.x, s.y, core.r + r - 2))) struck(g);
}

/** What a shot or a ram does to the guardian, and what follows when it was the last one. */
export function strike(g: Game, x: number, y: number, r: number, damage: number): ReturnType<typeof strikeBoss> {
	const b = g.boss;
	const result = strikeBoss(g, x, y, r, damage);
	if (result !== 'dead' || !b) return result;
	for (const p of b.parts) g.events.push({ kind: 'blast', x: p.x, y: p.y, r: p.r * 2, hue: 'violet' });
	g.events.push({ kind: 'bossDown', x: b.x, y: b.y });
	award(g, 5000 + g.tier * 500);
	g.boss = null;
	g.bolts = [];
	g.hush = 1.1;
	g.shake = 0.9;
	return result;
}

const prey = (g: Game, s: Shot): Vec | null => {
	const part = g.boss && g.boss.t > 0 ? g.boss.parts.find((p) => p.hp > 0 && p.open) : null;
	if (part) return part;
	if (coreOpen(g)) return g.goal.core;
	let best: Foe | null = null;
	let reach = 170;
	for (const f of g.foes) {
		if (!solid(f) || shut(g, f) || f.y < 0) continue;
		const d = Math.hypot(f.x - s.x, f.y - s.y);
		if (d < reach) { reach = d; best = f; }
	}
	return best;
};

function arcFrom(g: Game, at: Foe) {
	const next = g.foes.filter((f) => f.hp > 0 && f !== at && solid(f) && !shut(g, f) && near(f.x, f.y, at.x, at.y, 62))
		.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
	if (!next) return;
	g.arcs.push({ from: { x: at.x, y: at.y }, to: { x: next.x, y: next.y }, t: 0 });
	wound(g, next, 1.2);
}

/** Moves one shot and settles what it touched. False once it is spent. */
function fly(g: Game, s: Shot): boolean {
	s.t += STEP;
	if (s.look === 'seeker') {
		const to = prey(g, s);
		if (to) {
			const want = Math.atan2(to.y - s.y, to.x - s.x);
			const now = Math.atan2(s.vy, s.vx);
			const turn = now + clamp(Math.atan2(Math.sin(want - now), Math.cos(want - now)), -STEP * 6, STEP * 6);
			const speed = lerp(150, 290, clamp(s.t * 2, 0, 1));
			s.vx = Math.cos(turn) * speed;
			s.vy = Math.sin(turn) * speed;
		}
		if (s.t > 2.4) return false;
	}
	const tug = drag(g, s.x, s.y);
	s.vx += tug.x * STEP * 3;
	s.vy += tug.y * STEP * 1.5;
	s.x += s.vx * STEP;
	s.y += s.vy * STEP;
	reflect(g, s);
	if (s.bounce > 0 && (s.x < 2 || s.x > W - 2 || s.y < 2)) {
		s.bounce -= 1;
		if (s.y < 2) { s.vy *= -1; s.y = 2; } else { s.vx *= -1; s.x = clamp(s.x, 2, W - 2); }
		s.hits = [];
	}
	if (s.x < -6 || s.x > W + 6 || s.y < -8 || s.y > H + 8) return false;

	const r = s.look === 'slug' ? 3.4 : 2.4;
	const spark = (kind: 'hit' | 'blocked') => { g.events.push({ kind, x: s.x, y: s.y }); return false; };
	if (blocks(g, s.x, s.y, 1)) return spark('blocked');
	if (prick(g, s.x, s.y, r, s.damage)) return spark('hit');
	const mine = g.bolts.findIndex((b) => b.look === 'mine' && near(b.x, b.y, s.x, s.y, b.r + r + 1));
	if (mine >= 0) {
		const [b] = g.bolts.splice(mine, 1);
		award(g, 10);
		g.events.push({ kind: 'blast', x: b.x, y: b.y, r: 7, hue: 'rose' });
		return false;
	}
	for (const f of g.foes) {
		if (f.hp <= 0 || !solid(f) || f.y < -4 || s.hits.includes(f.id) || !near(f.x, f.y, s.x, s.y, f.r + r)) continue;
		const result = wound(g, f, s.damage);
		if (result === 'blocked') return spark('blocked');
		melt(g, s);
		if (result === 'dead') { if (g.mods.arc) arcFrom(g, f); } else spark('hit');
		s.hits.push(f.id);
		if (s.pierce-- <= 0) return false;
	}
	const core = g.goal.core;
	if (core && core.hp > 0 && near(core.x, core.y, s.x, s.y, core.r + r)) {
		if (!coreOpen(g)) return spark('blocked');
		melt(g, s);
		core.hp -= s.damage;
		core.flash = 0.06;
		award(g, 5);
		return spark('hit');
	}
	const result = strike(g, s.x, s.y, r, s.damage);
	if (result === 'hurt' || result === 'dead') melt(g, s);
	if (result) return spark(result === 'blocked' ? 'blocked' : 'hit');
	return true;
}

function melt(g: Game, { x, y }: Vec) {
	const r = g.relics;
	if (!r?.lava) return;
	const existing = r.pools.find(p => near(p.x,p.y,x,y,10));
	if (existing) existing.life = 2;
	else {
		if (r.pools.length >= 12) r.pools.shift();
		r.pools.push({ x, y, life: 2 });
	}
}

export function stepShots(g: Game) {
	const r = g.relics;
	if (r?.pools.length) {
		r.pools = r.pools.filter(p => (p.life -= STEP) > 0);
		if (g.stage.kind === 'play') for (const f of [...g.foes]) {
			if (f.hp <= 0 || !solid(f) || shut(g, f)) continue;
			if (r.pools.some(p => near(p.x, p.y, f.x, f.y, 16 + f.r))) wound(g, f, r.lava * STEP);
		}
	}
	const flown = g.shots;
	g.shots = [];
	const kept = flown.filter((s) => fly(g, s));
	g.shots = [...kept, ...g.shots];
	g.foes = g.foes.filter((f) => f.hp > 0);
}

/** A shot that missed by a hair: worth points, charge and a little more time on the chain. */
export function graze(g: Game, x: number, y: number) {
	g.tally.grazes += 1;
	award(g, 10 * multiplier(g));
	charge(g, .035 + (g.relics?.dynamo ?? 0) / 100);
	if (g.relics?.thunder && !unarmed(g)) shoot(g, g.ship.x, g.ship.y, 0, g.relics.thunder, 'seeker', 'evolved');
	g.chainLeft = Math.max(g.chainLeft, 1.6);
	g.events.push({ kind: 'graze', x, y });
}

/** One fitted module per row. The left socket concentrates fire, the right spreads it. */
function activate(g: Game, tier: number) {
	if (!g.build || unarmed(g) || g.stage.kind !== 'play') return;
	const { id, x, y } = g.ship;
	const [left, right] = TREES[id][tier];
	const nodes = g.build[left] ?? g.build[right];
	if (!nodes) return;
	const has = (n: number) => nodes.includes(n);
	const wide = !!g.build[right];
	const trait = [2,8,14].some(has) ? wide ? right : left : undefined;
	const power = trait === 'shield' && g.ship.shield ? 2 : 1;
	switch (trait) {
		case 'thrusters':
			if (Math.abs(g.ship.vx) > 1) for (const side of [-1,1]) shoot(g, x, y, side * .65, 1, 'side').pierce++;
			break;
		case 'boost': g.ship.altCool = (g.ship.altCool ?? 0) / 2; break;
		case 'twin':
			for (const side of [-1,1]) shoot(g, x + side * 24, y, -side * .25, 1, 'bolt');
			break;
		case 'pierce': shoot(g, x, y, 0, 1.5, 'slug').pierce += 4; break;
		case 'magnet':
			for (const p of g.pickups) { p.x += (x - p.x) / 2; p.y += (y - p.y) / 2; }
			break;
		case 'rapidcache': g.ship.cool /= 2; break;
		case 'spreadcache':
			for (let i = -2; i <= 2; i++) shoot(g, x, y, i * .5, .5, 'side');
			break;
		case 'arc': slam(g, x, y, 54, 2); break;
		case 'static':
			for (const b of g.bolts) if (near(b.x,b.y,x,y,96)) { b.vx /= 2; b.vy /= 2; }
			break;
		case 'ricochet':
			for (const side of [-1,1]) shoot(g, x, y, side * 1.2, 1, 'side').bounce = 3;
			break;
		case 'wing':
			for (const wing of wingmen(g)) shoot(g, wing.x, wing.y, 0, 1.6, 'seeker');
			break;
		case 'seeker': shoot(g, W - x, y, 0, 3, 'seeker'); break;
	}
	function burst(at: number) {
		if (has(0)) {
			const angles = has(3) ? [-2,-1,0,1,2] : has(1) ? [-1,0,1] : [-1,1];
			for (const a of angles) {
				const dart = shoot(g, at, y, a * (wide ? .44 : .14), power * (has(5) ? 1 : .5), 'needle', 'evolved');
				if (has(2)) dart.pierce++;
				if (has(4)) dart.bounce++;
			}
		}
		if (has(6)) {
			const count = has(11) ? 5 : has(9) ? 3 : has(7) ? 2 : 1;
			for (let i = 0; i < count; i++) {
				const angle = (i - (count - 1) / 2) * (wide ? .8 : .35);
				const seeker = shoot(g, at, y, angle, power * (has(10) ? 1.6 : .8), 'seeker', 'evolved');
				if (has(8)) seeker.pierce++;
			}
		}
		if (has(12)) {
			const r = has(17) ? 60 : has(15) ? 42 : has(13) ? 28 : 16;
			clearBolts(g, at, y, r);
			g.events.push({ kind: 'blast', x: at, y, r, hue: 'blue' });
			if (has(14)) {
				const before = g.ship.charge;
				g.ship.charge = Math.min(1, before + (has(16) ? .05 : .02));
				if (before < 1 && g.ship.charge === 1) g.events.push({ kind: 'charged' });
			}
		}
	}
	burst(x);
	if (!has(apex)) return;
	switch (id) {
		case 'basic':
			for (let i = 0; i < 16; i++) shoot(g, x, y, i * Math.PI / 8, 1, 'bolt', 'charged');
			break;
		case 'swift':
			for (let i = -2; i <= 2; i++) shoot(g, x + i * 9, y, 0, 1, 'needle', 'charged').pierce += 3;
			break;
		case 'heavy':
			for (let i = 0; i < 9; i++) shoot(g, W * (i + .5) / 9, 4, Math.PI, 1.5, 'slug', 'charged');
			break;
		case 'dodger':
			for (const side of [-1,1]) for (const offset of [0,32,64]) {
				shoot(g, side < 0 ? W - 4 : 4, y - offset, side * 1.2, 1, 'seeker', 'charged');
			}
			break;
		case 'twin': burst(W - x); break;
		case 'rook': g.ship.safe = Math.max(g.ship.safe, .5); break;
		case 'moth':
			for (let i = 0; i < 8; i++) shoot(g, x, y, i * Math.PI / 4, 1, 'seeker', 'charged');
	}
}
