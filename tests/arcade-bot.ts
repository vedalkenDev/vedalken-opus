/**
 * A pilot that can see what a player can see: where things are, how fast they move, and every
 * warning on screen. It never reads the dice. The regular pilot steers at 15 Hz. The deliberate pilot
 * chooses a single touch destination every half second and holds fire.
 */

import { HAND_REACH, HAND_WARN, LANE_W, LANE_WARN, chorusLinks, chorusLive, gapOf } from '../src/lib/arcade/bosses.ts';
import { lit, shut, solid, wires } from '../src/lib/arcade/foes.ts';
import { along } from '../src/lib/arcade/formations.ts';
import { coreOpen } from '../src/lib/arcade/goals.ts';
import { choose, createGame, stepGame, takeCourse, type Setup } from '../src/lib/arcade/sim.ts';
import { DRAG_SPEED, type Input } from '../src/lib/arcade/pilot.ts';
import { SHIPS } from '../src/lib/arcade/ships.ts';
import { STRIKE_LIFE, STRIKE_WARN, VENT_W, WALL_H, blocks, drag, reflect, ventState, voidState } from '../src/lib/arcade/terrain.ts';
import { CEILING, FLOOR, STEP, W, clamp, near, toSegment, type Foe, type Game, type Vec } from '../src/lib/arcade/world.ts';

const MOVES: Vec[] = [{ x: 0, y: 0 }, ...Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 4), y: Math.sin((i * Math.PI) / 4) })), { x: 0.45, y: 0 }, { x: -0.45, y: 0 }, { x: 0, y: 0.45 }, { x: 0, y: -0.45 }];
const LOOKS = [0.05, 0.12, 0.2, 0.3, 0.42, 0.56, 0.72, 0.9];

type Seen = Map<number, Vec>;

function foeAt(f: Foe, dt: number, was: Vec | undefined): Vec {
	const m = f.mode;
	if (m.k === 'stream' || m.k === 'dive' || m.k === 'enter') return along(m.path, Math.min(1, (f.t + dt) / m.time));
	if (m.k === 'charge') return f.t + dt < 0.95 ? f : { x: m.lane, y: f.y + 430 * Math.min(dt, f.t + dt - 0.95) };
	if (!was) return f;
	return { x: f.x + (f.x - was.x) * dt, y: f.y + (f.y - was.y) * dt };
}

