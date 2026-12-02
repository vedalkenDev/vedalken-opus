import { buildLevel, UPGRADES, type EnemyKind, type Level, type Point, type Spawn } from './levels.ts';
import {
	attackBox,
	blocks,
	bounce,
	GRAVITY,
	KNIGHT_H,
	KNIGHT_W,
	moveX,
	moveY,
	newKnight,
	overlaps,
	STEP,
	stepKnight,
	T,
	TILE,
	type Body,
	type Input,
	type Knight,
	type Rect,
	type Terrain
} from './physics.ts';
import { WARDENS, TELLS, type Pattern } from './wardens.ts';
import { equipment, type Campaign } from './progress.ts';

type Tactic = 'march' | 'dive' | 'shoot' | 'pounce' | 'crush' | 'orbit' | 'fence';
type FoeDesign = { tactic: Tactic; hp: number; speed: number; range: number; w: number; h: number };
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
	sentinel: { tactic: 'shoot', hp: 8, speed: 0, range: 143, w: 16, h: 16 }
};
export type Foe = Body & {
	id: number;
	kind: EnemyKind;
	hp: number;
	face: -1 | 1;
	home: Point;
	vertical: boolean;
	phase: 'patrol' | 'tell' | 'strike' | 'rest';
	clock: number;
	flash: number;
	target: Point;
};
export type Bolt = Body & {
	owner: 'knight' | 'foe';
	shape: 'bolt' | 'arc' | 'wave' | 'ember' | 'star' | 'seed';
	damage: number;
	life: number;
	hits: Set<number>;
};
export type King = Rect & {
	name: string;
	guise: EnemyKind | 'king';
	x0: number;
	x1: number;
	patterns: readonly Pattern[];
	hp: number;
	max: number;
	face: 1 | -1;
	turn: number;
	pattern: Pattern;
	phase: 'tell' | 'strike' | 'recover';
	clock: number;
	targets: number[];
	flash: number;
};
export type Cue = 'jump' | 'slash' | 'dash' | 'shot' | 'hit' | 'hurt' | 'chime' | 'fall' | 'warning' | 'clear';
export type Event = { cue: Cue; text?: string; save?: boolean };
export type Mode = 'play' | 'fallen' | 'clear' | 'victory';
export type World = {
	level: Level;
	terrain: Terrain;
	knight: Knight;
	hp: number;
	immune: number;
	time: number;
	foes: Foe[];
	bolts: Bolt[];
	king: King | null;
	nextId: number;
	mode: Mode;
	save: Campaign;
	arena: 'waiting' | 'sealed' | 'open';
	wave: number;
	spawnDelay: number;
	events: Event[];
	wardRoom: { x0: number; x1: number; floor: number } | null;
	shards: number;
	taken: Set<number>;
	tonics: Set<number>;
	lamps: Set<number>;
	crumbles: Map<number, number>;
	sparks: (Point & { vx: number; vy: number; life: number; color: string })[];
};

function foe(s: Spawn, id: number): Foe {
	const d = BESTIARY[s.kind];
	return {
		...s,
		x: s.x - d.w / 2,
		y: s.y - d.h,
		w: d.w,
		h: d.h,
		vx: 0,
		vy: 0,
		id,
		hp: d.hp,
		home: { x: s.x - d.w / 2, y: s.y - d.h },
		phase: 'patrol',
		clock: 0.5 + (id % 4) * 0.23,
		flash: 0,
		target: { x: s.x, y: s.y }
	};
}

