/** The twelve objectives: what each remembers, how it fails, and when it is met. */
import type { Point } from './atlas.ts';
import { attackBox, bounce, blocks, T, KNIGHT_H, KNIGHT_W, overlaps, STEP, TILE, type Rect } from './physics.ts';
import {
	burst,
	CORE_HP,
	cue,
	LANTERN_HP,
	lose,
	middle,
	muster,
	near,
	sealArena,
	type Task,
	type World
} from './world.ts';

const TIDE_LEASH = { left: 200, below: 150 };
export const EYE_REACH = 118;
export const EYE_HALF = 0.26;
const LANTERN_SPEED = 38;
const LANTERN_LEASH = 104;

export const relayBox = (p: Point): Rect => ({ x: p.x - 7, y: p.y - 22, w: 14, h: 22 });

/** Where an eye looks, in radians. Straight down is half pi. */
export const gaze = (index: number, time: number) => Math.PI / 2 + Math.sin(time * 0.85 + index * 1.9) * 0.95;

/** Rings count in reading order, or from the ground up in a climb. */
export function ringOrder(w: World): Point[] {
	const goal = w.mission.goal;
	return goal.kind === 'race' && goal.climb ? [...w.level.rings].sort((a, b) => b.y - a.y) : w.level.rings;
}

/** A landing springs once. A deliberate plunge can chain bounces on the same switch. */
export function stepRelayBounce(w: World, previousFeet: number) {
	const task = w.task;
	if (task.kind !== 'relays') return;
	const k = w.knight;
	if (k.ground) task.bouncedAt = undefined;
	if (k.ground || k.vy <= 0 || k.dash > 0 || k.hazard) return;
	const plunge = k.attack?.kind === 'plunge' ? attackBox(k) : null;
	const lands = (x: number, y: number) => previousFeet <= y && k.y + k.h >= y &&
		k.x < x + 7 && k.x + k.w > x - 7 &&
		(task.bouncedAt?.x !== x || task.bouncedAt.y !== y);
	for (const p of w.level.relays) {
		const box = relayBox(p);
		if (!lands(p.x, box.y) && !(plunge && overlaps(plunge, box))) continue;
		strikeFixtures(w, box);
		task.bouncedAt = { x: p.x, y: box.y };
		bounce(k);
		return;
	}
	// Cyan bulbs draw their spring surface six pixels below the tile edge.
	const row = Math.floor((k.y + k.h - 6) / TILE);
	for (let col = Math.floor((k.x - 7) / TILE); col <= Math.floor((k.x + k.w + 7) / TILE); col++) {
		const x = col * TILE + TILE / 2, y = row * TILE + 6;
		if (w.terrain.tiles[row * w.terrain.w + col] !== T.BULB || !lands(x, y)) continue;
		task.bouncedAt = { x, y };
		bounce(k);
		return;
	}
}

/** Lights relays and blinds eyes the blow passes through. Returns whether it touched one. */
export function strikeFixtures(w: World, box: Rect): boolean {
	const t = w.task;
	if (t.kind === 'relays') {
		const i = w.level.relays.findIndex((p, n) => !t.lit.includes(n) && overlaps(box, relayBox(p)));
		if (i < 0) return false;
		t.lit.push(i);
		const p = w.level.relays[i];
		burst(w, { x: p.x, y: p.y - 16 }, 'teal', 18, 'ring');
		for (const tile of w.level.doors[t.lit.length - 1]?.tiles ?? []) {
			w.terrain.gone[tile] = 1;
			burst(w, { x: (tile % w.level.w) * TILE + 8, y: Math.floor(tile / w.level.w) * TILE + 8 }, 'ice', 5);
		}
		const left = w.level.relays.length - t.lit.length;
		cue(w, 'switch', left ? `Door opened. ${left} left.` : 'All switches lit. Find the exit.');
		return true;
	}
	if (t.kind === 'stealth') {
		const i = w.level.eyes.findIndex((p, n) => t.blind[n] <= 0 && overlaps(box, { x: p.x - 8, y: p.y - 8, w: 16, h: 16 }));
		if (i < 0) return false;
		t.blind[i] = 4;
		burst(w, w.level.eyes[i], 'teal', 12);
		cue(w, 'switch');
		return true;
	}
	return false;
}

/** The tide shows where it is, so the renderer and the rule agree. */
export function tideTouches(w: World): boolean {
	const t = w.task;
	const goal = w.mission.goal;
	if (t.kind !== 'flee' || goal.kind !== 'flee') return false;
	return goal.from === 'left' ? w.knight.x < t.edge : w.knight.y + w.knight.h > t.edge;
}

function inView(w: World, index: number, hero: Point): boolean {
	const eye = w.level.eyes[index];
	const dx = hero.x - eye.x;
	const dy = hero.y - eye.y;
	const reach = Math.hypot(dx, dy);
	if (reach > EYE_REACH) return false;
	const off = Math.atan2(dy, dx) - gaze(index, w.time);
	if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > EYE_HALF) return false;
	for (let d = 8; d < reach; d += 6) {
		if (blocks(w.terrain, Math.floor((eye.x + (dx * d) / reach) / TILE), Math.floor((eye.y + (dy * d) / reach) / TILE))) return false;
	}
	return true;
}

