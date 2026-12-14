import { chart, THEMES, type BossId, type EnemyKind, type Legend, type Theme } from './atlas.ts';
import { wardenOf } from './keeps.ts';
import { sketch } from './sorties/sketch.ts';
import type { Mission } from './world.ts';

type Room = 'hunt' | 'elite' | 'curse' | 'miniboss' | 'boss';
type Biome = { name: string; entrance: string; foes: EnemyKind[] };

const SCOUTS: EnemyKind[] = ['sentry', 'crawler'];
const BIOMES: Record<Theme, Biome> = {
	ramparts: {
		name: 'Broken Battlements',
		entrance: `
			.....*...*
			....===.===
			..@.........
			############`,
		foes: ['sentry', 'turret', 'bulwark']
	},
	catacombs: {
		name: 'Lamp Vault',
		entrance: `
			.....L...L
			.....=====..
			..@....L....
			############`,
		foes: ['crawler', 'caster', 'burrower']
	},
	foundry: {
		name: 'Cinder Works',
		entrance: `
			.....*...*
			....=======
			..@.........
			####>>>##<<#`,
		foes: ['slag', 'golem', 'turret']
	},
	gardens: {
		name: 'Spore Canopy',
		entrance: `
			........*
			......=====
			....o
			..@.........
			############`,
		foes: ['crawler', 'spitter', 'stalker']
	},
	citadel: {
		name: 'Sky Dock',
		entrance: `
			.....*....*
			....H.....+
			..@.........
			############`,
		foes: ['duelist', 'sentinel', 'sentry']
	},
	throne: {
		name: 'Weightless Court',
		entrance: `
			.....,,*,,..
			.....,,,,,..
			....==,,,==.
			..@..,,,,,..
			############`,
		foes: ['stalker', 'caster', 'duelist']
	}
};

// Each section meets the common floor on both sides. A held jump clears three tiles.
const CHAMBERS = [
	`
		......*
		.....===
		..==.....==
		......?......
		#############`,
	`
		...*.......*
		..===.....===
		.......?
		.....#####.....
		###############`,
	`
		.......*
		.....=====
		..==.......==
		..###..?..###..
		###############`,
	`
		.........*
		.......=====
		....?
		..#####......
		..#######....
		#############`,
	`
		....*.......*
		...===.....===
		........?
		......#####......
		....#########....
		..#############..
		#################`,
	`
		..*..........*
		.===........===
		.....======.....
		..##....?....##.
		################`,
	`
		........*
		.......===
		...*........*
		..===......===
		........?
		......#####.....
		################`,
	`
		....*.........*
		...===.......===
		........*
		......=====
		..##.........##..
		.####...?...####.
		#################`,
	`
		..........*
		........=====
		..*...........*
		.===.........===
		.......?........
		....#######.....
		...#########....
		################`,
	`
		......*.....*
		.....===...===
		..=............=
		...#.....?.....#..
		..###..#####..###.
		##################`,
	`
		...........*
		.........=====
		......*
		....====.....?
		..........######..
		...##.....#######.
		##################`,
	`
		...*.........*
		..===.......===
		........?
		.....#######....
		...###########..
		################`
];

export function riftMission(seed: number, depth: number, sector: number, kind: Room, boss?: BossId): Mission {
	const theme = THEMES[sector];
	const biome = BIOMES[theme];
	const duel = kind === 'boss' || kind === 'miniboss';
	const guardian = duel ? boss ?? wardenOf(sector) : undefined;
	const id = ['rift', seed, depth, sector, kind, guardian].filter(part => part !== undefined).join('-');

	// Hash the entire room key, then draw from a private Mulberry32 stream.
	let state = 2166136261;
	for (const c of id) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
	function roll(limit: number) {
		state = (state + 0x6d2b79f5) | 0;
		let n = Math.imul(state ^ (state >>> 15), state | 1);
		n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
		return Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * limit);
	}

	const sections = [biome.entrance];
	const legend: Legend = {};
	if (guardian) {
		const side = '.'.repeat(8 + roll(4));
		const hall = `[${side}K${side}]`;
		sections.push(`${hall}\n${'#'.repeat(hall.length)}`);
	} else {
		const pool = [...CHAMBERS];
		const count = Math.min(5, 2 + Math.floor(depth / 4));
		for (let i = 0; i < count; i++) {
			const [room] = pool.splice(roll(pool.length), 1);
			const mark = String(i + 1);
			const foes = i === 0 || depth <= 2 ? SCOUTS : biome.foes;
			legend[mark] = { kind: foes[roll(foes.length)] };
			sections.push(room.replace('?', mark));
		}
	}
	sections.push('...E..\n######');
	const level = chart({ theme, rows: sketch({ map: sections.join('\n\n') }), legend });
	return {
		id,
		sector,
		slot: 0,
		theme,
		name: biome.name,
		brief: guardian ? 'Defeat the guardian and cross the arch.' : 'Clear the chamber and cross the arch.',
		goal: guardian ? { kind: 'duel', boss: guardian } : { kind: 'purge' },
		feat: 'unhurt',
		level: () => level
	};
}
