import type { Campaign } from '../campaigns.ts';

export const array: Campaign = {
	id: 'array', name: 'Parallax Array', place: 'A telescope that looks back', rule: 'Mirrors turn every bolt. Use them to shoot round corners.', hue: 'silver', boss: 'parallax',
	waves: [
		{
			name: 'Angle', brief: 'The tilted mirror sends straight shots sideways.', goal: { k: 'clear' }, par: 34, tempo: 3.2,
			env: [{ k: 'mirror', x: 70, y: 156, len: 54, angle: -0.6 }, { k: 'mirror', x: 170, y: 156, len: 54, angle: 0.6 }],
			squads: [
				{ map: 's.d.d.s/d.....d', enter: 'scissor', drill: 'sway' },
				{ map: '.g.s.g./d.d.d.d', enter: 'drop', drill: 'swap', when: 2 }
			]
		},
		{
			name: 'Back Door', brief: 'The middle hides behind glass. Wait for it to turn.', goal: { k: 'clear' }, par: 64, tempo: 3,
			env: [{ k: 'mirror', x: 120, y: 130, len: 84, angle: 0, spin: 0.45 }],
			squads: [
				{ map: 't.......t/..d.d.d..', enter: 'warp', drill: 'hover' },
				{ map: 't..a..t/.d...d.', enter: 'warp', drill: 'breathe', when: 2 },
				{ map: 'a.t.t.a', enter: 'bloom', drill: 'hover', when: 1 }
			]
		},
		{
			name: 'Lock and Light', brief: 'The nodes turn. Only the lit one will break.', goal: { k: 'sequence', nodes: [[120, 60], [186, 104], [160, 170], [80, 170], [54, 104], [120, 120]], spin: 1, limit: 50 }, par: 22, tempo: 3,
			squads: [{ map: 's...s', enter: 'flank', drill: 'conveyor', top: 30 }]
		},
		{
			name: 'Hall of Mirrors', brief: 'Their shots come back around. So will yours.', goal: { k: 'survive', time: 32 }, par: 32, tempo: 2.8,
			env: [{ k: 'mirror', x: 60, y: 210, len: 60, angle: 0.8, spin: 0.5 }, { k: 'mirror', x: 180, y: 210, len: 60, angle: -0.8, spin: -0.5 }, { k: 'mirror', x: 120, y: 120, len: 60, angle: 0, spin: 0.7 }],
			squads: [{ map: 'g.s.s.g', enter: 'drop', drill: 'sway' }, { map: 't.g.t', enter: 'warp', drill: 'breathe', when: 0 }]
		},
		{
			name: 'Relay', brief: 'Four dishes in turn. Each one is in the open.', goal: { k: 'uplink', zones: [[48, 250], [192, 250], [192, 160], [48, 160]], hold: 3.4, r: 24 }, par: 26, tempo: 2.6,
			env: [{ k: 'mirror', x: 120, y: 206, len: 70, angle: 1.57, spin: 0.35 }],
			squads: [{ map: 'l.s.l', enter: 'bloom', drill: 'sway' }, { map: 'd.g.g.d', enter: 'scissor', drill: 'swap', when: 1 }]
		},
		{
			name: 'Crossfire', brief: 'Turrets on every side, and a mirror that will not sit still.', goal: { k: 'clear' }, par: 68, tempo: 3.2,
			env: [{ k: 'mirror', x: 120, y: 170, len: 96, angle: 0, spin: 0.6 }],
			squads: [
				{ map: 't...t...t', enter: 'warp', drill: 'march' },
				{ map: 't..r..t/.r...r.', enter: 'warp', drill: 'pendulum', when: 1 },
				{ map: '.t.a.t.', enter: 'bloom', drill: 'carousel', when: 2 }
			]
		},
		{
			name: 'Copycats', brief: 'Two couriers, and three echoes to keep you honest.', goal: { k: 'hunt', couriers: 2, limit: 54, routes: ['ladder', 'hook', 'eight'] }, par: 26, tempo: 3,
			env: [{ k: 'mirror', x: 120, y: 150, len: 64, angle: 0.4, spin: -0.4 }],
			squads: [{ map: 'o', enter: 'warp', drill: 'hover' }, { map: 'o.o', enter: 'warp', drill: 'hover', when: 0, pitch: [60, 21] }]
		},
		{
			name: 'The Aperture', brief: 'Glass covers the core. Fire from the sides.', goal: { k: 'siege', gens: [[36, 80], [204, 80], [36, 140], [204, 140]], core: 42 }, par: 34, tempo: 2.8,
			env: [{ k: 'mirror', x: 88, y: 104, len: 44, angle: -0.5 }, { k: 'mirror', x: 152, y: 104, len: 44, angle: 0.5 }],
			squads: [{ map: 'd.s.s.d', enter: 'scissor', drill: 'ripple', top: 30 }, { map: 'p...p', enter: 'warp', drill: 'hover', top: 40, when: 1 }]
		},
		{
			name: 'Kaleidoscope', brief: 'Prisms between mirrors. Expect shards from anywhere.', goal: { k: 'clear' }, par: 58, tempo: 2.6,
			env: [{ k: 'mirror', x: 60, y: 150, len: 50, angle: 0.8, spin: 0.8 }, { k: 'mirror', x: 180, y: 150, len: 50, angle: -0.8, spin: -0.8 }],
			squads: [
				{ map: 'r.r.r.r/.d.d.d.', enter: 'bloom', drill: 'carousel' },
				{ map: 'a.r.r.a/..o.o..', enter: 'spiral', drill: 'breathe', when: 3 },
				{ map: 'r.p.p.r/g.....g', enter: 'warp', drill: 'swap', when: 3 }
			]
		}
	],
	lair: { name: 'Parallax', brief: 'Three images. The true one faces left.', goal: { k: 'boss' }, par: 50 }
};
