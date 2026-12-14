/** Every enemy: what it is worth, how it arrives, and the one idea it brings to a fight. */

import { DRILLS, ENTRIES, STREAMS, along, wingDive } from './formations.ts';
import { blocks, burn } from './terrain.ts';
import {
	DOWN, H, STEP, W, aim, award, between, charge, clamp, drop, ease, fan, fire, hasTwist, lerp, mark, near, pace, pick, quarry, rand, ring, say, toSegment,
	type Foe, type FoeKind, type Game, type Mode, type Squad, type Stream, type Vec
} from './world.ts';

type Stats = { name: string; hp: number; r: number; score: number; note: string };

export const FOES: Record<FoeKind, Stats> = {
	drone: { name: 'Drone', hp: 1, r: 7, score: 50, note: 'Dives at you, then loops back to its place.' },
	skimmer: { name: 'Skimmer', hp: 2, r: 8, score: 80, note: 'Drops fire in pairs as it glides.' },
	gunner: { name: 'Gunner', hp: 4, r: 8, score: 110, note: 'Glows before it fires a burst at you.' },
	aegis: { name: 'Aegis', hp: 6, r: 9, score: 160, note: 'Only open while it fires.' },
	lancer: { name: 'Lancer', hp: 5, r: 8, score: 150, note: 'Marks a lane, then falls down it.' },
	bomber: { name: 'Bomber', hp: 7, r: 10, score: 170, note: 'Lobs bombs that burst into a ring.' },
	phantom: { name: 'Phantom', hp: 5, r: 8, score: 180, note: 'Fades out and returns somewhere else.' },
	leech: { name: 'Leech', hp: 3, r: 7, score: 90, note: 'Follows you until one of you is gone.' },
	prism: { name: 'Prism', hp: 5, r: 9, score: 140, note: 'Splits into three shards.' },
	shard: { name: 'Shard', hp: 1, r: 5, score: 30, note: 'A piece of a prism.' },
	weaver: { name: 'Weaver', hp: 6, r: 9, score: 160, note: 'Lays mines. Shoot them to clear a way.' },
	echo: { name: 'Echo', hp: 7, r: 8, score: 190, note: 'Flies where you were a moment ago.' },
	snare: { name: 'Snare', hp: 5, r: 8, score: 140, note: 'A pair with a live wire between them.' },
	mender: { name: 'Mender', hp: 5, r: 8, score: 200, note: 'Repairs the others. Deal with it first.' },
	carrier: { name: 'Carrier', hp: 16, r: 14, score: 500, note: 'Launches fry until it is destroyed.' },
	fry: { name: 'Fry', hp: 1, r: 4, score: 0, note: 'Small, fast and never alone.' },
	raider: { name: 'Raider', hp: 2, r: 7, score: 100, note: 'Ignores you to ram what you are guarding.' },
	turret: { name: 'Turret', hp: 6, r: 9, score: 130, note: 'Holds its ground and tracks you.' },
	node: { name: 'Node', hp: 5, r: 8, score: 150, note: 'Locked until it is lit.' },
	courier: { name: 'Courier', hp: 26, r: 9, score: 600, note: 'Runs, and leaves mines behind it.' }
};

export const FOE_LETTERS: Readonly<Record<string, FoeKind>> = {
	d: 'drone', s: 'skimmer', g: 'gunner', a: 'aegis', l: 'lancer', b: 'bomber', p: 'phantom', e: 'leech', r: 'prism', h: 'shard',
	w: 'weaver', o: 'echo', n: 'snare', m: 'mender', c: 'carrier', f: 'fry', k: 'raider', t: 'turret', x: 'node', q: 'courier'
};

const MAX_FRY = 10;
type Fighter = Foe & { elite?: boolean };
const veteranFlight = (g: Game) => g.mission.kind === 'deep' || (g.mission.kind === 'campaign' && g.mission.overdrive);
const canLead = (kind: FoeKind) => kind === 'drone' || kind === 'skimmer' || kind === 'gunner' || kind === 'aegis';

/** A campaign hands out a module every second wave. Hulls thicken to match, so late waves are not shorter waves. */
export const hardness = (g: Game) => { const at = g.legs[g.leg].wave; return 1 + (at === 'boss' ? 9 : at) * 0.11; };

