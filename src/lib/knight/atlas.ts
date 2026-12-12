/**
 * The vocabulary of a mission: its theme, its objective, and the glyph map that lays it out.
 * Every mission, keep or sortie, becomes a `Level` through `chart`.
 */
import { T, TILE, type Ride, type TileCode } from './physics.ts';

export const THEMES = ['ramparts', 'catacombs', 'foundry', 'gardens', 'citadel', 'throne'] as const;
export type Theme = (typeof THEMES)[number];

export type EnemyKind =
	| 'sentry'
	| 'gargoyle'
	| 'turret'
	| 'crawler'
	| 'wisp'
	| 'phantom'
	| 'golem'
	| 'spark'
	| 'spitter'
	| 'moth'
	| 'stalker'
	| 'duelist'
	| 'sentinel'
	| 'bulwark'
	| 'burrower'
	| 'caster'
	| 'bomber'
	| 'slag'
	| 'cinder'
	| 'puffer'
	| 'prism'
	| 'acolyte';

export type BossId =
	| 'marshal'
	| 'vesper'
	| 'kiln'
	| 'orchid'
	| 'castellan'
	| 'king'
	| 'halberd'
	| 'choir'
	| 'piston'
	| 'thorn'
	| 'magister'
	| 'shade';

export type UpgradeId =
	| 'heart-1'
	| 'heart-2'
	| 'heart-3'
	| 'heart-4'
	| 'heart-5'
	| 'cell-1'
	| 'cell-2'
	| 'sigil-1'
	| 'sigil-2'
	| 'sigil-3';

export type Goal =
	/** Reach the star arch. */
	| { kind: 'reach' }
	/** Light every relay, then leave. */
	| { kind: 'relays' }
	/** Defeat every foe. */
	| { kind: 'purge' }
	/** Stay alive until the clock runs out. */
	| { kind: 'hold'; seconds: number; waves: EnemyKind[][] }
	/** Keep the reactor core standing through every wave. */
	| { kind: 'guard'; waves: EnemyKind[][] }
	/** Outrun the void tide. */
	| { kind: 'flee'; from: 'left' | 'below'; speed: number }
	/** Carry a star core to its socket. */
	| { kind: 'courier' }
	/** Walk the lantern to the arch. */
	| { kind: 'escort' }
	/** Pass every ring before the gap clock empties. */
	| { kind: 'race'; gap: number; climb?: boolean }
	/** Cross without being watched. */
	| { kind: 'stealth' }
	| { kind: 'duel'; boss: BossId }
	/** A sector's finale: its warden, its gate guard, then the arch. */
	| { kind: 'keep'; boss: BossId };
export type GoalKind = Goal['kind'];

/** The third mark asks for a different way to play the same map. */
export type Feat = 'unhurt' | 'shards' | 'slayer' | 'pacifist' | 'grounded' | 'bladeless' | 'treasure';

export type Point = { x: number; y: number };
export type Spawn = Point & { kind: EnemyKind; face: 1 | -1; vertical: boolean };
export type Door = { tiles: number[] };
export type Gate = { col: number; rows: number[] };
export type Arena = { left: Gate; right: Gate; x0: number; x1: number; spawns: Point[]; waves: EnemyKind[][] };
/** A lift's path between two ends, travelled back and forth. */
export type Track = { from: Point; to: Point; period: number };
/** A shutter of light that blinks on and off. */
export type Beam = { x: number; y0: number; y1: number; late: boolean };

export type Level = {
	theme: Theme;
	w: number;
	h: number;
	tiles: Uint8Array;
	start: Point;
	/** Feet positions, x at the tile's middle. */
	beacons: Point[];
	exit: Point | null;
	spawns: Spawn[];
	shards: Point[];
	tonics: Point[];
	upgrades: (Point & { id: UpgradeId })[];
	lamps: Point[];
	vents: Point[];
	arena: Arena | null;
	/** Where a warden waits outside the arena. Only keeps have one. */
	lair: { x0: number; x1: number; floor: number } | null;
	boss: Point | null;
	relays: Point[];
	/** Bulkhead columns from left to right. The nth opens when n relays are lit. */
	doors: Door[];
	tracks: Track[];
	beams: Beam[];
	/** Paired in reading order. */
	warps: Point[];
	rings: Point[];
	eyes: Point[];
	/** Where the cargo, the reactor core or the lantern begins. */
	ward: Point | null;
	socket: Point | null;
	path: Point[];
	entries: Point[];
};

