import type { Campaign } from '../campaigns.ts';

export const fall: Campaign = {
	id: 'fall', name: 'Slow Fall', place: 'The lip of a collapsed star', rule: 'Gravity pulls your ship and bends every bolt.', hue: 'rose', boss: 'accretor',
	waves: [
		{
			name: 'The Bend', brief: 'A shot past the well curves. Aim wide of it.', goal: { k: 'clear' }, par: 32, tempo: 3.2,
			env: [{ k: 'well', x: 120, y: 176, pull: 34 }],
			squads: [
				{ map: 'd.s.s.d/.d.d.d.', enter: 'spiral', drill: 'carousel' },
				{ map: 'g.d.d.g/.s...s.', enter: 'loop', drill: 'breathe', when: 2 },
				{ map: 's..g..s/d.d.d.d', enter: 'serpent', drill: 'carousel', when: 2 }
			]
		},
		{
			name: 'Orbital Debris', brief: 'Crates fall toward the well. Reach them first.', goal: { k: 'salvage', need: 7, limit: 48, from: 'drift' }, par: 44, tempo: 3,
			env: [{ k: 'well', x: 120, y: 196, pull: 40, orbit: 46 }],
			squads: [{ map: 't...t', enter: 'warp', drill: 'hover' }, { map: 'd.d.d.d', enter: 'loop', drill: 'carousel', when: 1 }]
		},
		{
			name: 'Slingshot', brief: 'Couriers swing round the well to gain speed.', goal: { k: 'hunt', couriers: 3, limit: 56, routes: ['halo', 'eight', 'coil'] }, par: 56, tempo: 3,
			env: [{ k: 'well', x: 120, y: 112, pull: 30 }],
			squads: [{ map: 's...s', enter: 'flank', drill: 'sway' }]
		},
		{
			name: 'Prism Break', brief: 'A prism becomes three shards. Have room when it does.', goal: { k: 'clear' }, par: 48, tempo: 3.2,
			squads: [
				{ map: '.r.r.', enter: 'bloom', drill: 'breathe' },
				{ map: 'r.d.d.r/..r.r..', enter: 'spiral', drill: 'ripple', when: 2 },
				{ map: 'd.r.r.r.d', enter: 'scissor', drill: 'pendulum', when: 2 }
			]
		},
		{
			name: 'Tether', brief: 'The rings hang at the edge of the pull.', goal: { k: 'uplink', zones: [[56, 190], [184, 190], [120, 268], [60, 120]], hold: 3.6, r: 24 }, par: 28, tempo: 2.8,
			env: [{ k: 'well', x: 120, y: 190, pull: 44 }],
			squads: [{ map: 'g.r.g', enter: 'warp', drill: 'sway' }, { map: 'd.d.d.d', enter: 'rain', drill: 'conveyor', when: 1 }]
		},
		{
			name: 'Twin Suns', brief: 'Two wells, and one calm lane between them.', goal: { k: 'clear' }, par: 52, tempo: 3,
			env: [{ k: 'well', x: 52, y: 186, pull: 30 }, { k: 'well', x: 188, y: 186, pull: 30 }],
			squads: [
				{ map: 'a.d.d.a/..s.s..', enter: 'pincer', drill: 'swap' },
				{ map: 't.....t/.r.r.r.', enter: 'bloom', drill: 'hover', when: 2 },
				{ map: 'g..a..g', enter: 'spiral', drill: 'carousel', when: 2 }
			]
		},
		{
			name: 'The Low Road', brief: 'The freighter cuts across below the well.', goal: { k: 'escort', course: 'cross', time: 32, hull: 34 }, par: 32, tempo: 1.8,
			env: [{ k: 'well', x: 120, y: 150, pull: 26 }],
			squads: [
				{ map: 'k.s.k', enter: 'pincer', drill: 'carousel' },
				{ map: 'k.k.k.k', enter: 'spiral', drill: 'pendulum', when: 1 },
				{ map: 'b..k..b', enter: 'drop', drill: 'sway', when: 1 }
			]
		},
		{
			name: 'Event Horizon', brief: 'It is pulling hard. Circle it and never stop.', goal: { k: 'survive', time: 32 }, par: 32, tempo: 2.4,
			env: [{ k: 'well', x: 120, y: 200, pull: 58, orbit: 22 }],
			squads: [{ map: 'g.g.g', enter: 'warp', drill: 'carousel' }, { map: 'r.r.r', enter: 'bloom', drill: 'breathe', when: 0 }]
		},
		{
			name: 'Ring Station', brief: 'Generators orbit the far side. Curve shots into them.', goal: { k: 'siege', gens: [[60, 92], [180, 92], [120, 118]], core: 40 }, par: 32, tempo: 2.8,
			env: [{ k: 'well', x: 120, y: 210, pull: 36, orbit: 60 }],
			squads: [{ map: 't.d.d.t', enter: 'flank', drill: 'sway', top: 40 }, { map: 'd.r.r.d', enter: 'spiral', drill: 'carousel', top: 44, when: 1 }]
		}
	],
	lair: { name: 'Accretor', brief: 'Shoot the ring away before it breathes in.', goal: { k: 'boss' }, par: 58 }
};
