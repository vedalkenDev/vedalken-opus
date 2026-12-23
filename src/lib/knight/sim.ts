import { constellation } from './world.ts';
import { hitSeal } from './finales.ts';
/**
 * One mission, one step at a time. Pure and deterministic: the same inputs always give the same run,
 * which is what lets the tests prove every mission can be won by replaying a recorded tape.
 */
import { force, hasRune, wielded, type WeaponId } from './armory.ts';
import { beamHeat, rideAt } from './atlas.ts';
import { breakTiles, stepBolts } from './bolts.ts';
import { harmBoss, stepBoss, wake } from './bosses.ts';
import { fireGun } from './guns.ts';
import { UPGRADES } from './keeps.ts';
import { buried, harmFoe, interruptWindup, stepFoes } from './foes.ts';
import { attackBox, bounce, boxBlocked, KNIGHT_H, KNIGHT_W, moveX, overlaps, STEP, stepKnight, stroke, support, T, TILE, type Input, type Rect } from './physics.ts';
import { astralAct, stepAffix } from './rift-combat.ts';
import { arc, brand, openRift, shock, stepRift } from './runes.ts';
import { goalMet, openArena, stepRelayBounce, stepTask, strikeFixtures } from './tasks.ts';
import { BESTIARY, burst, cue, hurt, middle, muster, near, sealArena, shoot, type Cue, type Status, type World } from './world.ts';

const CRUMBLE_HOLD = 0.42;
const CRUMBLE_AWAY = 2.8;
const VENT_PERIOD = 3.4;
/** 0 while quiet, 1 while the flame stands. The half second before it is the warning. */
export const ventHeat = (x: number, time: number) => {
	const t = (time + x / 93) % VENT_PERIOD;
	return t > 2.5 ? 1 : t > 2 ? (t - 2) / 0.51 : 0;
};

/** Fits an upgrade found in a keep. */
export const fitUpgrade = <G extends { hearts: number; cells: number; blade: number }>(gear: G, id: string): G => ({
	...gear,
	hearts: gear.hearts + Number(id.startsWith('heart')),
	cells: gear.cells + Number(id.startsWith('cell')),
	blade: gear.blade + Number(id.startsWith('sigil'))
});

/** Lifts follow the clock, so a replay always finds them in the same place. */
function stepRides(w: World) {
	const k = w.knight;
	w.level.tracks.forEach((track, i) => {
		const old = w.terrain.rides[i];
		const now = rideAt(track, w.time);
		now.was = old.y;
		w.terrain.rides[i] = now;
		if (k.ride !== i) return;
		moveX(w.terrain, k, now.x - old.x);
		if (!boxBlocked(w.terrain, { ...k, y: now.y - k.h })) k.y = now.y - k.h;
	});
}

/** Remembers the last place with solid footing under both feet and nothing sharp beside it. */
function markSafe(w: World) {
	const k = w.knight;
	if (!k.ground || k.groundTile < 0 || w.immune > 0) return;
	const row = Math.floor(k.groundTile / w.level.w);
	const left = Math.floor((k.x - 8) / TILE);
	const right = Math.floor((k.x + k.w + 8) / TILE);
	for (let tx = left; tx <= right; tx++) {
		const under = w.terrain.tiles[row * w.level.w + tx];
		const here = w.terrain.tiles[(row - 1) * w.level.w + tx];
		if ((under !== T.SOLID && under !== T.ONEWAY) || here === T.SPIKE || here === T.LAVA) return;
	}
	w.safe = { x: k.x, y: k.y };
}

/** Spikes, lava and pits cost a heart and send the knight back to firm ground. */
function stumble(w: World) {
	const k = w.knight;
	k.dash = 0;
	hurt(w, k.hazard === 'pit' ? 'Lost in the gap. Dash at the top of a jump for more distance.'
		: k.hazard === 'lava' ? 'Caught in lava. Look for a ledge before you jump.'
		: k.gear.plunge ? 'Caught on spikes. Plunge onto the tips to bounce.' : 'Caught on spikes. Jump before the edge.');
	if (w.mode !== 'play') return;
	w.immune = 2.5;
	w.fx.push({ style: 'return', from: middle(k) });
	Object.assign(k, { x: w.safe.x, y: w.safe.y, vx: 0, vy: 0, attack: null, meleeCharge: 0, charge: 0,
		ride: -1, rideDrop: 0, rising: false, buffer: 0, ground: false, groundTile: -1, queued: false,
		coyote: 0, wall: 0, wallCoyote: 0, wallLock: 0, dashCool: 0, airDashes: k.gear.dashes });
	w.terrain.ghost.clear();
	k.groundTile = support(w.terrain, k);
	k.ground = k.groundTile >= 0;
}

