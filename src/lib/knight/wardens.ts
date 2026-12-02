import type { EnemyKind, Theme } from './levels.ts';

export type Pattern = 'lance' | 'crown' | 'comet' | 'quake' | 'bloom' | 'rally';
export const TELLS: Record<Pattern, string> = {
	lance: 'Lance · jump the marked line',
	crown: 'Crown volley · slip between stars',
	comet: 'Starfall · leave the marked columns',
	quake: 'Fault line · jump the ground wave',
	bloom: 'Spore bloom · pass under the rising seeds',
	rally: 'War horn · a guard is joining the fight'
};

type Warden = {
	name: string;
	guise: EnemyKind;
	hp: number;
	patterns: Pattern[];
	/** Screen, floor row, and the horizontal limits of its duel. */
	room: string;
	row: number;
	left: number;
	right: number;
};
export const WARDENS: Record<Exclude<Theme, 'throne'>, Warden> = {
	ramparts: {
		name: 'The Banner Marshal',
		guise: 'sentry',
		hp: 36,
		patterns: ['lance', 'rally', 'lance'],
		room: 'I',
		row: 9,
		left: 1,
		right: 19
	},
	catacombs: {
		name: 'Vesper Bell',
		guise: 'wisp',
		hp: 40,
		patterns: ['crown', 'comet'],
		room: 'E',
		row: 9,
		left: 2,
		right: 18
	},
	foundry: {
		name: 'The Kiln Warden',
		guise: 'golem',
		hp: 52,
		patterns: ['quake', 'comet', 'quake'],
		room: 'F',
		row: 7,
		left: 1,
		right: 18
	},
	gardens: {
		name: 'The Orchid Regent',
		guise: 'spitter',
		hp: 48,
		patterns: ['bloom', 'rally', 'bloom'],
		room: 'K',
		row: 9,
		left: 1,
		right: 19
	},
	citadel: {
		name: 'Mirror Castellan',
		guise: 'duelist',
		hp: 56,
		patterns: ['lance', 'comet', 'crown'],
		room: 'C',
		row: 9,
		left: 2,
		right: 18
	}
};