export function newWorld(save: Campaign): World {
	const level = buildLevel(save.stage);
	const spawn = level.beacons[save.beacon] ?? level.start;
	const gear = equipment(save);
	const terrain: Terrain = {
		w: level.w,
		h: level.h,
		tiles: level.tiles.slice(),
		gone: new Uint8Array(level.tiles.length),
		phase: 0,
		ghost: new Set(),
		eclipse: level.stage.theme === 'citadel'
	};
	const ward = level.stage.theme === 'throne' ? null : WARDENS[level.stage.theme];
	const row = ward ? level.stage.grid.findIndex((r) => r.includes(ward.room)) : -1;
	const col = ward ? level.stage.grid[row].indexOf(ward.room) : -1;
	const world: World = {
		level,
		terrain,
		knight: newKnight(spawn.x - KNIGHT_W / 2, spawn.y - KNIGHT_H, gear),
		hp: gear.hearts,
		immune: 1,
		time: 0,
		foes: level.spawns.map(foe),
		bolts: [],
		king: null,
		nextId: level.spawns.length,
		mode: save.cleared ? 'victory' : 'play',
		save: structuredClone(save),
		arena: 'waiting',
		wave: 0,
		spawnDelay: 0,
		events: [],
		wardRoom: ward
			? { x0: (col * 20 + ward.left) * 16, x1: (col * 20 + ward.right) * 16, floor: (row * 12 + ward.row) * 16 }
			: null,
		shards: 0,
		taken: new Set(),
		tonics: new Set(),
		lamps: new Set(),
		crumbles: new Map(),
		sparks: []
	};
	return world;
}

export function nextStage(world: World): Campaign {
	return world.mode === 'clear' ? { ...world.save, stage: world.save.stage + 1, beacon: -1, ward: false } : world.save;
}

const middle = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const near = (a: Point, b: Point, reach: number) => Math.abs(a.x - b.x) < reach && Math.abs(a.y - b.y) < reach;
const aim = (a: Point, b: Point, speed: number) => {
	const dx = b.x - a.x,
		dy = b.y - a.y,
		len = Math.hypot(dx, dy) || 1;
	return { vx: (dx * speed) / len, vy: (dy * speed) / len };
};
function cue(w: World, sound: Cue, text?: string, save = false) {
	w.events.push({ cue: sound, text, save });
}

function burst(w: World, p: Point, color: string, count = 8) {
	for (let i = 0; i < count; i++) {
		const a = i * 2.4 + w.time,
			speed = 18 + (i % 4) * 13;
		w.sparks.push({ ...p, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 18, life: 0.22 + (i % 3) * 0.06, color });
	}
}

function hurt(w: World, fatal = false) {
	if (w.mode !== 'play' || (!fatal && (w.immune > 0 || w.knight.dash > 0))) return;
	w.hp = fatal ? 0 : w.hp - 1;
	w.immune = 1.25;
	burst(w, middle(w.knight), '#ff8b79');
	if (w.hp === 0) {
		w.mode = 'fallen';
		cue(w, 'fall', 'Armor broken. Retry from the last beacon.');
	} else cue(w, 'hurt', `${w.hp} hearts.`);
}

function projectile(
	w: World,
	owner: Bolt['owner'],
	shape: Bolt['shape'],
	from: Point,
	vx: number,
	vy: number,
	damage = 1
) {
	const wide = shape === 'arc' || shape === 'wave';
	w.bolts.push({
		owner,
		shape,
		x: from.x - 2,
		y: from.y - 2,
		w: wide ? 10 : 5,
		h: wide ? 7 : 5,
		vx,
		vy,
		damage,
		life: 2.8,
		hits: new Set()
	});
}

function tileHits(w: World, box: Rect, code: number) {
	for (
		let y = Math.max(0, Math.floor(box.y / TILE));
		y <= Math.min(w.terrain.h - 1, Math.floor((box.y + box.h - 0.01) / TILE));
		y++
	) {
		for (
			let x = Math.max(0, Math.floor(box.x / TILE));
			x <= Math.min(w.terrain.w - 1, Math.floor((box.x + box.w - 0.01) / TILE));
			x++
		) {
			const i = y * w.terrain.w + x;
			if (!w.terrain.gone[i] && w.terrain.tiles[i] === code) {
				w.terrain.gone[i] = 1;
				if (code === T.PLATE) {
					// One discharge opens the whole vertical shutter.
					for (const direction of [-1, 1]) {
						for (let j = i + direction * w.level.w; w.terrain.tiles[j] === T.PLATE; j += direction * w.level.w)
							w.terrain.gone[j] = 1;
					}
				}
				burst(w, { x: x * TILE + 8, y: y * TILE + 8 }, '#dfaa79', 5);
			}
		}
	}
}

