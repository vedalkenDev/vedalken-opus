/**
 * Roguelike progression. Stardust is earned at the end of every finished run and spent on a skill
 * tree; each node adds an upgrade to the pool a run draws its three-choice offers from. Upgrades
 * themselves last only for the run they are picked in. Storage is untrusted, as with the scoreboard.
 */

import { checkpoint, type Game, type Outcome, type Reached } from './sim.ts';
import { isUnlockableShip, SHIPS, type ShipId, type UnlockableShip } from './ships.ts';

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
	| 'rail' | 'caliber' | 'pursuit' | 'sunder'
	| 'intercept' | 'profile' | 'reboot'
	| 'scoop' | 'brake' | 'vent'
	| 'climb' | 'skim' | 'breakaway' | 'boost' | 'longdash' | 'phase'
	| 'vernier'
	| 'recoil'
	| 'lining'
	| 'breach' | 'quarry' | 'revenant' | 'scrapguard' | 'retrojets' | 'grounding';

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
	lucky: { id: 'lucky', name: 'salvager', text: 'add 2.5 percentage points to carrier drop odds, up to 15%', max: 2, apply: (g) => void (g.mods.luck += 0.025) },
	rail: { id: 'rail', name: 'rail accelerator', text: 'bolts reach the target 30% faster', max: 1, apply: (g) => void (g.mods.boltSpeed += 0.3) },
	caliber: { id: 'caliber', name: 'broad bolts', text: 'a larger bolt catches ordinary enemies near either edge', max: 1, apply: (g) => void (g.mods.caliber += 2.5) },
	pursuit: { id: 'pursuit', name: 'pursuit fire', text: 'deal 50% more damage to diving and returning enemies', max: 1, apply: (g) => void (g.mods.pursuit += 0.5) },
	sunder: { id: 'sunder', name: 'sunder rounds', text: 'ignore up to 15 percentage points of wisp and warden armour', max: 1, apply: (g) => void (g.mods.armorCut += 0.15) },
	intercept: { id: 'intercept', name: 'point defence', text: 'intercept one bullet per wave and gain brief cover', max: 1, apply: (g) => { g.mods.pointDefense = true; g.intercept = true; } },
	profile: { id: 'profile', name: 'narrow profile', text: 'bullets and diving ships need a closer hit to reach you', max: 1, apply: (g) => void (g.mods.slim += 1.5) },
	reboot: { id: 'reboot', name: 'quick reboot', text: 'respawn half a second sooner After losing a life', max: 1, apply: (g) => void (g.mods.reboot += 0.5) },
	scoop: { id: 'scoop', name: 'wide scoop', text: 'collect falling pickups from farther away', max: 1, apply: (g) => void (g.mods.scoop += 8) },
	brake: { id: 'brake', name: 'salvage brake', text: 'uncollected pickups fall 30% slower', max: 1, apply: (g) => void (g.mods.dropSlow += 0.3) },
	vent: { id: 'vent', name: 'vent pulse', text: 'collecting a pickup clears nearby enemy bullets', max: 1, apply: (g) => void (g.mods.vent = true) },
	climb: { id: 'climb', name: 'vertical trim', text: 'move 18% faster up and down', max: 1, apply: (g) => void (g.mods.climb += 0.18) },
	skim: { id: 'skim', name: 'frontline jets', text: 'fly faster near the top of the flight zone', max: 1, apply: (g) => void (g.mods.skim += 0.18) },
	breakaway: { id: 'breakaway', name: 'breakaway', text: 'fly faster during the cover you get after a hit', max: 1, apply: (g) => void (g.mods.breakaway += 0.22) },
	boost: { id: 'boost', name: 'flight boost', text: 'double-tap or double-flick to dash without a pickup, with a 1.6s recharge', max: 1, apply: (g) => void (g.mods.boost = true) },
	longdash: { id: 'longdash', name: 'long burn', text: 'a dash from a pickup or flight boost lasts 25% longer', max: 1, apply: (g) => void (g.mods.dashLength += 0.04) },
	phase: { id: 'phase', name: 'phase drive', text: 'dash through enemy bullets with a pickup or flight boost', max: 1, apply: (g) => void (g.mods.phase = true) },
	vernier: { id: 'vernier', name: 'vernier jets', text: 'fly 4% faster', max: null, apply: (g) => void (g.mods.speed += 0.04) },
	recoil: { id: 'recoil', name: 'recoil damper', text: 'fire 3% faster', max: null, apply: (g) => void (g.mods.fireRate += 0.03) },
	breach: { id: 'breach', name: 'Open wound', text: 'Bolts deal 25% more damage to an open boss. Multi-shot volleys share their usual damage cap.', max: 1, apply: (g) => void (g.mods.breach = true) },
	quarry: { id: 'quarry', name: 'Quarry charge', text: 'Bolts chip large rocks and pressure pods twice. Each hit still stops the bolt.', max: 1, apply: (g) => void (g.mods.quarry = true) },
	revenant: { id: 'revenant', name: 'Last light', text: 'After losing a life, your next three formation volleys deal +0.5 damage per bolt.', max: 1, apply: (g) => void (g.mods.revenant = true) },
	scrapguard: { id: 'scrapguard', name: 'Scrap guard', text: 'Destroy 10 enemies in a formation to earn one extra shield until it ends.', max: 1, apply: (g) => void (g.mods.scrapguard = true) },
	retrojets: { id: 'retrojets', name: 'Retro jets', text: 'Retreat down the field 20% faster per level. Stacks with vertical trim.', max: 2, apply: (g) => void (g.mods.retrojets += 0.2) },
	grounding: {
		id: 'grounding', name: 'Grounding mesh', text: 'Blocks one fissure or planet boss hit per planet. Your other shields stay charged.',
		max: 1, apply: (g) => { g.mods.grounding = true; g.refits.grounded = true; }
	},
	lining: { id: 'lining', name: 'hull lining', text: 'stay untouchable 0.2s longer after a hit', max: null, apply: (g) => void (g.mods.guard += 0.2) }
};

