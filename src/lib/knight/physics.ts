/**
 * The knight's body and the ground it stands on. Pure: no DOM, no randomness, no clock.
 *
 * Every timing window here leans toward the player, after Maddy Thorson's "Celeste & Forgiveness":
 * coyote time, jump buffering, a softer peak while jump is held, corner correction on bonks and a
 * wide wall-jump reach. The mission replays use the same physics as the browser.
 */

import { GUNS, MOVES, wielded, type Loadout, type Move, type WeaponId } from './armory.ts';

export const TILE = 16;
export const STEP = 1 / 60;
export const PLAY_RATE = 1.22;

export const T = {
	EMPTY: 0,
	SOLID: 1,
	/** Stand on it from above, jump up through it, drop with down and jump. */
	ONEWAY: 2,
	SPIKE: 3,
	LAVA: 4,
	/** Gives way a moment after it is stood on, and returns later. */
	CRUMBLE: 5,
	/** Cracked masonry that a sword stroke opens. Secrets hide behind it. */
	BREAK: 6,
	/** Reactor plate: only a charged blaster bolt breaks it. */
	PLATE: 7,
	/** Spore pod: a solid top that throws the knight upward. */
	POD: 8,
	/** Cyan spring pad. Touch it or strike it to rebound. */
	BULB: 9,
	/** Exhaust column: steady upward wind. */
	DRAFT: 10,
	/** Low gravity air. */
	LOWG: 11,
	/** Eclipse blocks. Every dash swaps which set is solid. */
	SUN: 12,
	MOON: 13,
	/** Hollow masonry, signalled by loose mortar. */
	FALSE: 14,
	/** Conveyors: solid ground that carries whatever stands on it. */
	BELT_R: 15,
	BELT_L: 16,
	/** Sideways solar wind. */
	WIND_R: 17,
	WIND_L: 18,
	/** A bulkhead. Relays open it. */
	GATE: 19
} as const;
export type TileCode = (typeof T)[keyof typeof T];

export type Terrain = {
	w: number;
	h: number;
	tiles: Uint8Array;
	/** 1 where a breakable has been opened or a crumble block has fallen. */
	gone: Uint8Array;
	/** 0: sun blocks are solid. 1: moon blocks are solid. */
	phase: 0 | 1;
	/** Eclipse tiles that turned solid inside the knight. They stay open until the knight leaves them. */
	ghost: Set<number>;
	/** Whether this ground has eclipse blocks at all, so dashes only turn it when it matters. */
	eclipse: boolean;
	/** Moving lifts. The world advances them before the knight moves. */
	rides: Ride[];
};

export type Rect = { x: number; y: number; w: number; h: number };
/** A lift that can be jumped through from below. `was` is its height one step ago. */
export type Ride = Rect & { was: number };
export type Body = Rect & { vx: number; vy: number };

export const RUN = 100;
const ACCEL = 1400;
const DECEL = 1800;
const AIR_ACCEL = 1100;
const AIR_DECEL = 700;
export const GRAVITY = 1050;
const HOLD = 0.5;
const MAX_FALL = 330;
export const JUMP_V = 240;
const JUMP_CUT = 0.45;
const AIR_JUMP_V = 215;
export const COYOTE = 0.1;
export const BUFFER = 0.12;
export const DASH_V = 270;
export const DASH_TIME = 10 * STEP;
export const dashRemaining = (seconds: number, dt: number) => seconds <= dt + Number.EPSILON ? 0 : seconds - dt;
const DASH_COOL = 0.32;
const WALL_SLIDE = 75;
const WALL_JUMP_X = 150;
const WALL_LOCK = 0.15;
const WALL_REACH = 3;
const WALL_COYOTE = 0.09;
export const POGO_V = 270;
export const POD_V = 400;
const DRAFT_ACC = 1800;
const DRAFT_MAX = 210;
export const LOW_G = 0.42;
const CORNER = 5;
const BELT = 58;
const WIND_PULL = 62;
const GLIDE_FALL = 62;
const RIDE_DROP = 0.16;

