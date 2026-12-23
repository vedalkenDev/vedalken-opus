import { crown, type traits } from './stars.ts';
import type { GunId, ModId, WeaponId } from './armory.ts';
import type { Astral } from './rift-combat.ts';
import type { Cast } from './finales.ts';
/** The state of one mission in play, and the small verbs every rule module shares. */
import {
	rideAt,
	type Arena,
	type BossId,
	type EnemyKind,
	type Feat,
	type Goal,
	type Level,
	type Point,
	type Spawn,
	type Theme,
	type UpgradeId
} from './atlas.ts';
import type { CharmId } from './charms.ts';
import { KNIGHT_H, KNIGHT_W, newKnight, STEP, T, TILE, type Body, type Gear, type Knight, type Rect, type Terrain } from './physics.ts';

export type Mission = {
	id: string;
	sector: number;
	/** 0 to 9 for sorties, 10 for the sector's keep. */
	slot: number;
	theme: Theme;
	name: string;
	brief: string;
	goal: Goal;
	feat: Feat;
	level: () => Level;
};

/** Seconds left of the burning and chill that runes leave. */
export type Status = { burn?: number; chill?: number };

export type Foe = Body & Status & {
	id: number;
	max?: number;
	kind: EnemyKind;
	hp: number;
	face: -1 | 1;
	home: Point;
	vertical: boolean;
	phase: 'patrol' | 'tell' | 'strike' | 'rest' | 'stagger';
	clock: number;
	flash: number;
	target: Point;
	flank?: Point;
	/** Seconds of an acolyte's protection left. */
	warded: number;
};

export type Shape = 'bolt' | 'arc' | 'blade' | 'wave' | 'ember' | 'star' | 'seed' | 'bone' | 'bomb' | 'spore' | 'mine';
export type Bolt = Body & {
	owner: 'knight' | 'foe';
	reflected?: boolean;
	gun?: GunId;
	mods?: readonly ModId[];
	/** Only the central shot or the echo can trigger the pair, once. */
	pairReady?: boolean;
	returning?: boolean;
	shape: Shape;
	damage: number;
	life: number;
	/** Downward pull in pixels per second squared. */
	weight: number;
	/** Turn rate in radians per second. */
	spin: number;
	hits: number[];
};

export type Pattern =
	| 'lance'
	| 'crown'
	| 'comet'
	| 'quake'
	| 'bloom'
	| 'rally'
	| 'leap'
	| 'sweep'
	| 'wall'
	| 'halo'
	| 'mines'
	| 'blink';
export type Boss = Rect & Status & {
	id: BossId;
	x0: number;
	x1: number;
	floor: number;
	hp: number;
	max: number;
	face: 1 | -1;
	turn: number;
	pattern: Pattern;
	phase: 'tell' | 'strike' | 'recover';
	clock: number;
	/** Columns marked on the floor while the attack winds up. */
	targets: number[];
	flash: number;
	/** Where a leap or a blink began. */
	from: Point;
	furious: boolean;
	ultimate: Cast | null;
	nextCast: number;
	pressure: number;
	staggered: boolean;
	seals: number[];
	/** Positive for consecutive close attacks, negative for ranged pressure. */
	style: number;
};

export type Cue =
	| 'jump'
	| 'land'
	| 'slash'
	| 'thrust'
	| 'heave'
	| 'quake'
	| 'flurry'
	| 'reap'
	| 'burn'
	| 'frost'
	| 'storm'
	| 'rift'
	| 'counter'
	| 'recharge'
	| 'dash'
	| 'shot'
	| 'hit'
	| 'finish'
	| 'clang'
	| 'hurt'
	| 'chime'
	| 'shard'
	| 'switch'
	| 'bounce'
	| 'warp'
	| 'blast'
	| 'fall'
	| 'arrival'
	| 'ascend'
	| 'shatter'
	| 'execute'
	| 'warning'
	| 'clear';
