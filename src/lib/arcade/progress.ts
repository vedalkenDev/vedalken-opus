/**
 * Roguelike progression. Stardust is earned at the end of every finished run and spent on a skill
 * tree; each node adds an upgrade to the pool a run draws its three-choice offers from. Upgrades
 * themselves last only for the run they are picked in. Storage is untrusted, as with the scoreboard.
 */

import { checkpoint, type Game, type Outcome, type Reached } from './sim.ts';

export const PROGRESS_KEY = 'cosmic-arcade:progress:v1';
export const CHOICES = 3;
const MAX_DUST = 1e7;

export type UpgradeId =
	| 'thrusters'
	| 'trigger'
	| 'magazine'
	| 'twin'
	| 'pierce'
	| 'shield'
	| 'afterimage'
	| 'reserve'
	| 'magnet'
	| 'linger'
	| 'lucky'
	| 'vernier'
	| 'recoil'
	| 'lining';

export type Upgrade = {
	id: UpgradeId;
	name: string;
	/** What one level does, in words. */
	text: string;
	/** Levels a single run can stack. Null for repeatable upgrades. */
	max: number | null;
	apply: (g: Game) => void;
};

export const UPGRADES: Record<UpgradeId, Upgrade> = {
	thrusters: { id: 'thrusters', name: 'thrusters', text: 'fly 12% faster', max: 3, apply: (g) => void (g.mods.speed += 0.12) },
	trigger: { id: 'trigger', name: 'hair trigger', text: 'fire 15% faster', max: 3, apply: (g) => void (g.mods.fireRate += 0.15) },
	magazine: { id: 'magazine', name: 'magazine', text: 'one more shot on screen', max: 2, apply: (g) => void (g.mods.shotCap += 1) },
	twin: { id: 'twin', name: 'twin cannons', text: 'every shot fires as a pair', max: 1, apply: (g) => void (g.mods.twin = true) },
	pierce: { id: 'pierce', name: 'piercing rounds', text: 'shots pass through one more enemy', max: 2, apply: (g) => void (g.mods.pierce += 1) },
	shield: {
		id: 'shield',
		name: 'deflector',
		text: 'a shield charge that takes one hit, restored each wave',
		max: 2,
		apply: (g) => {
			g.mods.shields += 1;
			g.shield += 1;
		}
	},
	afterimage: { id: 'afterimage', name: 'afterimage', text: 'stay untouchable 0.8s longer after a hit', max: 2, apply: (g) => void (g.mods.guard += 0.8) },
	reserve: { id: 'reserve', name: 'reserve hull', text: 'one extra life', max: 1, apply: (g) => void (g.lives += 1) },
	magnet: { id: 'magnet', name: 'tractor beam', text: 'pickups drift to the ship from further away', max: 2, apply: (g) => void (g.mods.magnet += 40) },
	linger: { id: 'linger', name: 'slow burn', text: 'pickups last 15s longer', max: 2, apply: (g) => void (g.mods.linger += 15) },
	lucky: { id: 'lucky', name: 'salvager', text: 'carriers drop their pickup 20% more often', max: 2, apply: (g) => void (g.mods.luck += 0.2) },
	vernier: { id: 'vernier', name: 'vernier jets', text: 'fly 4% faster', max: null, apply: (g) => void (g.mods.speed += 0.04) },
	recoil: { id: 'recoil', name: 'recoil damper', text: 'fire 3% faster', max: null, apply: (g) => void (g.mods.fireRate += 0.03) },
	lining: { id: 'lining', name: 'hull lining', text: 'stay untouchable 0.2s longer after a hit', max: null, apply: (g) => void (g.mods.guard += 0.2) }
};

/** In every run's pool from the first. */
export const STARTER: readonly UpgradeId[] = ['thrusters', 'trigger', 'magazine'];

/** Repeatable upgrades fill any slots left after the available starter and unlocked upgrades. */
const FALLBACK: readonly UpgradeId[] = ['vernier', 'recoil', 'lining'];

export type Branch = 'weapons' | 'hull' | 'salvage';
export const BRANCHES: readonly Branch[] = ['weapons', 'hull', 'salvage'];

/** A skill-tree node unlocks the upgrade of the same id. */
export type Skill = { id: UpgradeId; branch: Branch; cost: number; needs: UpgradeId | null };

export const TREE: readonly Skill[] = [
	{ id: 'twin', branch: 'weapons', cost: 40, needs: null },
	{ id: 'pierce', branch: 'weapons', cost: 90, needs: 'twin' },
	{ id: 'shield', branch: 'hull', cost: 40, needs: null },
	{ id: 'afterimage', branch: 'hull', cost: 70, needs: 'shield' },
	{ id: 'reserve', branch: 'hull', cost: 120, needs: 'afterimage' },
	{ id: 'magnet', branch: 'salvage', cost: 30, needs: null },
	{ id: 'linger', branch: 'salvage', cost: 60, needs: 'magnet' },
	{ id: 'lucky', branch: 'salvage', cost: 100, needs: 'linger' }
];