function harmFoe(w: World, f: Foe, damage: number) {
	f.hp -= damage;
	f.flash = 0.15;
	burst(w, middle(f), f.hp <= 0 ? '#edbc73' : '#87e8e1', f.hp <= 0 ? 11 : 4);
	cue(w, 'hit');
}

function harmKing(w: World, damage: number, pierces = false) {
	const b = w.king;
	if (!b) return;
	const front = (w.knight.x + w.knight.w / 2 - b.x - b.w / 2) * b.face >= 0;
	if (front && b.phase !== 'recover' && !pierces) {
		burst(w, { x: b.x + b.w / 2 + b.face * 12, y: b.y + 12 }, '#a6d9eb', 4);
		return;
	}
	const wasHigh = b.hp > b.max / 2;
	b.hp = Math.max(0, b.hp - damage);
	if (b.guise === 'king' && wasHigh && b.hp <= b.max / 2) {
		b.patterns = ['comet', 'lance', 'quake', 'crown'];
		b.turn = 0;
		warnKing(w, b);
	}
	b.flash = 0.15;
	burst(w, middle(b), '#ffda95');
	cue(w, 'hit');
	if (b.hp === 0 && b.guise !== 'king') {
		w.save.ward = true;
		w.king = null;
		w.hp = Math.min(w.knight.gear.hearts, w.hp + 2);
		w.bolts = w.bolts.filter((bolt) => bolt.owner === 'knight');
		cue(w, 'clear', b.name + ' defeated. The gate seal is yours.', true);
	} else if (b.hp === 0) {
		w.mode = 'victory';
		w.save.cleared = true;
		cue(w, 'clear', 'The Astral King falls. The eclipse has lifted.', true);
	}
}

function stepBolts(w: World) {
	for (const b of w.bolts) {
		if (b.shape === 'seed') b.vy += 110 * STEP;
		b.x += b.vx * STEP;
		b.y += b.vy * STEP;
		b.life -= STEP;
		if (b.shape === 'arc') tileHits(w, b, T.PLATE);
		if (blocks(w.terrain, Math.floor((b.x + b.w / 2) / TILE), Math.floor((b.y + b.h / 2) / TILE))) {
			b.life = 0;
			continue;
		}
		if (b.owner === 'foe') {
			if (overlaps(b, w.knight)) {
				hurt(w);
				b.life = 0;
			}
			continue;
		}
		for (const f of w.foes) {
			if (f.hp <= 0 || b.hits.has(f.id) || !overlaps(b, f)) continue;
			b.hits.add(f.id);
			harmFoe(w, f, b.damage);
			if (b.shape !== 'arc') {
				b.life = 0;
				break;
			}
		}
		if (w.king && b.life > 0 && overlaps(b, w.king)) {
			harmKing(w, b.damage, b.shape === 'arc');
			b.life = 0;
		}
	}
	w.bolts = w.bolts.filter((b) => b.life > 0);
}

function strikeFoe(w: World, f: Foe, tactic: Tactic) {
	const from = middle(f);
	if (tactic === 'shoot' || tactic === 'orbit') {
		const v = aim(from, f.target, tactic === 'shoot' ? 96 : 77);
		projectile(w, 'foe', 'ember', from, v.vx, v.vy);
	} else if (tactic === 'crush') {
		for (const side of [-1, 1]) projectile(w, 'foe', 'wave', { x: from.x, y: f.y + f.h - 5 }, 94 * side, 0);
	} else if (tactic === 'dive') {
		Object.assign(f, aim(from, f.target, 146));
	} else {
		f.vx = f.face * (tactic === 'fence' ? 205 : 99);
		if (tactic === 'pounce') f.vy = -115;
	}
}