export function hatch(g: Game, kind: FoeKind, at: Vec, mode: Mode, rest: Partial<Fighter> = {}): Fighter {
	const s = FOES[kind];
	const hp = (s.hp + (rest.elite ? 2 : 0)) * (hasTwist(g, 'plated') && s.hp > 1 ? 1.5 : 1) * (kind === 'fry' || kind === 'shard' ? 1 : hardness(g));
	const foe: Fighter = {
		id: g.nextId++, kind, x: at.x, y: at.y, hp, max: hp, r: s.r, t: 0, mode, slot: { ...at }, home: { ...at }, drill: 'hover',
		born: g.t, order: 0, flash: 0, cool: between(g, 1.2, 3), gauge: 0, mate: 0, quarry: false, cargo: null, heading: 0, ...rest
	};
	g.foes.push(foe);
	return foe;
}

/** Reads a squad's map into places. The result is centred on the arena. */
export function places(squad: Squad): { kind: FoeKind; slot: Vec }[] {
	const rows = squad.map.split('/');
	const [px, py] = squad.pitch ?? [24, 21];
	return rows.flatMap((row, y) => [...row].flatMap((ch, x) =>
		FOE_LETTERS[ch] ? [{ kind: FOE_LETTERS[ch], slot: { x: W / 2 + (x - (row.length - 1) / 2) * px, y: (squad.top ?? 34) + y * py } }] : []));
}

export function sendSquad(g: Game, squad: Squad, cargo = false) {
	const line = places(squad);
	const home = { x: W / 2, y: line.reduce((sum, f) => sum + f.slot.y, 0) / line.length };
	const leader = veteranFlight(g) ? line.findIndex(f => canLead(f.kind)) : -1;
	let wire: Foe | null = null;
	line.forEach(({ kind, slot }, i) => {
		const { path, time, delay } = ENTRIES[squad.enter](slot, i, line.length);
		const next: Mode = squad.enter === 'warp' ? { k: 'warp', time } : { k: 'enter', path, time };
		const foe = hatch(g, kind, path[0], { k: 'wait', left: delay, next }, { slot, home, drill: squad.drill, order: i, elite: i === leader, cargo: cargo && i % 3 === 1 ? 'crate' : null });
		// Stagger the opening volley even if every cooldown expired on the way in.
		if (leader >= 0) foe.cool = Math.max(foe.cool, delay + time + 0.35 + (i % 4) * 0.16);
		if (kind !== 'snare') return;
		if (wire) { wire.mate = foe.id; foe.mate = wire.id; wire = null; }
		else wire = foe;
	});
}

export function sendStreamer(g: Game, s: Stream, n: number, repeat: number, cargo = false) {
	const flip = Boolean(s.flip) !== Boolean(s.swap && repeat % 2);
	const path = STREAMS[s.path](n).map((p) => (flip ? { x: W - p.x, y: p.y } : p));
	hatch(g, s.foe, path[0], { k: 'stream', path, time: s.time ?? 6.5 }, { order: n, elite: n === 0 && veteranFlight(g) && canLead(s.foe), cool: between(g, 0.8, 2.4), cargo: cargo && n % 3 === 1 ? 'crate' : null });
}

export const solid = (f: Foe) => f.mode.k !== 'wait' && f.mode.k !== 'warp' && !(f.kind === 'phantom' && f.gauge > 0.5);
export const shut = (g: Game, f: Foe) => (f.kind === 'aegis' && f.gauge <= 0) || (f.kind === 'node' && !lit(g, f));

/** In a sequence only the next node can be hurt. Anywhere else a node is always live. */
export const lit = (g: Game, f: Foe) => g.wave.goal.k !== 'sequence' || f.order === g.goal.done;

export function wound(g: Game, f: Foe, damage: number): 'dead' | 'hurt' | 'blocked' {
	if (shut(g, f)) {
		if (f.kind === 'node' && f.cool <= 0) { ring(g, f.x, f.y, 7, 62, rand(g)); f.cool = 1.2; }
		f.flash = 0.05;
		return 'blocked';
	}
	f.hp -= damage;
	f.flash = 0.07;
	if (f.hp > 0) return 'hurt';
	kill(g, f);
	return 'dead';
}

export const multiplier = (g: Game) => Math.min(8, 1 + Math.floor(g.chain / 6));

export function link(g: Game, by = 1) {
	const before = multiplier(g);
	g.chain += by;
	g.chainLeft = 3.2;
	if (multiplier(g) > before) say(g, g.ship.x, g.ship.y - 18, `X${multiplier(g)}`);
}