export type Event = { cue: Cue; text?: string };
export type Tint = 'teal' | 'gold' | 'ember' | 'violet' | 'ice' | 'stone' | 'green';
/** A visual burst the renderer turns into particles. The simulation never reads it back. */
type Burst = Point & { style: 'spark' | 'ring' | 'dust' | 'ghost'; tint: Tint; n: number; weapon?: WeaponId | GunId };

export type Fx = Burst | { style: 'return'; from: Point } | { style: 'arc'; from: Point; to: Point };

/** What a goal has to remember. One shape per goal kind, so no field goes unused. */
export type Task =
	| { kind: 'reach' | 'purge' | 'duel' | 'keep' }
	| { kind: 'relays'; lit: number[]; bouncedAt?: Point }
	| { kind: 'hold'; left: number; wave: number }
	| { kind: 'guard'; hp: number; immune: number; wave: number; rest: number }
	| { kind: 'flee'; edge: number; grace: number }
	| { kind: 'courier'; at: Point; held: boolean; placed: boolean; cool: number }
	| { kind: 'escort'; at: Point; leg: number; hp: number; immune: number }
	| { kind: 'race'; next: number; left: number }
	| { kind: 'stealth'; alarm: number; blind: number[]; seen: number };

/** What a keep writes back into the campaign. */
export type KeepProgress = { beacon: number; upgrades: UpgradeId[]; ward: boolean };
export type Outfit = { gear: Gear; charms: readonly CharmId[]; keep: KeepProgress };
export type Room = { x0: number; x1: number; floor: number };

export type World = {
	astral?: Astral;
	mission: Mission;
	level: Level;
	terrain: Terrain;
	knight: Knight;
	charms: readonly CharmId[];
	hp: number;
	immune: number;
	time: number;
	foes: Foe[];
	bolts: Bolt[];
	boss: Boss | null;
	/** The void rune's rift, until it bursts. */
	rift: (Point & { left: number }) | null;
	nextId: number;
	mode: 'play' | 'fallen' | 'clear';
	/** Why the mission was lost. */
	cause: string;
	task: Task;
	keep: KeepProgress;
	/** True on the step that changed `keep`. */
	saved: boolean;
	arena: 'none' | 'waiting' | 'sealed' | 'open';
	wave: number;
	spawnDelay: number;
	/** The last firm ground, where a hazard returns the knight. */
	safe: Point;
	/** The warp the knight is standing in, so arriving does not send it back. */
	warp: number;
	taken: number[];
	drunk: number[];
	lamps: number[];
	crumbles: Map<number, number>;
	brace: number;
	countered: boolean;
	chain: { hits: number; best: number; until: number };
	tally: { hurts: number; kills: number; strokes: number; dashes: number };
	revived: boolean;
	/** A beacon start or a previously defeated warden skips part of the timed route. */
	resumed: boolean;
	events: Event[];
	fx: Fx[];
};

type FoeDesign = {
	tactic:
		| 'march'
		| 'dive'
		| 'shoot'
		| 'pounce'
		| 'crush'
		| 'orbit'
		| 'fence'
		| 'shield'
		| 'burrow'
		| 'lob'
		| 'bomb'
		| 'burst'
		| 'snipe'
		| 'ward';
	hp: number;
	speed: number;
	range: number;
	w: number;
	h: number;
	/** What it breaks into when it falls. */
	splits?: EnemyKind;
};
export type TacticId = FoeDesign['tactic'];

