import type { Campaign } from '../campaigns.ts';

export const cathedral: Campaign = {
	id: 'cathedral', name: 'Storm Cathedral', place: 'A thunderhead with a nave', rule: 'Lightning draws a thin line before it lands.', hue: 'blue', boss: 'choir',
	waves: [
		{
			name: 'Static', brief: 'The first bolt looks for you. Keep walking.', goal: { k: 'clear' }, par: 24, tempo: 3,
			env: [{ k: 'storm', every: 3.4, cols: 2 }],
			squads: [
				{ map: 's.s.s.s/.g.d.g.', enter: 'rain', drill: 'march' },
				{ map: 'd.d.d.d.d/.s.....s.', enter: 'serpent', drill: 'ripple', when: 2 }
			]
		},
		{
			name: 'Change Ringing', brief: 'Seven bells, in order. Lightning keeps the time.', goal: { k: 'sequence', nodes: [[36, 60], [64, 96], [92, 60], [120, 96], [148, 60], [176, 96], [204, 60]], limit: 50 }, par: 22, tempo: 3.2,
			env: [{ k: 'storm', every: 4, cols: 2 }],
			squads: [{ map: 'd...d', enter: 'flank', drill: 'sway', top: 130 }]
		},
		{
			name: 'Field Medics', brief: 'Menders undo your work. Find them first.', goal: { k: 'clear' }, par: 52, tempo: 3.2,
			squads: [
				{ map: '..m../g.g.g', enter: 'drop', drill: 'sway' },
				{ map: 'm.....m/.a.a.a.', enter: 'scissor', drill: 'breathe', when: 1 },
				{ map: '.b.m.b./g..m..g', enter: 'pincer', drill: 'carousel', when: 1 }
			]
		},
		{
			name: 'The Nave', brief: 'Fly the aisle while the roof comes down.', goal: { k: 'gates', xs: [120, 152, 176, 152, 120, 88, 64, 88, 120, 160, 120, 80, 120], gap: 1.8, speed: 82, width: 46, misses: 3 }, par: 30, tempo: 0,
			env: [{ k: 'storm', every: 2.8, cols: 2 }],
			streams: [{ foe: 'skimmer', path: 'swoop', count: 3, gap: 0.7, from: 4, every: 8, swap: true }]
		},
		{
			name: 'Live Wires', brief: 'The pairs sweep low. Pass when the wire is dark.', goal: { k: 'clear' }, par: 44, tempo: 3,
			env: [{ k: 'storm', every: 4.4, cols: 1, rows: 1 }],
			squads: [
				{ map: 'n.......n/..n...n..', enter: 'drop', drill: 'hover' },
				{ map: 's.n.n.s/n.....n', enter: 'flank', drill: 'sway', when: 1 },
				{ map: 'n..m..n/.g...g.', enter: 'pincer', drill: 'swap', when: 1 }
			]
		},
		{
			name: 'Sanctuary', brief: 'Four shelters and one ship. Choose who you cover.', goal: { k: 'defend', stations: 4, hull: 11 }, par: 40, tempo: 1.5,
			env: [{ k: 'storm', every: 5, cols: 2 }],
			squads: [
				{ map: 'k.k.k.k', enter: 'serpent', drill: 'conveyor' },
				{ map: 'k.b.b.k/..k.k..', enter: 'rain', drill: 'sway', when: 2 },
				{ map: 'k.k.m.k.k', enter: 'scissor', drill: 'ripple', when: 2 }
			]
		},
		{
			name: 'Grounded', brief: 'Your guns would draw the lightning. They stay cold.', goal: { k: 'survive', time: 30, unarmed: true }, par: 30, tempo: 2.4,
			env: [{ k: 'storm', every: 2.2, cols: 3, rows: 1 }],
			squads: [{ map: 'd.s.d', enter: 'drop', drill: 'conveyor' }]
		},
		{
			name: 'Pilgrims', brief: 'The freighter is dead in the air. Hold until it moves.', goal: { k: 'escort', course: 'tow', time: 42, hull: 54 }, par: 42, tempo: 1.7,
			env: [{ k: 'storm', every: 4.6, cols: 2 }],
			squads: [
				{ map: 'k.k.k', enter: 'pincer', drill: 'sway' },
				{ map: 'b.k.k.b', enter: 'drop', drill: 'march', when: 1 },
				{ map: 'k.g.g.k/..k.k..', enter: 'loop', drill: 'swap', when: 2 }
			]
		},
		{
			name: 'Crescendo', brief: 'The whole choir at once, and the storm on top.', goal: { k: 'clear' }, par: 30, tempo: 2.4,
			env: [{ k: 'storm', every: 3, cols: 3 }],
			squads: [
				{ map: 'g.s.s.s.g/.d.d.d.d.', enter: 'serpent', drill: 'ripple' },
				{ map: 'a.m.a/l...l', enter: 'bloom', drill: 'pendulum', when: 2 },
				{ map: 'n.b.b.n/.g.m.g.', enter: 'scissor', drill: 'march', when: 2 }
			]
		}
	],
	lair: { name: 'Voltaic Choir', brief: 'Four voices share live wires. Silence them one at a time.', goal: { k: 'boss' }, par: 52 }
};