/** Removes a foe and settles what its death is worth. */
/** Fry never run out and neither do reinforcements, so neither may be farmed. */
const worthless = (g: Game, f: Foe) => f.kind === 'fry' || g.tally.time > g.wave.par * 2.5;

export function kill(g: Game, f: Fighter) {
	f.hp = 0;
	const s = FOES[f.kind];
	const farmed = worthless(g, f);
	if (!farmed) link(g);
	const worth = farmed ? 0 : award(g, s.score * multiplier(g) * (f.elite ? 2 : 1));
	g.tally.kills += 1;
	charge(g, f.kind === 'fry' || f.kind === 'shard' ? 0.02 : 0.055);
	g.events.push({ kind: 'kill', foe: f.kind, x: f.x, y: f.y, r: f.r });
	if (worth && (f.elite || s.score >= 140)) say(g, f.x, f.y, String(worth));
	if (f.kind === 'prism') {
		for (const side of [-1, 0, 1]) hatch(g, 'shard', f, { k: 'free', vx: side * 58, vy: 46 + (side ? 0 : 30) }, { cool: 0.9 });
	}
	if (f.kind === 'carrier') ring(g, f.x, f.y, 10, 60);
	if (f.cargo) drop(g, f.cargo, f.x, f.y, true);
	else if ((f.kind === 'mender' || f.kind === 'carrier') && rand(g) < 0.6) drop(g, 'repair', f.x, f.y);
	else if (f.kind !== 'fry' && f.kind !== 'shard' && rand(g) < 0.11) drop(g, rand(g) < 0.45 ? 'charge' : 'dust', f.x, f.y);
	if (hasTwist(g, 'vengeful') && f.kind !== 'fry' && f.kind !== 'shard') fire(g, f.x, f.y, aim(g, f.x, f.y), 76);
}

/** A thinner squad fires more often, so the pressure stays level as a wave runs down. */
const rest = (g: Game, lo: number, hi: number) => between(g, lo, hi) * clamp(0.55 + g.foes.length / 14, 0.6, 1.7) * (g.assist ? 1.25 : 1);

/** Half of an escort's attackers go for the escort. */
const target = (g: Game, f: Foe): Vec => {
	const allies = g.goal.allies.filter((a) => a.hull > 0);
	return allies.length && f.id % 2 ? allies[f.id % allies.length] : quarry(g);
};
const bearing = (g: Game, f: Foe) => { const t = target(g, f); return Math.atan2(t.y - f.y, t.x - f.x); };

const canDive = (f: Foe) => f.mode.k === 'hold' && (f.kind === 'drone' || f.kind === 'raider' || f.kind === 'leech' || f.kind === 'skimmer');

const STRAGGLERS = 3;

/** The last few of a squad break formation and look for a new place, so none can sit behind cover for good. */
function regroup(g: Game) {
	for (const f of g.foes) {
		if (f.mode.k !== 'hold' || f.kind === 'echo' || f.kind === 'node' || (f.kind === 'snare' && f.mate)) continue;
		f.slot = { x: between(g, 28, W - 28), y: between(g, 34, 92) };
		f.home = { x: W / 2, y: 60 };
		f.drill = 'hover';
	}
}

/** Sends a diver and, in large flights, a wingman at the ship. Called on the wave's own beat. */
export function strike(g: Game) {
	const ready = g.foes.filter(canDive);
	if (!ready.length) { if (g.foes.length <= STRAGGLERS) regroup(g); return; }
	const f = pick(g, ready);
	if (f.kind === 'leech') { f.mode = { k: 'free', vx: 0, vy: 40 }; f.t = 0; return; }
	const side = f.x < W / 2 ? -1 : 1;
	const t = f.kind === 'raider' ? nearestAlly(g, f) ?? quarry(g) : quarry(g);
	if (f.kind === 'drone' && ready.length >= 6 && f.order % 2 === 0 && !g.foes.some(o => o.mode.k === 'dive')) {
		const wing = ready.find(o => o.kind === 'drone' && (o.x - W / 2) * side < 0);
		if (wing) {
			const path = wingDive(wing, t);
			if (path) enter(wing, { k: 'dive', path, time: 2.7 / pace(g) });
		}
	}
	const path: Vec[] = f.kind === 'skimmer'
		? [f, { x: W / 2 + side * 92, y: f.y + 50 }, { x: W / 2, y: 154 }, { x: W / 2 - side * 92, y: 112 }, { x: W / 2 - side * 150, y: 60 }]
		: [f, { x: f.x + side * 22, y: f.y - 14 }, { x: f.x + side * 34, y: f.y + 46 }, { x: lerp(f.x, t.x, 0.7), y: lerp(f.y, t.y, 0.62) }, { x: t.x, y: t.y }, { x: t.x - side * 12, y: H + 24 }];
	f.mode = { k: 'dive', path: path.map((p) => ({ x: p.x, y: p.y })), time: (f.kind === 'skimmer' ? 2.5 : 2.3) / pace(g) };
	f.t = 0;
}

