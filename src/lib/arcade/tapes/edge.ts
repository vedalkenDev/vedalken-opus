import type { Campaign } from '../campaigns.ts';

export const edge: Campaign = {
	id: 'edge', name: 'The Unwritten Edge', place: 'Past the last page of the chart', rule: 'Parts of the sky are erased. Leave before they go.', hue: 'violet', boss: 'unwritten',
	waves: [
		{
			name: 'Margin', brief: 'Half the sky goes at a time. Watch which half.', goal: { k: 'clear' }, par: 52, tempo: 3,
			env: [{ k: 'void', plan: 'halves', every: 6.5 }],
			squads: [
				{ map: 'p.g.g.p/.d.d.d.', enter: 'warp', drill: 'swap' },
				{ map: 's.a.s.a.s', enter: 'scissor', drill: 'conveyor', when: 2 },
				{ map: 'p.l.l.p', enter: 'warp', drill: 'breathe', when: 1 }
			]
		},
		{
			name: 'Redacted', brief: 'A ring is no use where the sky is missing.', goal: { k: 'uplink', zones: [[90, 240], [150, 190], [30, 220], [210, 220]], hold: 3.8, r: 25 }, par: 42, tempo: 2.4,
			env: [{ k: 'void', plan: 'strips', every: 5.6 }],
			squads: [{ map: 'g.p.g', enter: 'warp', drill: 'sway' }, { map: 'e.s.s.e', enter: 'flank', drill: 'ripple', when: 1 }]
		},
		{
			name: 'Footnotes', brief: 'The couriers know which parts will last.', goal: { k: 'hunt', couriers: 3, limit: 62, routes: ['coil', 'river', 'eight', 'halo'] }, par: 70, tempo: 2.6,
			env: [{ k: 'void', plan: 'iris', every: 7 }],
			squads: [{ map: 'o', enter: 'warp', drill: 'hover' }, { map: 't...t', enter: 'warp', drill: 'hover', when: 0 }]
		},
		{
			name: 'Second Draft', brief: 'You have flown this yard before. It remembers.', goal: { k: 'clear' }, par: 92, tempo: 2.6,
			env: [{ k: 'wrecks', count: 3, speed: 20 }, { k: 'mirror', x: 60, y: 150, len: 70, angle: 0, spin: 0.6 }],
			squads: [
				{ map: 'l.g.g.l/.r...r.', enter: 'spiral', drill: 'breathe' },
				{ map: 'b.o.b/d.d.d', enter: 'warp', drill: 'swap', when: 1, pitch: [30, 24] },
				{ map: 'a.m.m.a/.l.r.l.', enter: 'scissor', drill: 'carousel', when: 2 }
			]
		},
		{
			name: 'Struck Through', brief: 'Seven nodes, four corners, two of them gone.', goal: { k: 'sequence', nodes: [[60, 130], [180, 130], [120, 150], [180, 72], [60, 72], [120, 100], [120, 56]], limit: 60 }, par: 28, tempo: 2.8,
			env: [{ k: 'void', plan: 'quarters', every: 6 }],
			squads: [{ map: 'p.p', enter: 'warp', drill: 'hover', top: 40, pitch: [80, 21] }, { map: 'd.d.d.d', enter: 'rain', drill: 'conveyor', top: 30, when: 1 }]
		},
		{
			name: 'Every Weather', brief: 'Tide, storm and spores share one sky.', goal: { k: 'survive', time: 38 }, par: 38, tempo: 2.4,
			env: [{ k: 'current', force: 32, turn: 6 }, { k: 'storm', every: 3.4, cols: 2 }, { k: 'spores', every: 4 }],
			squads: [{ map: 's.g.s', enter: 'serpent', drill: 'conveyor' }, { map: 'e.n.n.e', enter: 'pincer', drill: 'sway', when: 1 }]
		},
		{
			name: 'Palimpsest', brief: 'Three stations, written over twice already.', goal: { k: 'defend', stations: 3, hull: 15 }, par: 46, tempo: 1.5,
			env: [{ k: 'void', plan: 'strips', every: 7 }],
			squads: [
				{ map: 'k.p.k.p.k', enter: 'warp', drill: 'sway' },
				{ map: 'k.k.b.k.k', enter: 'bloom', drill: 'ripple', when: 2 },
				{ map: 'k.c.k/.k.k.', enter: 'drop', drill: 'breathe', when: 2, pitch: [32, 24] }
			]
		},
		{
			name: 'The Last Freighter', brief: 'It is carrying everyone who came before you.', goal: { k: 'escort', course: 'weave', time: 44, hull: 46 }, par: 44, tempo: 1.5,
			env: [{ k: 'dark', sight: 92, lamps: 2 }, { k: 'well', x: 120, y: 60, pull: 20 }],
			squads: [
				{ map: 'k.k.k.k', enter: 'spiral', drill: 'ripple' },
				{ map: 'k.b.k.b.k', enter: 'bloom', drill: 'swap', when: 1 },
				{ map: 'e.k.k.e/.k...k.', enter: 'flank', drill: 'pendulum', when: 2 }
			]
		},
		{
			name: 'Final Page', brief: 'Four lines remain. Read all of them.', goal: { k: 'clear' }, par: 66, tempo: 2.2,
			env: [{ k: 'void', plan: 'bands', every: 6.4 }],
			squads: [
				{ map: 'a.g.a.g.a/.d.....d.', enter: 'serpent', drill: 'march' },
				{ map: 'o.p.p.o/..m.m..', enter: 'warp', drill: 'swap', when: 2 },
				{ map: 'l.b.b.l/w.....w', enter: 'bloom', drill: 'pendulum', when: 2 },
				{ map: 'r.c.r/g.a.g', enter: 'spiral', drill: 'carousel', when: 2, pitch: [32, 24] }
			]
		}
	],
	lair: { name: 'The Unwritten', brief: 'It fights like all of them. Strike when the eye opens.', goal: { k: 'boss' }, par: 136 }
};