export const BESTIARY: Record<EnemyKind, FoeDesign> = {
	sentry: { tactic: 'march', hp: 6, speed: 26, range: 43, w: 14, h: 22 },
	gargoyle: { tactic: 'dive', hp: 4, speed: 35, range: 96, w: 19, h: 15 },
	turret: { tactic: 'shoot', hp: 6, speed: 0, range: 142, w: 15, h: 17 },
	crawler: { tactic: 'pounce', hp: 5, speed: 35, range: 62, w: 18, h: 11 },
	wisp: { tactic: 'orbit', hp: 4, speed: 22, range: 110, w: 13, h: 15 },
	phantom: { tactic: 'dive', hp: 8, speed: 29, range: 125, w: 14, h: 22 },
	golem: { tactic: 'crush', hp: 12, speed: 15, range: 81, w: 23, h: 27 },
	spark: { tactic: 'orbit', hp: 4, speed: 39, range: 80, w: 12, h: 12 },
	spitter: { tactic: 'shoot', hp: 7, speed: 0, range: 149, w: 19, h: 22 },
	moth: { tactic: 'dive', hp: 5, speed: 39, range: 96, w: 21, h: 16 },
	stalker: { tactic: 'pounce', hp: 9, speed: 44, range: 70, w: 17, h: 17 },
	duelist: { tactic: 'fence', hp: 12, speed: 37, range: 69, w: 15, h: 23 },
	sentinel: { tactic: 'shoot', hp: 8, speed: 0, range: 143, w: 16, h: 16 },
	bulwark: { tactic: 'shield', hp: 10, speed: 22, range: 46, w: 17, h: 23 },
	burrower: { tactic: 'burrow', hp: 6, speed: 58, range: 30, w: 16, h: 18 },
	caster: { tactic: 'lob', hp: 5, speed: 0, range: 150, w: 14, h: 21 },
	bomber: { tactic: 'bomb', hp: 5, speed: 52, range: 26, w: 20, h: 13 },
	slag: { tactic: 'march', hp: 8, speed: 18, range: 34, w: 20, h: 16, splits: 'cinder' },
	cinder: { tactic: 'pounce', hp: 2, speed: 50, range: 54, w: 10, h: 9 },
	puffer: { tactic: 'burst', hp: 6, speed: 24, range: 58, w: 17, h: 17 },
	prism: { tactic: 'snipe', hp: 7, speed: 0, range: 170, w: 13, h: 18 },
	acolyte: { tactic: 'ward', hp: 6, speed: 18, range: 130, w: 13, h: 20 }
};
const FLYING: ReadonlySet<TacticId> = new Set(['dive', 'orbit', 'bomb', 'burst', 'snipe', 'ward']);
export const flies = (kind: EnemyKind) => FLYING.has(BESTIARY[kind].tactic);

export function newFoe(s: Spawn, id: number): Foe {
	const d = BESTIARY[s.kind];
	const x = s.x - d.w / 2;
	const y = s.y - d.h;
	return {
		kind: s.kind,
		face: s.face,
		vertical: s.vertical,
		x,
		y,
		w: d.w,
		h: d.h,
		vx: 0,
		vy: 0,
		id,
		hp: d.hp,
		home: { x, y },
		phase: 'patrol',
		clock: 0.5 + (id % 4) * 0.23,
		flash: 0,
		target: { x: s.x, y: s.y },
		warded: 0
	};
}

export const CORE_HP = 10;
export const LANTERN_HP = 4;

function newTask(goal: Goal, level: Level): Task {
	const ward = level.ward ?? level.start;
	switch (goal.kind) {
		case 'relays':
			return { kind: 'relays', lit: [] };
		case 'hold':
			return { kind: 'hold', left: goal.seconds, wave: 0 };
		case 'guard':
			return { kind: 'guard', hp: CORE_HP, immune: 0, wave: 0, rest: 1.6 };
		case 'flee':
			return {
				kind: 'flee',
				edge: goal.from === 'left' ? level.start.x - 110 : level.start.y + 96,
				grace: 1.2
			};
		case 'courier':
			return { kind: 'courier', at: { ...ward }, held: false, placed: false, cool: 0 };
		case 'escort':
			return { kind: 'escort', at: { x: ward.x, y: ward.y - 14 }, leg: 0, hp: LANTERN_HP, immune: 0 };
		case 'race':
			return { kind: 'race', next: 0, left: goal.gap };
		case 'stealth':
			return { kind: 'stealth', alarm: 0, blind: level.eyes.map(() => 0), seen: -1 };
		default:
			return { kind: goal.kind };
	}
}

const gateTiles = (level: Level, a: Arena) => [a.left, a.right].flatMap((g) => g.rows.map((y) => y * level.w + g.col));

