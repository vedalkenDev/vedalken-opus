import type { Gear } from './physics.ts';

export const CHARM_IDS = [
	'magnet',
	'reach',
	'feather',
	'ember',
	'thorns',
	'overclock',
	'mirror',
	'echo',
	'siphon',
	'twin',
	'second',
	'survey'
] as const;
export type CharmId = (typeof CHARM_IDS)[number];

type Charm = {
	name: string;
	line: string;
	/** Marks spent to forge it. */
	cost: number;
	/** A charm that only changes the knight's body does it here. The rest act in the simulation. */
	fit?: (gear: Gear) => Partial<Gear>;
};

export const CHARMS: Record<CharmId, Charm> = {
	magnet: { name: 'Lodestar', line: 'Star shards fly to you from four tiles away.', cost: 3 },
	reach: { name: 'Long Edge', line: 'The sword reaches further in every direction.', cost: 5, fit: (g) => ({ reach: g.reach + 8 }) },
	feather: { name: 'Feather Cape', line: 'Hold jump while falling to glide.', cost: 7, fit: () => ({ glide: true }) },
	ember: { name: 'Ember Edge', line: 'With full hearts, each stroke throws a blade of light.', cost: 9 },
	thorns: { name: 'Thorn Plate', line: 'A blow against you strikes back at everything near.', cost: 9 },
	overclock: { name: 'Overclock Coil', line: 'Blaster cells refill twice as fast.', cost: 10, fit: (g) => ({ rapid: g.rapid * 2 }) },
	mirror: { name: 'Mirror Guard', line: 'A sword stroke sends enemy shots back.', cost: 12 },
	echo: { name: 'Echo Step', line: 'Your dash cuts whatever it passes through.', cost: 12 },
	siphon: { name: 'Blood Siphon', line: 'Every fifth foe defeated mends one heart.', cost: 14 },
	survey: { name: 'Star Chart', line: 'A pointer leads to the nearest shard you have missed.', cost: 6 },
	twin: { name: 'Twin Thruster', line: 'A second dash before landing.', cost: 18, fit: (g) => ({ dashes: g.dashes + 1 }) },
	second: { name: 'Second Wind', line: 'Once each mission, a final blow leaves you one heart.', cost: 20 }
};

export const fitCharms = (gear: Gear, worn: readonly CharmId[]): Gear =>
	worn.reduce((g, id) => ({ ...g, ...CHARMS[id].fit?.(g) }), gear);
