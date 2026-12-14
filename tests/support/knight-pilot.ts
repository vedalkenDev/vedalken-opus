/** Plays a mission by beam search on the real simulation, so a win here is a win in the browser. */
import type { Feat, Point } from '../../src/lib/knight/atlas.ts';
import { NO_INPUT, overlaps, T, TILE, type Gear, type Input } from '../../src/lib/knight/physics.ts';
import { stepWorld } from '../../src/lib/knight/sim.ts';
import { featMet, goalMet, ringOrder } from '../../src/lib/knight/tasks.ts';
import { BESTIARY, flies, middle, newWorld, type Mission, type Outfit, type World } from '../../src/lib/knight/world.ts';
import { KnightMap } from './knight-map.ts';

const FRAMES = 8;
/** Seconds without progress before a search gives up. */
const PATIENCE = 14;

export function cloneWorld(w: World): World {
	const k = w.knight;
	return {
		...w,
		chain: { ...w.chain },
		rift: w.rift && { ...w.rift },
		terrain: {
			...w.terrain,
			gone: w.terrain.gone.slice(),
			ghost: new Set(w.terrain.ghost),
			rides: w.terrain.rides.slice()
		},
		knight: { ...k, attack: k.attack && { ...k.attack, hits: k.attack.hits.slice() } },
		foes: w.foes.map((f) => ({ ...f })),
		bolts: w.bolts.map((b) => ({ ...b, hits: b.hits.slice() })),
		boss: w.boss && { ...w.boss },
		task: 'lit' in w.task ? { ...w.task, lit: w.task.lit.slice() } : { ...w.task },
		keep: { ...w.keep, upgrades: w.keep.upgrades.slice() },
		safe: { ...w.safe },
		taken: w.taken.slice(),
		drunk: w.drunk.slice(),
		lamps: w.lamps.slice(),
		crumbles: new Map(w.crumbles),
		tally: { ...w.tally }
	};
}

type Move = { x: -1 | 0 | 1; y: -1 | 0 | 1; jump: 'off' | 'hold' | 'press'; tap: 'attack' | 'dash' | 'fire' | 'charge' | null };
const SIDES = [-1, 0, 1] as const;

function* movesOf(w: World, ban: Feat | null): Generator<Move> {
	const k = w.knight;
	const c = middle(k);
	for (const x of SIDES) {
		yield { x, y: 0, jump: 'off', tap: null };
		if (k.prev.jump && (k.rising || k.gear.glide)) yield { x, y: 0, jump: 'hold', tap: null };
		if (k.ground || k.coyote > 0 || k.airJumps > 0 || (k.gear.grip && (k.wall !== 0 || k.wallCoyote > 0)) || k.vy > 60)
			yield { x, y: 0, jump: 'press', tap: null };
	}
	if (k.ground && (k.ride >= 0 || w.terrain.tiles[k.groundTile] === T.ONEWAY)) yield { x: 0, y: 1, jump: 'press', tap: null };
	if (ban !== 'grounded' && k.dash <= 0 && k.dashCool <= 0 && (k.ground || k.airDashes > 0)) {
		for (const x of [-1, 1] as const) yield { x, y: 0, jump: k.prev.jump ? 'hold' : 'off', tap: 'dash' };
	}
	if (ban !== 'pacifist' && ban !== 'bladeless' && !k.laden) {
		const around = { x: c.x - 58, y: c.y - 56, w: 116, h: 100 };
		const t = w.task;
		const marks =
			w.foes.some((f) => overlaps(around, f)) ||
			(w.boss && overlaps(around, w.boss)) ||
			(t.kind === 'relays' && w.level.relays.some((p, i) => !t.lit.includes(i) && overlaps(around, { x: p.x - 7, y: p.y - 22, w: 14, h: 22 }))) ||
			(t.kind === 'stealth' && w.level.eyes.some((p, i) => t.blind[i] <= 0 && overlaps(around, { x: p.x - 8, y: p.y - 8, w: 16, h: 16 }))) ||
			nearTile(w, c, 3, (code, i) => code === T.BREAK && !w.terrain.gone[i]);
		if (marks) {
			for (const x of SIDES) yield { x, y: 0, jump: k.prev.jump ? 'hold' : 'off', tap: 'attack' };
			yield { x: 0, y: -1, jump: k.prev.jump ? 'hold' : 'off', tap: 'attack' };
		}
		if (k.gear.plunge && !k.ground && (marks || nearTile(w, { x: c.x, y: c.y + 24 }, 2, (code) => code === T.SPIKE || code === T.BULB)))
			for (const x of SIDES) yield { x, y: 1, jump: 'off', tap: 'attack' };
	}
	if (ban !== 'pacifist' && !k.laden && k.cells >= 1) {
		const row = (r: { x: number; y: number; w: number; h: number }) => r.y < k.y + 18 && r.y + r.h > k.y + 6 && Math.abs(r.x + r.w / 2 - c.x) < 210;
		const t = w.task;
		const lit = t.kind === 'relays' && w.level.relays.some((p, i) => !t.lit.includes(i) && row({ x: p.x - 7, y: p.y - 22, w: 14, h: 22 }));
		if (w.foes.some(row) || (w.boss && row(w.boss)) || lit) for (const x of SIDES) yield { x, y: 0, jump: k.prev.jump ? 'hold' : 'off', tap: 'fire' };
		if (k.gear.arc && k.ground && nearTile(w, c, 7, (code, i) => code === T.PLATE && !w.terrain.gone[i]))
			for (const x of [-1, 1] as const) yield { x, y: 0, jump: 'off', tap: 'charge' };
	}
}