export type Legend = Record<string, { kind: EnemyKind; face?: 1 | -1; vertical?: boolean }>;
export type Sheet = {
	theme: Theme;
	rows: readonly string[];
	legend: Legend;
	upgrades?: readonly UpgradeId[];
	waves?: EnemyKind[][];
};

const TILE_CHARS: Record<string, TileCode> = {
	'.': T.EMPTY,
	'#': T.SOLID,
	'=': T.ONEWAY,
	'^': T.SPIKE,
	'~': T.LAVA,
	'%': T.CRUMBLE,
	X: T.BREAK,
	P: T.PLATE,
	O: T.POD,
	o: T.BULB,
	'|': T.DRAFT,
	',': T.LOWG,
	S: T.SUN,
	M: T.MOON,
	F: T.FALSE,
	'>': T.BELT_R,
	'<': T.BELT_L,
	')': T.WIND_R,
	'(': T.WIND_L,
	D: T.GATE
};
/** Air that reaches around a mark placed inside it. */
const ZONES = ',|()';
export const RIDE_W = 40;
export const RIDE_H = 7;
const RIDE_SPEED = 44;

const centre = (p: Point): Point => ({ x: p.x, y: p.y - TILE / 2 });
const across = (a: Point, b: Point) => a.x - b.x || a.y - b.y;

