import type { Campaign } from '../campaigns.ts';

export const hive: Campaign = {
	id: 'hive', name: 'Hive Meridian', place: 'A world that is one animal', rule: 'Spore pods swell until they burst. Pop them early.', hue: 'green', boss: 'broodmatron',
	waves: [
		{
			name: 'Pollen', brief: 'Two hits pop a spore before it blooms.', goal: { k: 'clear' }, par: 32, tempo: 3,
			env: [{ k: 'spores', every: 2.6 }],
			squads: [
				{ map: 'd.d.d.d.d/.e.....e.', enter: 'bloom', drill: 'breathe' },
				{ map: 'g.d.d.g/e..d..e', enter: 'spiral', drill: 'carousel', when: 2 },
				{ map: '.e.g.e./s.d.d.s', enter: 'flank', drill: 'sway', when: 2 }
			]
		},
		{
			name: 'The Nursery', brief: 'A carrier never stops launching. End it.', goal: { k: 'clear' }, par: 64, tempo: 3,
			squads: [
				{ map: '.c.', enter: 'drop', drill: 'sway' },
				{ map: 'c...c', enter: 'pincer', drill: 'breathe', when: 1, pitch: [32, 21] },
				{ map: 'd.d.c.d.d', enter: 'bloom', drill: 'ripple', when: 2 }
			]
		},
		{
			name: 'Cocoons', brief: 'The pods carry pilots. The other pods do not.', goal: { k: 'salvage', need: 8, limit: 54, from: 'pods' }, par: 50, tempo: 2.4,
			env: [{ k: 'spores', every: 3 }],
			squads: [{ map: 'e.e.e', enter: 'flank', drill: 'hover' }, { map: 's.d.d.s', enter: 'spiral', drill: 'conveyor', when: 1 }]
		},
		{
			name: 'Swarm Line', brief: 'They come in rivers. Keep firing into the bend.', goal: { k: 'survive', time: 36 }, par: 36, tempo: 2.4,
			squads: [{ map: 'e...e', enter: 'flank', drill: 'breathe' }],
			streams: [
				{ foe: 'fry', path: 'river', count: 10, gap: 0.28, from: 1, every: 7, swap: true },
				{ foe: 'drone', path: 'eight', count: 6, gap: 0.5, from: 8, every: 12, swap: true },
				{ foe: 'skimmer', path: 'arch', count: 4, gap: 0.7, from: 12, every: 12, swap: true }
			]
		},
		{
			name: "Queen's Guard", brief: 'The guard heals itself. Break it from the middle.', goal: { k: 'clear' }, par: 56, tempo: 3,
			env: [{ k: 'spores', every: 4 }],
			squads: [
				{ map: 'a.a.a/..m..', enter: 'scissor', drill: 'breathe' },
				{ map: '.c.m./a...a', enter: 'bloom', drill: 'swap', when: 1, pitch: [30, 22] },
				{ map: 'e.a.a.e/.e.m.e.', enter: 'spiral', drill: 'carousel', when: 2 }
			]
		},
		{
			name: 'The Comb', brief: 'Six cells feed the heart of it.', goal: { k: 'siege', gens: [[48, 64], [192, 64], [32, 104], [208, 104], [80, 124], [160, 124]], core: 44 }, par: 36, tempo: 2.6,
			squads: [{ map: 'f.f.f.f.f', enter: 'bloom', drill: 'ripple', top: 90 }, { map: 'e.d.d.e', enter: 'flank', drill: 'sway', top: 40, when: 1 }]
		},
		{
			name: 'Runners', brief: 'Three couriers carry her scent. Stop all of them.', goal: { k: 'hunt', couriers: 3, limit: 60, routes: ['river', 'hook', 'ladder', 'halo'] }, par: 48, tempo: 2.6,
			env: [{ k: 'spores', every: 2.8 }],
			squads: [{ map: 'd.e.d', enter: 'rain', drill: 'sway' }]
		},
		{
			name: 'Evacuation', brief: 'One ship made it off the surface. The hive has noticed.', goal: { k: 'escort', course: 'climb', time: 40, hull: 52 }, par: 40, tempo: 1.6,
			env: [{ k: 'spores', every: 4.5 }],
			squads: [
				{ map: 'k.e.k', enter: 'flank', drill: 'hover' },
				{ map: 'k.k.c.k.k', enter: 'bloom', drill: 'sway', when: 1 },
				{ map: 'k.s.s.k/..k.k..', enter: 'spiral', drill: 'ripple', when: 2 }
			]
		},
		{
			name: 'Overgrowth', brief: 'It is blooming everywhere. Cut a way to her.', goal: { k: 'clear' }, par: 46, tempo: 2.4,
			env: [{ k: 'spores', every: 1.8 }],
			squads: [
				{ map: 'e.d.d.d.e/.g.....g.', enter: 'spiral', drill: 'breathe' },
				{ map: 'c.m.c/.e.e.', enter: 'drop', drill: 'sway', when: 2, pitch: [32, 24] },
				{ map: 'w.b.b.w/.e.c.e.', enter: 'bloom', drill: 'carousel', when: 2 }
			]
		}
	],
	lair: { name: 'The Broodmatron', brief: 'Burst her sacs. She softens when two or fewer are left.', goal: { k: 'boss' }, par: 56 }
};