/** How bad it would be to stand at a point some seconds from now. */
function danger(g: Game, x: number, y: number, dt: number, foes: Vec[]): number {
	let bad = 0;
	const r = 3.2;
	for (const b of g.bolts) {
		const bx = b.x + b.vx * dt;
		const by = b.y + b.vy * dt;
		const d = Math.hypot(bx - x, by - y) - b.r - r;
		if (d < 1.4) bad += 10; else if (d < 7) bad += (7 - d) * 0.12;
		if (b.look === 'bomb' && b.fuse < 0.6) { const e = Math.hypot(bx - x, by - y); if (e < 34) bad += (34 - e) * 0.04; }
	}
	g.foes.forEach((f, i) => {
		if (f.mode.k === 'wait') return;
		const d = Math.hypot(foes[i].x - x, foes[i].y - y) - f.r - r;
		if (d < 2) bad += 10; else if (d < 12) bad += (12 - d) * 0.09;
		if (f.mode.k === 'charge' && Math.abs(x - f.mode.lane) < f.r + r + 3) bad += f.t > 0.4 ? 6 : 1;
	});
	for (const t of g.terrain) {
		if (t.k === 'wreck') { const d = Math.hypot(t.x + t.vx * dt - x, t.y + t.vy * dt - y) - t.r - r; if (d < 1) bad += 10; else if (d < 7) bad += (7 - d) * 0.15; }
		else if (t.k === 'well') { const d = Math.hypot(t.x - x, t.y - y) - 9 - r; if (d < 6) bad += 10; else if (d < 26) bad += (26 - d) * 0.06; }
		else if (t.k === 'pod') { const d = Math.hypot(t.x - x, t.y + t.vy * dt * 0.5 - y) - 7 - r; if (d < 1) bad += 10; else if (d < 10) bad += (10 - d) * 0.1; }
		else if (t.k === 'wall') {
			const wy = t.y + t.vy * dt;
			const off = Math.abs(x - (t.gapX + t.slide * dt)) - t.gap / 2 + r + 2;
			if (Math.abs(y - wy) < WALL_H / 2 + r + 3 && off > 0) bad += 10;
			else if (wy < y + 12 && wy > y - 150 && off > 0) bad += (0.4 + off * 0.03) * (1 + Math.max(0, 90 - (y - wy)) / 22);
		} else if (t.k === 'vent') {
			const s = ventState({ ...t, t: t.t + dt });
			const over = VENT_W / 2 + r + 2 - Math.abs(x - t.x);
			if (over > 0) bad += s.hot > 0 ? 10 : s.warn * 2.2;
		} else if (t.k === 'storm') {
			for (const s of t.strikes) {
				const over = 9.5 + r - Math.abs((s.axis === 'x' ? x : y) - s.at);
				if (over > 0 && s.t + dt < STRIKE_LIFE + 0.05) bad += s.t + dt > STRIKE_WARN - 0.05 ? 10 : 1 + s.t;
			}
		} else if (t.k === 'void') {
			const s = voidState({ ...t, t: t.t + dt });
			for (const z of s.zones) if (x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h) bad += s.gone ? 10 : 1 + s.warn * 3;
		}
	}
	for (const [a, b] of wires(g)) if (toSegment(x, y, a.x, a.y, b.x, b.y) < r + 6 && (g.t + dt) % 3.4 > 1) bad += 8;
	const core = g.goal.core;
	if (core && near(core.x, core.y, x, y, core.r + r + 4)) bad += 10;
	const b = g.boss;
	if (b) {
		for (const p of b.parts) { const d = Math.hypot(p.x - x, p.y - y) - p.r - r; if (p.hp > 0 && d < 12) bad += d < 2 ? 10 : (12 - d) * 0.2; }
		for (const l of b.lanes) if (Math.abs(x - l.x) < LANE_W / 2 + r + 2 && l.t + dt < LANE_WARN + l.hold) bad += l.t + dt > LANE_WARN - 0.08 ? 10 : 1 + Math.max(0, l.t);
		for (const h of b.hands) {
			const a = h.angle + h.spin * Math.max(0, Math.min(dt, h.t + dt - HAND_WARN));
			const d = toSegment(x, y, b.x + Math.cos(a) * 18, b.y + Math.sin(a) * 18, b.x + Math.cos(a) * HAND_REACH, b.y + Math.sin(a) * HAND_REACH);
			if (d < r + 5) bad += h.t + dt > HAND_WARN - 0.08 ? 10 : 2; else if (d < 22) bad += (22 - d) * 0.05;
		}
		if (b.id === 'choir' && chorusLive(b) !== 'off') for (const [p, q] of chorusLinks(b)) if (toSegment(x, y, p.x, p.y, q.x, q.y) < r + 6) bad += chorusLive(b) === 'live' ? 10 : 3;
	}
	for (const a of g.marks) {
		const over = a.shape === 'spot' ? near(x, y, a.x, a.y, a.w / 2 + r) : Math.abs(x - a.x) < a.w / 2 + r && Math.abs(y - a.y) < a.h / 2 + r;
		if (over) bad += 1.5;
	}
	if (x < 16 || x > W - 16) bad += 0.25;
	return bad;
}

/** Flies an imaginary shot up from `x` and says whether it would meet a foe on its way. */
function meets(g: Game, x: number, y: number, f: Foe, v: Vec): boolean {
	const s = { x, y, vx: 0, vy: -330 };
	for (let n = 0; n < 80; n++) {
		const tug = drag(g, s.x, s.y);
		s.vx += tug.x * STEP * 3;
		s.vy += tug.y * STEP * 1.5;
		s.x += s.vx * STEP;
		s.y += s.vy * STEP;
		reflect(g, s);
		if (s.y < 0 || s.x < 0 || s.x > W || blocks(g, s.x, s.y, 1)) return false;
		if (near(s.x, s.y, f.x + v.x * n * STEP, f.y + v.y * n * STEP, f.r)) return true;
	}
	return false;
}

/** The nearest place to fire from that reaches a foe, where glass and gravity turn a straight shot. */
function perch(g: Game, f: Foe, v: Vec, y: number): number | null {
	const flashes = g.terrain.map((t) => ('flash' in t ? t.flash : 0));
	let best: number | null = null;
	for (let x = 12; x <= W - 12; x += 6) if ((best === null || Math.abs(x - g.ship.x) < Math.abs(best - g.ship.x)) && meets(g, x, y, f, v)) best = x;
	g.terrain.forEach((t, i) => { if ('flash' in t) t.flash = flashes[i]; });
	return best;
}