const waveLine = (n: number, of: number) => `Wave ${n} of ${of}.`;

/** Advances the objective by one step. `wounded` is true when the knight lost a heart on this step. */
export function stepTask(w: World, wounded: boolean) {
	const t = w.task;
	const goal = w.mission.goal;
	const hero = middle(w.knight);
	if (t.kind === 'relays') {
		// Allow a landing one tile beside the switch, even when facing away.
		const k = w.knight;
		const reach = k.ground ? 5 : 0;
		strikeFixtures(w, { x: k.x - reach, y: k.y, w: k.w + 2 * reach, h: k.h });
	} else if (t.kind === 'hold' && goal.kind === 'hold') {
		const pace = goal.seconds / goal.waves.length;
		if (t.wave < goal.waves.length && goal.seconds - t.left >= t.wave * pace * 0.92) {
			muster(w, goal.waves[t.wave], w.level.entries, t.wave);
			t.wave++;
			cue(w, 'warning', waveLine(t.wave, goal.waves.length));
		}
		const before = Math.ceil(t.left);
		t.left = Math.max(0, t.left - STEP);
		if (t.left <= 3 && t.left > 0 && Math.ceil(t.left) < before) cue(w, 'switch');
	} else if (t.kind === 'guard' && goal.kind === 'guard') {
		t.immune = Math.max(0, t.immune - STEP);
		if (w.foes.length === 0 && t.wave < goal.waves.length && (t.rest -= STEP) <= 0) {
			muster(w, goal.waves[t.wave], w.level.entries, t.wave);
			t.wave++;
			t.rest = 1.4;
			cue(w, 'warning', waveLine(t.wave, goal.waves.length));
		}
	} else if (t.kind === 'flee' && goal.kind === 'flee') {
		t.grace = Math.max(0, t.grace - STEP);
		if (t.grace === 0) {
			const leash = TIDE_LEASH[goal.from];
			if (goal.from === 'left') t.edge = Math.max(t.edge + goal.speed * STEP, w.knight.x - leash);
			else t.edge = Math.min(t.edge - goal.speed * STEP, w.knight.y + w.knight.h + leash);
		}
		if (tideTouches(w)) lose(w, 'The void closed over you.');
	} else if (t.kind === 'courier') {
		t.cool = Math.max(0, t.cool - STEP);
		if (t.held && wounded) {
			t.held = false;
			t.cool = 0.5;
			t.at = { x: w.safe.x + KNIGHT_W / 2, y: w.safe.y + KNIGHT_H };
			cue(w, 'clang', 'You dropped the star core.');
		}
		if (!t.held && !t.placed && t.cool === 0 && near(hero, { x: t.at.x, y: t.at.y - 10 }, 15)) {
			t.held = true;
			burst(w, hero, 'gold', 12, 'ring');
			cue(w, 'chime', 'Star core in hand. Carry it to the socket.');
		}
		if (t.held) {
			t.at = { x: hero.x, y: w.knight.y + 2 };
			const s = w.level.socket;
			if (s && near(hero, { x: s.x, y: s.y - 10 }, 16)) {
				t.held = false;
				t.placed = true;
				t.at = { x: s.x, y: s.y - 12 };
				burst(w, t.at, 'gold', 26, 'ring');
				cue(w, 'switch', 'Star core seated.');
			}
		}
		w.knight.laden = t.held;
	} else if (t.kind === 'escort') {
		t.immune = Math.max(0, t.immune - STEP);
		const stop = w.level.path[t.leg];
		if (stop && Math.hypot(hero.x - t.at.x, hero.y - t.at.y) < LANTERN_LEASH) {
			const dx = stop.x - t.at.x;
			const dy = stop.y - t.at.y;
			const far = Math.hypot(dx, dy);
			const go = Math.min(far, LANTERN_SPEED * STEP);
			if (far > 0.01) t.at = { x: t.at.x + (dx * go) / far, y: t.at.y + (dy * go) / far };
			if (far <= go + 0.01 && ++t.leg === w.level.path.length) cue(w, 'chime', 'The lantern is home.');
		}
	} else if (t.kind === 'race' && goal.kind === 'race') {
		const rings = ringOrder(w);
		const ring = rings[t.next];
		if (ring && near(hero, ring, 17)) {
			t.next++;
			t.left = goal.gap;
			burst(w, ring, 'gold', 16, 'ring');
			cue(w, 'shard', t.next === rings.length ? 'Last ring.' : undefined);
		} else if (ring && t.next > 0) {
			t.left -= STEP;
			if (t.left <= 0) lose(w, 'The ring clock ran out.');
		}
	} else if (t.kind === 'stealth') {
		t.blind = t.blind.map((s) => Math.max(0, s - STEP));
		const was = t.seen;
		t.seen = w.knight.dash > 0 ? -1 : w.level.eyes.findIndex((_, i) => t.blind[i] === 0 && inView(w, i, hero));
		if (t.seen >= 0 && was < 0) cue(w, 'warning');
		t.alarm = t.seen >= 0 ? t.alarm + STEP * 1.45 : Math.max(0, t.alarm - STEP * 0.4);
		if (t.alarm >= 1) lose(w, 'The watch raised the alarm.');
	}
}

