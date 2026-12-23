import { collection, fleetClears, type Collection } from './relics.ts';
import { decodeSave } from './storage.ts';
import { RANKS, parseLogbook, type Logbook } from './mastery.ts';
import { CAMPAIGNS, type CampaignId } from './campaigns.ts';
import { CHECKPOINTS, type Checkpoint } from './missions.ts';
import { MODULES, MODULE_IDS, SHOP, type ModuleId } from './modules.ts';
import type { Game } from './world.ts';
export type { UpgradeId } from './modules.ts';
import { isUnlockableShip, SHIPS, type ShipId, type UnlockableShip } from './ships.ts';

export const PROGRESS_KEY = 'cosmic-arcade:progress:v1';

const MAX_DUST = 1e7;
type RecordBook = Partial<Record<CampaignId, { medals: number[]; from: Checkpoint; cleared: boolean; overdrive: boolean }>>;
type Fleet = { unlocked: UnlockableShip[]; selected: ShipId };
export type Progress = { relics?: Collection; logbook?: Logbook; plans?: boolean; dust: number; unlocked: ModuleId[]; persistent: boolean; fleet?: Fleet; records?: RecordBook };

export const pool = (p: Progress) => MODULE_IDS.filter((id) => MODULES[id].cost === 0 || p.unlocked.includes(id));

export function unlock(p: Progress, id: ModuleId): Progress {
	const cost = MODULES[id].cost;
	if (!cost || p.unlocked.includes(id) || p.dust < cost) return p;
	return { ...p, dust: p.dust - cost, unlocked: [...p.unlocked, id] };
}

export function refund(p: Progress): Progress {
	const spent = p.unlocked.reduce((sum, id) => sum + MODULES[id].cost, 0);
	return { ...p, dust: Math.min(MAX_DUST, p.dust + spent), unlocked: [] };
}

export function recordClear(p: Progress, g: Game): Progress {
	if (g.inVault) return { ...p, plans: true };
	const id = g.ship.id;
	const log = p.logbook?.[id];
	const logbook = { ...p.logbook, [id]: { ...log, clears: (log?.clears ?? 0) + 1, choices: log?.choices ?? RANKS.map(() => null) } };
	const { campaign, wave } = g.legs[g.leg];
	const old = p.records?.[campaign];
	const at = wave === 'boss' ? 9 : wave;
	const medals = old?.medals.slice() ?? Array(10).fill(0);
	medals[at] |= g.medals[g.leg];
	const run = g.mission.kind === 'campaign';
	const from = CHECKPOINTS.filter((n) => n <= Math.max(old?.from ?? 0, run ? at + 1 : 0)).at(-1)!;
	const cleared = !!old?.cleared || (run && wave === 'boss');
	const overdrive = !!old?.overdrive || (g.mission.kind === 'campaign' && g.mission.overdrive && wave === 'boss');
	return { ...p, logbook, records: { ...p.records, [campaign]: { medals, from, cleared, overdrive } } };
}

export const earned = (g: Game) => g.dust + Math.floor(g.score / 100) + (g.stage.kind === 'ended' && g.stage.outcome === 'victory' ? 50 : 0);
export const deposit = (p: Progress, dust: number): Progress => ({ ...p, dust: Math.min(MAX_DUST, p.dust + Math.max(0, Math.floor(dust))) });

export function requirement(p: Progress, id: ShipId) {
	if (id === 'rook' && !Object.values(p.records ?? {}).some(r => r.cleared)) return 'Clear a campaign guardian';
	if (id === 'moth' && !p.plans) return 'Recover the plans in a Deep Run vault';
}

export function purchaseShip(p: Progress, id: ShipId): Progress {
	if (id === 'basic' || requirement(p, id) || p.fleet?.unlocked.includes(id) || p.dust < SHIPS[id].cost) return p;
	return { ...p, dust: p.dust - SHIPS[id].cost, fleet: { unlocked: [...(p.fleet?.unlocked ?? []), id], selected: p.fleet?.selected ?? 'basic' } };
}

