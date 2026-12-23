import type { Logbook } from './mastery.ts';

export const relicIds = ['phase', 'fire', 'prism', 'storm'] as const;
export type Relic = typeof relicIds[number];
export type Collection = { slots: Relic[]; ranks: Record<Relic, number>; mutations: Relic[] };
export const costs = [0, 1, 3, 6];
export const fleetClears = (book: Logbook = {}) => Object.values(book).reduce((n, row) => n + row.clears, 0);
export const unspent = (c: Collection, clears: number) => clears - relicIds.reduce((n, id) => n + costs[c.ranks[id]], 0);
export const relics = {
	phase: { name: 'Phase veil', at: 0, tint: '#89eaff', base: 'Fly through walls, wrecks and pods. Bullet hits trigger immunity before shields.',
		forms: ['Flash', 'Ghostwalk'], values: [[4,8,12,20], [1,1.8,2.6,4]] },
	fire: { name: 'Fire heart', at: 0, tint: '#ff9560', base: 'Infuse every weapon with fire. Choose raw damage or control space with molten ground.',
		forms: ['Inferno', 'Lava'], values: [[10,20,35,50], [1,2,3,5]] },
	prism: { name: 'Star prism', at: 3, tint: '#ddacff', base: 'Refract primary fire into extra shots. Choose a wide fan or guided shards.',
		forms: ['Split light', 'Homing glass'], values: [[5,4,3,2], [1,2,3,4]] },
	storm: { name: 'Storm coil', at: 6, tint: '#88efb3', base: 'Fly close to enemy bullets to harvest their energy. Choose to store it or fire back.',
		forms: ['Dynamo', 'Thunderbolt'], values: [[3,5,8,12], [1,2,3,5]] }
} as const;

export function describe(id: Relic, branch: 0 | 1, rank: number) {
	const n = relics[id].values[branch][rank];
	switch (id) {
		case 'phase': return branch ? '3 phases per run, each lasting ' + n + 's.' : n + ' phases per run, each lasting 0.3s.';
		case 'fire': return branch ? 'Hits leave lava for 2s. Burns nearby foes for ' + n + ' damage per second.' : '+' + n + '% shot damage, including against bosses.';
		case 'prism': return branch ? 'Fire ' + n + ' seeker' + (n === 1 ? '' : 's') + ' every sixth volley.' : 'Add two side shots every ' + n + ' volleys.';
		case 'storm': return branch ? 'Each graze fires a seeker for ' + n + ' damage.' : 'Each graze adds ' + n + '% special charge.';
	}
}

export function collection(raw: unknown, clears: number): Collection {
	const result: Collection = { slots: [], ranks: { phase: 0, fire: 0, prism: 0, storm: 0 }, mutations: [] };
	if (!raw || typeof raw !== 'object') return result;
	const saved = raw as Partial<Collection>;
	for (const id of relicIds) {
		if (clears < relics[id].at) continue;
		const rank = saved.ranks?.[id];
		if (typeof rank === 'number' && Number.isInteger(rank) && rank > 0 && costs[rank] <= unspent(result, clears)) result.ranks[id] = rank;
		if (Array.isArray(saved.mutations) && saved.mutations.includes(id)) result.mutations.push(id);
	}
	if (Array.isArray(saved.slots)) result.slots = [...new Set(saved.slots)].filter(id => relicIds.includes(id) && clears >= relics[id].at).slice(0,2);
	return result;
}

/** Freeze the selected forms at launch. Charges survive wave changes and respawns. */
export function awaken(c: Collection) {
	const value = (id: Relic, branch: 0 | 1) => c.slots.includes(id) && Number(c.mutations.includes(id)) === branch
		? relics[id].values[branch][c.ranks[id]] : 0;
	return {
		names: c.slots.map(id => relics[id].forms[Number(c.mutations.includes(id))]),
		phase: c.slots.includes('phase'), charges: value('phase',0) || (value('phase',1) ? 3 : 0),
		duration: value('phase',1) || .3, ghost: 0,
		fire: value('fire',0), lava: value('fire',1), pools: [] as { x: number; y: number; life: number }[],
		fan: value('prism',0), shards: value('prism',1), dynamo: value('storm',0), thunder: value('storm',1)
	};
}