export const KNIGHT_W = 10;
export const KNIGHT_H = 22;

const COMBO_WINDOW = 0.38;
export const CHARGE_TIME = 0.6;
const RECHARGE = 0.9;

export type Action = 'jump' | 'attack' | 'dash' | 'fire';
export type Input = {
	/** Re-presses between ticks when there was no sampled release. */
	pressed?: ReadonlySet<Action>;
	/** A fresh horizontal input, consumed on the first steerable tick. */
	turn?: boolean;
	/** A tapped direction can aim a buffered attack without adding movement. */
	attackFacing?: -1 | 1;
	x: -1 | 0 | 1;
	y: -1 | 0 | 1;
	jump: boolean;
	attack: boolean;
	/** Physical hold, separate from the buffered strike that starts a swing. */
	meleeHeld?: boolean;
	dash: boolean;
	fire: boolean;
};
export const NO_INPUT: Input = { x: 0, y: 0, jump: false, attack: false, dash: false, fire: false };

/** What the knight carries. Rebuilt from the save whenever a mission starts. */
export type Mastery = { edge: number; aegis: number; flux: number };
export type Gear = {
	mastery?: Mastery;
	stars?: import("./stars.ts").Stars;
	/** The weapon in hand and the sword's runes. Without one the knight carries the plain sword. */
	loadout?: Loadout;
	plunge: boolean;
	grip: boolean;
	arc: boolean;
	thrust: boolean;
	/** Blaster cells. */
	cells: number;
	hearts: number;
	/** Sword damage per stroke. */
	blade: number;
	/** Air dashes between landings. */
	dashes: number;
	/** Extra sword reach in pixels. */
	reach: number;
	/** Holding jump slows a fall. */
	glide: boolean;
	/** Blaster recharge speed. */
	rapid: number;
};

export type AttackKind = 'slash' | 'up' | 'air' | 'plunge';
export type Attack = {
	kind: AttackKind;
	/** The weapon that began the stroke. Absent means the sword. */
	weapon?: WeaponId;
	t: number;
	combo: 0 | 1 | 2;
	heavy?: boolean;
	refunded?: boolean;
	/** Whether the storm rune has already arced from this stroke. */
	arced?: boolean;
	hits: number[];
};
const plunge: Move = { start: 0.02, end: 0.32, duration: 0.32, gap: 0.16, reach: 14, top: 16, height: 20, back: 4, pace: 1, heft: 0 };
/** The timing and shape of the stroke in progress, before the knight's extra reach. */
export function stroke(a: Attack): Move {
	if (a.kind === 'plunge') return plunge;
	const set = MOVES[a.weapon ?? 'sword'];
	if (a.heavy) return a.kind === 'up'
		? { ...set.heavy, reach: set.up.reach + 12, back: set.up.back + 5 }
		: set.heavy;
	if (a.kind === 'up') return set.up;
	return a.combo === 2 ? set.finisher : a.combo === 1 ? set.follow : set.cut;
}

export type Hazard = 'spike' | 'lava' | 'pit';

export type Knight = Body & {
	gear: Gear;
	face: 1 | -1;
	ground: boolean;
	/** Tile index under the knight's feet, or -1. */
	groundTile: number;
	/** Index of the lift under the knight's feet, or -1. */
	ride: number;
	rideDrop: number;
	/** Carrying cargo leaves no hand for the sword. */
	laden: boolean;
	coyote: number;
	buffer: number;
	/** Rising from a jump, so releasing the button cuts it short. */
	rising: boolean;
	airJumps: number;
	airDashes: number;
	dash: number;
	dashDir: 1 | -1;
	dashCool: number;
	wall: -1 | 0 | 1;
	wallSide: -1 | 1;
	wallCoyote: number;
	wallLock: number;
	attack: Attack | null;
	meleeCharge: number;
	attackCool: number;
	combo: 0 | 1 | 2;
	comboT: number;
	queued: boolean;
	cells: number;
	recharge: number;
	charge: number;
	/** Ignore the same pad until we move off it. A fresh swing can always retrigger it. */
	lastBulb: number;
	/** Cues for this step only. */
	jumped: 'ground' | 'wall' | 'air' | null;
	landed: boolean;
	dashed: boolean;
	struck: AttackKind | null;
	fired: 'shot' | 'charged' | null;
	bounced: 'pogo' | 'pod' | null;
	hazard: Hazard | null;
	prev: Input;
};