const nearestAlly = (g: Game, f: Vec) => g.goal.allies.filter((a) => a.hull > 0).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];

/** What a foe does besides fly. Runs while it holds a place or rides a stream. */
const BRAINS: Partial<Record<FoeKind, (g: Game, f: Fighter) => void>> = {
	drone(g, f) {
		if (f.cool > 0) return;
		f.cool = rest(g, 3.4, 7);
		if (f.elite) fan(g, f.x, f.y + 6, bearing(g, f), 2, 0.42, 78, 'needle');
		else fire(g, f.x, f.y + 6, DOWN + between(g, -0.16, 0.16), 78);
	},
	skimmer(g, f) {
		if (f.cool > 0) return;
		f.cool = rest(g, 1.9, 3.2);
		for (const side of [-1, 1]) {
			fire(g, f.x + side * 5, f.y + 6, DOWN, 92, 'needle');
			if (f.elite) fire(g, f.x + side * 5, f.y + 6, DOWN - side * 0.32, 78);
		}
	},
	gunner(g, f) {
		if (f.gauge > 0) {
			f.gauge += STEP / 0.55;
			if (f.gauge < 1) return;
			f.gauge = 0;
			f.cool = rest(g, 2.2, 3.6);
			fan(g, f.x, f.y + 6, bearing(g, f), f.elite ? 5 : 3, f.elite ? 0.92 : 0.42, 88);
		} else if (f.cool <= 0) f.gauge = 0.01;
	},
	aegis(g, f) {
		if (f.gauge > 0) { f.gauge -= STEP; return; }
		if (f.cool > 0) return;
		f.gauge = 1.7;
		f.cool = 1.7 + rest(g, 1.3, 2);
		fan(g, f.x, f.y + 4, DOWN, f.elite ? 7 : 5, 1.5, 70);
	},
	lancer(g, f) {
		if (f.cool > 0 || f.mode.k !== 'hold') return;
		const lane = clamp(quarry(g).x + between(g, -10, 10), 12, W - 12);
		f.mode = { k: 'charge', lane };
		f.t = 0;
		mark(g, 'lane', lane, H / 2, 16, H, 0.95);
	},
	bomber(g, f) {
		if (f.cool > 0) return;
		f.cool = rest(g, 2.8, 4.2);
		const t = target(g, f);
		const time = 1.5;
		fire(g, f.x, f.y + 8, Math.atan2(t.y - 40 - f.y, t.x - f.x), clamp(Math.hypot(t.x - f.x, t.y - 40 - f.y) / time, 40, 130), 'bomb', time);
	},
	phantom(g, f) {
		// `gauge` is how faded it is. It fades out, moves, comes back, and fires as it turns solid.
		if (f.cool > 0) {
			if (f.gauge <= 0) return;
			f.gauge = Math.max(0, f.gauge - STEP * 2.4);
			if (f.gauge === 0) fan(g, f.x, f.y, aim(g, f.x, f.y), 3, 0.5, 84);
			return;
		}
		f.gauge += STEP * 1.8;
		if (f.gauge < 1) return;
		f.slot = { x: between(g, 30, W - 30), y: clamp(f.home.y + between(g, -22, 44), 30, 150) };
		f.x = f.slot.x;
		f.y = f.slot.y;
		f.cool = rest(g, 1.9, 2.8);
	},
	prism(g, f) {
		if (f.cool > 0) return;
		f.cool = rest(g, 2.8, 4.4);
		fire(g, f.x, f.y + 6, bearing(g, f), 66, 'split', 0.95);
	},
	weaver(g, f) {
		if (f.cool > 0 || g.bolts.filter((b) => b.look === 'mine').length > 13) return;
		f.cool = rest(g, 1.5, 2.3);
		fire(g, f.x, f.y + 8, DOWN + between(g, -0.5, 0.5), 30, 'mine', 8);
	},
	echo(g, f) {
		f.gauge = Math.max(0, f.gauge - STEP * 4);
		if (f.cool > 0) return;
		f.cool = g.ship.firing ? 0.85 : 1.7;
		f.gauge = 1;
		for (const side of [-4, 4]) fire(g, f.x + side, f.y + 7, DOWN, 118, 'needle');
	},
	mender(g, f) {
		if (f.cool > 0) return;
		const hurt = g.foes.filter((o) => o !== f && o.hp < o.max && near(o.x, o.y, f.x, f.y, 110)).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
		f.cool = 1.1;
		f.mate = hurt?.id ?? 0;
		if (hurt) hurt.hp = Math.min(hurt.max, hurt.hp + 1);
	},
	carrier(g, f) {
		if (f.cool > 0) return;
		f.cool = rest(g, 2, 2.7);
		if (g.foes.filter((o) => o.kind === 'fry').length >= MAX_FRY) return;
		for (const side of [-1, 1]) hatch(g, 'fry', { x: f.x + side * 12, y: f.y + 6 }, { k: 'free', vx: side * 70, vy: 34 }, { slot: { x: f.x, y: f.y } });
	},
	raider(g, f) {
		if (f.cool > 0) return;
		f.cool = rest(g, 2.6, 4);
		fire(g, f.x, f.y + 6, bearing(g, f), 84, 'needle');
	},
	turret(g, f) {
		const want = bearing(g, f);
		f.heading += clamp(Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading)), -STEP * 1.5, STEP * 1.5);
		if (f.cool > 0) return;
		f.gauge = f.gauge >= 2 ? 0 : f.gauge + 1;
		f.cool = f.gauge === 0 ? rest(g, 1.8, 2.8) : 0.16;
		fire(g, f.x + Math.cos(f.heading) * 9, f.y + Math.sin(f.heading) * 9, f.heading, 96, 'needle');
	},
	node(g, f) {
		if (f.cool > 0 || !lit(g, f)) return;
		f.cool = rest(g, 2, 3);
		fan(g, f.x, f.y, aim(g, f.x, f.y), 2, 0.3, 80);
	},
	courier(g, f) {
		if (f.cool > 0) return;
		f.cool = 0.75;
		fire(g, f.x, f.y, DOWN, 16, 'mine', 5);
	}
};