/** Parses a glyph map into tiles and placements. Throws on an unknown mark so tests catch it. */
export function chart(sheet: Sheet): Level {
	const { rows } = sheet;
	const h = rows.length;
	const w = Math.max(...rows.map((r) => r.length));
	const level: Level = {
		theme: sheet.theme,
		w,
		h,
		tiles: new Uint8Array(w * h),
		start: { x: TILE * 2, y: TILE * 9 },
		beacons: [],
		exit: null,
		spawns: [],
		shards: [],
		tonics: [],
		upgrades: [],
		lamps: [],
		vents: [],
		arena: null,
		lair: null,
		boss: null,
		relays: [],
		doors: [],
		tracks: [],
		beams: [],
		warps: [],
		rings: [],
		eyes: [],
		ward: null,
		socket: null,
		path: [],
		entries: []
	};
	const ups: Point[] = [];
	const gates: { col: number; row: number; side: 'left' | 'right' }[] = [];
	const blinkers: { tx: number; ty: number; late: boolean }[] = [];
	const glyph = (tx: number, ty: number) => rows[ty]?.[tx] ?? '.';
	const solid = (tx: number, ty: number) => ty >= h || [T.SOLID, T.ONEWAY, T.BELT_L, T.BELT_R].includes(level.tiles[ty * w + tx] as 1);

	const marks: Record<string, (at: Point, tx: number, ty: number) => void> = {
		'@': (at) => (level.start = at),
		B: (at) => level.beacons.push(at),
		E: (at) => (level.exit = at),
		'*': (at) => level.shards.push(centre(at)),
		h: (at) => level.tonics.push(at),
		U: (at) => ups.push(at),
		L: (at) => level.lamps.push(centre(at)),
		v: (at) => level.vents.push(at),
		K: (at) => (level.boss = at),
		'!': (at) => level.entries.push(at),
		'[': (_, col, row) => gates.push({ col, row, side: 'left' }),
		']': (_, col, row) => gates.push({ col, row, side: 'right' }),
		R: (at) => level.relays.push(at),
		C: (at) => (level.ward = at),
		G: (at) => (level.socket = at),
		q: (at) => level.path.push(centre(at)),
		r: (at) => level.rings.push(centre(at)),
		e: (at) => level.eyes.push(centre(at)),
		T: (at) => level.warps.push(at),
		l: (_, tx, ty) => blinkers.push({ tx, ty, late: false }),
		j: (_, tx, ty) => blinkers.push({ tx, ty, late: true }),
		'+': () => {},
		H: (at, tx, ty) => lift(at, tx, ty, [1, 0]),
		V: (at, tx, ty) => lift(at, tx, ty, [0, 1])
	};
	/** A lift runs to the nearest + in its row or column. */
	function lift(at: Point, tx: number, ty: number, [dx, dy]: [number, number]) {
		for (let n = 1; n < Math.max(w, h); n++) {
			for (const s of [n, -n]) {
				if (glyph(tx + dx * s, ty + dy * s) !== '+') continue;
				const to = { x: at.x + dx * s * TILE, y: at.y + dy * s * TILE };
				level.tracks.push({ from: at, to, period: Math.max(2.4, (2 * n * TILE) / RIDE_SPEED) });
				return;
			}
		}
		throw new Error(`lift at ${tx},${ty} has no end`);
	}

	for (let ty = 0; ty < h; ty++) {
		for (let tx = 0; tx < w; tx++) {
			const ch = glyph(tx, ty);
			if (ch in TILE_CHARS) {
				level.tiles[ty * w + tx] = TILE_CHARS[ch];
				continue;
			}
			const zone = [glyph(tx - 1, ty), glyph(tx + 1, ty)].find((c) => ZONES.includes(c));
			level.tiles[ty * w + tx] = zone ? TILE_CHARS[zone] : T.EMPTY;
			const at = { x: tx * TILE + TILE / 2, y: (ty + 1) * TILE };
			const foe = sheet.legend[ch];
			if (foe) level.spawns.push({ ...at, kind: foe.kind, face: foe.face ?? -1, vertical: foe.vertical ?? false });
			else if (marks[ch]) marks[ch](at, tx, ty);
			else throw new Error(`unknown mark ${ch} at ${tx},${ty}`);
		}
	}

	for (const { tx, ty, late } of blinkers) {
		let end = ty;
		while (end < h && !solid(tx, end)) end++;
		level.beams.push({ x: tx * TILE + TILE / 2, y0: ty * TILE, y1: end * TILE, late });
	}
	for (let tx = 0; tx < w; tx++) {
		const tiles = [...Array(h).keys()].map((ty) => ty * w + tx).filter((i) => level.tiles[i] === T.GATE);
		if (tiles.length) level.doors.push({ tiles });
	}
	const upgrades = sheet.upgrades ?? [];
	if (ups.length !== upgrades.length) throw new Error(`${ups.length} U marks for ${upgrades.length} upgrades`);
	level.upgrades = ups.sort(across).map((p, i) => ({ ...p, id: upgrades[i] }));
	for (const list of [level.beacons, level.relays, level.rings, level.path]) list.sort(across);

	const left = gates.find((g) => g.side === 'left');
	const right = gates.find((g) => g.side === 'right');
	if (left) {
		const gate = (g: { col: number; row: number }): Gate => {
			const open: number[] = [];
			for (let ty = g.row; ty >= 0 && open.length < 8 && level.tiles[ty * w + g.col] !== T.SOLID; ty--) open.push(ty);
			return { col: g.col, rows: open };
		};
		level.arena = {
			left: gate(left),
			right: right ? gate(right) : { col: w - 1, rows: [] },
			x0: (left.col + 1) * TILE,
			x1: right ? right.col * TILE : w * TILE,
			spawns: level.entries,
			waves: sheet.waves ?? []
		};
	}
	return level;
}

/** Where a lift is at a given moment. Eases at both ends so a rider can step off. */
export function rideAt(track: Track, time: number): Ride {
	const s = 0.5 - 0.5 * Math.cos((2 * Math.PI * time) / track.period);
	const x = track.from.x + (track.to.x - track.from.x) * s - RIDE_W / 2;
	const y = track.from.y + (track.to.y - track.from.y) * s - TILE;
	return { x, y, w: RIDE_W, h: RIDE_H, was: y };
}

const BEAM_PERIOD = 2.6;
/** 0 while dark, below 1 while warming up, 1 while it burns. */
export function beamHeat(beam: Beam, time: number): number {
	const t = (time + (beam.late ? BEAM_PERIOD / 2 : 0)) % BEAM_PERIOD;
	if (t < 0.95) return 0;
	return t < 1.4 ? (t - 0.95) / 0.46 : 1;
}
