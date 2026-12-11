import type { Campaign } from '../campaigns.ts';

export const clockwork: Campaign = {
	id: 'clockwork', name: 'Clockwork Moon', place: 'A moon that has been wound', rule: 'Walls come down on the beat. Each one has a single gap.', hue: 'bone', boss: 'escapement',
	waves: [
		{
			name: 'Wind Up', brief: 'Find the gap first. Then find something to shoot.', goal: { k: 'clear' }, par: 36, tempo: 3.4,
			env: [{ k: 'walls', every: 6, gap: 84, speed: 48 }],
			squads: [
				{ map: 'd.d.d.d/d.d.d.d', enter: 'rain', drill: 'march' },
				{ map: 's.g.g.s/..d.d..', enter: 'drop', drill: 'swap', when: 2 }
			]
		},
		{
			name: 'Tumblers', brief: 'The lock turns while you pick it.', goal: { k: 'sequence', nodes: [[120, 52], [190, 96], [190, 140], [120, 180], [50, 140], [50, 96]], spin: 1, limit: 56 }, par: 30, tempo: 3,
			env: [{ k: 'walls', every: 8, gap: 92, speed: 46 }],
			squads: [{ map: 'g...g', enter: 'warp', drill: 'swap', top: 30 }]
		},
		{
			name: 'Second Hand', brief: 'The gaps slide. Meet them where they will be.', goal: { k: 'survive', time: 34 }, par: 34, tempo: 2.8,
			env: [{ k: 'walls', every: 3.6, gap: 72, speed: 58, slide: 22 }],
			squads: [{ map: 't...t', enter: 'warp', drill: 'hover' }, { map: 'd.d.d', enter: 'drop', drill: 'march', when: 0 }]
		},
		{
			name: 'Escape Wheel', brief: 'The wheel turns around its guard. Break the hub.', goal: { k: 'clear' }, par: 40, tempo: 3,
			squads: [
				{ map: '.d.d./d.a.d/.d.d.', enter: 'bloom', drill: 'carousel' },
				{ map: '.g.g./a.m.a/.g.g.', enter: 'spiral', drill: 'carousel', when: 1 },
				{ map: 's.d.s/d.b.d/s.d.s', enter: 'bloom', drill: 'carousel', when: 2 }
			]
		},
		{
			name: 'Key Exchange', brief: 'The keys are in their holds. Every third ship has one.', goal: { k: 'salvage', need: 7, limit: 56, from: 'cargo' }, par: 36, tempo: 2.4,
			env: [{ k: 'walls', every: 7, gap: 88, speed: 50 }],
			squads: [{ map: 'd.d.d.d/.g.g.g.', enter: 'drop', drill: 'conveyor' }, { map: 's.s.s.s.s', enter: 'serpent', drill: 'march', when: 1 }]
		},
		{
			name: 'Pendulum', brief: 'The ring swings. Swing with it.', goal: { k: 'uplink', zones: [[120, 250], [120, 200], [120, 260]], hold: 5.5, roam: 78, r: 25 }, par: 32, tempo: 2.4,
			env: [{ k: 'walls', every: 9, gap: 96, speed: 44, slide: 12 }],
			squads: [{ map: 'l.d.l', enter: 'drop', drill: 'pendulum' }, { map: 'd.s.s.d', enter: 'scissor', drill: 'pendulum', when: 1 }]
		},
		{
			name: 'Strike Twelve', brief: 'Twelve lancers, in threes, on the beat.', goal: { k: 'clear' }, par: 42, tempo: 2.6,
			squads: [
				{ map: 'l..l..l', enter: 'rain', drill: 'march' },
				{ map: 'l.l.l/.d.d.', enter: 'drop', drill: 'conveyor', when: 1 },
				{ map: 'l.a.l.a.l', enter: 'scissor', drill: 'march', when: 1 },
				{ map: '.l.l.l./g.....g', enter: 'pincer', drill: 'swap', when: 1 }
			]
		},
		{
			name: 'Mainspring', brief: 'Five pins hold the spring. Pull them between the walls.', goal: { k: 'siege', gens: [[120, 112], [44, 70], [196, 70], [66, 128], [174, 128]], core: 46 }, par: 44, tempo: 2.8,
			env: [{ k: 'walls', every: 7, gap: 84, speed: 52 }],
			squads: [{ map: 't.s.s.t', enter: 'warp', drill: 'march', top: 30 }, { map: 'd.l.l.d', enter: 'drop', drill: 'swap', top: 34, when: 1 }]
		},
		{
			name: 'Midnight', brief: 'Everything runs on the same beat now. Including you.', goal: { k: 'clear' }, par: 52, tempo: 2.4,
			env: [{ k: 'walls', every: 5.5, gap: 78, speed: 54, slide: 14 }],
			squads: [
				{ map: 'g.d.g.d.g/d.s...s.d', enter: 'rain', drill: 'march' },
				{ map: 't.b.b.t/.l.m.l.', enter: 'warp', drill: 'swap', when: 2 },
				{ map: 'a.g.c.g.a', enter: 'drop', drill: 'pendulum', when: 2 }
			]
		}
	],
	lair: { name: 'The Escapement', brief: 'The ring turns in steps. Shoot through its gap.', goal: { k: 'boss' }, par: 64 }
};