function stepCrumbles(w: World) {
	const k = w.knight;
	if (k.ground && k.groundTile >= 0 && w.terrain.tiles[k.groundTile] === T.CRUMBLE && !w.crumbles.has(k.groundTile))
		w.crumbles.set(k.groundTile, w.time + CRUMBLE_HOLD);
	for (const [i, at] of w.crumbles) {
		if (w.time < at) continue;
		const tile = { x: (i % w.level.w) * TILE, y: Math.floor(i / w.level.w) * TILE, w: TILE, h: TILE };
		if (!w.terrain.gone[i]) {
			w.terrain.gone[i] = 1;
			w.crumbles.set(i, w.time + CRUMBLE_AWAY);
			burst(w, { x: tile.x + 8, y: tile.y + 4 }, 'stone', 6, 'dust');
		} else if (!overlaps(k, tile)) {
			w.terrain.gone[i] = 0;
			w.crumbles.delete(i);
		}
	}
}

const SWINGS: Record<WeaponId, Cue> = { sword: 'slash', lance: 'thrust', hammer: 'heave', twins: 'flurry', scythe: 'reap' };
/** How far ahead of the armor a lance's target must stand to meet the tip. */
const TIP = 20;

function swing(w: World) {
	const k = w.knight;
	const box = attackBox(k);
	const attack = k.attack;
	if (!box || !attack) return;
	const edge = k.gear.mastery?.edge ?? 0;
	const bonus = attack.combo === 2 && edge >= 2 ? 1 : 0;
	const weapon = attack.weapon ?? 'sword';
	const move = stroke(attack);
	const final = attack.combo === 2;
	const crossed = (when: number) => attack.t >= when && attack.t - STEP < when;
	const side = attack.kind === 'slash' || attack.kind === 'air';
	if (final && crossed(move.start)) {
		if (weapon === 'hammer' && k.ground) {
			cue(w, 'quake');
			for (const x of [box.x + 8, box.x + box.w / 2, box.x + box.w - 8]) burst(w, { x, y: k.y + k.h }, 'stone', 7, 'dust');
		}
		if (hasRune(k.gear, 'void') || w.astral?.powers.has('void')) openRift(w, { x: k.face > 0 ? box.x + box.w : box.x, y: k.y + k.h / 2 });
	}
	if (move.again && crossed(move.again)) {
		attack.hits = [];
		cue(w, 'flurry');
	}
	const thermal = (target: Status) => weapon === 'sword' && hasRune(k.gear, 'ember') && hasRune(k.gear, 'frost') && shock(target);
	const damage = (target: Rect & Status, wounded: boolean) => {
		const ahead = k.face > 0 ? target.x - k.x - k.w : k.x - target.x - target.w;
		const tip = weapon === 'lance' && side && ahead >= TIP;
		return force(weapon, k.gear.blade) + Number(thermal(target)) + bonus + move.heft + Number(tip) + Number(weapon === 'scythe' && wounded);
	};
	const pierces = weapon === 'lance' && final;
	/** What the weapon or its runes add to a blow that got through. */
	const land = (target: World['foes'][number] | NonNullable<World['boss']>, id: number) => {
		burst(w, middle(target), 'gold', 4, 'spark', weapon);
		if (thermal(target)) burst(w, middle(target), 'ice', 12, 'ring');
		refund();
		if (weapon === 'twins') k.dashCool = Math.max(0, k.dashCool - 0.06);
		if (weapon === 'scythe' && target.hp <= 0) k.cells = Math.min(k.gear.cells, k.cells + 1);
		if (weapon !== 'sword' && !w.astral) return;
		brand(w, target, middle(target));
		if (!final || attack.arced || (!hasRune(k.gear, 'storm') && !w.astral?.powers.has('storm'))) return;
		attack.arced = true;
		arc(w, middle(target), id);
	};
	const refund = () => {
		if (edge !== 4 || attack.combo !== 2 || attack.refunded) return;
		attack.refunded = true;
		k.cells = Math.min(k.gear.cells, k.cells + 1);
	};
	if (!attack.hits.includes(-2) && hitSeal(w, box, final || weapon === 'hammer' ? 3 : 2)) attack.hits.push(-2);
	breakTiles(w, box, T.BREAK, weapon);
	strikeFixtures(w, box);
	const from = middle(k);
	for (const f of [...w.foes]) {
		if (f.hp <= 0 || attack.hits.includes(f.id) || !overlaps(box, f) || (buried(f) && f.phase === 'patrol')) continue;
		attack.hits.push(f.id);
		const through = harmFoe(w, f, damage(f, f.hp <= (f.max ?? BESTIARY[f.kind].hp) / 2), attack.kind === 'plunge' ? { x: from.x, y: f.y - 12 } : from, pierces);
		if (through) land(f, f.id);
		if (through && f.hp <= 0) constellation(w, 'edge3');
		if (through && f.hp <= 0 && edge >= 3) k.dashCool = 0;
		if (weapon === 'hammer' ? f.warded <= 0 : through && final) interruptWindup(w, f, from, weapon === 'hammer');
		if (attack.kind === 'plunge') bounce(k);
		else if (!through) k.vx = -k.face * 90;
	}
	if (w.boss && !attack.hits.includes(-1) && overlaps(w.boss, box)) {
		attack.hits.push(-1);
		const boss = w.boss;
		if (harmBoss(w, damage(boss, boss.hp <= boss.max / 2) + Number(final && weapon !== 'twins'), pierces, final ? 'finisher' : 'melee')) land(boss, -1);
		if (attack.kind === 'plunge') bounce(k);
	}
	if (w.charms.includes('mirror') || w.astral?.powers.has('mirror')) {
		for (const b of w.bolts) {
			if (b.owner !== 'foe' || b.shape === 'mine' || !overlaps(box, b)) continue;
			Object.assign(b, { owner: 'knight', shape: 'blade', reflected: true, vx: k.face * 220, vy: 0, weight: 0, spin: 0, damage: 4, life: 1.2 });
			cue(w, 'clang');
		}
	}
	w.level.lamps.forEach((p, i) => {
		if (w.lamps.includes(i) || !overlaps(box, { x: p.x - 4, y: p.y - 5, w: 8, h: 10 })) return;
		w.lamps.push(i);
		k.cells = k.gear.cells;
		burst(w, p, 'teal', 14, 'ring');
		cue(w, 'chime', 'Crypt lamp lit. Cells refilled.');
	});
}

