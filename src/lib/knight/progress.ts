/**
 * The campaign save. `stage`, `beacon`, `upgrades`, `cleared` and `ward` are the fields the first
 * release wrote, under the same key, and still describe the furthest keep. The rest is the star chart.
 */
import type { UpgradeId } from './atlas.ts';
import { CHARM_IDS, CHARMS, fitCharms, type CharmId } from './charms.ts';
import { KEEPS, LAST_KEEP, UPGRADES } from './keeps.ts';
import { keepOf, MISSIONS, missionsIn, SORTIES } from './missions.ts';
import { PARS } from './pars.ts';
import type { Gear } from './physics.ts';
import { fitUpgrade } from './sim.ts';
import { featMet } from './tasks.ts';
import type { Mission, Outfit, World } from './world.ts';

export const SAVE_KEY = 'cosmic-knight:campaign:v1';

/** A cleared mission. A clear is worth one mark, and the par and the feat one more each. */
export type Entry = { best: number | null; par: boolean; feat: boolean };
export type Campaign = {
	stage: number;
	beacon: number;
	upgrades: UpgradeId[];
	cleared: boolean;
	ward: boolean;
	/** The furthest keep an older save had already reached. It stays open without its sorties. */
	pass: number;
	log: Record<string, Entry>;
	owned: CharmId[];
	worn: CharmId[];
};
export const beginning = (): Campaign => ({
	stage: 0,
	beacon: -1,
	upgrades: [],
	cleared: false,
	ward: false,
	pass: -1,
	log: {},
	owned: [],
	worn: []
});

const SORTIES_FOR_KEEP = 5;
const AHEAD = 3;

export const sortiesCleared = (save: Campaign, sector: number) =>
	missionsIn(sector).filter((m) => m.slot < SORTIES && save.log[m.id]).length;
export const sortiesNeeded = (save: Campaign, sector: number) =>
	sector <= Math.max(save.pass, save.stage - 1) ? 0 : Math.max(0, SORTIES_FOR_KEEP - sortiesCleared(save, sector));

/** Sorties open three ahead of the last one cleared. A keep opens after any five. */
export function isOpen(save: Campaign, m: Mission): boolean {
	if (m.sector > save.stage) return false;
	return m.slot === SORTIES ? sortiesNeeded(save, m.sector) === 0 : m.slot < sortiesCleared(save, m.sector) + AHEAD;
}

const worth = (e: Entry) => 1 + Number(e.par) + Number(e.feat);
export const marksOf = (save: Campaign) => Object.values(save.log).reduce((n, e) => n + worth(e), 0);
export const MARKS = MISSIONS.length * 3;
export const purse = (save: Campaign) => marksOf(save) - save.owned.reduce((n, id) => n + CHARMS[id].cost, 0);
export const charmSlots = (save: Campaign) => (save.stage >= 3 ? 3 : 2);

export function forge(save: Campaign, id: CharmId): Campaign {
	if (save.owned.includes(id) || purse(save) < CHARMS[id].cost) return save;
	const worn = save.worn.length < charmSlots(save) ? [...save.worn, id] : save.worn;
	return { ...save, owned: [...save.owned, id], worn };
}
export function wear(save: Campaign, id: CharmId): Campaign {
	if (save.worn.includes(id)) return { ...save, worn: save.worn.filter((c) => c !== id) };
	if (!save.owned.includes(id) || save.worn.length >= charmSlots(save)) return save;
	return { ...save, worn: [...save.worn, id] };
}

export function equipment(save: Pick<Campaign, 'stage' | 'upgrades'>): Gear {
	const base: Gear = {
		plunge: save.stage >= 1,
		grip: save.stage >= 2,
		arc: save.stage >= 3,
		thrust: save.stage >= 4,
		hearts: 5,
		cells: 3,
		blade: 2 + Number(save.stage === LAST_KEEP),
		dashes: 1,
		reach: 0,
		glide: false,
		rapid: 1
	};
	return save.upgrades.reduce(fitUpgrade, base);
}

/** The keep being attempted for the first time, which is the only one that resumes at its beacon. */
const isFrontier = (save: Campaign, m: Mission) => m.slot === SORTIES && m.sector === save.stage && !save.cleared;

export function outfitFor(save: Campaign, m: Mission): Outfit {
	const resume = isFrontier(save, m);
	return {
		gear: fitCharms(equipment(save), save.worn),
		charms: save.worn,
		keep: { beacon: resume ? save.beacon : -1, upgrades: [...save.upgrades], ward: resume && save.ward }
	};
}