function stepFoes(w: World) {
	const hero = middle(w.knight);
	for (const f of w.foes) {
		if (f.hp <= 0 || Math.abs(f.x - hero.x) > 365 || Math.abs(f.y - hero.y) > 235) continue;
		const d = BESTIARY[f.kind];
		const flies = d.tactic === 'dive' || d.tactic === 'orbit';
		f.flash = Math.max(0, f.flash - STEP);
		f.clock -= STEP;
		if (f.phase === 'patrol') {
			const dx = hero.x - middle(f).x;
			f.face = dx >= 0 ? 1 : -1;
			if (flies) {
				const a = w.time * 1.95 + f.id;
				const orbitX = f.home.x + Math.sin(a) * (f.vertical ? 4 : 22);
				const orbitY = f.home.y + Math.cos(a) * (f.vertical ? 27 : 9);
				f.vx = (orbitX - f.x) * 3;
				f.vy = (orbitY - f.y) * 3;
			} else {
				f.vx = Math.abs(dx) > 17 && Math.abs(dx) < 140 ? f.face * d.speed : 0;
				const nose = f.x + f.w / 2 + f.face * (f.w / 2 + 2);
				if (!blocks(w.terrain, Math.floor(nose / TILE), Math.floor((f.y + f.h + 4) / TILE))) f.vx = 0;
			}
			if (
				f.clock <= 0 &&
				Math.abs(dx) < d.range &&
				Math.abs(hero.y - middle(f).y) < (flies || d.tactic === 'shoot' ? 110 : 35)
			) {
				f.phase = 'tell';
				f.clock = d.tactic === 'crush' ? 0.8 : 0.52;
				f.target = hero;
				f.vx = 0;
				if (flies) f.vy = 0;
			}
		} else if (f.clock <= 0) {
			if (f.phase === 'tell') {
				f.phase = 'strike';
				f.clock = 0.36;
				strikeFoe(w, f, d.tactic);
			} else if (f.phase === 'strike') {
				f.phase = 'rest';
				f.clock = 0.65;
				f.vx = 0;
				if (flies) f.vy = 0;
			} else {
				f.phase = 'patrol';
				f.clock = 0.4 + (f.id % 4) * 0.16;
			}
		}
		if (!flies) f.vy = Math.min(280, f.vy + GRAVITY * STEP);
		if (moveX(w.terrain, f, f.vx * STEP)) f.vx = 0;
		if (moveY(w.terrain, f, f.vy * STEP)) f.vy = 0;
		if (overlaps(w.knight, f)) hurt(w);
		if (f.y > w.level.h * TILE + 32) f.hp = 0;
	}
}

function warnKing(w: World, b: King) {
	const hero = middle(w.knight);
	b.pattern = b.patterns[b.turn % b.patterns.length];
	b.face = hero.x >= b.x + b.w / 2 ? 1 : -1;
	b.phase = 'tell';
	b.clock = b.hp <= b.max / 2 ? 0.78 : 1.05;
	const clamp = (x: number) => Math.max(b.x0 + 9, Math.min(b.x1 - 9, x));
	b.targets = [clamp(hero.x), clamp(hero.x - 59), clamp(hero.x + 59)];
	cue(w, 'warning', b.name + ' · ' + TELLS[b.pattern]);
}