export function selectShip(p: Progress, id: ShipId): Progress {
	if (id === (p.fleet?.selected ?? 'basic') || (id !== 'basic' && !p.fleet?.unlocked.includes(id))) return p;
	return { ...p, fleet: { unlocked: p.fleet?.unlocked ?? [], selected: id } };
}

/**
 * Stardust paid for nodes of the earlier, larger tree. Some upgrades are now free and others
 * left the game. A save that still lists any of them gets its stardust back once, when it is read.
 */
const RETIRED: Readonly<Record<string, number>> = {
	twin: 40, shield: 40, reserve: 120, magnet: 30, rail: 135, caliber: 35, pursuit: 75, sunder: 115, afterimage: 70, intercept: 45, profile: 85,
	reboot: 125, linger: 60, lucky: 100, scoop: 30, brake: 65, vent: 110, climb: 35, skim: 70, breakaway: 110, longdash: 90, phase: 135
};

/** Accepts anything. Keeps known shop nodes and returns stardust for retired ones. */
export function parseProgress(raw: unknown): Omit<Progress, 'persistent'> {
	if (typeof raw !== 'object' || raw === null) return { dust: 0, unlocked: [] };
	const r = raw;
	const stored = 'dust' in r && typeof r.dust === 'number' && Number.isInteger(r.dust) && r.dust >= 0 ? Math.min(MAX_DUST, r.dust) : 0;
	const listed = new Set('unlocked' in r && Array.isArray(r.unlocked) ? r.unlocked : []);
	// The retired magnet cost 30. New purchases carry a records object, even before the first clear.
	const modern = 'records' in r;
	const unlocked = SHOP.filter((id) => listed.has(id) && (id !== 'magnet' || modern));
	let returned = 0;
	for (const id of listed) if (typeof id === 'string' && !unlocked.some((item) => item === id) && Object.hasOwn(RETIRED, id)) returned += RETIRED[id];
	const dust = Math.min(MAX_DUST, stored + returned);
	const records: RecordBook = {};
	if ('records' in r && r.records && typeof r.records === 'object') {
		for (const { id } of CAMPAIGNS) {
			const row = (r.records as Record<string, unknown>)[id];
			if (!row || typeof row !== 'object') continue;
			const list = 'medals' in row && Array.isArray(row.medals) ? row.medals : [];
			records[id] = {
				medals: Array.from({ length: 10 }, (_, i) => Number.isInteger(list[i]) && list[i] >= 0 && list[i] <= 7 ? list[i] : 0),
				from: CHECKPOINTS.find((n) => 'from' in row && n === row.from) ?? 0,
				cleared: 'cleared' in row && row.cleared === true,
				overdrive: 'overdrive' in row && row.overdrive === true
			};
		}
	}
	const logbook = parseLogbook('logbook' in r ? r.logbook : null);
	const saved = { dust, unlocked, records, logbook,
		...('relics' in r && { relics: collection(r.relics, fleetClears(logbook)) }), plans: 'plans' in r && r.plans === true };
	if (!('fleet' in r) || typeof r.fleet !== 'object' || r.fleet === null) return saved;
	const f = r.fleet;
	const ships = 'unlocked' in f && Array.isArray(f.unlocked) ? [...new Set(f.unlocked.filter(isUnlockableShip))] : [];
	const selected = 'selected' in f && isUnlockableShip(f.selected) && ships.includes(f.selected) ? f.selected : 'basic';
	return { ...saved, fleet: { unlocked: ships, selected } };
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
		const raw = decodeSave(text);
		memory = parseProgress(raw);
		// Writes back at once, so stardust for retired nodes is returned only once.
		const clean = JSON.stringify(memory);
		if (raw !== undefined && text !== clean) s.setItem(PROGRESS_KEY, clean);
		return { ...memory, persistent: true };
	} catch {
		broken = true;
		return { ...memory, persistent: false };
	}
}

export function saveProgress(p: Progress): Progress {
	memory = parseProgress({ ...p, records: p.records ?? {} });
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
