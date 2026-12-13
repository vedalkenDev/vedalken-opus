/** What the sword's socketed runes do to whatever a cut, an arc or a rift strikes. */
import type { Point } from './atlas.ts';
import { hasRune } from './armory.ts';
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

/** Leaves burning and chill on something a rune's blow got through to. */
export function brand(w: World, target: Status, at: Point) {
	const { gear } = w.knight;
	if (hasRune(gear, 'ember')) {
		target.burn = BURN;
		burst(w, at, 'ember', 5);
	}
	if (hasRune(gear, 'frost')) {
		if (!target.chill) cue(w, 'frost');
		target.chill = CHILL;
		burst(w, at, 'ice', 5);
	}
}

/** Arcs from a struck target to the two nearest foes it did not come from. */
export function arc(w: World, from: Point, source: number) {
	const reach = (p: Point) => Math.hypot(p.x - from.x, p.y - from.y);
	const targets = w.foes
		.filter((f) => f.id !== source && f.hp > 0 && !buried(f) && reach(middle(f)) < ARC)
		.sort((a, b) => reach(middle(a)) - reach(middle(b)))
		.slice(0, 2);
	if (targets.length) cue(w, 'storm');
	for (const f of targets) {
		const to = middle(f);
		for (const t of [0.25, 0.5, 0.75]) burst(w, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, 'teal', 3);
		if (harmFoe(w, f, w.knight.gear.blade, from)) brand(w, f, to);
	}
}

export function openRift(w: World, at: Point) {
	w.rift = { ...at, left: RIFT };
	burst(w, at, 'violet', 10, 'ring');
	cue(w, 'rift');
}

export function stepRift(w: World) {
	if (!w.rift) return;
	const rift = { ...w.rift, left: w.rift.left - STEP };
	w.rift = rift;
	const foes = w.foes.filter((f) => f.hp > 0 && !buried(f));
	if (rift.left > 0) {
		for (const f of foes) {
			const c = middle(f);
			const dx = rift.x - c.x;
			// Rooted foes hold their ground.
			if (f.warded > 0 || !BESTIARY[f.kind].speed || Math.abs(dx) > PULL || Math.abs(rift.y - c.y) > PULL / 2) continue;
			moveX(w.terrain, f, Math.sign(dx) * Math.min(Math.abs(dx), PULL_SPEED * STEP));
		}
		return;
	}
	w.rift = null;
	burst(w, rift, 'violet', 18);
	const box = { x: rift.x - RIFT_HALF, y: rift.y - RIFT_HALF, w: RIFT_HALF * 2, h: RIFT_HALF * 2 };
	const { blade } = w.knight.gear;
	for (const f of foes) if (overlaps(box, f) && harmFoe(w, f, blade, rift)) brand(w, f, middle(f));
	const boss = w.boss;
	if (boss && overlaps(box, boss) && harmBoss(w, blade)) brand(w, boss, middle(boss));
}
