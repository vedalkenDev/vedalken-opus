import type { ModuleId } from './modules.ts';
import type { ShipId } from './ships.ts';
import type { Game } from './world.ts';

type Weapon = {
	primary: string;
	alt: string;
	line: string;
	pair: [ModuleId, ModuleId];
	evolution: string;
	bonus: string;
};

export const WEAPONS: Record<ShipId, Weapon> = {
	rook: {
		primary: 'Ballista', alt: 'Drawbridge', line: 'Bounce a pair of shots off the walls. Charge for three pairs.',
		pair: ['shield','pierce'], evolution: 'Portcullis', bonus: 'Darts rebound from both sides.'
	},
	moth: {
		primary: 'Moon ray', alt: 'Crescent', line: 'Launch a curling arc of needles. Charge for both wings.',
		pair: ['magnet','wing'], evolution: 'Firefly', bonus: 'A second seeker marks the opposite flank.'
	},
	basic: {
		primary: 'Pulse gun', alt: 'Sunburst', line: 'Release a fan of bolts. Charge for a wider spread.',
		pair: ['twin', 'rapidcache'], evolution: 'Trident', bonus: 'A third bolt fires between the twin guns.'
	},
	swift: {
		primary: 'Crossfire', alt: 'Comet train', line: 'Fire a tight train of needles through a column.',
		pair: ['thrusters', 'rapidcache'], evolution: 'Afterburner', bonus: 'Both wings fire crossing needles every volley.'
	},
	heavy: {
		primary: 'Pile driver', alt: 'Siege line', line: 'Launch a wall of slugs that pierce the formation.',
		pair: ['pierce', 'spreadcache'], evolution: 'Fault line', bonus: 'Piercing slugs split off two smaller slugs.'
	},
	dodger: {
		primary: 'Ghost gun', alt: 'Haunt', line: 'Loose a swarm of seekers that turn toward targets.',
		pair: ['ricochet', 'seeker'], evolution: 'Poltergeist', bonus: 'A seeker follows every other volley.'
	},
	twin: {
		primary: 'Parallel guns', alt: 'Eclipse', line: 'Fire two converging fans from opposite sides of the arena.',
		pair: ['twin', 'spreadcache'], evolution: 'Scissors', bonus: 'Two more bolts cross between the hulls.'
	}
};

export const evolved = (g: Game): boolean => WEAPONS[g.ship.id].pair.every(id => g.fitted.includes(id));
