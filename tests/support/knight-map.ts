/** How far each spot in a mission is from a goal, for a knight with a given kit. Feeds the pilot. */
import type { Level } from '../../src/lib/knight/atlas.ts';
import { T, TILE, type Gear } from '../../src/lib/knight/physics.ts';
import type { World } from '../../src/lib/knight/world.ts';

const STAND: ReadonlySet<number> = new Set([T.SOLID, T.ONEWAY, T.CRUMBLE, T.BREAK, T.PLATE, T.POD, T.SUN, T.MOON, T.BELT_L, T.BELT_R, T.GATE]);
const WALL: ReadonlySet<number> = new Set([T.SOLID, T.POD, T.BELT_L, T.BELT_R, T.LAVA, T.SPIKE, T.CRUMBLE]);
const FAR = 1e9;

/** A node is a tile for the feet and the lift still left in the jump: 2 units climb one tile. */
export class KnightMap {
	readonly lifts: number;
	private readonly level: Level;
	private readonly gear: Gear;
	private readonly w: number;
	private readonly h: number;
	private key = '';
	private head = new Int32Array(0);
	private from = new Int32Array(0);
	private cost = new Uint8Array(0);
	private fields = new Map<number, Int32Array>();
	private readonly lift = new Set<number>();

	constructor(level: Level, gear: Gear) {
		this.level = level;
		this.gear = gear;
		this.w = level.w;
		this.h = level.h;
		this.lifts = gear.thrust ? 16 : 11;
		for (const { from, to } of level.tracks) {
			const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) / TILE;
			for (let i = 0; i <= n; i++) {
				const tx = Math.floor((from.x + ((to.x - from.x) * i) / n) / TILE);
				const ty = Math.round((from.y + ((to.y - from.y) * i) / n) / TILE) - 2;
				for (const d of [-1, 0, 1]) this.lift.add(ty * this.w + tx + d);
			}
		}
	}

	private build(gone: Uint8Array) {
		const { w, h, level, gear } = this;
		const B = this.lifts + 1;
		const tile = (x: number, y: number) => (x < 0 || x >= w ? T.SOLID : y >= h ? T.EMPTY : y < 0 ? T.SOLID : level.tiles[y * w + x]);
		const toll = (x: number, y: number): number => {
			const c = tile(x, y);
			if (WALL.has(c)) return FAR;
			const open = y >= 0 && y < h && x >= 0 && x < w && gone[y * w + x] === 1;
			if (c === T.GATE) return open ? 0 : FAR;
			if (c === T.BREAK) return open ? 0 : 8;
			if (c === T.PLATE) return open ? 0 : gear.arc ? 24 : FAR;
			return c === T.SUN || c === T.MOON ? 3 : 0;
		};
		const room = (x: number, y: number) => (y < 1 || y >= h ? FAR : toll(x, y) + toll(x, y - 1));
		const edges: number[] = [];
		const node = (x: number, y: number, b: number) => (y * w + x) * B + b;
		const refill = gear.thrust ? 5 : 0;
		const link = (a: number, b: number, c: number) => edges.push(a, b, c);
		for (let y = 1; y < h; y++) {
			for (let x = 0; x < w; x++) {
				if (room(x, y) >= FAR) continue;
				const under = tile(x, y + 1);
				const here = tile(x, y);
				const torso = tile(x, y - 1);
				let stand = -1;
				if (under === T.POD) stand = 10 + refill;
				else if (STAND.has(under) && !((under === T.GATE || under === T.BREAK || under === T.PLATE) && gone[(y + 1) * w + x])) stand = 7 + refill;
				if (this.lift.has(y * w + x)) stand = Math.max(stand, 7 + refill);
				if (gear.plunge && (under === T.SPIKE || under === T.BULB || here === T.BULB)) stand = Math.max(stand, 5 + refill);
				if (gear.grip && stand < 0 && (tile(x - 1, y) === T.SOLID || tile(x + 1, y) === T.SOLID)) stand = 4 + refill;
				const draft = here === T.DRAFT || torso === T.DRAFT;
				const light = here === T.LOWG || torso === T.LOWG;
				const top = this.lifts;
				for (let b = 0; b <= top; b++) {
					const at = node(x, y, b);
					if (b < stand) link(at, node(x, y, Math.min(stand, top)), 0);
					const rise = draft ? 0 : light ? 1 : 2;
					const drift = draft || light ? 0 : 1;
					if (b >= rise) {
						const up = room(x, y - 1);
						if (up < FAR) {
							link(at, node(x, y - 1, b - rise), 2 + up);
							for (const d of [-1, 1]) {
								const side = room(x + d, y - 1);
								if (x + d >= 0 && x + d < w && side < FAR) link(at, node(x + d, y - 1, b - rise), 3 + up + side);
							}
						}
					}
					for (const d of [-1, 1]) {
						if (x + d < 0 || x + d >= w) continue;
						const side = room(x + d, y);
						if (side >= FAR) continue;
						if (b >= drift) link(at, node(x + d, y, b - drift), 2 + side);
						const down = room(x + d, y + 1);
						if (y + 1 < h && down < FAR && tile(x + d, y + 1) !== T.ONEWAY) link(at, node(x + d, y + 1, b), 3 + side + down);
					}
					if (y + 1 < h && room(x, y + 1) < FAR) link(at, node(x, y + 1, b), under === T.ONEWAY ? 4 : 2 + room(x, y + 1));
				}
			}
		}
		level.warps.forEach((p, i) => {
			const q = level.warps[i ^ 1];
			if (!q) return;
			const a = [Math.floor(p.x / TILE), Math.round(p.y / TILE) - 1];
			const z = [Math.floor(q.x / TILE), Math.round(q.y / TILE) - 1];
			for (let b = 0; b <= this.lifts; b++) link(node(a[0], a[1], b), node(z[0], z[1], b), 2);
		});
		const size = w * h * B;
		const head = new Int32Array(size + 1);
		for (let i = 0; i < edges.length; i += 3) head[edges[i + 1] + 1]++;
		for (let i = 0; i < size; i++) head[i + 1] += head[i];
		const fill = head.slice();
		this.from = new Int32Array(edges.length / 3);
		this.cost = new Uint8Array(edges.length / 3);
		for (let i = 0; i < edges.length; i += 3) {
			const at = fill[edges[i + 1]]++;
			this.from[at] = edges[i];
			this.cost[at] = edges[i + 2];
		}
		this.head = head;
	}

	private field(tx: number, ty: number): Int32Array {
		const id = ty * this.w + tx;
		const known = this.fields.get(id);
		if (known) return known;
		const B = this.lifts + 1;
		const dist = new Int32Array(this.w * this.h * B).fill(FAR);
		const buckets: number[][] = [[]];
		for (let b = 0; b < B; b++) {
			dist[id * B + b] = 0;
			buckets[0].push(id * B + b);
		}
		for (let d = 0; d < buckets.length; d++) {
			const now = buckets[d];
			if (!now) continue;
			for (let i = 0; i < now.length; i++) {
				const n = now[i];
				if (dist[n] !== d) continue;
				for (let e = this.head[n]; e < this.head[n + 1]; e++) {
					const m = this.from[e];
					const next = d + this.cost[e];
					if (next >= dist[m]) continue;
					dist[m] = next;
					(buckets[next] ??= []).push(m);
				}
			}
		}
		this.fields.set(id, dist);
		return dist;
	}

	/** Reads the doors and walls as they stand now. Cheap when nothing has changed. */
	tune(w: World) {
		let key = '';
		for (let i = 0; i < w.terrain.gone.length; i++) {
			const c = w.terrain.tiles[i];
			if (w.terrain.gone[i] && (c === T.GATE || c === T.BREAK || c === T.PLATE)) key += `${i},`;
		}
		if (key === this.key && this.head.length) return;
		this.key = key;
		this.fields.clear();
		this.build(w.terrain.gone);
	}

	/** Steps from the knight to a point, about two per tile. Falls back to a straight line plus a fine. */
	reach(w: World, p: { x: number; y: number }): number {
		const k = w.knight;
		const tx = Math.max(0, Math.min(this.w - 1, Math.floor(p.x / TILE)));
		const ty = Math.max(1, Math.min(this.h - 1, Math.floor((p.y - 1) / TILE)));
		const kx = Math.floor((k.x + k.w / 2) / TILE);
		const ky = Math.max(1, Math.min(this.h - 1, Math.floor((k.y + k.h - 0.01) / TILE)));
		let lift = 0;
		if (k.ground || k.coyote > 0) lift = 7 + (k.gear.thrust ? 5 : 0);
		else {
			if (k.vy < 0) lift += (k.vy * k.vy) / (2 * 1050 * (k.rising ? 0.5 : 1)) / (TILE / 2);
			lift += k.airJumps * 5 + (k.airDashes > 0 || k.dash > 0 ? 1.5 : 0);
		}
		const b = Math.min(this.lifts, Math.floor(lift));
		const crow = Math.hypot(p.x - k.x - 5, p.y - k.y - k.h) / TILE;
		const d = this.field(tx, ty)[(ky * this.w + kx) * (this.lifts + 1) + b] ?? FAR;
		return d < FAR ? d + crow * 0.12 : 260 + crow * 2;
	}
}