/** In every run's pool from the first. */
const REFITS = new Set<UpgradeId>(['breach', 'quarry', 'revenant', 'scrapguard', 'retrojets', 'grounding']);
export const STARTER: readonly UpgradeId[] = ['thrusters', 'trigger', 'magazine', ...REFITS];

/** Repeatable upgrades fill any slots left after the available starter and unlocked upgrades. */
const FALLBACK: readonly UpgradeId[] = ['vernier', 'recoil', 'lining'];

export type Branch = 'weapons' | 'hull' | 'salvage' | 'flight';
export const BRANCHES: readonly Branch[] = ['weapons', 'hull', 'salvage', 'flight'];

/** A skill-tree node unlocks the upgrade of the same id. */
export type Skill = { id: UpgradeId; branch: Branch; cost: number; needs: UpgradeId | null };

export const TREE: readonly Skill[] = [
	{ id: 'twin', branch: 'weapons', cost: 40, needs: null },
	{ id: 'pierce', branch: 'weapons', cost: 90, needs: 'twin' },
	{ id: 'rail', branch: 'weapons', cost: 135, needs: 'pierce' },
	{ id: 'caliber', branch: 'weapons', cost: 35, needs: null },
	{ id: 'pursuit', branch: 'weapons', cost: 75, needs: 'caliber' },
	{ id: 'sunder', branch: 'weapons', cost: 115, needs: 'pursuit' },
	{ id: 'shield', branch: 'hull', cost: 40, needs: null },
	{ id: 'afterimage', branch: 'hull', cost: 70, needs: 'shield' },
	{ id: 'reserve', branch: 'hull', cost: 120, needs: 'afterimage' },
	{ id: 'intercept', branch: 'hull', cost: 45, needs: null },
	{ id: 'profile', branch: 'hull', cost: 85, needs: 'intercept' },
	{ id: 'reboot', branch: 'hull', cost: 125, needs: 'profile' },
	{ id: 'magnet', branch: 'salvage', cost: 30, needs: null },
	{ id: 'linger', branch: 'salvage', cost: 60, needs: 'magnet' },
	{ id: 'lucky', branch: 'salvage', cost: 100, needs: 'linger' },
	{ id: 'scoop', branch: 'salvage', cost: 30, needs: null },
	{ id: 'brake', branch: 'salvage', cost: 65, needs: 'scoop' },
	{ id: 'vent', branch: 'salvage', cost: 110, needs: 'brake' },
	{ id: 'climb', branch: 'flight', cost: 35, needs: null },
	{ id: 'skim', branch: 'flight', cost: 70, needs: 'climb' },
	{ id: 'breakaway', branch: 'flight', cost: 110, needs: 'skim' },
	{ id: 'boost', branch: 'flight', cost: 50, needs: null },
	{ id: 'longdash', branch: 'flight', cost: 90, needs: 'boost' },
	{ id: 'phase', branch: 'flight', cost: 135, needs: 'longdash' }
];

