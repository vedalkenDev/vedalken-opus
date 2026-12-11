import type { Campaign } from '../campaigns.ts';

export const foundry: Campaign = {
	id: 'foundry', name: 'Ember Foundry', place: 'A furnace the size of a moon', rule: 'Vents burn anyone above them. That includes the enemy.', hue: 'amber', boss: 'crucible',
	waves: [
		{
			name: 'Stoke', brief: 'Let them march over the vents. The fire does the work.', goal: { k: 'clear' }, par: 26, tempo: 3.6,
			env: [{ k: 'vents', at: [66, 174], every: 4 }],
			squads: [
				{ map: 'dd.s.dd/.d.d.d.', enter: 'drop', drill: 'march' },
				{ map: 's.s.s.s/d.d.d.d', enter: 'scissor', drill: 'conveyor', when: 2 },
				{ map: 'g.d.d.g/..s.s..', enter: 'loop', drill: 'march', when: 2 }
			]
		},
		{
			name: 'Cooling Rods', brief: 'Only the lit rod can break. A wrong hit bites back.', goal: { k: 'sequence', nodes: [[48, 70], [192, 70], [84, 120], [156, 120], [120, 56]], limit: 46 }, par: 22, tempo: 3,
			env: [{ k: 'vents', at: [120], every: 5 }],
			squads: [{ map: 'd.d.d', enter: 'flank', drill: 'swap', top: 28 }]
		},
		{
			name: 'Bellows', brief: 'The vents breathe left to right. Move against them.', goal: { k: 'survive', time: 32 }, par: 32, tempo: 2.8,
			env: [{ k: 'vents', at: [24, 72, 120, 168, 216], every: 4.5, hot: 1.2, stagger: 0.6 }],
			squads: [{ map: 'g...g', enter: 'warp', drill: 'hover' }, { map: 'd.d.d.d', enter: 'rain', drill: 'sway', when: 0 }]
		},
		{
			name: 'Hammer Line', brief: 'A lancer marks its lane before it falls.', goal: { k: 'clear' }, par: 44, tempo: 3,
			squads: [
				{ map: 'l.l.l', enter: 'drop', drill: 'hover' },
				{ map: 'l.d.d.l/..l.l..', enter: 'bloom', drill: 'breathe', when: 1 },
				{ map: '.l.g.l./d..l..d', enter: 'pincer', drill: 'march', when: 1 }
			]
		},
		{
			name: 'Slag Run', brief: 'The freighter weaves between the vents. So do they.', goal: { k: 'escort', course: 'weave', time: 36, hull: 32 }, par: 36, tempo: 1.9,
			env: [{ k: 'vents', at: [120], every: 5, hot: 1 }],
			squads: [
				{ map: 'k.b.k', enter: 'drop', drill: 'sway' },
				{ map: 'k.k.k.k', enter: 'flank', drill: 'conveyor', when: 1 },
				{ map: '.g.k.g.', enter: 'loop', drill: 'swap', when: 1 }
			]
		},
		{
			name: 'Pressure Doors', brief: 'Each gate sits beside a vent. Time the crossing.', goal: { k: 'gates', xs: [72, 72, 168, 168, 120, 60, 60, 180, 180, 120], gap: 2.5, speed: 70, width: 44, misses: 2 }, par: 32, tempo: 0,
			env: [{ k: 'vents', at: [24, 120, 216], every: 3.6, hot: 1.1, stagger: 1.2 }],
			streams: [{ foe: 'drone', path: 'hook', count: 5, gap: 0.5, from: 4, every: 9, swap: true }]
		},
		{
			name: 'The Smelter', brief: 'Four generators feed the core. Put them out first.', goal: { k: 'siege', gens: [[40, 62], [200, 62], [72, 116], [168, 116]], core: 34 }, par: 28, tempo: 2.8,
			squads: [{ map: 'd.d.d.d', enter: 'spiral', drill: 'carousel', top: 60 }]
		},
		{
			name: 'Bomb Bay', brief: 'Bombs burst into a ring. Keep clear of where they stop.', goal: { k: 'clear' }, par: 32, tempo: 3.2,
			env: [{ k: 'vents', at: [48, 192], every: 5, stagger: 2.5 }],
			squads: [
				{ map: '.b.b.', enter: 'drop', drill: 'pendulum' },
				{ map: 'b.d.d.b/..d.d..', enter: 'bloom', drill: 'sway', when: 1 },
				{ map: 'l..b..l/.d...d.', enter: 'scissor', drill: 'pendulum', when: 1 }
			]
		},
		{
			name: 'Full Burn', brief: 'Every vent is open and the whole shift is here.', goal: { k: 'clear' }, par: 32, tempo: 2.6,
			env: [{ k: 'vents', at: [36, 92, 148, 204], every: 4.2, hot: 1.2, stagger: 1.05 }],
			squads: [
				{ map: 'd.g.g.d/s.d.d.s', enter: 'rain', drill: 'march' },
				{ map: 'a..b..a/..l.l..', enter: 'loop', drill: 'swap', when: 2 },
				{ map: 'l.b.b.l/.g...g.', enter: 'flank', drill: 'breathe', when: 2 }
			]
		}
	],
	lair: { name: 'The Crucible', brief: 'It pours into marked lanes, then opens its mouth.', goal: { k: 'boss' }, par: 92 }
};