/** Everything the knight's own step asked for: shots, cues and charm effects. */
function act(w: World) {
	const k = w.knight;
	const c = middle(k);
	const feet = { x: c.x, y: k.y + k.h };
	if (k.bounced) {
		cue(w, 'bounce');
		burst(w, feet, 'green', 8, 'ring');
	} else if (k.jumped) {
		cue(w, 'jump');
		burst(w, feet, k.jumped === 'air' ? 'teal' : 'stone', 5, 'dust');
	}
	if (k.landed) {
		constellation(w, 'aegis1');
		cue(w, 'land');
		burst(w, feet, 'stone', 4, 'dust');
	}
	if (k.dashed) {
		constellation(w, 'aegis2');
		w.countered = false;
		w.tally.dashes++;
		cue(w, 'dash');
		burst(w, c, 'teal', 7, 'ghost');
	}
	if (k.struck) {
		if (k.struck === 'slash') constellation(w, 'edge1');
		if (k.struck === 'plunge') constellation(w, 'edge2');
		if (k.attack?.combo === 2) constellation(w, 'edge4');
		w.tally.strokes++;
		const weapon = wielded(k.gear);
		cue(w, SWINGS[weapon]);
		if (w.charms.includes('ember') && w.hp === k.gear.hearts && k.struck !== 'plunge') {
			const up = k.struck === 'up';
			shoot(w, 'knight', 'blade', c, { vx: up ? 0 : k.face * 200, vy: up ? -200 : 0 }, { damage: force(weapon, k.gear.blade), life: 0.55 });
		}
	}
	if (k.fired) {
		fireGun(w, { x: c.x + k.face * 6, y: k.y + 12 });
		constellation(w, k.fired === 'charged' ? 'flux2' : 'flux1');
		if (!k.ground) constellation(w, 'flux3');
		if (!k.cells) constellation(w, 'flux4');
		cue(w, 'shot');
	}
	if (k.dash > 0 && w.charms.includes('echo')) {
		for (const f of [...w.foes]) {
			// A struck foe flashes for as long as a dash lasts, so one dash lands one cut.
			if (f.hp > 0 && f.flash === 0 && overlaps(k, f)) harmFoe(w, f, k.gear.blade + 1, { x: c.x, y: f.y - 12 }, true);
		}
	}
}