/** Writes a keep's beacon, warden and finds back while it is still being played. */
export function bank(save: Campaign, w: World): Campaign {
	const next = { ...save, upgrades: [...w.keep.upgrades] };
	return isFrontier(save, w.mission) ? { ...next, beacon: w.keep.beacon, ward: w.keep.ward } : next;
}

export type Debrief = { save: Campaign; gained: { clear: boolean; par: boolean; feat: boolean }; opened: number | null };
/** Enters a cleared mission in the log, and opens the next sector when it was the furthest keep. */
export function settle(save: Campaign, w: World): Debrief {
	const m = w.mission;
	const old = save.log[m.id];
	const par = !w.resumed && w.time <= (PARS[m.id] ?? 0);
	const feat = featMet(w);
	const best = w.resumed ? (old?.best ?? null) : Math.min(old?.best ?? Infinity, w.time);
	const entry: Entry = { best, par: par || Boolean(old?.par), feat: feat || Boolean(old?.feat) };
	const next = { ...bank(save, w), log: { ...save.log, [m.id]: entry } };
	const advance = isFrontier(save, m);
	if (advance) {
		next.beacon = -1;
		next.ward = false;
		if (save.stage === LAST_KEEP) next.cleared = true;
		else next.stage++;
	}
	return {
		save: next,
		gained: { clear: !old, par: par && !old?.par, feat: feat && !old?.feat },
		opened: advance && save.stage < LAST_KEEP ? next.stage : null
	};
}

const isIndex = (v: unknown, below: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < below;
const listed = <T extends string>(v: unknown, known: readonly T[]): T[] => (Array.isArray(v) ? known.filter((id) => v.includes(id)) : []);

function parseLog(value: unknown): Record<string, Entry> {
	if (!value || typeof value !== 'object') return {};
	const raw = value as Record<string, unknown>;
	const log: Record<string, Entry> = {};
	for (const { id } of MISSIONS) {
		const e = Object.hasOwn(raw, id) ? raw[id] : null;
		if (!e || typeof e !== 'object') continue;
		const { best, par, feat } = e as Record<string, unknown>;
		log[id] = {
			best: typeof best === 'number' && Number.isFinite(best) && best > 0 ? best : null,
			par: par === true,
			feat: feat === true
		};
	}
	return log;
}

/** Reads any save this game has written. Anything unreadable starts over rather than failing. */
export function parseCampaign(value: unknown): Campaign {
	if (!value || typeof value !== 'object') return beginning();
	const raw = value as Record<string, unknown>;
	const stage = raw.stage;
	if (!isIndex(stage, KEEPS.length)) return beginning();
	const beacon = isIndex(raw.beacon, keepOf(stage).level().beacons.length) ? raw.beacon : -1;
	const found = listed(raw.upgrades, Object.keys(UPGRADES) as UpgradeId[]);
	const save: Campaign = {
		stage,
		beacon,
		upgrades: KEEPS.slice(0, stage + 1).flatMap((k) => k.upgrades.filter((id) => found.includes(id))),
		cleared: stage === LAST_KEEP && raw.cleared === true,
		ward: raw.ward === true,
		pass: -1,
		log: parseLog(raw.log),
		owned: listed(raw.owned, CHARM_IDS),
		worn: []
	};
	// Before the star chart there was no log. Whatever that save reached stays reached.
	if (!('log' in raw)) save.pass = stage > 0 || beacon >= 0 || save.ward || save.upgrades.length ? stage : -1;
	else if (isIndex(raw.pass, KEEPS.length)) save.pass = Math.min(raw.pass, stage);
	for (let s = 0; s < stage + Number(save.cleared); s++) save.log[keepOf(s).id] ??= { best: null, par: false, feat: false };
	if (purse(save) < 0) save.owned = [];
	save.worn = listed(raw.worn, save.owned).slice(0, charmSlots(save));
	return save;
}

let memory: Campaign = beginning();
let storageFailed = false;
export function loadCampaign(): Campaign {
	if (storageFailed) return structuredClone(memory);
	try {
		const raw = localStorage.getItem(SAVE_KEY);
		try {
			memory = raw ? parseCampaign(JSON.parse(raw)) : beginning();
		} catch {
			memory = beginning();
		}
	} catch {
		storageFailed = true;
	}
	return structuredClone(memory);
}

/** Returns false when the browser refuses storage. The campaign then lives until the page closes. */
export function storeCampaign(save: Campaign): boolean {
	memory = structuredClone(save);
	if (storageFailed) return false;
	try {
		localStorage.setItem(SAVE_KEY, JSON.stringify(memory));
		return true;
	} catch {
		storageFailed = true;
		return false;
	}
}