const taskMet = (w: World, t: Task): boolean => {
	const goal = w.mission.goal;
	switch (t.kind) {
		case 'relays':
			return t.lit.length === w.level.relays.length;
		case 'purge':
			return w.foes.length === 0;
		case 'hold':
			return t.left === 0;
		case 'guard':
			return goal.kind === 'guard' && t.wave === goal.waves.length && w.foes.length === 0;
		case 'courier':
			return t.placed;
		case 'escort':
			return t.leg >= w.level.path.length;
		case 'race':
			return t.next >= w.level.rings.length;
		default:
			return true;
	}
};
export const goalMet = (w: World) => (w.arena === 'none' || w.arena === 'open') && taskMet(w, w.task);

/** Whether a finished run also earned the mission's feat. */
export function featMet(w: World): boolean {
	switch (w.mission.feat) {
		case 'treasure':
			return w.level.upgrades.every((item) => w.keep.upgrades.includes(item.id));
		case 'unhurt':
			return w.tally.hurts === 0;
		case 'shards':
			return w.taken.length === w.level.shards.length;
		case 'slayer':
			return w.foes.length === 0;
		case 'pacifist':
			return w.tally.kills === 0;
		case 'grounded':
			return w.tally.dashes === 0;
		case 'bladeless':
			return w.tally.strokes === 0;
	}
}

/** The line the display shows: what to do, how far along, and a 0 to 1 gauge when one helps. */
export function readout(w: World): { label: string; value: string; gauge: number | null } {
	const t = w.task;
	const goal = w.mission.goal;
	if (t.kind !== 'stealth' && t.kind !== 'flee' && goalMet(w) && w.level.exit) return { label: 'Reach the star arch', value: '', gauge: null };
	switch (t.kind) {
		case 'relays':
			return { label: 'Reach gold switches', value: `${t.lit.length}/${w.level.relays.length}`, gauge: null };
		case 'purge':
			return { label: 'Clear every foe', value: `${w.foes.length} left`, gauge: null };
		case 'hold':
			return { label: 'Hold out', value: `${Math.ceil(t.left)}s`, gauge: goal.kind === 'hold' ? t.left / goal.seconds : null };
		case 'guard':
			return {
				label: 'Guard the core',
				value: goal.kind === 'guard' ? `wave ${t.wave}/${goal.waves.length}` : '',
				gauge: t.hp / CORE_HP
			};
		case 'flee':
			return { label: 'Outrun the void', value: '', gauge: null };
		case 'courier':
			return { label: t.held ? 'Carry the core to the socket' : 'Pick up the star core', value: '', gauge: null };
		case 'escort':
			return { label: 'Walk the lantern home', value: '', gauge: t.hp / LANTERN_HP };
		case 'race':
			return {
				label: 'Take the rings in order',
				value: `${t.next}/${w.level.rings.length}`,
				gauge: t.next > 0 && goal.kind === 'race' ? t.left / goal.gap : null
			};
		case 'stealth':
			return { label: 'Stay out of the light', value: t.alarm > 0 ? 'ALARM' : '', gauge: t.alarm };
		default:
			if (w.keep.ward || w.arena === 'open') return { label: w.arena === 'sealed' ? 'Defeat the guards' : 'Reach the exit', value: '', gauge: null };
			return { label: w.boss ? 'Defeat the guardian' : 'Reach the guardian', value: '', gauge: null };
	}
}

const closest = (from: Point, list: readonly Point[]): Point | null =>
	list.reduce<Point | null>(
		(best, p) => (!best || Math.hypot(p.x - from.x, p.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y) ? p : best),
		null
	);

/** What the edge pointer should lead to, or null when the way is plain. */
export function lead(w: World): Point | null {
	const t = w.task;
	const hero = middle(w.knight);
	if (goalMet(w)) return w.level.exit;
	if (t.kind === 'relays') return closest(hero, w.level.relays.filter((_, i) => !t.lit.includes(i)));
	if (t.kind === 'purge') return closest(hero, w.foes.map(middle));
	if (t.kind === 'courier') return t.held ? w.level.socket : t.at;
	if (t.kind === 'escort') return t.at;
	if (t.kind === 'race') return ringOrder(w)[t.next] ?? null;
	return null;
}

/** An arena's doors open once its companies and its boss are gone. */
export function openArena(w: World) {
	w.arena = 'open';
	sealArena(w, false);
	cue(w, 'chime', w.level.exit ? 'The star arch is open.' : undefined);
}