function stepKing(w: World) {
	const b = w.king;
	if (!b) return;
	b.clock -= STEP;
	b.flash = Math.max(0, b.flash - STEP);
	if (b.phase === 'tell' && b.clock <= 0) {
		b.phase = 'strike';
		b.clock = b.pattern === 'lance' ? 0.65 : 0.45;
		if (b.pattern === 'crown') {
			const n = b.hp <= b.max / 2 ? 7 : 5;
			const from = { x: b.x + b.w / 2, y: b.y + 16 };
			const p = middle(w.knight),
				center = Math.atan2(p.y - from.y, p.x - from.x);
			for (let i = 0; i < n; i++) {
				const angle = center + (i - (n - 1) / 2) * 0.29;
				projectile(w, 'foe', 'star', from, Math.cos(angle) * 99, Math.sin(angle) * 99);
			}
		}
		if (b.pattern === 'quake')
			for (const dir of [-1, 1]) {
				projectile(w, 'foe', 'wave', { x: b.x + b.w / 2, y: b.y + b.h - 5 }, dir * 110, 0);
			}
		if (b.pattern === 'bloom')
			for (const speed of [-108, -71, -38, 38, 71, 108]) {
				projectile(w, 'foe', 'seed', { x: b.x + b.w / 2, y: b.y + 5 }, speed, -90);
			}
		if (
			b.pattern === 'rally' &&
			w.foes.filter((f) => f.x >= b.x0 && f.x <= b.x1 && Math.abs(f.y - b.y) < 90).length < 3
		) {
			const kind = b.guise === 'spitter' ? 'moth' : 'sentry';
			const entrant = foe({ kind, x: b.x0 + 15, y: b.y + b.h - 3, face: 1, vertical: false }, w.nextId++);
			w.foes.push(entrant);
			burst(w, middle(entrant), '#dfa4a5');
		}
		if (b.pattern === 'comet')
			for (const x of b.targets) {
				projectile(w, 'foe', 'star', { x, y: b.y - 73 }, 0, 140);
			}
	} else if (b.phase === 'strike') {
		if (b.pattern === 'lance') b.x = Math.max(b.x0 + 2, Math.min(b.x1 - b.w - 2, b.x + b.face * 248 * STEP));
		if (b.clock <= 0) {
			b.phase = 'recover';
			b.clock = b.hp < b.max / 2 ? 0.95 : 1.28;
		}
	} else if (b.phase === 'recover' && b.clock <= 0) {
		b.turn++;
		warnKing(w, b);
	}
	if (overlaps(w.knight, b)) hurt(w);
	if (b.pattern === 'lance' && b.phase === 'strike') {
		const reach = b.guise === 'king' ? 26 : 7;
		const lance = { x: b.face > 0 ? b.x + b.w : b.x - reach, y: b.y + b.h - 17, w: reach, h: 4 };
		if (overlaps(w.knight, lance)) hurt(w);
	}
}

function gates(w: World, close: boolean) {
	const a = w.level.arena!;
	for (const gate of [a.left, a.right])
		for (const y of gate.rows) {
			w.terrain.tiles[y * w.level.w + gate.col] = close ? T.SOLID : T.EMPTY;
		}
}

function awakenWarden(w: World, room: { x0: number; x1: number; floor: number }) {
	if (w.level.stage.theme === 'throne' || w.save.ward || w.king) return;
	const d = WARDENS[w.level.stage.theme];
	const offset = w.knight.x < (room.x0 + room.x1) / 2 ? 0.78 : 0.22;
	w.king = {
		name: d.name,
		guise: d.guise,
		x0: room.x0,
		x1: room.x1,
		patterns: d.patterns,
		x: room.x0 + (room.x1 - room.x0) * offset - 11,
		y: room.floor - 28,
		w: 22,
		h: 28,
		hp: d.hp,
		max: d.hp,
		face: -1,
		turn: 0,
		pattern: d.patterns[0],
		phase: 'tell',
		clock: 1,
		targets: [],
		flash: 0
	};
	w.foes = w.foes.filter((f) => f.x < room.x0 || f.x > room.x1 || Math.abs(f.y - room.floor) > 95);
	w.bolts = [];
	warnKing(w, w.king);
}

