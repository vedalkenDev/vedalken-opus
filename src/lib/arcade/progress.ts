/**
 * Roguelike progression. Stardust is earned at the end of every finished run and spent in a small
 * shop; each node adds an upgrade to the pool a run draws its three-choice offers from. Upgrades
 * themselves last only for the run they are picked in. Storage is untrusted, as with the scoreboard.
 */

import { checkpoint, gainPower, POWER_TIME, type Game, type Outcome, type Reached } from './sim.ts';
import { isUnlockableShip, SHIPS, type ShipId, type UnlockableShip } from './ships.ts';

export const PROGRESS_KEY = 'cosmic-arcade:progress:v1';
export const CHOICES = 3;
const MAX_DUST = 1e7;

export type UpgradeId =
	| 'thrusters' | 'shield' | 'twin'
	| 'pierce' | 'reserve' | 'boost'
	| 'rapidcache' | 'spreadcache';

/** What an upgrade is for. An offer shows different roles before it repeats one. */
export type Role = 'attack' | 'defense' | 'mobility';

export type Upgrade = {
	id: UpgradeId;
	name: string;
	role: Role;
	/** What one level does, in one short sentence. */
	text: string;
	/** Levels a single run can stack. Null for repeatable supplies. */
	max: number | null;
	apply: (g: Game) => void;
};

export const UPGRADES: Record<UpgradeId, Upgrade> = {
	twin: { id: 'twin', role: 'attack', name: 'Twin shot', text: 'Every shot fires as a pair.', max: 1, apply: (g) => void (g.mods.twin = true) },
	pierce: { id: 'pierce', role: 'attack', name: 'Piercing', text: 'Shots pass through one more enemy.', max: 2, apply: (g) => void (g.mods.pierce += 1) },
	shield: {
		id: 'shield', role: 'defense', name: 'Shield', text: 'Block one more hit per wave.', max: 2,
		apply: (g) => { g.mods.shields += 1; g.shield += 1; }
	},
	reserve: { id: 'reserve', role: 'defense', name: 'Extra life', text: 'Add one spare ship.', max: null, apply: (g) => void (g.lives += 1) },
	thrusters: { id: 'thrusters', role: 'mobility', name: 'Speed up', text: 'Fly faster.', max: 3, apply: (g) => void (g.mods.speed += 0.12) },
	boost: { id: 'boost', role: 'mobility', name: 'Dash drive', text: 'Dash without a pickup.', max: 1, apply: (g) => void (g.mods.boost = true) },
	rapidcache: { id: 'rapidcache', role: 'attack', name: 'Rapid fire', text: `Fire faster for ${POWER_TIME} seconds.`, max: null, apply: (g) => gainPower(g, 'rapid', true) },
	spreadcache: { id: 'spreadcache', role: 'attack', name: 'Spread shot', text: `Fire a fan of shots for ${POWER_TIME} seconds.`, max: null, apply: (g) => gainPower(g, 'spread', true) },
};

/** In every run's pool from the first. */
export const STARTER: readonly UpgradeId[] = ['thrusters', 'shield', 'twin'];

/**
 * Repeatable supplies can still help after every permanent upgrade has reached its cap.
 */
export const SUPPLIES: readonly UpgradeId[] = ['rapidcache', 'spreadcache', 'reserve'];

/** A shop node adds the upgrade of the same id to every later run's pool. */
export type Skill = { id: UpgradeId; cost: number };

export const TREE: readonly Skill[] = [
	{ id: 'boost', cost: 50 },
	{ id: 'pierce', cost: 90 },
];

/**
 * Stardust paid for nodes of the earlier, larger tree. Some upgrades are now free and others
 * left the game. A save that still lists any of them gets its stardust back once, when it is read.
 */
const RETIRED: Readonly<Record<string, number>> = {
	twin: 40, shield: 40, reserve: 120, magnet: 30, rail: 135, caliber: 35, pursuit: 75, sunder: 115, afterimage: 70, intercept: 45, profile: 85,
	reboot: 125, linger: 60, lucky: 100, scoop: 30, brake: 65, vent: 110, climb: 35, skim: 70, breakaway: 110, longdash: 90, phase: 135
};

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

export type SkillState = 'owned' | 'open' | 'short';

export function skillState(p: Progress, id: UpgradeId): SkillState {
	const skill = SKILL.get(id);
	if (!skill || p.unlocked.includes(id)) return 'owned';
	return p.dust >= skill.cost ? 'open' : 'short';
}

/** Spends stardust on a node. Returns the progress unchanged when the node cannot be bought. */
export function unlock(p: Progress, id: UpgradeId): Progress {
	const skill = SKILL.get(id);
	if (!skill || skillState(p, id) !== 'open') return p;
	return { ...p, dust: p.dust - skill.cost, unlocked: [...p.unlocked, id] };
}

/** Returns every node's stardust and clears the shop. */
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
	return [...STARTER, ...TREE.map((s) => s.id).filter((id) => unlocked.includes(id))].filter((id) => (picks[id] ?? 0) < (UPGRADES[id].max ?? Infinity));
}

/** Mix available roles across three cards. A spare ship is guaranteed when hurt or fully upgraded. */
export function offer(unlocked: readonly UpgradeId[], picks: Picks, random: () => number, hurt = false): UpgradeId[] {
	const left = [...pool(unlocked, picks), ...SUPPLIES.filter((id) => id !== 'reserve')];
	const extraLife = hurt || left.length < CHOICES;
	const out: UpgradeId[] = extraLife ? ['reserve'] : [];
	while (out.length < CHOICES) {
		const fresh = left.filter((id) => !out.some((pick) => UPGRADES[pick].role === UPGRADES[id].role));
		const options = fresh.length ? fresh : left;
		const id = options[Math.floor(random() * options.length)];
		left.splice(left.indexOf(id), 1);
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

const isSkill = (v: unknown): v is UpgradeId => typeof v === 'string' && SKILL.has(v as UpgradeId);

/** Accepts anything. Keeps known shop nodes and returns stardust for retired ones. */
export function parseProgress(raw: unknown): Omit<Progress, 'persistent'> {
	if (typeof raw !== 'object' || raw === null) return { dust: 0, unlocked: [] };
	const r = raw;
	const stored = 'dust' in r && typeof r.dust === 'number' && Number.isInteger(r.dust) && r.dust >= 0 ? Math.min(MAX_DUST, r.dust) : 0;
	const listed = new Set('unlocked' in r && Array.isArray(r.unlocked) ? r.unlocked : []);
	const unlocked = TREE.map(({ id }) => id).filter((id) => listed.has(id));
	let returned = 0;
	for (const id of listed) if (typeof id === 'string' && !isSkill(id) && Object.hasOwn(RETIRED, id)) returned += RETIRED[id];
	const dust = Math.min(MAX_DUST, stored + returned);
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
		// Writes back at once, so stardust for retired nodes is returned only once.
		const clean = JSON.stringify(memory);
		if (text !== null && text !== clean) s.setItem(PROGRESS_KEY, clean);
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
