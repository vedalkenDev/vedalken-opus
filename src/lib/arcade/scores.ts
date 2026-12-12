/**
 * Local scoreboard. Storage is untrusted input: every read is validated, and a store that throws
 * falls back to memory for the rest of the page session.
 */

import { campaign, isCampaign, type CampaignId } from './campaigns.ts';

const RUN = [1, 2, 3, 'sentinel', 4, 5, 6, 'manta', 7, 8, 9, 'the unwritten'] as const;
const LEGACY_PLANETS = { glass: 'glass widow', cinder: 'cinder maw', haze: 'pale bell' };
type PlanetId = keyof typeof LEGACY_PLANETS;
const isPlanetId = (id: unknown): id is PlanetId => typeof id === 'string' && Object.hasOwn(LEGACY_PLANETS, id);

export const SCORES_KEY = 'cosmic-arcade:scores:v1';
export const MAX_SCORES = 8;

declare const initialsBrand: unique symbol;
/** Three characters, A–Z or 0–9. A skipped entry is stored as "---". */
export type Initials = string & { readonly [initialsBrand]: true };

/**
 * Which run an entry was set in. The classic run was five waves and the Unwritten, and its entries
 * carry no `run` field; `reached` there is 1 to 5 for a wave and 6 for the boss. In the nine-wave run
 * `reached` is a 1-based checkpoint in RUN, so a guardian counts as a step of its own.
 */
export type RunKind = 5 | 9 | 90;

export type ScoreEntry = { initials: Initials; score: number; reached: number; victory: boolean; at: number; run: RunKind; planet?: PlanetId; sector?: CampaignId; mode?: string; assist?: boolean };

export type Board = { entries: ScoreEntry[]; persistent: boolean };

export const ANONYMOUS = '---' as Initials;

export function toInitials(raw: string): Initials | null {
	const v = raw.trim().toUpperCase();
	return /^[A-Z0-9]{3}$/.test(v) ? (v as Initials) : null;
}

function parseEntry(raw: unknown): ScoreEntry | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const r = raw as Record<string, unknown>;
	const initials = r.initials === ANONYMOUS ? ANONYMOUS : typeof r.initials === 'string' ? toInitials(r.initials) : null;
	if (!initials || r.initials !== initials) return null;
	const { score, reached, victory, at } = r;
	const run = r.run === undefined ? 5 : r.run;
	if (run !== 5 && run !== 9 && run !== 90) return null;
	if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 1e8) return null;
	const last = run === 5 ? 6 : run === 90 ? 100 : RUN.length;
	if (typeof reached !== 'number' || !Number.isInteger(reached) || reached < 1 || reached > last) return null;
	if (typeof victory !== 'boolean' || typeof at !== 'number' || !Number.isFinite(at)) return null;
	if (run === 90) {
		if (!isCampaign(r.sector) || typeof r.mode !== 'string' || !['campaign', 'daily', 'deep', 'single', 'overdrive'].includes(r.mode)) return null;
		return { initials, score, reached, victory, at, run, sector: r.sector, mode: r.mode, assist: r.assist === true };
	}
	const checkpoint = RUN[reached - 1];
	const planet = run === 9 && !victory && typeof checkpoint === 'number' && [2, 5, 8].includes(checkpoint) && isPlanetId(r.planet)
		? r.planet
		: undefined;
	return { initials, score, reached, victory, at, run, ...(planet && { planet }) };
}

/** How far an entry got, in a word or two. Classic entries say so, since their waves were different. */
export function reachLabel(entry: ScoreEntry): string {
	if (entry.run === 90 && entry.sector) {
		const label = entry.mode === 'campaign' ? campaign(entry.sector).name : entry.mode;
		return `${label} ${entry.victory ? '★' : entry.reached}${entry.assist ? ' +assist' : ''}`;
	}
	if (entry.run === 5) {
		if (entry.victory) return '★ classic';
		return entry.reached === 6 ? 'classic boss' : `classic w${entry.reached}`;
	}
	if (entry.victory) return '★';
	if (entry.planet) return LEGACY_PLANETS[entry.planet];
	const at = RUN[entry.reached - 1];
	return typeof at === 'string' ? at : `wave ${at}`;
}

const rank = (a: ScoreEntry, b: ScoreEntry) => b.score - a.score || a.at - b.at;

/** Accepts anything. Returns only well-formed entries, best first. */
export function parseScores(raw: unknown): ScoreEntry[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.map(parseEntry)
		.filter((e): e is ScoreEntry => e !== null)
		.sort(rank)
		.slice(0, MAX_SCORES);
}

/** True when the score earns a place on a board of this shape. */
export function qualifies(entries: readonly ScoreEntry[], score: number): boolean {
	if (score <= 0) return false;
	return entries.length < MAX_SCORES || score > entries[entries.length - 1].score;
}

/** Inserts and returns the new board and the entry's 0-based place, or -1 when it fell off. */
export function insert(entries: readonly ScoreEntry[], entry: ScoreEntry): { entries: ScoreEntry[]; place: number } {
	const next = [...entries, entry].sort(rank).slice(0, MAX_SCORES);
	return { entries: next, place: next.indexOf(entry) };
}

let memory: ScoreEntry[] = [];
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

export function loadBoard(): Board {
	const s = storage();
	if (!s) return { entries: memory, persistent: false };
	try {
		const text = s.getItem(SCORES_KEY);
		memory = text === null ? [] : parseScores(JSON.parse(text));
		return { entries: memory, persistent: true };
	} catch {
		// Corrupt JSON or a store that throws on read. Keep what memory already has.
		broken = true;
		return { entries: memory, persistent: false };
	}
}

export function saveBoard(entries: ScoreEntry[]): Board {
	memory = entries;
	const s = storage();
	if (!s) return { entries, persistent: false };
	try {
		s.setItem(SCORES_KEY, JSON.stringify(entries));
		return { entries, persistent: true };
	} catch {
		broken = true;
		return { entries, persistent: false };
	}
}