function nearTile(w: World, p: Point, reach: number, test: (code: number, i: number) => boolean): boolean {
	const cx = Math.floor(p.x / TILE);
	const cy = Math.floor(p.y / TILE);
	for (let y = Math.max(0, cy - 2); y <= Math.min(w.level.h - 1, cy + 2); y++)
		for (let x = Math.max(0, cx - reach); x <= Math.min(w.level.w - 1, cx + reach); x++)
			if (test(w.terrain.tiles[y * w.level.w + x], y * w.level.w + x)) return true;
	return false;
}

function inputsOf(m: Move, wasJumping: boolean): Input[] {
	if (m.tap === 'charge') {
		const held = (n: number, x: -1 | 0 | 1, fire: boolean): Input[] => Array(n).fill({ ...NO_INPUT, x, fire });
		return [...held(3, m.x, true), ...held(38, 0, true), ...held(3, 0, false)];
	}
	const tapped = m.tap === 'dash' ? 4 : 3;
	return Array.from({ length: FRAMES }, (_, i) => ({
		x: m.x,
		y: m.y,
		jump: m.jump === 'hold' || (m.jump === 'press' && (i > 0 || !wasJumping)),
		attack: m.tap === 'attack' && i < tapped,
		dash: m.tap === 'dash' && i < tapped,
		fire: m.tap === 'fire' && i < tapped
	}));
}

function missionStairs(w: World, next: Point): Point | null {
	if (w.mission.theme === 'ramparts' && next.y < 8 * TILE && w.knight.y > 10 * TILE)
		return { x: 73 * TILE, y: 10 * TILE };
	return null;
}