export function newKnight(x: number, y: number, gear: Gear): Knight {
	return {
		x,
		y,
		w: KNIGHT_W,
		h: KNIGHT_H,
		vx: 0,
		vy: 0,
		gear,
		face: 1,
		ground: false,
		groundTile: -1,
		ride: -1,
		rideDrop: 0,
		laden: false,
		coyote: 0,
		buffer: 0,
		rising: false,
		airJumps: 0,
		airDashes: gear.dashes,
		dash: 0,
		dashDir: 1,
		dashCool: 0,
		wall: 0,
		wallSide: 1,
		wallCoyote: 0,
		wallLock: 0,
		attack: null,
		meleeCharge: 0,
		attackCool: 0,
		combo: 0,
		comboT: 0,
		queued: false,
		cells: gear.cells,
		recharge: 0,
		charge: 0,
		jumped: null,
		landed: false,
		dashed: false,
		struck: null,
		fired: null,
		lastBulb: -1,
		bounced: null,
		hazard: null,
		prev: NO_INPUT
	};
}

export const tileAt = (t: Terrain, tx: number, ty: number): number => {
	if (tx < 0 || tx >= t.w) return T.SOLID;
	if (ty < 0 || ty >= t.h) return T.EMPTY;
	return t.tiles[ty * t.w + tx];
};

/** Whether the tile stops a body from every side. */
export function blocks(t: Terrain, tx: number, ty: number): boolean {
	if (tx < 0 || tx >= t.w) return true;
	if (ty < 0) return true;
	if (ty >= t.h) return false;
	const i = ty * t.w + tx;
	switch (t.tiles[i]) {
		case T.SOLID:
		case T.POD:
		case T.BELT_R:
		case T.BELT_L:
			return true;
		case T.CRUMBLE:
		case T.BREAK:
		case T.PLATE:
		case T.GATE:
			return t.gone[i] === 0;
		case T.SUN:
			return t.phase === 0 && !t.ghost.has(i);
		case T.MOON:
			return t.phase === 1 && !t.ghost.has(i);
		default:
			return false;
	}
}

const span = (a: number, len: number): [number, number] => [Math.floor(a / TILE), Math.floor((a + len - 1e-6) / TILE)];

