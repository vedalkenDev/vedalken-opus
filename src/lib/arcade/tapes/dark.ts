import type { Campaign } from '../campaigns.ts';

export const dark: Campaign = {
	id: 'dark', name: 'The Long Dark', place: 'Where the charts stop', rule: 'You see what is near you. Bolts always glow.', hue: 'violet', boss: 'lamplighter',
	waves: [
		{
			name: 'Lights Out', brief: 'Your guns light what they hit.', goal: { k: 'clear' }, par: 28, tempo: 3.2,
			env: [{ k: 'dark', sight: 84 }],
			squads: [
				{ map: 'd.d.d.d/.d.d.d.', enter: 'spiral', drill: 'carousel' },
				{ map: 's.g.g.s', enter: 'warp', drill: 'sway', when: 1 },
				{ map: 'd.s.d.s.d/..g.g..', enter: 'spiral', drill: 'breathe', when: 1 }
			]
		},
		{
			name: 'Lamp Keepers', brief: 'The rings wander. Follow them through the dark.', goal: { k: 'uplink', zones: [[90, 210], [160, 240], [120, 180]], hold: 5, roam: 44 }, par: 24, tempo: 2.8,
			env: [{ k: 'dark', sight: 66, lamps: 3 }],
			squads: [{ map: 'p.d.p', enter: 'warp', drill: 'hover' }, { map: 'd.d.d.d', enter: 'spiral', drill: 'ripple', when: 1 }]
		},
		{
			name: 'Something Follows', brief: 'Leeches never turn away. Keep moving and cut them down.', goal: { k: 'clear' }, par: 28, tempo: 1.6,
			env: [{ k: 'dark', sight: 78 }],
			squads: [
				{ map: 'e.e.e', enter: 'flank', drill: 'hover' },
				{ map: 'e.s.s.e/.e...e.', enter: 'pincer', drill: 'breathe', when: 1 },
				{ map: '.e.g.e./e..e..e', enter: 'rain', drill: 'swap', when: 1 }
			]
		},
		{
			name: 'Dead Reckoning', brief: 'You will see each gate late. Trust the line.', goal: { k: 'gates', xs: [120, 100, 76, 60, 80, 110, 144, 172, 180, 150, 116, 120], gap: 1.8, speed: 72, width: 50, misses: 3 }, par: 28, tempo: 0,
			env: [{ k: 'dark', sight: 74 }, { k: 'wrecks', count: 2, speed: 34, every: 4 }],
			streams: [{ foe: 'fry', path: 'swoop', count: 6, gap: 0.35, from: 5, every: 8, swap: true }]
		},
		{
			name: 'Ghost Fleet', brief: 'A phantom fires as it turns solid. Hit it then.', goal: { k: 'clear' }, par: 32, tempo: 3.4,
			squads: [
				{ map: 'p.p.p', enter: 'warp', drill: 'hover' },
				{ map: 'p..p..p/..d.d..', enter: 'warp', drill: 'carousel', when: 1 },
				{ map: '.p.p.p.', enter: 'warp', drill: 'breathe', when: 1 }
			]
		},
		{
			name: 'Flares', brief: 'Pods are burning out there. Bring the pilots in.', goal: { k: 'salvage', need: 7, limit: 50, from: 'pods' }, par: 46, tempo: 2.2,
			env: [{ k: 'dark', sight: 70, lamps: 1 }],
			squads: [{ map: 'e.d.e', enter: 'flank', drill: 'sway' }, { map: 's.p.s', enter: 'warp', drill: 'conveyor', when: 1 }]
		},
		{
			name: 'Own Shadow', brief: 'An echo flies where you just were. Lead it, then turn.', goal: { k: 'clear' }, par: 22, tempo: 3,
			squads: [
				{ map: 'o', enter: 'warp', drill: 'hover' },
				{ map: 'd.d.d.d/...o...', enter: 'spiral', drill: 'carousel', when: 0 },
				{ map: 'o.....o/..g.g..', enter: 'warp', drill: 'swap', when: 1 }
			]
		},
		{
			name: 'Signal Fire', brief: 'Two lit stations are all they can see. Keep them lit.', goal: { k: 'defend', stations: 2, hull: 12 }, par: 38, tempo: 1.6,
			env: [{ k: 'dark', sight: 96, lamps: 2 }],
			squads: [
				{ map: 'k.k.k', enter: 'spiral', drill: 'hover' },
				{ map: 'k.p.p.k', enter: 'warp', drill: 'sway', when: 1 },
				{ map: 'k.k.k.k/..e.e..', enter: 'flank', drill: 'ripple', when: 2 }
			]
		},
		{
			name: 'The Quiet', brief: 'Guns draw them. Keep yours cold.', goal: { k: 'survive', time: 30, unarmed: true }, par: 30, tempo: 1.9,
			env: [{ k: 'dark', sight: 62, lamps: 2 }],
			squads: [{ map: 'p...p', enter: 'warp', drill: 'hover' }],
			streams: [{ foe: 'drone', path: 'halo', count: 6, gap: 0.5, from: 2, every: 8, swap: true }, { foe: 'skimmer', path: 'cross', count: 3, gap: 0.8, from: 6, every: 9, flip: true, swap: true }]
		}
	],
	lair: { name: 'The Lamplighter', brief: 'It only bleeds while its lamp is lit.', goal: { k: 'boss' }, par: 80, env: [{ k: 'dark', sight: 88 }] }
};
