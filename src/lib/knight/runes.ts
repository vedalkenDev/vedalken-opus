/** Elemental effects from sword runes, gun sigils and Rift mutations. */
import type { Point } from './atlas.ts';
import { hasRune, type ModId } from './armory.ts';
import { harmBoss } from './bosses.ts';
import { buried, harmFoe } from './foes.ts';
import { moveX, overlaps, STEP } from './physics.ts';
import { BESTIARY, burst, cue, middle, type Status, type World } from './world.ts';

const BURN = 1.3;
const CHILL = 1.5;
const ARC = 84;
const RIFT = 0.4;
const PULL = 62;
const PULL_SPEED = 84;
const RIFT_HALF = 26;

export const shock = (target: Status) => Boolean(target.burn && target.chill);

type Element = 'ember' | 'frost';

export function applyElement(w: World, target: Status, at: Point, element: Element, echo = false) {
	if (element === 'ember') target.burn = Math.max(target.burn ?? 0, BURN + (echo ? .4 : 0));
	else {
		if (!target.chill) cue(w, 'frost');
		target.chill = Math.max(target.chill ?? 0, CHILL * (echo ? 2 : 1));
	}
	const tint = element === 'ember' ? 'ember' : 'ice';
	if (echo) burst(w, at, tint, 9, 'ring');
	burst(w, at, tint, 5);
}

export function brand(w: World, target: Status, at: Point, sigils?: readonly ModId[], echo?: Element) {
	for (const id of ['ember', 'frost'] as const) {
		if (w.astral?.powers.has(id) || (sigils ? sigils.includes(id) : hasRune(w.knight.gear, id)))
			applyElement(w, target, at, id, echo === id);
	}
}

export function nearestFoes(w: World, from: Point, source: number, radius: number, count: number) {
	const reach = (p: Point) => Math.hypot(p.x - from.x, p.y - from.y);
	return w.foes
		.filter((f) => f.id !== source && f.hp > 0 && !buried(f) && reach(middle(f)) < radius)
		.sort((a, b) => reach(middle(a)) - reach(middle(b)))
		.slice(0, count);
}

export function arc(w: World, from: Point, source: number, collapse = false) {
	const gear = w.knight.gear;
	const storm = hasRune(gear, 'storm');
	const fiery = storm && hasRune(gear, 'ember');
	const count = storm && hasRune(gear, 'frost') ? 3 : 2;
	const targets = nearestFoes(w, from, source, ARC, collapse ? 1 : count);
	if (targets.length) cue(w, 'storm');
	for (const f of targets) {
		const to = middle(f);
		w.fx.push({ style: 'arc', from, to });
		if (harmFoe(w, f, gear.blade + Number(fiery), from)) {
			brand(w, f, to);
			if (fiery) burst(w, to, 'ember', 8, 'ring');
		}
	}
}

export function openRift(w: World, at: Point) {
	w.rift = { ...at, left: RIFT };
	if (hasRune(w.knight.gear, 'void') && hasRune(w.knight.gear, 'frost')) burst(w, at, 'ice', 14, 'ring');
	burst(w, at, 'violet', 10, 'ring');
	cue(w, 'rift');
}

export function stepRift(w: World) {
	if (!w.rift) return;
	const rift = { ...w.rift, left: w.rift.left - STEP };
	w.rift = rift;
	const gear = w.knight.gear;
	const paired = (id: Element | 'storm') => hasRune(gear, 'void') && hasRune(gear, id);
	const foes = w.foes.filter((f) => f.hp > 0 && !buried(f));
	if (rift.left > 0) {
		const icy = paired('frost');
		const pull = icy ? PULL + 24 : PULL;
		const speed = icy ? 150 : PULL_SPEED;
		for (const f of foes) {
			const c = middle(f);
			const dx = rift.x - c.x;
			// Rooted foes hold their ground.
			if (f.warded > 0 || !BESTIARY[f.kind].speed || Math.abs(dx) > pull || Math.abs(rift.y - c.y) > pull / 2) continue;
			moveX(w.terrain, f, Math.sign(dx) * Math.min(Math.abs(dx), speed * STEP));
		}
		return;
	}
	w.rift = null;
	burst(w, rift, 'violet', 18);
	const half = paired('ember') ? RIFT_HALF + 14 : RIFT_HALF;
	if (paired('ember')) burst(w, rift, 'ember', 16, 'ring');
	if (paired('storm')) arc(w, rift, -1, true);
	const box = { x: rift.x - half, y: rift.y - half, w: half * 2, h: half * 2 };
	const { blade } = w.knight.gear;
	for (const f of foes) if (f.hp > 0 && overlaps(box, f) && harmFoe(w, f, blade, rift)) brand(w, f, middle(f));
	const boss = w.boss;
	if (boss && overlaps(box, boss) && harmBoss(w, blade)) brand(w, boss, middle(boss));
}
