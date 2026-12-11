import type { Campaign } from '../campaigns.ts';

export const salvage: Campaign = {
	id: 'salvage', name: 'Salvage Orbit', place: 'A ring of dead ships', rule: 'Hulks stop every shot, yours and theirs.', hue: 'rust', boss: 'wreckwright',
	waves: [
		{
			name: 'First Contact', brief: 'Two flights of drones. Watch for the ones that dive.', goal: { k: 'clear' }, par: 22, tempo: 3.4,
			squads: [
				{ map: '.d.d.d./d.d.d.d', enter: 'drop', drill: 'sway' },
				{ map: 'd.d.d.d/.ddddd./..d.d..', enter: 'pincer', drill: 'hover', when: 2 }
			]
		},
		{
			name: 'Scrap Rain', brief: 'Wrecks are falling through the fight. Hide behind them.', goal: { k: 'clear' }, par: 42, tempo: 3.2,
			env: [{ k: 'wrecks', count: 3, speed: 16 }],
			squads: [
				{ map: 's.d.d.s/.d.d.d.', enter: 'loop', drill: 'sway' },
				{ map: '..s.s../d.d.d.d/.d...d.', enter: 'flank', drill: 'breathe', when: 2 }
			]
		},
		{
			name: 'Loose Cargo', brief: 'Crates fall at random. Drones fly the river between them.', goal: { k: 'salvage', need: 7, limit: 48, from: 'drift' }, par: 50, tempo: 3.6,
			env: [{ k: 'wrecks', count: 2, speed: 22 }],
			squads: [{ map: 'd..s..d/.d...d.', enter: 'scissor', drill: 'ripple' }],
			streams: [{ foe: 'drone', path: 'river', count: 6, gap: 0.5, from: 5, every: 11, swap: true }]
		},
		{
			name: 'Tow Line', brief: 'Raiders ignore you and ram the freighter. Stay ahead of it.', goal: { k: 'escort', course: 'climb', time: 34, hull: 38 }, par: 34, tempo: 2,
			env: [{ k: 'wrecks', count: 2, speed: 12 }],
			squads: [
				{ map: 'k.k.k', enter: 'drop', drill: 'sway' },
				{ map: '.k.d.k./d.....d', enter: 'pincer', drill: 'swap', when: 1 },
				{ map: 'k.g.g.k', enter: 'flank', drill: 'sway', when: 1 }
			]
		},
		{
			name: 'Behind the Hulks', brief: 'Gunners glow before they fire. Put iron between you.', goal: { k: 'clear' }, par: 32, tempo: 3.4,
			env: [{ k: 'wrecks', count: 4, speed: 7 }],
			squads: [
				{ map: '..g.g..', enter: 'warp', drill: 'march' },
				{ map: 'g.d.d.g/.d.g.d.', enter: 'rain', drill: 'conveyor', when: 0 },
				{ map: 'd.g.d/.d.d.', enter: 'spiral', drill: 'carousel', when: 1 }
			]
		},
		{
			name: 'Thread the Yard', brief: 'Fly the marked line through the scrapyard.', goal: { k: 'gates', xs: [120, 84, 48, 96, 150, 196, 160, 110, 60, 120, 180, 130], gap: 2.1, speed: 74, width: 46, misses: 3 }, par: 30, tempo: 0,
			env: [{ k: 'wrecks', count: 2, speed: 40, every: 3.6 }],
			streams: [{ foe: 'drone', path: 'arch', count: 5, gap: 0.45, from: 3, every: 8, swap: true }]
		},
		{
			name: 'Shell Game', brief: 'An aegis only opens to fire. Shoot it then.', goal: { k: 'clear' }, par: 40, tempo: 3,
			squads: [
				{ map: '.a.a./d.d.d', enter: 'drop', drill: 'swap' },
				{ map: 'a..s..a/..d.d..', enter: 'scissor', drill: 'swap', when: 1 },
				{ map: 'd.a.a.d', enter: 'loop', drill: 'breathe', when: 1 }
			]
		},
		{
			name: 'Hold the Dock', brief: 'Three stations sit below you. Every raider wants one.', goal: { k: 'defend', stations: 3, hull: 12 }, par: 36, tempo: 1.7,
			squads: [
				{ map: 'k.k.k.k', enter: 'rain', drill: 'sway' },
				{ map: 'k.d.d.k/..k.k..', enter: 'pincer', drill: 'march', when: 2 },
				{ map: '.k.b.k./k..d..k', enter: 'flank', drill: 'sway', when: 2 }
			]
		},
		{
			name: 'The Wrecking Floor', brief: 'The belt is moving fast now. Nothing here is worth a fight.', goal: { k: 'survive', time: 34 }, par: 34, tempo: 2.4,
			env: [{ k: 'wrecks', count: 4, speed: 44, every: 0.95 }],
			squads: [{ map: 'l...l', enter: 'drop', drill: 'sway' }, { map: 'd.l.d', enter: 'flank', drill: 'breathe', when: 0 }]
		}
	],
	lair: { name: 'The Wreckwright', brief: 'It throws what it holds. Break both claws to reach the core.', goal: { k: 'boss' }, par: 82 }
};
