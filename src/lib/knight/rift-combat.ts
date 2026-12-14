import type { Point } from './atlas.ts';
import { harmBoss } from './bosses.ts';
import { buried, harmFoe } from './foes.ts';
import { overlaps, STEP } from './physics.ts';
import { brand } from './runes.ts';
import { aim, burst, cue, middle, near, scaleFoe, shoot, type World } from './world.ts';

export const MUTATIONS = {
	ember: { name: 'Cinderheart', line: 'Cuts and shots set foes ablaze.' },
	frost: { name: 'Winterbite', line: 'Chill on hit. Burning, chilled targets take +2 damage.' },
	storm: { name: 'Chain lightning', line: 'Finishers arc to two nearby foes.' },
	void: { name: 'Event horizon', line: 'Finishers open a gravity well that pulls and bursts.' },
	crescent: { name: 'Moon edge', line: 'Every swing sends out a flying blade.' },
	fork: { name: 'Trinary', line: 'Fire two extra bolts in a fan.' },
	prism: { name: 'Sun lance', line: 'Bolts and flying blades pierce guards and foes.' },
	comet: { name: 'Comet trail', line: 'Dash through enemies to cut each once.' },
	salvo: { name: 'Starburst', line: 'Dashing sprays eight shards around you.' },
	flux: { name: 'Slipstream', line: 'Dash sooner and refill one cell on dash.' },
	surge: { name: 'Overload', line: 'Every fifth chain hit deals +5 damage.' },
	mirror: { name: 'Mirror edge', line: 'Swat enemy shots back with your weapon.' }
};
export type Mutation = keyof typeof MUTATIONS;

export const AFFIXES = {
	shower: { name: 'Starfall', line: 'Three marked stars rain down on your last position.' },
	nova: { name: 'Supernova', line: 'A ring of stars erupts from the marked spot.' },
	hunter: { name: 'Deadeye', line: 'A fast dart follows the marked line.' },
	mine: { name: 'Sporeborn', line: 'Leaves a bursting mine where you stood.' }
};
export type Affix = keyof typeof AFFIXES;

type Options = { depth: number; mutations: Mutation[]; affix?: Affix; elite: boolean };
type Shot = Point & { vx: number; vy: number };
export type Astral = {
	powers: Set<Mutation>;
	scale: number;
	elite?: number;
	affix?: Affix;
	dashHits: Set<number>;
	shots: Shot[];
	clock: number;
	interval: number;
};

export function empower(w: World, { depth, mutations, affix, elite }: Options): void {
	const champion = elite ? w.foes.find(f => !buried(f)) ?? w.foes[0] : undefined;
	// Blade ranks and mutations come quickly on the first ascent. Endless rooms keep growing after the draft runs out.
	const scale = 1 + Math.min(17, depth - 1) * .1 + Math.max(0, depth - 18) * .045;
	w.astral = {
		powers: new Set(mutations), scale, elite: champion?.id, affix,
		dashHits: new Set(), shots: [], clock: 1.2, interval: Math.max(2.2, 3.8 - depth * .05)
	};
	for (const f of w.foes) scaleFoe(f, f === champion ? scale * 2 : scale);
}

function ring(from: Point, speed: number): Shot[] {
	return Array.from({ length: 8 }, (_, i) => ({
		...from, vx: speed * Math.cos(i * Math.PI / 4), vy: speed * Math.sin(i * Math.PI / 4)
	}));
}

function pattern(affix: Affix, from: Point, hero: Point): Shot[] {
	switch (affix) {
		case 'shower':
			return [-34, 0, 34].map(dx => ({ x: hero.x + dx, y: hero.y - 54, vx: 0, vy: 132 }));
		case 'nova':
			return ring(from, 88);
		case 'hunter':
			return [{ ...from, ...aim(from, hero, 186) }];
		case 'mine':
			return [{ ...hero, vx: 0, vy: 0 }];
	}
}

export function stepAffix(w: World, a: Astral) {
	if (!a.affix) return;
	const source = w.boss ?? w.foes.find(f => f.id === a.elite);
	const hero = middle(w.knight);
	if (!source || source.hp <= 0 || ('kind' in source && (buried(source) || !near(middle(source), hero, 150)))) {
		a.shots = [];
		a.clock = 1.2;
		return;
	}
	a.clock -= STEP;
	if (a.clock > 0) return;
	if (!a.shots.length) {
		a.shots = pattern(a.affix, middle(source), hero);
		a.clock = .8;
		cue(w, 'warning');
		return;
	}
	const mine = a.affix === 'mine';
	for (const shot of a.shots) shoot(w, 'foe', mine ? 'mine' : 'star', shot, shot, { life: mine ? .9 : 1.7 });
	a.shots = [];
	a.clock = a.interval;
	cue(w, 'blast');
}

export function astralAct(w: World, a: Astral) {
	const k = w.knight;
	const p = a.powers;
	const c = middle(k);
	if (k.struck && p.has('crescent')) {
		const vy = k.struck === 'up' ? -200 : k.struck === 'plunge' ? 200 : 0;
		shoot(w, 'knight', 'blade', c, { vx: vy ? 0 : k.face * 200, vy }, { damage: 2, life: .65 });
	}
	if (k.fired && p.has('fork')) {
		for (const vy of [-62, 62]) shoot(w, 'knight', 'bolt', c, { vx: k.face * 215, vy }, { damage: k.fired === 'charged' ? 3 : 1 });
	}
	if (k.dashed) {
		a.dashHits.clear();
		if (p.has('flux')) {
			k.dashCool *= .7;
			k.cells = Math.min(k.gear.cells, k.cells + 1);
			burst(w, c, 'teal', 8, 'ring');
		}
		if (p.has('salvo')) {
			for (const shot of ring(c, 176)) shoot(w, 'knight', 'bolt', c, shot, { damage: 2, life: .55 });
		}
	}
	if (!p.has('comet') || k.dash <= 0) return;
	const damage = k.gear.blade + 1;
	for (const f of [...w.foes]) {
		if (f.hp <= 0 || buried(f) || a.dashHits.has(f.id) || !overlaps(k, f)) continue;
		a.dashHits.add(f.id);
		if (harmFoe(w, f, damage, c, true)) brand(w, f, middle(f));
	}
	const b = w.boss;
	if (b && !a.dashHits.has(-1) && overlaps(k, b)) {
		a.dashHits.add(-1);
		if (harmBoss(w, damage, true)) brand(w, b, middle(b));
	}
}