export function newWorld(mission: Mission, outfit: Outfit, route: 'resume' | 'entrance' = 'resume'): World {
	const level = mission.level();
	const checkpoint = route === 'resume' ? level.beacons[outfit.keep.beacon] : undefined;
	const spawn = checkpoint ?? level.start;
	const tiles = level.tiles.slice();
	const gone = new Uint8Array(tiles.length);
	if (level.arena) {
		for (const i of gateTiles(level, level.arena)) {
			tiles[i] = T.GATE;
			gone[i] = 1;
		}
	}
	const terrain: Terrain = {
		w: level.w,
		h: level.h,
		tiles,
		gone,
		phase: 0,
		ghost: new Set(),
		eclipse: tiles.includes(T.SUN) || tiles.includes(T.MOON),
		rides: level.tracks.map((t) => rideAt(t, 0))
	};
	const knight = newKnight(spawn.x - KNIGHT_W / 2, spawn.y - KNIGHT_H, outfit.gear);
	return {
		mission,
		level,
		terrain,
		knight,
		charms: outfit.charms,
		hp: outfit.gear.hearts,
		immune: 1,
		time: 0,
		foes: level.spawns.map(newFoe),
		bolts: [],
		boss: null,
		rift: null,
		nextId: level.spawns.length,
		mode: 'play',
		cause: '',
		task: newTask(mission.goal, level),
		keep: structuredClone(outfit.keep),
		saved: false,
		arena: level.arena ? 'waiting' : 'none',
		wave: 0,
		spawnDelay: 0,
		safe: { x: knight.x, y: knight.y },
		warp: -1,
		taken: [],
		drunk: [],
		lamps: [],
		crumbles: new Map(),
		brace: 0,
		countered: false,
		chain: { hits: 0, best: 0, until: 0 },
		tally: { hurts: 0, kills: 0, strokes: 0, dashes: 0 },
		revived: false,
		resumed: !!checkpoint || outfit.keep.ward,
		events: [],
		fx: []
	};
}

export const middle = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const near = (a: Point, b: Point, reach: number) => Math.abs(a.x - b.x) < reach && Math.abs(a.y - b.y) < reach;
export function aim(a: Point, b: Point, speed: number) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len = Math.hypot(dx, dy) || 1;
	return { vx: (dx * speed) / len, vy: (dy * speed) / len };
}

export const cue = (w: World, sound: Cue, text?: string) => void w.events.push({ cue: sound, text });
export const burst = (w: World, p: Point, tint: Tint, n = 8, style: Burst['style'] = 'spark', weapon?: WeaponId | GunId) =>
	void w.fx.push({ x: p.x, y: p.y, tint, n, style, weapon });

export function lose(w: World, cause: string) {
	if (w.mode !== 'play') return;
	w.mode = 'fallen';
	w.cause = cause;
	cue(w, 'fall', cause);
}

/** Whether a burning target takes its tick this step. Ticks keep to the clock, so fresh cuts never delay them. */
export const burns = (w: World, s: Status) => (s.burn ?? 0) > 0 && Math.floor(w.time / 0.4) > Math.floor((w.time - STEP) / 0.4);
export function fade(s: Status) {
	if (s.burn) s.burn = Math.max(0, s.burn - STEP);
	if (s.chill) s.chill = Math.max(0, s.chill - STEP);
}

export const CHAIN_WINDOW = 2;
export const CHAIN_REWARD = 5;

/** Record a hit and return its bonus damage. Passive burn ticks never extend the chain. */
export function connect(w: World, target?: Status) {
	const { chain, knight } = w;
	chain.hits++;
	chain.best = Math.max(chain.best, chain.hits);
	chain.until = w.time + CHAIN_WINDOW;
	const reward = chain.hits % CHAIN_REWARD === 0;
	if (reward && knight.cells < knight.gear.cells) {
		knight.cells++;
		burst(w, middle(knight), 'teal', 10, 'ring');
		cue(w, 'recharge');
	}
	const powers = w.astral?.powers;
	if (!powers || !target) return 0;
	const shock = powers.has('frost') && target.burn && target.chill;
	const surge = powers.has('surge') && reward;
	if (surge) burst(w, middle(w.knight), 'gold', 12, 'ring');
	return (shock ? 2 : 0) + (surge ? 5 : 0);
}

