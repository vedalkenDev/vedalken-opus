/** The star chart: six sectors, each ten sorties and the keep they unlock. */
import { chart, type Feat, type GoalKind, type Level } from './atlas.ts';
import { buildKeep, KEEPS, wardenOf } from './keeps.ts';
import { catacombs } from './sorties/catacombs.ts';
import { citadel } from './sorties/citadel.ts';
import { foundry } from './sorties/foundry.ts';
import { gardens } from './sorties/gardens.ts';
import { ramparts } from './sorties/ramparts.ts';
import { throne } from './sorties/throne.ts';
import { sketch, type Sector } from './sorties/sketch.ts';
import type { Mission } from './world.ts';

const SECTORS: readonly Sector[] = [ramparts, catacombs, foundry, gardens, citadel, throne];
export const SORTIES = 10;

const once = (build: () => Level) => {
	let level: Level | undefined;
	return () => (level ??= build());
};

export const MISSIONS: readonly Mission[] = SECTORS.flatMap((s, sector) => [
	...s.sorties.map(
		({ id, name, brief, goal, feat, map, roof }, slot): Mission => ({
			id,
			sector,
			slot,
			theme: s.theme,
			name,
			brief,
			goal,
			feat,
			level: once(() => chart({ theme: s.theme, rows: sketch({ map, roof }), legend: s.legend, waves: [] }))
		})
	),
	{
		id: `keep-${s.theme}`,
		sector,
		slot: SORTIES,
		theme: s.theme,
		name: KEEPS[sector].name,
		brief: KEEPS[sector].tagline,
		goal: { kind: 'keep', boss: wardenOf(sector) },
		feat: KEEPS[sector].upgrades.length ? 'treasure' : 'unhurt',
		level: once(() => buildKeep(sector))
	} satisfies Mission
]);

export const missionsIn = (sector: number) => MISSIONS.filter((m) => m.sector === sector);
export const keepOf = (sector: number) => MISSIONS[sector * (SORTIES + 1) + SORTIES];

export const GOALS: Record<GoalKind, { name: string; line: string }> = {
	reach: { name: 'Crossing', line: 'Reach the star arch.' },
	relays: { name: 'Relays', line: 'Reach every gold switch, then leave by the arch.' },
	purge: { name: 'Purge', line: 'Defeat every foe.' },
	hold: { name: 'Last stand', line: 'Stay alive until the clock runs out.' },
	guard: { name: 'Guard', line: 'Keep the core lit through every wave.' },
	flee: { name: 'Escape', line: 'Stay ahead of the void.' },
	courier: { name: 'Courier', line: 'Carry the star core to its socket.' },
	escort: { name: 'Escort', line: 'Walk the lantern home.' },
	race: { name: 'Ring race', line: 'Take the rings in order before the clock runs out.' },
	stealth: { name: 'Unseen', line: 'Cross without raising the alarm.' },
	duel: { name: 'Duel', line: 'Defeat the guardian.' },
	keep: { name: 'Keep', line: 'Break the warden, then the gate guard.' }
};
export const FEATS: Record<Feat, { name: string; line: string }> = {
	treasure: { name: 'Armoury', line: 'Find both hidden upgrades' },
	unhurt: { name: 'Unhurt', line: 'Lose no hearts' },
	shards: { name: 'Stargazer', line: 'Take every shard' },
	slayer: { name: 'Slayer', line: 'Leave no foe standing' },
	pacifist: { name: 'Pacifist', line: 'Defeat no one' },
	grounded: { name: 'Steady feet', line: 'Never dash' },
	bladeless: { name: 'Sheathed', line: 'Never swing the sword' }
};
