import type { ModuleId } from './modules.ts';
import type { Progress } from './progress.ts';
import { SHIP_IDS, type ShipId } from './ships.ts';

export const RANKS = [2, 6, 12] as const;
export const TREES: Record<ShipId, readonly [ModuleId, ModuleId][]> = {
	rook: [['pierce','shield'], ['boost','spreadcache'], ['static','ricochet']],
	moth: [['magnet','thrusters'], ['wing','rapidcache'], ['seeker','arc']],
	basic: [['shield','thrusters'], ['twin','boost'], ['arc','wing']],
	swift: [['magnet','rapidcache'], ['shield','spreadcache'], ['ricochet','pierce']],
	heavy: [['shield','boost'], ['pierce','thrusters'], ['static','arc']],
	dodger: [['thrusters','magnet'], ['rapidcache','static'], ['seeker','ricochet']],
	twin: [['spreadcache','shield'], ['boost','twin'], ['wing','seeker']]
};

export type Logbook = Partial<Record<ShipId, { clears: number; choices: (ModuleId | null)[] }>>;

export function parseLogbook(value: unknown): Logbook {
	const result: Logbook = {};
	if (!value || typeof value !== 'object') return result;
	for (const id of SHIP_IDS) {
		const row = (value as Record<string, unknown>)[id];
		if (!row || typeof row !== 'object' || !('clears' in row) || typeof row.clears !== 'number' || !Number.isSafeInteger(row.clears) || row.clears < 1) continue;
		const clears = row.clears;
		const choices = 'choices' in row && Array.isArray(row.choices) ? row.choices : [];
		result[id] = { clears, choices: TREES[id].map((pair, i) => clears >= RANKS[i] ? pair.find(m => m === choices[i]) ?? null : null) };
	}
	return result;
}

export function train(p: Progress, id: ShipId, tier: number, mod: ModuleId): Progress {
	const entry = p.logbook?.[id];
	if (!entry || entry.clears < RANKS[tier] || !TREES[id][tier]?.includes(mod)) return p;
	const choices = entry.choices.slice();
	choices[tier] = choices[tier] === mod ? null : mod;
	return { ...p, logbook: { ...p.logbook, [id]: { ...entry, choices } } };
}

export function outfitted(p: Progress, id: ShipId) {
	return p.logbook?.[id]?.choices.filter((m): m is ModuleId => m !== null) ?? [];
}