/** Where the pilot would like to be, and how much it cares. */
function wish(g: Game, speeds: Seen): { at: Vec; pull: number } {
	const { goal, wave, ship } = g;
	const low = 262;
	const spec = wave.goal;
	const gate = goal.gates.find((o) => o.result === 'open' && o.y < ship.y);
	if (gate) return { at: { x: gate.x, y: low }, pull: 3 };
	if (spec.k === 'uplink') { const z = goal.zones[goal.done]; if (z) return { at: { x: z.x, y: z.y }, pull: 2.4 }; }
	const wanted = g.pickups.filter((p) => p.needed || near(p.x, p.y, ship.x, ship.y, 60)).sort((a, b) => b.y - a.y)[0];
	if (wanted) return { at: { x: wanted.x, y: clamp(wanted.y + 4, CEILING, FLOOR) }, pull: wanted.needed ? 2.2 : 1 };
	if (spec.k === 'survive' && spec.unarmed) return { at: { x: W / 2, y: 250 }, pull: 0.3 };
	const b = g.boss;
	if (b && b.t > -1) {
		const p = b.parts.filter((o) => o.hp > 0 && o.open).sort((m, n) => Number(n.vital) - Number(m.vital) || Math.abs(m.x - ship.x) - Math.abs(n.x - ship.x))[0] ?? b.parts.find((o) => o.hp > 0);
		if (p && b.id === 'crucible') return { at: { x: p.x, y: low }, pull: 1.4 };
		if (p && b.id === 'escapement') {
			// Its ring has one gap. Shots only pass where the gap faces the ship.
			if (Math.sin(b.angle) > 0.3) return { at: { x: b.x, y: low }, pull: gapOf(b) };
		}
		if (p) return { at: { x: p.x, y: low }, pull: 1.4 };
	}
	if (coreOpen(g) && goal.core) return { at: { x: goal.core.x, y: low }, pull: 1.4 };
	let best: Vec | null = null;
	let least = Infinity;
	const bent = g.terrain.some((t) => t.k === 'mirror' || t.k === 'well' || t.k === 'current');
	const guarding = spec.k === 'defend' || spec.k === 'escort';
	for (const f of g.foes) {
		if (f.mode.k === 'wait' || f.y < -6 || f.y > ship.y - 14 || (!solid(f) && f.kind !== 'phantom')) continue;
		if (f.kind === 'node' && !lit(g, f)) continue;
		const at = speeds.get(f.id) ?? f;
		const v = { x: clamp(f.x - at.x, -160, 160), y: clamp(f.y - at.y, -160, 160) };
		const flight = (ship.y - f.y) / 330;
		const path = f.mode.k === 'stream' || f.mode.k === 'dive' ? f.mode : null;
		const lead = f.kind === 'echo' ? { x: (f.x + ship.x) / 2, y: f.y } : path ? along(path.path, Math.min(1, (f.t + flight) / path.time)) : bent ? { x: perch(g, f, v, ship.y) ?? f.x + 400, y: f.y } : { x: f.x + v.x * flight, y: f.y };
		const cost = Math.abs(lead.x - ship.x) - f.y * 0.12 + (shut(g, f) ? 60 : 0) - (f.quarry || f.kind === 'node' || f.cargo ? 200 : 0) - (guarding && f.kind === 'raider' ? (f.mode.k === 'dive' ? 160 : 60) : 0);
		if (cost < least) { least = cost; best = lead; }
	}
	if (best) return { at: { x: clamp(best.x, 12, W - 12), y: low }, pull: 1.2 };
	return { at: { x: W / 2, y: low }, pull: 0.2 };
}

