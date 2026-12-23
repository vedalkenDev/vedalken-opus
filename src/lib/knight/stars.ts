import type { Mastery } from './physics.ts';

export const skies = {
	edge: [
		['Sunfang', 'On a grounded slash'],
		['Guillotine', 'On a plunge'],
		['Reaper', 'On a melee kill'],
		['Kingsbane', 'On a third cut']
	],
	aegis: [
		['Earthquake', 'On landing'],
		['Afterimage', 'On dash'],
		['Vendetta', 'When hurt'],
		['Mirror court', 'On a projectile counter']
	],
	flux: [
		['Ignition', 'On a normal shot'],
		['Supernova', 'On a charged shot'],
		['Skyfire', 'On an airborne shot'],
		['Event horizon', 'When firing your last cell']
	]
} as const;

export type Sky = keyof typeof skies;
export type Stars = Record<string, number[]>;
export const keyOf = (path: Sky, rank: number) => path + rank;
export const branches = [
	['Fangs', 'Launch a forward fan of two blades', 'Add a central blade', 'Pierce enemies', 'Add two outer blades'],
	['Wisps', 'Release a hunting wisp', 'Send a second wisp', 'Turn faster toward prey', 'Send a third wisp'],
	['Halo', 'Burst in four directions', 'Add four diagonals', 'Pierce enemies', 'Double the rays']
] as const;
export const crown = 18;
export const nodeText = (node: number, path: Sky) => {
	if (node === crown) return 'Eclipse · ' + {
		edge: 'Mirror the entire volley behind you',
		aegis: 'Erase enemy shots within 80 px and reset dash cooldown',
		flux: 'Turn every ray into a homing wisp'
	}[path];
	const [name, start, extra, twist, final] = branches[Math.floor(node / 6)];
	return name + ' · ' + [start, 'Double flight time', extra, '+1 damage per hit', twist, final][node % 6];
};
export const canLight = (nodes: number[], node: number) => node === crown
	? [5, 11, 17].filter(n => nodes.includes(n)).length >= 2
	: node % 6 === 0 || nodes.includes(node - 1);

export function starCount(stars: Stars) {
	return Object.values(stars).reduce((sum, nodes) => sum + nodes.length, 0);
}

export function readStars(raw: unknown, mastery: Mastery, budget: number): Stars {
	const stars: Stars = {};
	if (!raw || typeof raw !== 'object') return stars;
	for (const path of Object.keys(skies) as Sky[]) {
		for (let rank = 1; rank <= mastery[path]; rank++) {
			const key = keyOf(path, rank);
			const saved = (raw as Record<string, unknown>)[key];
			if (!Array.isArray(saved)) continue;
			const nodes: number[] = [];
			for (let n = 0; n <= crown && budget > 0; n++) {
				if (saved.includes(n) && canLight(nodes, n)) {
					nodes.push(n);
					budget--;
				}
			}
			if (nodes.length) stars[key] = nodes;
		}
	}
	return stars;
}

export const traits = {
	edge1: 'Sunbrand · Your volley ignites targets.',
	edge2: 'Meteor · Your entire volley dives toward the floor.',
	edge3: 'Harvest · Melee kills restore one cell.',
	edge4: 'Execution · Third cuts launch double-damage volleys.',
	aegis1: 'Permafrost · Land to chill foes within 72 px.',
	aegis2: 'Slipstream · Dashes leave a backward volley.',
	aegis3: 'Blood pact · Taking damage fills your blaster.',
	aegis4: 'Reversal · Counter to turn nearby enemy shots against them.',
	flux1: 'Cold snap · Your volley chills targets.',
	flux2: 'Wildfire · Charged volleys ignite and pierce.',
	flux3: 'Air bridge · Airborne shots restore an air dash.',
	flux4: 'Last light · Your last cell grants 0.4 s of protection.'
} as const;
