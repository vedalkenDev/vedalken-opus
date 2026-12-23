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

export type Logbook = Partial<Record<ShipId, { clears: number; choices: (ModuleId | null)[]; build?: Circuits }>>;

export function parseLogbook(value: unknown): Logbook {
	const result: Logbook = {};
	if (!value || typeof value !== 'object') return result;
	for (const id of SHIP_IDS) {
		const row = (value as Record<string, unknown>)[id];
		if (!row || typeof row !== 'object' || !('clears' in row) || typeof row.clears !== 'number' || !Number.isSafeInteger(row.clears) || row.clears < 1) continue;
		const clears = row.clears;
		const choices = 'choices' in row && Array.isArray(row.choices) ? row.choices : [];
		const entry = { clears, choices: TREES[id].map((pair, i) => clears >= RANKS[i] ? pair.find(m => m === choices[i]) ?? null : null) };
		result[id] = normalize(entry, "build" in row ? row.build : undefined);
	}
	return result;
}

export function train(p: Progress, id: ShipId, tier: number, mod: ModuleId): Progress {
	const entry = p.logbook?.[id];
	if (!entry || entry.clears < RANKS[tier] || !TREES[id][tier]?.includes(mod)) return p;
	const choices = entry.choices.slice();
	choices[tier] = choices[tier] === mod ? null : mod;
	return { ...p, logbook: { ...p.logbook, [id]: normalize({ ...entry, choices }, entry.build) } };
}

export function outfitted(p: Progress, id: ShipId) {
	return p.logbook?.[id]?.choices.filter((m): m is ModuleId => m !== null) ?? [];
}

export const circuits = [
	['Salvo', 'Fire two extra darts', 'Add a centre dart', 'Pierce one target', 'Add two outer darts', 'Bounce off a wall', 'Double dart damage'],
	['Swarm', 'Launch a homing missile', 'Add a second missile', 'Pierce one target', 'Add a third missile', 'Double missile damage', 'Add two flank missiles'],
	['Pulse', 'Erase hostile bolts within 16 px', 'Expand to 28 px', 'Recover 2% special charge', 'Expand to 42 px', 'Recover 5% instead', 'Expand to 60 px']
] as const;
export const triggers = ['Every eighth volley', 'On a fully charged shot', 'On special activation'];
export const overdrives = {
	basic: ['Solar storm', 'Fire a ring of 16 bolts'],
	swift: ['Meteor train', 'Fire five parallel piercing lances'],
	heavy: ['Iron rain', 'Rain nine heavy slugs across the screen'],
	dodger: ['Ghost fleet', 'Launch seekers from both sides of the screen'],
	twin: ['Parallax', 'Repeat the attack from the mirrored position'],
	rook: ['Fortress', 'Raise a 0.5 second invulnerability shield'],
	moth: ['Moon garden', 'Release eight homing petals']
} as const;
export const apex = 18;
export type Circuits = Partial<Record<ModuleId, number[]>>;
export const spent = (build: Circuits = {}) => Object.values(build).reduce((sum, nodes) => sum + nodes.length, 0);
export const linked = (nodes: number[], n: number) => n === apex
	? [5,11,17].filter(end => nodes.includes(end)).length >= 2
	: n % 6 === 0 || nodes.includes(n - 1);

function normalize({ clears, choices }: { clears: number; choices: (ModuleId | null)[] }, raw: unknown) {
	const build: Circuits = {};
	let points = clears * 2;
	if (raw && typeof raw === 'object') {
		for (const mod of choices) {
			if (!mod) continue;
			const saved = (raw as Record<string, unknown>)[mod];
			if (!Array.isArray(saved)) continue;
			const nodes: number[] = [];
			for (let n = 0; n <= apex && points; n++) {
				if (saved.includes(n) && linked(nodes, n)) {
					nodes.push(n);
					points--;
				}
			}
			if (nodes.length) build[mod] = nodes;
		}
	}
	return spent(build) ? { clears, choices, build } : { clears, choices };
}

export function tune(p: Progress, id: ShipId, mod: ModuleId, node: number): Progress {
	const entry = p.logbook?.[id];
	if (!entry?.choices.includes(mod) || !Number.isInteger(node) || node < 0 || node > apex) return p;
	const build = { ...entry.build };
	const nodes = build[mod] ?? [];
	const next = nodes.filter(n => n !== node);
	if (nodes.includes(node)) {
		if (!next.every(n => linked(next, n))) return p;
	} else {
		if (!linked(nodes, node) || spent(build) >= entry.clears * 2) return p;
		next.push(node);
	}
	build[mod] = next;
	return { ...p, logbook: { ...p.logbook, [id]: normalize(entry, build) } };
}

export const traits: Record<ModuleId, string> = {
	shield: 'Riposte · While shielded, circuit shots deal double damage.',
	thrusters: 'Redline · Moving sideways adds two piercing flank shots.',
	boost: 'Overclock · Cut the wait for your next charged shot in half.',
	twin: 'Crossfire · Fire converging shots from both wings.',
	pierce: 'Rail spike · Add a slug that pierces four enemies.',
	magnet: 'Tractor beam · Pull every pickup halfway to your ship.',
	rapidcache: 'Quickdraw · Your next primary volley fires twice as soon.',
	spreadcache: 'Buckshot · Add a wide fan of five darts.',
	arc: 'Thunderclap · Damage enemies within 54 px, ignoring armour.',
	static: 'Time sink · Halve the speed of nearby enemy bolts.',
	ricochet: 'Bank shot · Launch two tracers that bounce three times.',
	wing: 'Escort · Each wingman adds a missile.',
	seeker: 'Hunter · Launch a heavy seeker from the opposite side.',
	reserve: 'Reserve'
};