/** Lower is closer to winning. */
function outlook(w: World, map: KnightMap, feat: Feat | null): number {
	const k = w.knight;
	const c = middle(k);
	const { level } = w;
	const t = w.task;
	const goal = w.mission.goal;
	/** One stage of a mission outweighs anything that can vary inside it. */
	const then = 4000;
	const base = w.tally.hurts * 16 + (k.hazard ? 10 : 0) + (t.kind === 'stealth' ? t.alarm * 50 : 0);
	const to = (p: Point) => map.reach(w, p);
	/** Foes left, weighted by their health, plus the walk to the nearest. */
	const hunt = (weight: number) => {
		let left = 0;
		let best = Infinity;
		for (const f of w.foes) {
			left += (Math.max(0, f.hp) + (BESTIARY[f.kind].splits ? 6 : 0)) * weight + 14;
			const p = middle(f);
			best = Math.min(best, to(flies(f.kind) ? { x: p.x, y: p.y + 14 } : { x: p.x, y: f.y + f.h }));
		}
		return best === Infinity ? 0 : left + best * 0.6;
	};
	const fight = (): number => {
		const waves = (level.arena ? level.arena.waves.length - w.wave : 0) * 160;
		if (!w.boss) return 500 + waves + hunt(4);
		return 900 + waves + w.boss.hp * 7 + Math.max(0, Math.abs(middle(w.boss).x - c.x) - 34) * 0.06;
	};
	if (w.arena === 'sealed' || w.boss) return base + (w.arena === 'sealed' ? then : then * 3) + fight();
	if (feat === 'treasure') {
		const left = level.upgrades.filter((p) => !w.keep.upgrades.includes(p.id));
		if (left.length) {
			// The ramparts hide their second vault above the stairs behind the tower.
			const next = level.theme === 'catacombs' ? left[left.length - 1] : left[0];
			const stairs = missionStairs(w, next);
			return base + then * (w.keep.ward ? 2.5 : 5) + left.length * 500 + (stairs ? 300 + to(stairs) : to(next));
		}
	}
	if (feat === 'shards') {
		const left = level.shards.filter((_, i) => !w.taken.includes(i));
		if (left.length) return base + then * 5 + left.length * 90 + Math.min(...left.map((p) => to({ x: p.x, y: p.y + 8 })));
	}
	if (feat === 'slayer' && w.foes.length && !['hold', 'guard', 'escort'].includes(t.kind)) return base + then * 5 + hunt(4);
	if (goalMet(w)) return base + (level.exit ? to(level.exit) : 0);
	if (level.lair && !w.keep.ward) return base + then * 4 + to({ x: (level.lair.x0 + level.lair.x1) / 2, y: level.lair.floor });
	if (level.arena && w.arena === 'waiting') return base + then * 2 + to({ x: level.arena.x0 + 24, y: (level.arena.left.rows[0] + 1) * TILE });
	switch (t.kind) {
		case 'relays': {
			const left = level.relays.filter((_, i) => !t.lit.includes(i));
			return base + then + left.length * 250 + Math.min(...left.map(to));
		}
		case 'purge':
			return base + then + hunt(4);
		case 'hold': {
			let threat = 0;
			for (const f of w.foes)
				threat += f.hp * (feat === 'slayer' ? 5 : 2) + Math.max(0, 70 - Math.hypot(middle(f).x - c.x, middle(f).y - c.y)) * 0.12;
			return base + threat + w.tally.hurts * 20 + (feat === 'slayer' ? hunt(2) * 0.4 : 0);
		}
		case 'guard':
			return base + then + (goal.kind === 'guard' ? goal.waves.length - t.wave : 0) * 300 + (10 - t.hp) * 25 + hunt(5);
		case 'courier':
			return base + then + (t.held ? to(level.socket!) : 500 + to(t.at));
		case 'escort': {
			const stop = level.path[t.leg];
			const apart = Math.hypot(c.x - t.at.x, c.y - t.at.y);
			const ahead = stop ? Math.hypot(stop.x - t.at.x, stop.y - t.at.y) / 8 : 0;
			let threat = 0;
			let next = Infinity;
			for (const f of w.foes) {
				const m = middle(f);
				if (feat !== 'slayer' && Math.hypot(m.x - t.at.x, m.y - t.at.y) > 130) continue;
				threat += f.hp * 3 + 10;
				next = Math.min(next, to({ x: m.x, y: f.y + f.h }));
			}
			const walk = (level.path.length - t.leg) * 60 + ahead + Math.max(0, apart - 70) * 0.5;
			return base + then + walk + (4 - t.hp) * 60 + threat + (next === Infinity ? 0 : next * 0.3);
		}
		case 'race': {
			const rings = ringOrder(w);
			return base + then + (rings.length - t.next) * 200 + to({ x: rings[t.next].x, y: rings[t.next].y + 8 });
		}
		default:
			return base;
	}
}

function dedupeKey(w: World): string {
	const k = w.knight;
	const t = w.task;
	let hp = 0;
	for (const f of w.foes) hp += f.hp;
	const step = t.kind === 'race' ? t.next : t.kind === 'relays' ? t.lit.length : t.kind === 'courier' ? Number(t.held) : 0;
	return [
		Math.round(k.x / 6),
		Math.round(k.y / 6),
		Math.round(k.vx / 90),
		Math.round(k.vy / 90),
		Number(k.ground),
		k.airDashes + 4 * k.airJumps,
		Number(k.prev.jump),
		hp,
		w.boss?.hp ?? -1,
		w.tally.hurts,
		w.taken.length,
		w.keep.upgrades.length,
		step,
		w.terrain.phase
	].join();
}

type Node = { w: World; score: number; back: Node | null; inputs: Input[] };
export type Flight = { time: number; inputs: Input[]; world: World } | null;

export function outfitOf(gear: Gear): Outfit {
	return { gear, charms: [], keep: { beacon: -1, upgrades: [], ward: false } };
}