const SKILL = new Map(TREE.map((s) => [s.id, s]));

type Fleet = { unlocked: UnlockableShip[]; selected: ShipId };
export type Progress = { dust: number; unlocked: UpgradeId[]; persistent: boolean; fleet?: Fleet };

export function purchaseShip(p: Progress, id: ShipId): Progress {
	if (id === 'basic' || p.fleet?.unlocked.includes(id) || p.dust < SHIPS[id].cost) return p;
	return { ...p, dust: p.dust - SHIPS[id].cost, fleet: { unlocked: [...(p.fleet?.unlocked ?? []), id], selected: p.fleet?.selected ?? 'basic' } };
}

export function selectShip(p: Progress, id: ShipId): Progress {
	if (id === (p.fleet?.selected ?? 'basic') || (id !== 'basic' && !p.fleet?.unlocked.includes(id))) return p;
	return { ...p, fleet: { unlocked: p.fleet?.unlocked ?? [], selected: id } };
}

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
export function offer(unlocked: readonly UpgradeId[], picks: Picks, random: () => number, seen?: ReadonlySet<UpgradeId>, eligible?: (id: UpgradeId) => boolean): UpgradeId[] {
	const left = pool(unlocked, picks).filter((id) => eligible?.(id) ?? true);
	const fallback = [...FALLBACK];
	const out: UpgradeId[] = [];
	while (out.length < CHOICES) {
		const fresh = seen && out.length < CHOICES - 1 ? left.filter((id) => (SKILL.has(id) || REFITS.has(id)) && !seen.has(id)) : [];
		const options = fresh.length ? fresh : left.length ? left : fallback;
		const id = options[Math.floor(random() * options.length)];
		const source = left.length ? left : fallback;
		source.splice(source.indexOf(id), 1);
		out.push(id);
	}
	return out;
}

/** Applies a picked upgrade to the run and returns the new pick counts. */
export function take(g: Game, picks: Picks, id: UpgradeId): Picks {
	const upgrade = UPGRADES[id];
	const level = picks[id] ?? 0;
	if (upgrade.max !== null && level >= upgrade.max) return picks;
	upgrade.apply(g);
	return { ...picks, [id]: level + 1 };
}

const STORED_SKILLS = new Set<unknown>(TREE.map(({ id }) => id));
const isUpgrade = (v: unknown): v is UpgradeId => STORED_SKILLS.has(v);

/** Accepts anything. Keeps only known nodes whose prerequisite is also kept. */
export function parseProgress(raw: unknown): Omit<Progress, 'persistent'> {
	if (typeof raw !== 'object' || raw === null) return { dust: 0, unlocked: [] };
	const r = raw;
	const dust = 'dust' in r && typeof r.dust === 'number' && Number.isInteger(r.dust) && r.dust >= 0 ? Math.min(MAX_DUST, r.dust) : 0;
	const listed = new Set('unlocked' in r && Array.isArray(r.unlocked) ? r.unlocked.filter(isUpgrade) : []);
	// Tree order puts every prerequisite before its dependents.
	const unlocked: UpgradeId[] = [];
	for (const s of TREE) if (listed.has(s.id) && (!s.needs || unlocked.includes(s.needs))) unlocked.push(s.id);
	if (!('fleet' in r) || typeof r.fleet !== 'object' || r.fleet === null) return { dust, unlocked };
	const f = r.fleet;
	const ships = 'unlocked' in f && Array.isArray(f.unlocked) ? [...new Set(f.unlocked.filter(isUnlockableShip))] : [];
	const selected = 'selected' in f && isUnlockableShip(f.selected) && ships.includes(f.selected) ? f.selected : 'basic';
	return { dust, unlocked, fleet: { unlocked: ships, selected } };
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
	memory = parseProgress(p);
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
