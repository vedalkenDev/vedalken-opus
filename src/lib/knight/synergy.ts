import type { ModId, RuneId } from './armory.ts';

type Socket = ModId | RuneId;
type Pair = { name: string; line: string };

const pairs: Partial<Record<Socket, Partial<Record<Socket, Pair>>>> = {
	ember: {
		frost: { name: 'Thermal Shock', line: 'Hit a burning, chilled foe for +1 damage.' },
		seek: { name: 'Wildfire', line: 'Fire leaps to a nearby foe.' },
		echo: { name: 'Afterburn', line: 'Echoes add a burn tick.' },
		storm: { name: 'Sunstrike', line: 'Lightning hits for +1 damage.' },
		void: { name: 'Supernova', line: 'Rifts explode in a wider area.' }
	},
	frost: {
		seek: { name: 'Icebound', line: 'Chill spreads to two nearby foes.' },
		echo: { name: 'Deep Freeze', line: 'Echoes double chill duration.' },
		storm: { name: 'Thunder Snow', line: 'Lightning jumps to a third foe.' },
		void: { name: 'Glacier', line: 'Rifts pull foes from farther away.' }
	},
	seek: { echo: { name: 'Ricochet', line: 'Echoes arc to one more foe.' } },
	storm: { void: { name: 'Event Horizon', line: 'Closing rifts fire a lightning bolt.' } }
};

export function synergy(ids: readonly Socket[]): Pair | undefined {
	if (ids.length !== 2) return;
	const [a, b] = ids;
	return pairs[a]?.[b] ?? pairs[b]?.[a];
}