function encounter(w: World) {
	const a = w.level.arena;
	const ward = w.wardRoom;
	if (
		ward &&
		!w.save.ward &&
		w.knight.x > ward.x0 + 12 &&
		w.knight.x < ward.x1 - 20 &&
		Math.abs(w.knight.y + w.knight.h - ward.floor) < 30
	)
		awakenWarden(w, ward);
	if (!a || w.arena === 'open') return;
	const entryY = (a.left.rows[0] + 1) * TILE;
	if (w.arena === 'waiting') {
		const feet = w.knight.y + w.knight.h;
		if (w.knight.x < a.x0 + 3 || w.knight.x > a.x1 || feet < entryY - 96 || feet > entryY + 12) return;
		w.arena = 'sealed';
		gates(w, true);
		// Encounter waves own this room. Patrols left elsewhere cannot hold its doors shut.
		w.foes = [];
		w.bolts = [];
		if (w.level.boss) {
			const p = w.level.boss;
			w.king = {
				name: 'Astral King',
				guise: 'king',
				patterns: ['lance', 'crown', 'comet'],
				x0: a.x0,
				x1: a.x1,
				x: p.x - 12,
				y: p.y - 38,
				w: 24,
				h: 38,
				hp: 100,
				max: 100,
				face: -1,
				turn: 0,
				pattern: 'lance',
				phase: 'tell',
				clock: 1,
				targets: [],
				flash: 0
			};
			warnKing(w, w.king);
		} else if (!w.save.ward) awakenWarden(w, { x0: a.x0, x1: a.x1, floor: entryY });
	}
	if (w.king || w.foes.some((f) => f.hp > 0)) return;
	if (w.wave < a.waves.length) {
		if ((w.spawnDelay -= STEP) > 0) return;
		const wave = a.waves[w.wave++];
		wave.forEach((kind, i) => {
			const p = a.spawns[(i + w.wave) % a.spawns.length];
			const flying = ['dive', 'orbit'].includes(BESTIARY[kind].tactic);
			// Ground entrants land on the arena floor. Flying entrants have room below the ceiling.
			const x = Math.max(a.x0 + 14, Math.min(a.x1 - 14, p.x + (i >= a.spawns.length ? 23 : 0)));
			const f = foe({ x, y: entryY - (flying ? 34 : 0), kind, face: -1, vertical: false }, w.nextId++);
			f.clock = 1.1;
			w.foes.push(f);
			burst(w, middle(f), '#bf8af2');
		});
		w.spawnDelay = 0.85;
		cue(w, 'warning', `Gate guard · company ${w.wave} of ${a.waves.length}`);
	} else {
		w.arena = 'open';
		gates(w, false);
		cue(w, 'chime', 'Gate open. Enter the star arch.');
	}
}

function pickups(w: World) {
	const k = w.knight,
		hero = middle(k),
		l = w.level;
	l.beacons.forEach((p, i) => {
		if (w.save.beacon === i || !near(hero, { x: p.x, y: p.y - 10 }, 17)) return;
		w.save.beacon = i;
		w.hp = k.gear.hearts;
		cue(w, 'chime', 'Beacon lit. Armor restored and checkpoint saved.', true);
	});
	for (const p of l.upgrades) {
		if (w.save.upgrades.includes(p.id) || !near(hero, { x: p.x, y: p.y - 9 }, 14)) continue;
		w.save.upgrades.push(p.id);
		k.gear = equipment(w.save);
		w.hp = Math.min(k.gear.hearts, w.hp + 1);
		burst(w, hero, '#ffcf78', 16);
		cue(w, 'chime', `${UPGRADES[p.id].name}. ${UPGRADES[p.id].line}`, true);
	}
	l.shards.forEach((p, i) => {
		if (w.taken.has(i) || !near(hero, p, 14)) return;
		w.taken.add(i);
		w.shards++;
		burst(w, p, '#8df4e4', 4);
		if (w.shards % 4 === 0) {
			w.hp = Math.min(k.gear.hearts, w.hp + 1);
			cue(w, 'chime', 'Four star shards mend one heart.');
		} else cue(w, 'chime');
	});
	l.tonics.forEach((p, i) => {
		if (w.tonics.has(i) || w.hp === k.gear.hearts || !near(hero, { x: p.x, y: p.y - 6 }, 16)) return;
		w.tonics.add(i);
		w.hp = Math.min(k.gear.hearts, w.hp + 3);
		cue(w, 'chime', 'Restored three hearts.');
	});
	if (w.arena === 'open' && l.exit && near(hero, { x: l.exit.x, y: l.exit.y - 12 }, 18)) {
		w.mode = 'clear';
		cue(w, 'clear', `${l.stage.name} liberated.`, true);
	}
}

