export const SHIPS = {
	basic: {
		name: 'Pathfinder', cost: 0, speed: 1, rate: 1, damage: 1,
		description: 'Standard hull. Balanced flight and firepower.'
	},
	heavy: {
		name: 'Reliquary', cost: 85, speed: 0.82, rate: 0.82, damage: 1.5,
		description: 'Bolts hit ordinary enemies 50% harder. Flies and fires 18% slower.'
	},
	swift: {
		name: 'Pale Comet', cost: 75, speed: 1.22, rate: 0.78, damage: 1,
		description: 'Flies 22% faster. Fires 22% slower.'
	},
	twin: {
		name: 'Sunder Twins', cost: 100, speed: 0.94, rate: 1, damage: 1,
		description: 'Split into two hulls with separate guns and shared lives. Split flight fires 28% slower and needs more room to turn.',
		action: 'Split / fuse'
	},
	dodger: {
		name: 'Wraith', cost: 95, speed: 1, rate: 0.86, damage: 1,
		description: 'Evade bullets and divers for a beat. Rocks, wakes and guardians still hit. Fires 14% slower.',
		action: 'Evade'
	}
};

export type ShipId = keyof typeof SHIPS;
export type UnlockableShip = Exclude<ShipId, 'basic'>;

export const SHIP_IDS: readonly ShipId[] = ['basic', 'heavy', 'swift', 'twin', 'dodger'];
export const isUnlockableShip = (id: unknown): id is UnlockableShip =>
	id === 'heavy' || id === 'swift' || id === 'twin' || id === 'dodger';

export type ShipFrame =
	| { id: Exclude<ShipId, 'twin' | 'dodger'> }
	| { id: 'twin'; split: boolean; cooldown: number }
	| { id: 'dodger'; evade: number; cooldown: number };

export function shipFrame(id: ShipId): ShipFrame {
	if (id === 'twin') return { id, split: false, cooldown: 0 };
	if (id === 'dodger') return { id, evade: 0, cooldown: 0 };
	return { id };
}

export const SPLIT_OFFSET = 16;
export const FUSE_COOLDOWN = 0.65;
export const EVADE_TIME = 0.22;
export const EVADE_COOLDOWN = 2.8;