export function overlaps(a: Rect, b: Rect): boolean {
	return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Whether any blocking tile sits inside `r`. */
export function boxBlocked(t: Terrain, r: Rect): boolean {
	const [x0, x1] = span(r.x, r.w);
	const [y0, y1] = span(r.y, r.h);
	for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (blocks(t, tx, ty)) return true;
	return false;
}

/** Moves along x and stops flush against a wall. Returns whether it hit one. */
export function moveX(t: Terrain, b: Body, dx: number): boolean {
	if (dx === 0) return false;
	b.x += dx;
	const [y0, y1] = span(b.y, b.h);
	if (dx > 0) {
		const tx = Math.floor((b.x + b.w - 1e-6) / TILE);
		for (let ty = y0; ty <= y1; ty++) {
			if (blocks(t, tx, ty)) {
				b.x = tx * TILE - b.w;
				return true;
			}
		}
	} else {
		const tx = Math.floor(b.x / TILE);
		for (let ty = y0; ty <= y1; ty++) {
			if (blocks(t, tx, ty)) {
				b.x = (tx + 1) * TILE;
				return true;
			}
		}
	}
	return false;
}

/** Moves along y. Falling bodies land on one-way ledges they started above, unless dropping. */
export function moveY(t: Terrain, b: Body, dy: number, drop = false): 'land' | 'bonk' | null {
	if (dy === 0) return null;
	const before = b.y + b.h;
	b.y += dy;
	const [x0, x1] = span(b.x, b.w);
	if (dy > 0) {
		const ty = Math.floor((b.y + b.h - 1e-6) / TILE);
		for (let tx = x0; tx <= x1; tx++) {
			const ledge = !drop && tileAt(t, tx, ty) === T.ONEWAY && before <= ty * TILE + 0.01;
			if (blocks(t, tx, ty) || ledge) {
				b.y = ty * TILE - b.h;
				return 'land';
			}
		}
	} else {
		const ty = Math.floor(b.y / TILE);
		for (let tx = x0; tx <= x1; tx++) {
			if (blocks(t, tx, ty)) {
				b.y = (ty + 1) * TILE;
				return 'bonk';
			}
		}
	}
	return null;
}

/** The tile index the body stands on, or -1 when nothing is under its feet. */
export function support(t: Terrain, b: Rect): number {
	const feet = b.y + b.h;
	if (Math.abs(feet / TILE - Math.round(feet / TILE)) > 0.01) return -1;
	const ty = Math.round(feet / TILE);
	const [x0, x1] = span(b.x, b.w);
	let found = -1;
	for (let tx = x0; tx <= x1; tx++) {
		if (blocks(t, tx, ty) || tileAt(t, tx, ty) === T.ONEWAY) {
			const i = ty * t.w + tx;
			// Prefer the tile under the middle of the feet, so crumble blocks know who stands on them.
			if (found < 0 || tx === Math.floor((b.x + b.w / 2) / TILE)) found = i;
		}
	}
	return ty >= t.h ? -1 : found;
}

/** The kinds of air the body's middle is in. */
function zone(t: Terrain, b: Rect): number {
	return tileAt(t, Math.floor((b.x + b.w / 2) / TILE), Math.floor((b.y + b.h / 2) / TILE));
}

function touchesWall(t: Terrain, b: Rect, side: -1 | 1): boolean {
	const x = side > 0 ? b.x + b.w : b.x - WALL_REACH;
	return boxBlocked(t, { x, y: b.y + 2, w: WALL_REACH, h: b.h - 6 });
}

function approach(v: number, target: number, rate: number): number {
	return v < target ? Math.min(target, v + rate) : Math.max(target, v - rate);
}

/** The eclipse turns. Tiles that would close around the knight stay open until it steps out. */
export function flipPhase(t: Terrain, k: Rect): void {
	t.phase = t.phase === 0 ? 1 : 0;
	const closing = t.phase === 0 ? T.SUN : T.MOON;
	const [x0, x1] = span(k.x, k.w);
	const [y0, y1] = span(k.y, k.h);
	for (let ty = y0; ty <= y1; ty++) {
		for (let tx = x0; tx <= x1; tx++) {
			if (tx >= 0 && tx < t.w && ty >= 0 && ty < t.h && t.tiles[ty * t.w + tx] === closing) t.ghost.add(ty * t.w + tx);
		}
	}
}

function releaseGhosts(t: Terrain, k: Rect): void {
	if (t.ghost.size === 0) return;
	for (const i of t.ghost) {
		const tx = i % t.w;
		const ty = (i - tx) / t.w;
		if (!overlaps(k, { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE })) t.ghost.delete(i);
	}
}

/** The weapon's reach this step, or null outside its active frames. */
export function attackBox(k: Knight): Rect | null {
	const a = k.attack;
	if (!a) return null;
	const move = stroke(a);
	if (a.t < move.start || a.t > move.end) return null;
	if (a.kind === 'plunge') return { x: k.x - move.back, y: k.y + move.top, w: k.w + move.back * 2, h: move.height };
	const reach = move.reach + k.gear.reach;
	if (a.kind === 'up') return { x: k.x - move.back, y: k.y + 5 - reach, w: k.w + move.back * 2, h: reach - 1 };
	// The box starts 3 pixels inside the leading edge, or behind the body when the stroke sweeps back.
	const w = reach + move.back + 7;
	return { x: k.face > 0 ? k.x + k.w - 10 - move.back : k.x + 3 - reach, y: k.y + move.top, w, h: move.height };
}

/** Sends the knight back up off something the plunge struck. */
export function bounce(k: Knight): void {
	k.vy = -POGO_V;
	k.rising = false;
	k.attack = null;
	k.airDashes = k.gear.dashes;
	k.airJumps = k.gear.thrust ? 1 : 0;
	k.bounced = 'pogo';
}

function hazardIn(t: Terrain, k: Knight): Hazard | null {
	if (k.y > t.h * TILE + 24) return 'pit';
	const [x0, x1] = span(k.x, k.w);
	const [y0, y1] = span(k.y, k.h);
	for (let ty = y0; ty <= y1; ty++) {
		for (let tx = x0; tx <= x1; tx++) {
			const code = tileAt(t, tx, ty);
			if (code === T.SPIKE && overlaps(k, { x: tx * TILE + 2, y: ty * TILE + 7, w: TILE - 4, h: TILE - 7 })) return 'spike';
			if (code === T.LAVA && overlaps(k, { x: tx * TILE, y: ty * TILE + 5, w: TILE, h: TILE - 5 })) return 'lava';
		}
	}
	return null;
}

/** Cyan pads respond to the knight or a swing. Only a plunge can rebound off spikes. */
function springTiles(t: Terrain, k: Knight): void {
	if (k.lastBulb >= 0) {
		const x = k.lastBulb % t.w * TILE;
		if (k.x + k.w <= x || k.x >= x + TILE || k.y >= (Math.floor(k.lastBulb / t.w) + 1) * TILE) k.lastBulb = -1;
	}
	const strike = attackBox(k);
	const plunge = k.attack?.kind === 'plunge' && k.vy >= -40;
	function hit(box: Rect, swinging: boolean) {
		const [x0, x1] = span(box.x, box.w);
		const [y0, y1] = span(box.y, box.h);
		for (let ty = y0; ty <= y1; ty++) {
			for (let tx = x0; tx <= x1; tx++) {
				const code = tileAt(t, tx, ty);
				if (swinging && plunge && code === T.SPIKE) return true;
				if (code !== T.BULB) continue;
				// The glowing cap starts six pixels below the tile edge.
				if (!(swinging && plunge) && !overlaps(box, { x: tx * TILE + 1, y: ty * TILE + 6, w: TILE - 2, h: TILE - 6 })) continue;
				const index = ty * t.w + tx;
				if (!swinging && k.lastBulb === index) continue;
				k.lastBulb = index;
				return true;
			}
		}
		return false;
	}
	if (!(strike && hit(strike, true)) && !hit(k, false)) return;
	if (k.dash > 0) {
		// In low tunnels the dash must carry through when there is no room to rise.
		if (boxBlocked(t, { ...k, y: k.y - TILE })) return;
		k.dash = 0;
		k.vx = k.dashDir * RUN;
	}
	k.ground = false;
	k.coyote = 0;
	k.ride = -1;
	bounce(k);
}

/** One fixed step of movement, jumping, dashing, sword timing and the blaster's cells. */
export function stepKnight(t: Terrain, k: Knight, input: Input, dt: number): void {
	const prev = k.prev;
	const pressed = (key: Action) => input[key] && (!prev[key] || input.pressed?.has(key));
	const pJump = pressed('jump');
	const pAttack = pressed('attack') && !k.laden;
	const pDash = pressed('dash');
	const pFire = pressed('fire') && !k.laden;
	k.jumped = null;
	k.landed = false;
	k.dashed = false;
	k.struck = null;
	k.fired = null;
	k.bounced = null;
	k.hazard = null;

	k.dashCool = Math.max(0, k.dashCool - dt);
	k.coyote = Math.max(0, k.coyote - dt);
	k.buffer = Math.max(0, k.buffer - dt);
	k.wallCoyote = Math.max(0, k.wallCoyote - dt);
	k.wallLock = Math.max(0, k.wallLock - dt);
	k.attackCool = Math.max(0, k.attackCool - dt);
	k.comboT = Math.max(0, k.comboT - dt);
	k.rideDrop = Math.max(0, k.rideDrop - dt);
	if (pJump) k.buffer = BUFFER;
	const air = zone(t, k);
	const gravityScale = air === T.LOWG ? LOW_G : 1;

	// Dash: a short burst that ignores gravity and carries i-frames (granted by the world).
	if (pDash && k.dash <= 0 && k.dashCool <= 0 && (k.ground || k.coyote > 0 || k.airDashes > 0)) {
		if (!k.ground && k.coyote <= 0) k.airDashes--;
		k.dash = DASH_TIME;
		k.dashDir = input.x !== 0 ? input.x : k.face;
		k.face = k.dashDir;
		k.dashCool = (k.gear.mastery?.aegis ?? 0) >= 2 ? 0.25 : DASH_COOL;
		k.vy = 0;
		k.rising = false;
		k.attack = null;
		k.charge = 0;
		k.meleeCharge = 0;
		k.dashed = true;
		if (t.eclipse) flipPhase(t, k);
	}

	const drop = k.ground && input.y > 0 && pJump && (k.ride >= 0 || t.tiles[k.groundTile] === T.ONEWAY);
	if (drop && k.ride >= 0) k.rideDrop = RIDE_DROP;
	if (k.dash > 0) {
		k.dash = dashRemaining(k.dash, dt);
		k.vx = k.dashDir * DASH_V;
		k.vy = 0;
		if (moveX(t, k, k.vx * dt)) k.dash = 0;
		if (k.dash <= 0) k.vx = k.dashDir * RUN;
	} else {
		// Run.
		let target = input.x * RUN;
		if (k.wallLock > 0) target = -k.wallSide * RUN;
		if (k.attack && k.ground && k.attack.kind === 'slash') target *= stroke(k.attack).pace;
		const rate = k.ground ? (target !== 0 ? ACCEL : DECEL) : target !== 0 ? AIR_ACCEL : AIR_DECEL;
		if (input.turn && k.wallLock <= 0 && target * k.vx < 0) {
			k.vx = k.ground ? 0 : Math.sign(k.vx) * Math.min(Math.abs(k.vx), RUN / 2);
		}
		k.vx = approach(k.vx, target, rate * dt);
		if (input.x !== 0 && !k.attack && k.wallLock <= 0) k.face = input.x;

		// Jump: ground and coyote first, then the wall, then the thruster's air jump.
		if (drop) {
			k.buffer = 0;
			k.ground = false;
			k.y += 1;
		} else if (k.buffer > 0) {
			if (k.ground || k.coyote > 0) {
				k.vy = -JUMP_V;
				k.rising = true;
				k.ground = false;
				k.coyote = 0;
				k.buffer = 0;
				k.jumped = 'ground';
			} else if (k.gear.grip && (k.wall !== 0 || k.wallCoyote > 0)) {
				const side = k.wall !== 0 ? k.wall : k.wallSide;
				k.wallSide = side;
				k.vx = -side * WALL_JUMP_X;
				k.vy = -JUMP_V * 0.92;
				k.face = side > 0 ? -1 : 1;
				k.wallLock = WALL_LOCK;
				k.rising = true;
				k.buffer = 0;
				k.wallCoyote = 0;
				k.jumped = 'wall';
			} else if (pJump && k.gear.thrust && k.airJumps > 0) {
				k.airJumps--;
				k.vy = -AIR_JUMP_V;
				k.rising = true;
				k.buffer = 0;
				k.jumped = 'air';
			}
		}

		// Fall.
		if (air === T.DRAFT) {
			k.vy = Math.max(-DRAFT_MAX, k.vy - DRAFT_ACC * dt);
			k.rising = false;
		} else {
			let g = GRAVITY * gravityScale;
			if (k.rising && k.vy < 0) {
				if (input.jump) g *= HOLD;
				else {
					k.vy *= JUMP_CUT;
					k.rising = false;
				}
			}
			if (k.vy >= 0) k.rising = false;
			k.vy = Math.min(k.vy + g * dt, MAX_FALL * (gravityScale < 1 ? 0.6 : 1));
			if (k.gear.glide && input.jump && k.vy > GLIDE_FALL) k.vy = Math.max(GLIDE_FALL, k.vy - GRAVITY * 2.2 * dt);
		}
		const sliding = k.gear.grip && k.wall !== 0 && input.x === k.wall && k.vy > 0;
		if (sliding) k.vy = Math.min(k.vy, WALL_SLIDE);

		let push = 0;
		if (air === T.WIND_R) push = WIND_PULL;
		else if (air === T.WIND_L) push = -WIND_PULL;
		if (k.ground && k.groundTile >= 0) {
			if (t.tiles[k.groundTile] === T.BELT_R) push += BELT;
			else if (t.tiles[k.groundTile] === T.BELT_L) push -= BELT;
		}
		moveX(t, k, (k.vx + push) * dt);
		const dy = k.vy * dt;
		if (dy < 0 && boxBlocked(t, { x: k.x, y: k.y + dy, w: k.w, h: k.h })) {
			// Corner correction: a head that clips a ledge by a few pixels slides past it.
			for (let n = 1; n <= CORNER; n++) {
				const free = [n, -n].find((s) => !boxBlocked(t, { x: k.x + s, y: k.y + dy, w: k.w, h: k.h }));
				if (free !== undefined) {
					k.x += free;
					break;
				}
			}
		}
		const before = k.y + k.h;
		const hit = moveY(t, k, dy, drop);
		if (hit === 'bonk') {
			k.vy = 0;
			k.rising = false;
		}
		if (dy > 0 && k.rideDrop <= 0) {
			for (const r of t.rides) {
				if (k.x + k.w <= r.x || k.x >= r.x + r.w || before > Math.max(r.was, r.y) + 1 || k.y + k.h < r.y) continue;
				k.y = r.y - k.h;
			}
		}
	}

	// Ground and walls.
	const wasGround = k.ground;
	k.groundTile = support(t, k);
	k.ride = -1;
	if (k.vy >= 0 && k.rideDrop <= 0 && k.dash <= 0) {
		k.ride = t.rides.findIndex((r) => k.x + k.w > r.x && k.x < r.x + r.w && Math.abs(k.y + k.h - r.y) < 0.6);
	}
	k.ground = (k.groundTile >= 0 || k.ride >= 0) && k.vy >= 0;
	if (k.ground) {
		if (k.vy > 0) k.vy = 0;
		k.airJumps = k.gear.thrust ? 1 : 0;
		k.airDashes = k.gear.dashes;
		k.coyote = COYOTE;
		k.rising = false;
		if (!wasGround) k.landed = true;
		if (k.groundTile >= 0 && t.tiles[k.groundTile] === T.POD && k.dash <= 0) {
			k.vy = -POD_V;
			k.ground = false;
			k.coyote = 0;
			k.bounced = 'pod';
		}
	} else if (wasGround && !k.jumped && k.vy >= 0) {
		k.coyote = COYOTE;
	} else if (k.jumped) {
		k.coyote = 0;
	}
	k.wall = 0;
	if (!k.ground) {
		if (touchesWall(t, k, 1)) k.wall = 1;
		else if (touchesWall(t, k, -1)) k.wall = -1;
		if (k.wall !== 0) {
			k.wallSide = k.wall;
			k.wallCoyote = WALL_COYOTE;
			if (k.gear.grip && input.x === k.wall) {
				k.airDashes = k.gear.dashes;
				k.airJumps = k.gear.thrust ? 1 : 0;
			}
		}
	}
	releaseGhosts(t, k);

	// Sword. A press during a stroke queues the next one.
	if (k.attack) {
		k.attack.t += dt;
		if (k.attack.kind === 'plunge' && k.ground) k.attack = null;
		else if (k.attack.t >= stroke(k.attack).duration) k.attack = null;
	}
	if (pAttack && k.attack && k.attack.t > Math.min(0.06, stroke(k.attack).gap / 2)) k.queued = true;
	const weapon = wielded(k.gear);
	const held = input.meleeHeld ?? input.attack;
	const required = MOVES[weapon].charge;
	const heavy = !held && !k.laden && k.meleeCharge >= required;
	if (!held || k.laden) k.meleeCharge = 0;
	else if (k.meleeCharge > 0) k.meleeCharge = Math.min(required, k.meleeCharge + dt);
	const wants = heavy || pAttack || (k.queued && !k.attack);
	if (wants && k.dash <= 0 && (!k.attack || k.attack.t >= stroke(k.attack).gap) && k.attackCool <= 0) {
		k.queued = false;
		let kind: AttackKind = 'slash';
		if (!heavy && !k.ground && input.y > 0 && k.gear.plunge) kind = 'plunge';
		else if (input.y < 0) kind = 'up';
		else if (!k.ground) kind = 'air';
		const chain = kind === 'slash' && k.comboT > 0;
		const combo = heavy ? 2 : chain ? ([1, 2, 0] as const)[k.combo] : 0;
		if (input.attackFacing && k.wallLock <= 0) k.face = input.attackFacing;
		k.attack = { kind, weapon, t: 0, combo, heavy, hits: [] };
		k.meleeCharge = held && kind !== 'plunge' ? dt : 0;
		if (heavy) k.comboT = 0;
		else if (kind === 'slash') {
			k.combo = combo;
			k.comboT = COMBO_WINDOW + stroke(k.attack).duration;
		}
		k.attackCool = combo === 2 ? 0.12 : 0.02;
		k.struck = kind;
		if (kind === 'plunge') k.vy = Math.max(k.vy, 60);
	}
	springTiles(t, k);

	// Blaster cells. A press fires; with the arc cell, holding charges a heavier bolt for release.
	if (pFire && k.dash <= 0) {
		if (k.cells >= 1) {
			k.cells--;
			if (!k.attack && input.attackFacing && k.wallLock <= 0) k.face = input.attackFacing;
			k.fired = 'shot';
		}
		k.charge = 0;
	} else if (input.fire && k.gear.arc && k.dash <= 0 && !k.laden) {
		k.charge += dt;
	} else if (!input.fire && prev.fire) {
		if (k.gear.arc && k.charge >= CHARGE_TIME && k.cells >= 1) {
			k.cells--;
			k.fired = 'charged';
		}
		k.charge = 0;
	}
	if (k.fired) k.recharge = GUNS[k.gear.loadout?.arsenal?.gun ?? 'bolter'].delay + RECHARGE;
	if (k.cells < k.gear.cells && !input.fire) {
		k.recharge -= dt * k.gear.rapid;
		if (k.recharge <= 0) {
			k.cells++;
			k.recharge = RECHARGE;
		}
	}

	k.hazard = hazardIn(t, k);
	k.prev = input;
}