export function stepWorld(w: World, input: Input) {
	if (w.mode !== 'play') return;
	const k = w.knight;
	w.time += STEP;
	w.immune = Math.max(0, w.immune - STEP);
	stepKnight(w.terrain, k, input, STEP);
	const fence = w.king ?? (w.arena === 'sealed' ? w.level.arena : null);
	if (fence) k.x = Math.max(fence.x0, Math.min(fence.x1 - k.w, k.x));
	if (k.hazard) {
		hurt(w, true);
		return;
	}
	if (k.jumped || k.bounced) cue(w, 'jump');
	if (k.dashed) {
		cue(w, 'dash');
		burst(w, middle(k), '#7ce2ed', 6);
	}
	if (k.struck) cue(w, 'slash');
	if (k.fired) {
		projectile(
			w,
			'knight',
			k.fired === 'charged' ? 'arc' : 'bolt',
			{ x: k.x + k.w / 2 + k.face * 6, y: k.y + 12 },
			k.face * 235,
			0,
			k.fired === 'charged' ? 5 : 2
		);
		cue(w, 'shot');
	}
	if (k.groundTile >= 0 && w.terrain.tiles[k.groundTile] === T.CRUMBLE && !w.crumbles.has(k.groundTile))
		w.crumbles.set(k.groundTile, w.time + 0.42);
	for (const [i, at] of w.crumbles) {
		if (w.time < at) continue;
		if (w.terrain.gone[i]) {
			const tile = { x: (i % w.level.w) * TILE, y: Math.floor(i / w.level.w) * TILE, w: TILE, h: TILE };
			if (!overlaps(k, tile)) {
				w.terrain.gone[i] = 0;
				w.crumbles.delete(i);
			}
		} else {
			w.terrain.gone[i] = 1;
			w.crumbles.set(i, w.time + 2.8);
		}
	}
	const box = attackBox(k);
	if (box && k.attack) {
		const attack = k.attack;
		tileHits(w, box, T.BREAK);
		for (const f of w.foes) {
			if (f.hp <= 0 || attack.hits.includes(f.id) || !overlaps(box, f)) continue;
			attack.hits.push(f.id);
			harmFoe(w, f, k.gear.blade + (attack.combo === 2 ? 1 : 0));
			if (attack.kind === 'plunge') bounce(k);
		}
		if (w.king && !attack.hits.includes(-1) && overlaps(w.king, box)) {
			attack.hits.push(-1);
			harmKing(w, k.gear.blade + (attack.combo === 2 ? 2 : 0));
			if (attack.kind === 'plunge') bounce(k);
		}
		w.level.lamps.forEach((p, i) => {
			if (!w.lamps.has(i) && overlaps(box, { ...p, w: 8, h: 10 })) {
				w.lamps.add(i);
				k.cells = k.gear.cells;
				burst(w, p, '#64ffd7');
				cue(w, 'chime', 'Crypt light. Cells replenished.');
			}
		});
	}
	stepBolts(w);
	if (w.mode !== 'play') return;
	stepFoes(w);
	stepKing(w);
	for (const p of w.level.vents) {
		const phase = (w.time + p.x / 93) % 3.4;
		if (phase > 2.5 && overlaps(k, { x: p.x - 6, y: p.y - 39, w: 12, h: 39 })) hurt(w);
	}
	w.foes = w.foes.filter((f) => f.hp > 0);
	if (w.mode !== 'play') return;
	pickups(w);
	encounter(w);
	for (const p of w.sparks) {
		p.x += p.vx * STEP;
		p.y += p.vy * STEP;
		p.vy += 95 * STEP;
		p.life -= STEP;
	}
	w.sparks = w.sparks.filter((p) => p.life > 0);
}
