import { BOSS_STAGE, buildLevel, STAGES, UPGRADES, type UpgradeId } from './levels.ts';
import type { Gear } from './physics.ts';

export const SAVE_KEY = 'cosmic-knight:campaign:v1';
export type Campaign = { stage: number; beacon: number; upgrades: UpgradeId[]; cleared: boolean; ward: boolean };
export const beginning = (): Campaign => ({ stage: 0, beacon: -1, upgrades: [], cleared: false, ward: false });

export function equipment(save: Campaign): Gear {
	const count = (kind: string) => save.upgrades.filter((id) => id.startsWith(kind)).length;
	return {
		plunge: save.stage >= 1,
		grip: save.stage >= 2,
		arc: save.stage >= 3,
		thrust: save.stage >= 4,
		hearts: 5 + count('heart'),
		cells: 3 + count('cell'),
		blade: 2 + count('sigil') + Number(save.stage === BOSS_STAGE),
		dashes: 1
	};
}

export function parseCampaign(value: unknown): Campaign {
	if (
		!value ||
		typeof value !== 'object' ||
		!('stage' in value) ||
		typeof value.stage !== 'number' ||
		!Number.isInteger(value.stage) ||
		value.stage < 0 ||
		value.stage > BOSS_STAGE
	)
		return beginning();
	const stage = value.stage;
	const beacon =
		'beacon' in value &&
		typeof value.beacon === 'number' &&
		Number.isInteger(value.beacon) &&
		value.beacon >= 0 &&
		value.beacon < buildLevel(stage).beacons.length
			? value.beacon
			: -1;
	const available = STAGES.slice(0, stage + 1).flatMap((s) => s.upgrades);
	const owned = 'upgrades' in value && Array.isArray(value.upgrades) ? value.upgrades : [];
	return {
		stage,
		beacon,
		upgrades: available.filter((id) => owned.includes(id) && Object.hasOwn(UPGRADES, id)),
		ward: 'ward' in value && value.ward === true,
		cleared: stage === BOSS_STAGE && 'cleared' in value && value.cleared === true
	};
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