export const TARGET_TICKS = Math.ceil(.5 / STEP);
export function createBot(deliberate = false) {
	const interval = deliberate ? TARGET_TICKS : 4;
	let seen: Seen = new Map();
	let held: Input = { x: 0, y: 0, fire: false, special: false, to: null };
	let n = 0;
	return (g: Game): Input => {
		if (n++ % interval) return { ...held, special: false };
		const s = g.ship;
		const gap = STEP * interval;
		const speeds: Seen = new Map(g.foes.map((f) => { const was = seen.get(f.id); return [f.id, was ? { x: f.x - (f.x - was.x) / gap, y: f.y - (f.y - was.y) / gap } : { x: f.x, y: f.y }]; }));
		seen = new Map(g.foes.map((f) => [f.id, { x: f.x, y: f.y }]));
		const ahead = LOOKS.map((dt) => g.foes.map((f) => foeAt(f, dt, speeds.get(f.id))));
		const goal = wish(g, speeds);
		if (deliberate) {
			const speed = DRAG_SPEED * SHIPS[s.id].speed * g.mods.speed;
			let to = goal.at;
			let least = Infinity;
			const targets = [goal.at, { x: goal.at.x, y: s.y }, { x: s.x, y: s.y }];
			for (const distance of [16, 36, 68]) for (const m of MOVES.slice(1, 9))
				targets.push({ x: clamp(s.x + m.x * distance, 9, W - 9), y: clamp(s.y + m.y * distance, CEILING, FLOOR) });
			for (const target of targets) {
				const dx = target.x - s.x, dy = target.y - s.y;
				const d = Math.hypot(dx, dy) || 1;
				let cost = d * .005;
				LOOKS.forEach((dt, i) => {
					const fraction = Math.min(1, speed * dt / d);
					cost += danger(g, s.x + dx * fraction, s.y + dy * fraction, dt, ahead[i]) * (dt > .5 ? .15 : 1);
				});
				cost += (Math.abs(target.x - goal.at.x) * .08 + Math.abs(target.y - goal.at.y) * .04) * goal.pull;
				if (cost < least) { least = cost; to = target; }
			}
			held = { x: 0, y: 0, fire: true, special: s.charge >= 1 && (least > 6 || !!g.boss || g.foes.length > 4), to: { ...to } };
			return held;
		}
		const tug = drag(g, s.x, s.y);
		const speed = 122 * SHIPS[s.id].speed * g.mods.speed;
		let best = MOVES[0];
		let least = Infinity;
		let calm = 0;
		for (const m of MOVES) {
			let cost = 0;
			let x = s.x;
			let y = s.y;
			LOOKS.forEach((dt, i) => {
				x = clamp(s.x + (m.x * speed + tug.x * 0.8) * dt, 9, W - 9);
				y = clamp(s.y + (m.y * speed + tug.y * 0.8) * dt, CEILING, FLOOR);
				cost += danger(g, x, y, dt, ahead[i]) * (1.15 - dt * 0.75);
			});
			if (m === MOVES[0]) calm = cost;
			const near = { x: clamp(s.x + (m.x * speed + tug.x) * 0.2, 9, W - 9), y: clamp(s.y + (m.y * speed + tug.y) * 0.2, CEILING, FLOOR) };
			cost += (Math.abs(near.x - goal.at.x) * 0.06 + Math.abs(near.y - goal.at.y) * 0.035) * goal.pull;
			if (cost < least) { least = cost; best = m; }
		}
		const special = s.charge >= 1 && (s.id === 'twin' || s.id === 'swift' ? g.foes.length > 2 || g.boss !== null : least > 9 || calm > 24);
		held = { x: best.x, y: best.y, fire: true, special, to: null };
		return held;
	};
}

export type Flight = { game: Game; outcome: 'victory' | 'defeat' | 'stuck'; time: number; legs: { name: string; time: number; hits: number; losses: number; medals: number }[]; why: string[] };

/** Flies a whole mission and reports what happened on each leg. */
export function flyMission(setup: Setup, limit = 240, pilot: 'regular' | 'deliberate' = 'regular'): Flight {
	const game = createGame(setup);
	const bot = createBot(pilot === 'deliberate');
	let ticks = 0;
	let destination: Vec | null = null;
	const legs: Flight['legs'] = [];
	const why: string[] = [];
	let time = 0;
	let onLeg = 0;
	let hits = 0;
	let losses = 0;
	const order = ['twin', 'rapidcache', 'spreadcache', 'shield', 'seeker', 'pierce', 'wing', 'arc', 'reserve', 'boost', 'thrusters', 'static', 'magnet', 'ricochet'];
	while (game.stage.kind !== 'ended' && onLeg < limit) {
		if (game.stage.kind === 'route') { takeCourse(game, 0); continue; }
		if (game.stage.kind === 'offer') { choose(game, [...game.stage.picks].sort((a, b) => order.indexOf(a) - order.indexOf(b))[0]); continue; }
		const before = game.stage.kind;
		const input = bot(game);
		if (pilot === 'deliberate') {
			if (ticks++ % TARGET_TICKS === 0) destination = input.to && { ...input.to };
			if (!destination || input.x || input.y || input.to?.x !== destination.x || input.to.y !== destination.y)
				throw new Error('Pilot changed course between decisions');
		}
		stepGame(game, input);
		time += STEP;
		onLeg += STEP;
		for (const e of game.events) {
			if (e.kind === 'down' || e.kind === 'shielded') hits += 1;
			if (e.kind === 'failed') { losses += 1; why.push(`${game.wave.name}: ${e.why}`); }
			if (e.kind === 'won') { legs.push({ name: game.wave.name, time: game.tally.time, hits, losses, medals: e.medals }); hits = 0; losses = 0; onLeg = 0; }
		}
		game.events.length = 0;
		if (before !== game.stage.kind && game.stage.kind === 'brief') onLeg = 0;
	}
	return { game, outcome: game.stage.kind === 'ended' ? game.stage.outcome : 'stuck', time, legs, why };
}