const enter = (f: Foe, mode: Mode) => { f.mode = mode; f.t = 0; };

/** True once a foe has left for good. */
function fly(g: Game, f: Foe): boolean {
	const m = f.mode;
	const x0 = f.x;
	const y0 = f.y;
	switch (m.k) {
		case 'wait':
			if ((m.left -= STEP) <= 0) enter(f, m.next);
			return false;
		case 'warp':
			f.x = f.slot.x; f.y = f.slot.y;
			if (f.t >= m.time) enter(f, { k: 'hold' });
			return false;
		case 'enter': {
			const p = along(m.path, f.t / m.time);
			f.x = p.x; f.y = p.y;
			if (f.t >= m.time) enter(f, { k: 'hold' });
			break;
		}
		case 'stream': {
			const p = along(m.path, f.t / m.time);
			f.x = p.x; f.y = p.y;
			if (f.t >= m.time) return true;
			break;
		}
		case 'hold': {
			if (f.kind === 'snare' && f.mate) {
				// A wired pair sweeps down through the ship's ground and back.
				f.x += (f.slot.x - f.x) * STEP * 4;
				f.y += (f.slot.y + (1 - Math.cos(f.t * 0.62)) * 104 - f.y) * STEP * 5;
				break;
			}
			const p = DRILLS[f.drill](f.slot, f.home, Math.max(0, g.t - f.born - 2.2));
			if (f.kind === 'echo') {
				// The second of a pair flies the path in reverse about a line that wanders, so the two can be met but never stack.
				const was = g.ship.trail[0] ?? p.x;
				p.x = f.order % 2 ? clamp(W + Math.sin(g.t * 0.45) * 110 - was, 14, W - 14) : was;
			}
			if (Math.abs(p.x - f.x) > W / 2) f.x = p.x;
			f.x += (p.x - f.x) * STEP * 6;
			f.y += (p.y - f.y) * STEP * 6;
			break;
		}
		case 'dive': {
			const u = f.t / m.time;
			const p = along(m.path, u);
			f.x = p.x; f.y = p.y;
			if (u >= 1) enter(f, { k: 'return', from: { x: clamp(f.slot.x + between(g, -30, 30), 10, W - 10), y: -24 } });
			break;
		}
		case 'charge': {
			if (f.t < 0.95) { f.x += (m.lane - f.x) * STEP * 5; f.y += (f.slot.y - 8 - f.y) * STEP * 5; break; }
			f.x = m.lane;
			f.y += 430 * STEP;
			if (f.y > H + 24) { f.cool = rest(g, 2.6, 4.4); enter(f, { k: 'return', from: { x: m.lane, y: -24 } }); }
			break;
		}
		case 'return': {
			const u = ease(clamp(f.t / 1.2, 0, 1));
			const p = DRILLS[f.drill](f.slot, f.home, Math.max(0, g.t - f.born - 2.2));
			f.x = lerp(m.from.x, p.x, u); f.y = lerp(m.from.y, p.y, u);
			if (u >= 1) enter(f, { k: 'hold' });
			break;
		}
		case 'free': {
			if (f.kind === 'leech') {
				const want = Math.atan2(quarry(g).y - f.y, quarry(g).x - f.x);
				const speed = Math.min(74, 44 + f.t * 5) * pace(g);
				m.vx += (Math.cos(want) * speed - m.vx) * STEP * 2.2;
				m.vy += (Math.sin(want) * speed - m.vy) * STEP * 2.2;
			} else if (f.kind === 'fry') {
				const want = clamp((quarry(g).x - f.x) * 1.1, -70, 70);
				m.vx += (want + Math.sin(f.t * 5 + f.id) * 80 - m.vx) * STEP * 2.4;
				m.vy += (72 * pace(g) - m.vy) * STEP * 1.4;
			} else if (f.kind === 'shard') m.vx *= 1 - STEP * 0.7;
			f.x += m.vx * STEP; f.y += m.vy * STEP;
			if (f.x < 6 || f.x > W - 6) { f.x = clamp(f.x, 6, W - 6); m.vx *= -1; }
			return f.y > H + 14;
		}
	}
	if (f.kind !== 'turret') f.heading = Math.atan2(f.y - y0, f.x - x0);
	return false;
}

