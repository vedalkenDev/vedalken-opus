import type { Campaign } from '../campaigns.ts';

export const tides: Campaign = {
	id: 'tides', name: 'Glass Tides', place: 'A sea with no floor', rule: 'The current carries you and every bolt sideways.', hue: 'teal', boss: 'leviathan',
	waves: [
		{
			name: 'Undertow', brief: 'Lead your shots. The water moves them too.', goal: { k: 'clear' }, par: 32, tempo: 3.4,
			env: [{ k: 'current', force: 24 }],
			squads: [
				{ map: 's.s.s.s.s', enter: 'serpent', drill: 'conveyor' },
				{ map: 'd.s.d.s.d/.d.....d.', enter: 'flank', drill: 'conveyor', when: 2 },
				{ map: '.g.s.g./s.....s', enter: 'bloom', drill: 'ripple', when: 2 }
			]
		},
		{
			name: 'Kelp Lines', brief: 'Sit inside each ring until it fills. The tide turns.', goal: { k: 'uplink', zones: [[64, 226], [176, 196], [120, 268]], hold: 5 }, par: 26, tempo: 2.8,
			env: [{ k: 'current', force: 30, turn: 6 }],
			squads: [{ map: 's.d.s/.d.d.', enter: 'serpent', drill: 'ripple' }, { map: 'd.d.d.d', enter: 'rain', drill: 'ripple', when: 1 }]
		},
		{
			name: 'Drift Nets', brief: 'A live wire joins each pair. Kill either end to cut it.', goal: { k: 'clear' }, par: 36, tempo: 3.2,
			squads: [
				{ map: 'n.....n/.d.d.d.', enter: 'pincer', drill: 'hover' },
				{ map: '.n...n./n.....n', enter: 'drop', drill: 'sway', when: 1 },
				{ map: 's.s.s.s/.n...n.', enter: 'flank', drill: 'ripple', when: 1 }
			]
		},
		{
			name: 'Pearl Divers', brief: 'Some of these ships are carrying. Crack them and catch it.', goal: { k: 'salvage', need: 9, limit: 56, from: 'cargo' }, par: 34, tempo: 2.6,
			env: [{ k: 'current', force: 20, turn: 8 }],
			squads: [{ map: 'd.d.d.d/.s.s.s.', enter: 'serpent', drill: 'carousel' }],
			streams: [{ foe: 'skimmer', path: 'eight', count: 6, gap: 0.6, from: 4, every: 10, swap: true }]
		},
		{
			name: 'Crosscurrent', brief: 'The gates stand still. You will not.', goal: { k: 'gates', xs: [120, 170, 190, 140, 84, 48, 90, 150, 190, 130, 70, 120], gap: 2, speed: 80, width: 48, misses: 3 }, par: 30, tempo: 0,
			env: [{ k: 'current', force: 46, turn: 4.5 }],
			streams: [{ foe: 'skimmer', path: 'ladder', count: 4, gap: 0.9, from: 4, every: 9, swap: true }]
		},
		{
			name: 'Minelayers', brief: 'Mines block your way until you shoot them.', goal: { k: 'clear' }, par: 28, tempo: 3.4,
			squads: [
				{ map: 'w...w', enter: 'drop', drill: 'swap' },
				{ map: 'd.w.w.d/..d.d..', enter: 'loop', drill: 'sway', when: 1 },
				{ map: 'w.s.s.w', enter: 'serpent', drill: 'pendulum', when: 1 }
			]
		},
		{
			name: 'Riptide', brief: 'Salt has fouled the guns. Ride it out.', goal: { k: 'survive', time: 28, unarmed: true }, par: 28, tempo: 2,
			env: [{ k: 'current', force: 52, turn: 5 }],
			squads: [{ map: 's.s.s.s', enter: 'drop', drill: 'conveyor' }],
			streams: [{ foe: 'drone', path: 'cross', count: 5, gap: 0.5, from: 3, every: 6, swap: true }]
		},
		{
			name: 'The Smuggler', brief: 'A courier is running the shoals. It mines its own wake.', goal: { k: 'hunt', couriers: 2, limit: 50, routes: ['river', 'ladder', 'coil'] }, par: 40, tempo: 3,
			env: [{ k: 'current', force: 18 }],
			squads: [{ map: 'd.s.d', enter: 'flank', drill: 'sway' }]
		},
		{
			name: 'Breakwater', brief: 'Everything the tide has left, in three lines.', goal: { k: 'clear' }, par: 28, tempo: 2.6,
			env: [{ k: 'current', force: 32, turn: 7 }],
			squads: [
				{ map: 's.s.s.s.s/.d.d.d.d.', enter: 'serpent', drill: 'ripple' },
				{ map: 'n..w..n/d.....d', enter: 'scissor', drill: 'breathe', when: 2 },
				{ map: '.g.w.g./s.n.n.s', enter: 'pincer', drill: 'ripple', when: 2 }
			]
		}
	],
	lair: { name: 'Nacre Leviathan', brief: 'Hit the head. Break coils to thin its fire.', goal: { k: 'boss' }, par: 86, env: [{ k: 'current', force: 16, turn: 9 }] }
};