function pickups(w: World) {
	const k = w.knight;
	const l = w.level;
	const hero = middle(k);
	const full = k.gear.hearts;
	l.beacons.forEach((p, i) => {
		if (w.keep.beacon === i || !near(hero, { x: p.x, y: p.y - 10 }, 17)) return;
		w.keep.beacon = i;
		w.saved = true;
		w.hp = full;
		burst(w, { x: p.x, y: p.y - 18 }, 'teal', 20, 'ring');
		cue(w, 'chime', 'Beacon lit. Hearts restored, progress saved.');
	});
	for (const p of l.upgrades) {
		if (w.keep.upgrades.includes(p.id) || !near(hero, { x: p.x, y: p.y - 9 }, 14)) continue;
		w.keep.upgrades.push(p.id);
		w.saved = true;
		k.gear = fitUpgrade(k.gear, p.id);
		w.hp = Math.min(k.gear.hearts, w.hp + 1);
		burst(w, hero, 'gold', 22, 'ring');
		cue(w, 'chime', `${UPGRADES[p.id].name}. ${UPGRADES[p.id].line}`);
	}
	l.shards.forEach((p, i) => {
		if (w.taken.includes(i) || !near(hero, p, w.charms.includes('magnet') ? 64 : 14)) return;
		w.taken.push(i);
		burst(w, p, 'teal', 7);
		if (w.taken.length % 4 === 0 && w.hp < full) {
			w.hp++;
			cue(w, 'shard', 'Four star shards mend one heart.');
		} else cue(w, 'shard');
	});
	l.tonics.forEach((p, i) => {
		if (w.drunk.includes(i) || w.hp === full || !near(hero, { x: p.x, y: p.y - 6 }, 16)) return;
		w.drunk.push(i);
		w.hp = Math.min(full, w.hp + 3);
		burst(w, p, 'green', 14, 'ring');
		cue(w, 'chime', 'Three hearts restored.');
	});
	const gate = l.warps.findIndex((p) => near(hero, { x: p.x, y: p.y - 12 }, 11));
	if (gate >= 0 && w.warp < 0 && l.warps[gate ^ 1]) {
		const out = l.warps[gate ^ 1];
		burst(w, hero, 'violet', 14, 'ghost');
		k.x = out.x - KNIGHT_W / 2;
		k.y = out.y - KNIGHT_H;
		w.warp = gate ^ 1;
		burst(w, middle(k), 'violet', 14, 'ring');
		cue(w, 'warp');
	} else if (gate < 0) w.warp = -1;
}