/** Looks for a winning run, with the feat when one is asked for. */
export function fly(
	mission: Mission,
	gear: Gear,
	feat: Feat | null,
	{ width = 160, cell = 8, seconds = 200, trace = false }: { width?: number; cell?: number; seconds?: number; trace?: boolean } = {}
): Flight {
	const start = newWorld(mission, outfitOf(gear));
	const maps = new Map<string, KnightMap>();
	const mapFor = (w: World) => {
		let key = '';
		for (let i = 0; i < w.terrain.gone.length; i++) {
			const c = w.terrain.tiles[i];
			if (w.terrain.gone[i] && (c === T.GATE || c === T.BREAK || c === T.PLATE)) key += `${i},`;
		}
		let m = maps.get(key);
		if (!m) {
			m = new KnightMap(w.level, gear);
			m.tune(w);
			maps.set(key, m);
		}
		return m;
	};
	let front: Node[] = [{ w: start, score: 0, back: null, inputs: [] }];
	const waits = mission.goal.kind === 'hold';
	let record = Infinity;
	let recordLayer = 0;
	for (let layer = 0; (layer * FRAMES) / 60 < seconds; layer++) {
		const found = new Map<string, Node>();
		for (const node of front) {
			const ban = feat === 'pacifist' || feat === 'grounded' || feat === 'bladeless' ? feat : null;
			for (const move of movesOf(node.w, ban)) {
				const inputs = inputsOf(move, node.w.knight.prev.jump);
				const w = cloneWorld(node.w);
				const used: Input[] = [];
				for (const input of inputs) {
					stepWorld(w, input);
					used.push(input);
					if (w.mode !== 'play') break;
				}
				if (w.mode === 'fallen') continue;
				if (feat === 'unhurt' && w.tally.hurts > 0) continue;
				if (feat === 'treasure' && w.arena === 'sealed' && !featMet(w)) continue;
				if (feat === 'pacifist' && w.tally.kills > 0) continue;
				if (w.mode === 'clear') {
					if (feat && !featMet(w)) continue;
					const inputsBack: Input[][] = [used];
					for (let n: Node | null = node; n; n = n.back) inputsBack.push(n.inputs);
					return { time: w.time, inputs: inputsBack.reverse().flat(), world: w };
				}
				w.events = [];
				w.fx = [];
				const score = outlook(w, mapFor(w), feat);
				const key = dedupeKey(w);
				const rival = found.get(key);
				if (!rival || score < rival.score) found.set(key, { w, score, back: node, inputs: used });
			}
		}
		const ranked = [...found.values()].sort((a, b) => a.score - b.score);
		const crowd = new Map<number, number>();
		front = [];
		for (const n of ranked) {
			const at = Math.floor(n.w.knight.y / 24) * 4096 + Math.floor(n.w.knight.x / 24);
			const c = crowd.get(at) ?? 0;
			if (c >= cell) continue;
			crowd.set(at, c + 1);
			front.push(n);
			if (front.length >= width) break;
		}
		if (!front.length) return null;
		if (front[0].score < record - 0.5) [record, recordLayer] = [front[0].score, layer];
		else if (!waits && ((layer - recordLayer) * FRAMES) / 60 > PATIENCE) return null;
		if (trace && layer % 30 === 0) {
			const b = front[0];
			const k = b.w.knight;
			console.log(
				`t=${((layer * FRAMES) / 60).toFixed(1)} best=${b.score.toFixed(0)} at ${(k.x / TILE).toFixed(1)},${((k.y + k.h) / TILE).toFixed(1)} hp=${b.w.hp} foes=${b.w.foes.length} boss=${b.w.boss?.hp ?? '-'} n=${front.length}`
			);
		}
	}
	return null;
}

const KEYS = 'LRUDJSXB';
/** Runs of held keys: L R U D move, J jumps, S swings, X dashes, B fires, - is nothing. */
export function toTape(inputs: readonly Input[]): string {
	const words: string[] = [];
	let last = '';
	let n = 0;
	for (const i of inputs) {
		const on = [i.x < 0, i.x > 0, i.y < 0, i.y > 0, i.jump, i.attack, i.dash, i.fire];
		const keys = [...KEYS].filter((_, b) => on[b]).join('') || '-';
		if (keys !== last && n) {
			words.push(`${last}${n}`);
			n = 0;
		}
		last = keys;
		n++;
	}
	if (n) words.push(`${last}${n}`);
	return words.join(' ');
}

export function* fromTape(tape: string): Generator<Input> {
	for (const word of tape.trim().split(/\s+/)) {
		const [, keys, count] = /^([A-Z-]+)(\d+)$/.exec(word)!;
		const on = (c: string) => keys.includes(c);
		const input: Input = {
			x: on('L') ? -1 : on('R') ? 1 : 0,
			y: on('U') ? -1 : on('D') ? 1 : 0,
			jump: on('J'),
			attack: on('S'),
			dash: on('X'),
			fire: on('B')
		};
		for (let n = Number(count); n > 0; n--) yield input;
	}
}
