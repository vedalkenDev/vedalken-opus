/** Each ship handles differently and has its own special to spend a full charge on. */

type Design = { name: string; cost: number; speed: number; rate: number; damage: number; note: string; special: string; does: string };

export const SHIPS = {
	basic: { name: 'Pathfinder', cost: 0, speed: 1, rate: 1, damage: 1, note: 'Steady fire down the centre.', special: 'Flare', does: 'Clears every bolt around you.' },
	swift: { name: 'Pale Comet', cost: 75, speed: 1.22, rate: 0.84, damage: 1, note: 'Fast, with alternating wing guns.', special: 'Slipstream', does: 'Streak forward and cut through anything.' },
	heavy: { name: 'Reliquary', cost: 85, speed: 0.84, rate: 0.82, damage: 1.5, note: 'Slow, with piercing slugs.', special: 'Bulwark', does: 'Raise a wall that turns bolts back.' },
	dodger: { name: 'Wraith', cost: 95, speed: 1.06, rate: 0.9, damage: 1, note: 'Fires a bolt and a bouncing tracer.', special: 'Phase', does: 'Nothing can touch you. They aim at your decoy.' },
	twin: { name: 'Sunder Twins', cost: 100, speed: 0.96, rate: 1, damage: 1, note: 'Two hulls fire side by side.', special: 'Mirror', does: 'Your twin flies and fires on the far side.' },
	rook: { name: 'Iron Rook', cost: 0, speed: 0.9, rate: 0.78, damage: 1.2, note: 'Heavy crossbow with two flanking darts.', special: 'Sanctuary', does: 'Erase hostile bolts inside a moving shield for two seconds.' },
	moth: { name: 'Luna Moth', cost: 0, speed: 1.13, rate: 0.8, damage: 1, note: 'Alternating seekers follow targets.', special: 'Night bloom', does: 'Sprout four wings of homing fire for four seconds.' }
} satisfies Record<string, Design>;

export type ShipId = keyof typeof SHIPS;
export type UnlockableShip = Exclude<ShipId, 'basic'>;

export const SHIP_IDS = Object.keys(SHIPS) as ShipId[];
export const isShip = (id: unknown): id is ShipId => typeof id === 'string' && Object.hasOwn(SHIPS, id);
export const isUnlockableShip = (id: unknown): id is UnlockableShip => isShip(id) && id !== 'basic';