/** One heart, unless the knight is dashing or still reeling. Returns whether it landed. */
export function hurt(w: World, cause = 'Armor broken.'): boolean {
	const k = w.knight;
	if (w.mode !== 'play' || w.immune > 0 || k.dash > 0) return false;
	w.chain.hits = 0;
	w.hp--;
	const aegis = k.gear.mastery?.aegis ?? 0;
	w.immune = aegis >= 3 ? 1.5 : 1.25;
	if (aegis === 4) {
		k.airDashes = k.gear.dashes;
		k.airJumps = Number(k.gear.thrust);
		k.dashCool = 0;
	}
	w.tally.hurts++;
	constellation(w, 'aegis3');
	burst(w, middle(k), 'ember', 12);
	if (w.hp <= 0 && w.charms.includes('second') && !w.revived) {
		w.revived = true;
		w.hp = 1;
		burst(w, middle(k), 'gold', 18, 'ring');
	}
	if (w.hp <= 0) lose(w, cause);
	else cue(w, 'hurt', `${w.hp} ${w.hp === 1 ? 'heart' : 'hearts'} left.`);
	return true;
}

const WIDE: ReadonlySet<Shape> = new Set(['arc', 'wave', 'blade']);
export function shoot(
	w: World,
	owner: Bolt['owner'],
	shape: Shape,
	from: Point,
	v: { vx: number; vy: number },
	extra: Partial<Pick<Bolt, 'damage' | 'life' | 'weight' | 'spin' | 'reflected' | 'gun' | 'mods' | 'pairReady'>> = {}
) {
	const wide = WIDE.has(shape);
	const size = shape === 'mine' || shape === 'bomb' ? 8 : 5;
	w.bolts.push({
		owner,
		shape,
		x: from.x - (wide ? 5 : size / 2),
		y: from.y - (wide ? 3 : size / 2),
		w: wide ? 10 : size,
		h: wide ? 7 : size,
		vx: v.vx,
		vy: v.vy,
		reflected: extra.reflected,
		...(extra.gun && { gun: extra.gun, mods: extra.mods, pairReady: extra.pairReady }),
		damage: extra.damage ?? 1,
		life: extra.life ?? 2.8,
		weight: extra.weight ?? 0,
		spin: extra.spin ?? 0,
		hits: []
	});
}

/** Closes or opens the two shutters of an arena. */
export function sealArena(w: World, shut: boolean) {
	if (!w.level.arena) return;
	for (const i of gateTiles(w.level, w.level.arena)) w.terrain.gone[i] = shut ? 0 : 1;
}

export function scaleFoe(f: Foe, scale: number) {
	f.max = f.hp = Math.ceil(f.hp * scale);
}

/** Brings a company of foes in at the marked entrances. */
export function muster(w: World, kinds: readonly EnemyKind[], at: readonly Point[], turn = 0) {
	kinds.forEach((kind, i) => {
		const p = at[(i + turn) % at.length];
		const nudge = i >= at.length ? 23 : 0;
		const f = newFoe({ kind, x: p.x + nudge, y: p.y - (flies(kind) ? 34 : 0), face: -1, vertical: false }, w.nextId++);
		if (w.astral) scaleFoe(f, w.astral.scale);
		f.clock = 1.1;
		w.foes.push(f);
		burst(w, middle(f), 'violet', 10, 'ring');
	});
}

/** The vulnerable thing a goal asks the knight to protect, as a box foes can reach. */
export function charge(w: World): Rect | null {
	if (w.task.kind === 'guard' && w.level.ward) return { x: w.level.ward.x - 12, y: w.level.ward.y - 30, w: 24, h: 30 };
	if (w.task.kind === 'escort') return { x: w.task.at.x - 6, y: w.task.at.y - 8, w: 12, h: 16 };
	return null;
}