const SKILL = new Map(TREE.map((s) => [s.id, s]));

export type Progress = { dust: number; unlocked: UpgradeId[]; persistent: boolean };

export type SkillState = 'owned' | 'open' | 'short' | 'locked';

export function skillState(p: Progress, id: UpgradeId): SkillState {
	const skill = SKILL.get(id);
	if (!skill || p.unlocked.includes(id)) return 'owned';
	if (skill.needs && !p.unlocked.includes(skill.needs)) return 'locked';
	return p.dust >= skill.cost ? 'open' : 'short';
}

/** Spends stardust on a node. Returns the progress unchanged when the node cannot be bought. */
export function unlock(p: Progress, id: UpgradeId): Progress {
	const skill = SKILL.get(id);
	if (!skill || skillState(p, id) !== 'open') return p;
	return { ...p, dust: p.dust - skill.cost, unlocked: [...p.unlocked, id] };
}

/** Returns every node's stardust and clears the tree. */
export function refund(p: Progress): Progress {
	const spent = p.unlocked.reduce((sum, id) => sum + (SKILL.get(id)?.cost ?? 0), 0);
	return { ...p, dust: Math.min(MAX_DUST, p.dust + spent), unlocked: [] };
}

/** Stardust a finished run earns: a share of the score, more for getting further, a prize for winning. */
export function earned(result: { score: number; reached: Reached; outcome: Outcome }): number {
	return Math.floor(result.score / 100) + (checkpoint(result.reached) - 1) * 10 + (result.outcome === 'victory' ? 50 : 0);
}

export const deposit = (p: Progress, dust: number): Progress => ({ ...p, dust: Math.min(MAX_DUST, p.dust + Math.max(0, Math.floor(dust))) });

/** Levels picked so far this run. */
export type Picks = Partial<Record<UpgradeId, number>>;

/** The run's pool: starter upgrades plus every unlocked node, less anything already at its cap. */
export function pool(unlocked: readonly UpgradeId[], picks: Picks): UpgradeId[] {
	return [...STARTER, ...TREE.map((s) => s.id).filter((id) => unlocked.includes(id))].filter((id) => {
		const cap = UPGRADES[id].max;
		return cap !== null && (picks[id] ?? 0) < cap;
	});
}

/** Three distinct upgrades, with repeatable upgrades filling any gaps. `random` returns [0, 1). */
export function offer(unlocked: readonly UpgradeId[], picks: Picks, random: () => number): UpgradeId[] {
	const left = pool(unlocked, picks);
	const fallback = [...FALLBACK];
	const out: UpgradeId[] = [];
	while (out.length < CHOICES) {
		const options = left.length ? left : fallback;
		out.push(options.splice(Math.floor(random() * options.length), 1)[0]);
	}
	return out;
}

/** Applies a picked upgrade to the run and returns the new pick counts. */
export function take(g: Game, picks: Picks, id: UpgradeId): Picks {
	UPGRADES[id].apply(g);
	return { ...picks, [id]: (picks[id] ?? 0) + 1 };
}

const isUpgrade = (v: unknown): v is UpgradeId => typeof v === 'string' && SKILL.has(v as UpgradeId);

/** Accepts anything. Keeps only known nodes whose prerequisite is also kept. */
export function parseProgress(raw: unknown): Omit<Progress, 'persistent'> {
	if (typeof raw !== 'object' || raw === null) return { dust: 0, unlocked: [] };
	const r = raw as Record<string, unknown>;
	const dust = typeof r.dust === 'number' && Number.isInteger(r.dust) && r.dust >= 0 ? Math.min(MAX_DUST, r.dust) : 0;
	const listed = new Set(Array.isArray(r.unlocked) ? r.unlocked.filter(isUpgrade) : []);
	// Tree order puts every prerequisite before its dependents.
	const unlocked: UpgradeId[] = [];
	for (const s of TREE) if (listed.has(s.id) && (!s.needs || unlocked.includes(s.needs))) unlocked.push(s.id);
	return { dust, unlocked };
}

let memory: Omit<Progress, 'persistent'> = { dust: 0, unlocked: [] };
let broken = false;

function storage(): Storage | null {
	if (broken) return null;
	try {
		return globalThis.localStorage ?? null;
	} catch {
		broken = true;
		return null;
	}
}

export function loadProgress(): Progress {
	const s = storage();
	if (!s) return { ...memory, persistent: false };
	try {
		const text = s.getItem(PROGRESS_KEY);
		memory = text === null ? { dust: 0, unlocked: [] } : parseProgress(JSON.parse(text));
		return { ...memory, persistent: true };
	} catch {
		broken = true;
		return { ...memory, persistent: false };
	}
}

export function saveProgress(p: Progress): Progress {
	memory = { dust: p.dust, unlocked: [...p.unlocked] };
	const s = storage();
	if (!s) return { ...memory, persistent: false };
	try {
		s.setItem(PROGRESS_KEY, JSON.stringify(memory));
		return { ...memory, persistent: true };
	} catch {
		broken = true;
		return { ...memory, persistent: false };
	}
}