/** Whether the wire between a snare pair is off, warming or live. */
export const wire = (g: Game): 'off' | 'warm' | 'live' => { const at = g.t % 3.4; return at < 1.1 ? 'off' : at < 1.8 ? 'warm' : 'live'; };

export function wires(g: Game): [Foe, Foe][] {
	return g.foes.flatMap((f) => {
		if (f.kind !== 'snare' || f.mode.k !== 'hold' || f.mate < f.id) return [];
		const mate = g.foes.find((o) => o.id === f.mate);
		return mate?.mode.k === 'hold' ? [[f, mate] as [Foe, Foe]] : [];
	});
}

export const wired = (g: Game, x: number, y: number, r: number) =>
	wire(g) === 'live' && wires(g).some(([a, b]) => toSegment(x, y, a.x, a.y, b.x, b.y) < r + 1.5);

export function stepFoes(g: Game) {
	for (const f of [...g.foes]) {
		f.t += STEP;
		f.cool -= STEP;
		f.flash = Math.max(0, f.flash - STEP);
		if (fly(g, f)) { f.hp = 0; f.mode = { k: 'wait', left: Infinity, next: f.mode }; g.tally.escaped += f.kind === 'fry' || f.kind === 'shard' ? 0 : 1; continue; }
		if (f.mode.k === 'hold' || f.mode.k === 'stream') {
			if (f.y > 4 && f.x > 4 && f.x < W - 4) BRAINS[f.kind]?.(g, f);
		} else if (f.mode.k === 'dive' && f.kind === 'skimmer' && f.cool <= 0 && f.t > 0.5) {
			f.cool = 0.34;
			fire(g, f.x, f.y + 6, DOWN, 96, 'needle');
		}
		if (solid(f) && f.mode.k !== 'enter') {
			const heat = burn(g, f.x, f.y, f.r) * STEP;
			if (heat && !shut(g, f) && wound(g, f, heat) === 'dead') continue;
		}
		if (f.mode.k === 'charge' && f.t > 0.95 && blocks(g, f.x, f.y, 4)) kill(g, f);
	}
	g.foes = g.foes.filter((f) => f.hp > 0);
	for (const f of g.foes) if (f.kind === 'snare' && f.mate && !g.foes.some((o) => o.id === f.mate)) f.mate = 0;
}