export function harmCharge(w: World) {
	const t = w.task;
	if ((t.kind !== 'guard' && t.kind !== 'escort') || t.immune > 0 || w.mode !== 'play') return;
	t.hp--;
	t.immune = t.kind === 'guard' ? 0.9 : 1.2;
	const box = charge(w);
	if (box) burst(w, middle(box), 'ember', 10);
	if (t.hp <= 0) lose(w, t.kind === 'guard' ? 'The core went dark.' : 'The lantern went out.');
	else cue(w, 'hurt', t.kind === 'guard' ? `Core at ${t.hp} of ${CORE_HP}.` : `Lantern at ${t.hp} of ${LANTERN_HP}.`);
}

/** Only player actions trigger a constellation. Its projectiles never trigger another. */
export function constellation(w: World, key: keyof typeof traits) {
	const k = w.knight;
	const nodes = k.gear.stars?.[key];
	if (!nodes) return;
	const c = middle(k);
	const trait = [2,8,14].some(n => nodes.includes(n)) ? key : undefined;
	if (trait === 'edge3') k.cells = Math.min(k.gear.cells, k.cells + 1);
	if (trait === 'aegis3') k.cells = k.gear.cells;
	if (trait === 'flux3') k.airDashes = k.gear.dashes;
	if (trait === 'flux4') w.immune = Math.max(w.immune, .4);
	if (trait === 'aegis1') for (const f of w.foes) {
		const p = middle(f);
		if (Math.hypot(p.x - c.x, p.y - c.y) <= 72) f.chill = Math.max(f.chill ?? 0, 1.5);
	}
	if (trait === 'aegis4') for (const b of w.bolts) {
		const p = middle(b);
		if (b.life <= 0 || b.owner !== 'foe' || Math.hypot(p.x - c.x, p.y - c.y) > 80) continue;
		b.owner = 'knight';
		b.reflected = true;
		b.vx *= -1;
		b.vy *= -1;
	}
	const eclipse = nodes.includes(crown);
	if (eclipse && key.startsWith('aegis')) {
		for (const b of w.bolts) {
			const p = middle(b);
			if (b.owner === 'foe' && Math.hypot(p.x - c.x, p.y - c.y) <= 80) b.life = 0;
		}
		k.dashCool = 0;
		burst(w, c, 'gold', 14, 'ring');
	}
	for (const base of [0, 6, 12]) {
		const has = (i: number) => nodes.includes(base + i);
		if (!has(0)) continue;
		const halo = base === 12, wisp = base === 6;
		const count = halo ? has(5) ? 16 : has(2) ? 8 : 4
			: wisp ? has(5) ? 3 : has(2) ? 2 : 1
			: has(5) ? 5 : has(2) ? 3 : 2;
		const mirror = eclipse && key.startsWith('edge');
		const hunt = eclipse && key.startsWith('flux');
		for (let i = 0; i < count * (mirror ? 2 : 1); i++) {
			const ray = i % count;
			const angle = halo ? (i + (i >= count ? .5 : 0)) * 2 * Math.PI / count : (ray - (count - 1) / 2) * (wisp ? .55 : .24);
			const speed = wisp ? 150 : 215;
			const mods: ModId[] = [];
			if (trait === 'edge1' || trait === 'flux2') mods.push('ember');
			if (trait === 'flux1') mods.push('frost');
			if (has(4) && (wisp || hunt)) mods.push('seek');
			shoot(w, 'knight', trait === 'flux2' ? 'arc' : wisp ? 'bolt' : has(4) ? 'arc' : 'blade', c,
				{ vx: (i >= count || trait === 'aegis2' ? -1 : 1) * k.face * speed * Math.cos(angle), vy: trait === 'edge2' ? speed * (1 + Math.sin(angle) * .5) : speed * Math.sin(angle) },
				{ damage: (has(3) ? 2 : 1) * (trait === 'edge4' ? 2 : 1), life: (wisp ? .8 : .32) * (has(1) ? 2 : 1),
					...((wisp || hunt || mods.length) && { gun: wisp || hunt ? 'wisp' : 'bolter', mods }) });
		}
	}
}