/** Wakes wardens, seals the arena and sends in its companies. */
function encounter(w: World) {
	const goal = w.mission.goal;
	const guardian = goal.kind === 'keep' || goal.kind === 'duel' ? goal.boss : null;
	const a = w.level.arena;
	const k = w.knight;
	const feet = k.y + k.h;
	const lair = w.level.lair;
	if (lair && guardian && !w.boss && !w.keep.ward && k.x > lair.x0 + 12 && k.x < lair.x1 - 20 && Math.abs(feet - lair.floor) < 30)
		wake(w, guardian, lair);
	if (!a || w.arena === 'open') return;
	const floor = (a.left.rows[0] + 1) * TILE;
	if (w.arena === 'waiting') {
		if (k.x < a.x0 + 3 || k.x > a.x1 || feet < floor - 96 || feet > floor + 12) return;
		w.arena = 'sealed';
		sealArena(w, true);
		// Foes outside the sealed room could never be reached, so only its own companies count.
		w.foes = [];
		w.bolts = [];
		if (guardian && (w.level.boss || !w.keep.ward)) wake(w, guardian, { x0: a.x0, x1: a.x1, floor });
	}
	if (w.boss || w.foes.length) return;
	if (w.wave === a.waves.length) return openArena(w);
	if ((w.spawnDelay -= STEP) > 0) return;
	const company = a.waves[w.wave++];
	const entries = a.spawns.map((p) => ({ x: Math.max(a.x0 + 14, Math.min(a.x1 - 37, p.x)), y: floor }));
	muster(w, company, entries, w.wave);
	w.spawnDelay = 0.85;
	cue(w, 'warning', `Gate guard, company ${w.wave} of ${a.waves.length}.`);
}

/** Steam, shutters of light and anything else that burns on a clock. */
function burn(w: World) {
	const k = w.knight;
	for (const p of w.level.vents)
		if (ventHeat(p.x, w.time) === 1 && overlaps(k, { x: p.x - 6, y: p.y - 39, w: 12, h: 39 })) hurt(w, 'Caught in a vent. Cross after the steam dies down.');
	for (const b of w.level.beams)
		if (beamHeat(b, w.time) === 1 && overlaps(k, { x: b.x - 2, y: b.y0, w: 4, h: b.y1 - b.y0 })) hurt(w, 'Caught in the beam. Wait for the light to go dark.');
}

export function stepWorld(w: World, input: Input) {
	w.events = [];
	w.fx = [];
	w.saved = false;
	if (w.mode !== 'play') return;
	const k = w.knight;
	const hurts = w.tally.hurts;
	w.time += STEP;
	if (w.time >= w.chain.until) w.chain.hits = 0;
	w.immune = Math.max(0, w.immune - STEP);
	stepRides(w);
	const previousFeet = k.y + k.h;
	stepKnight(w.terrain, k, input, STEP);
	// Plant the shield before impact. Moving, attacking or leaving the ground breaks guard.
	w.brace = k.ground && input.y > 0 && !input.x && !k.attack && !input.fire && !k.dash && !k.laden
		? Math.min(1, w.brace + STEP / .36) : 0;
	stepRelayBounce(w, previousFeet);
	const fence = w.boss ?? (w.arena === 'sealed' ? w.level.arena : null);
	if (fence) k.x = Math.max(fence.x0, Math.min(fence.x1 - k.w, k.x));
	if (k.hazard) stumble(w);
	else {
		markSafe(w);
		act(w);
		if (w.astral) astralAct(w, w.astral);
		stepCrumbles(w);
		swing(w);
	}
	if (w.mode === 'play') stepRift(w);
	if (w.mode === 'play') stepBolts(w);
	if (w.mode === 'play') stepFoes(w);
	if (w.mode === 'play') stepBoss(w);
	if (w.mode === 'play' && w.astral) stepAffix(w, w.astral);
	if (w.mode === 'play') burn(w);
	const wounded = w.tally.hurts > hurts;
	if (wounded && w.charms.includes('thorns') && w.mode === 'play') {
		const c = middle(k);
		burst(w, c, 'green', 16, 'ring');
		for (const f of [...w.foes]) if (near(middle(f), c, 44)) harmFoe(w, f, 4, c, true);
	}
	w.foes = w.foes.filter((f) => f.hp > 0);
	if (w.mode !== 'play') return;
	pickups(w);
	encounter(w);
	stepTask(w, wounded);
	if (w.mode !== 'play' || !goalMet(w)) return;
	const exit = w.level.exit;
	if (exit && !near(middle(k), { x: exit.x, y: exit.y - 12 }, 18)) return;
	w.mode = 'clear';
	cue(w, 'clear');
}
