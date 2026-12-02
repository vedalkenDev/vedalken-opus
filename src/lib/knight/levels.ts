/**
 * Cosmic Knight's six stages, authored as 20 by 12 tile screens laid out on a grid.
 *
 * Screens are arranged in a world grid. Their solid borders, openings and equipment
 * determine which neighboring chambers the player can enter.
 */
import { T, TILE, type TileCode } from './physics.ts';

export const SCREEN_W = 20;
export const SCREEN_H = 12;

export type RelicId = 'plunge' | 'grip' | 'arc' | 'thrust' | 'astral';
export type UpgradeId =
	| 'heart-1'
	| 'heart-2'
	| 'heart-3'
	| 'heart-4'
	| 'heart-5'
	| 'cell-1'
	| 'cell-2'
	| 'sigil-1'
	| 'sigil-2'
	| 'sigil-3';
export type EnemyKind =
	| 'sentry'
	| 'gargoyle'
	| 'turret'
	| 'crawler'
	| 'wisp'
	| 'phantom'
	| 'golem'
	| 'spark'
	| 'spitter'
	| 'moth'
	| 'stalker'
	| 'duelist'
	| 'sentinel';
export type Theme = 'ramparts' | 'catacombs' | 'foundry' | 'gardens' | 'citadel' | 'throne';

type EnemySpec = { kind: EnemyKind; face?: 1 | -1; vertical?: boolean };

export type StageDef = {
	theme: Theme;
	name: string;
	/** One line under the title card. */
	tagline: string;
	/** Equipment the knight earns by clearing the stage. */
	relic: RelicId | null;
	/** What fills grid cells with no screen: open sky or rock. */
	fill: '.' | '#';
	dark?: boolean;
	grid: string[];
	screens: Record<string, string[]>;
	enemies: Record<string, EnemySpec>;
	/** Hidden upgrades, matched to the stage's U marks from left to right. */
	upgrades: UpgradeId[];
	/** Arena waves, spawned in turn at the ! marks. */
	waves: EnemyKind[][];
};

export const RELICS: Record<RelicId, { name: string; line: string }> = {
	plunge: { name: 'Plunge Greaves', line: 'Down and attack in the air to drive the blade down. Strike anything, even spikes, to bounce.' },
	grip: { name: 'Mag Gauntlets', line: 'Hold toward a wall to cling and slide. Jump from it to climb.' },
	arc: { name: 'Arc Cell', line: 'Hold fire to charge the wrist blaster. A charged bolt pierces and breaks reactor plates.' },
	thrust: { name: 'Gravity Thruster', line: 'Jump again in the air.' },
	astral: { name: 'Astral Edge', line: 'The blade burns with starlight. Every stroke cuts deeper.' }
};

export const UPGRADES: Record<UpgradeId, { name: string; line: string }> = {
	'heart-1': { name: 'Heart Plate', line: 'One more heart.' },
	'heart-2': { name: 'Heart Plate', line: 'One more heart.' },
	'heart-3': { name: 'Heart Plate', line: 'One more heart.' },
	'heart-4': { name: 'Heart Plate', line: 'One more heart.' },
	'heart-5': { name: 'Heart Plate', line: 'One more heart.' },
	'cell-1': { name: 'Cell Capacitor', line: 'One more blaster cell.' },
	'cell-2': { name: 'Cell Capacitor', line: 'One more blaster cell.' },
	'sigil-1': { name: 'Blade Sigil', line: 'The sword strikes harder.' },
	'sigil-2': { name: 'Blade Sigil', line: 'The sword strikes harder.' },
	'sigil-3': { name: 'Blade Sigil', line: 'The sword strikes harder.' }
};

const sky = (rows: number) => Array.from({ length: rows }, () => '....................');
const rock = (rows: number) => Array.from({ length: rows }, () => '####################');
const ground = rock(3);

/** Additional chambers use horizontal tile runs. Cutouts come before ornaments and actors. */
type Run = [x: number, y: number, glyphs: string];
function chamber(roof: number, cuts: readonly [number, number, string][], runs: Run[]): string[] {
	const rows = [...rock(roof), ...sky(9 - roof), ...ground].map(row => [...row]);
	for (const [x, width, bed] of cuts) for (let y = 9; y < 12; y++)
		for (let i = x; i < x + width; i++) rows[y][i] = y === 9 ? bed : bed === '.' ? '.' : '#';
	for (const [x,y,glyphs] of runs) {
		if (x < 0 || y < 0 || y >= 12 || x + glyphs.length > 20) throw new Error('Chamber run exceeds its screen');
		rows[y].splice(x,glyphs.length,...glyphs);
	}
	return rows.map(r => r.join(''));
}

const RAMPARTS: StageDef = {
	theme: 'ramparts',
	name: 'Shattered Ramparts',
	tagline: 'The outer walls, under a ringed dusk.',
	relic: 'plunge',
	fill: '.',
	grid: ['...FG......', 'ABCDEHIJKNOPQML'],
	enemies: { '1': { kind: 'sentry' }, '2': { kind: 'gargoyle' }, '3': { kind: 'turret', face: -1 } },
	upgrades: ['sigil-1', 'heart-1'],
	waves: [
		['sentry', 'gargoyle'],
		['sentry', 'sentry', 'gargoyle']
	],
	screens: {
		N: chamber(0, [[5,8,'.']], [[5,8,'%%%'],[10,6,'==='],[8,5,'*'],[13,4,'*'],[16,8,'1']]),
		O: chamber(0, [], [[3,7,'##'],[6,5,'==='],[10,4,'==='],[10,8,'1'],[15,7,'####'],[16,6,'3']]),
		P: chamber(0, [[4,12,'.']], [[4,8,'%%'],[8,6,'==='],[13,7,'%%%'],[10,4,'2'],[18,8,'B']]),
		Q: chamber(0, [], [[3,7,'####'],[4,6,'3'],[9,7,'=='],[11,5,'==='],[16,6,'2'],[16,8,'h']]),
		A: [...sky(7), '.@..........##......', '............##..*.*.', ...ground],
		B: [
			...sky(6),
			'.........*.*........',
			'....................',
			'..............1.....',
			'#######....#########',
			'#######....#########',
			'#######....#########'
		],
		C: [
			...sky(3),
			'..........#######...',
			'...2......#.....X...',
			'..........#..U..X*..',
			'......===.#######==.',
			'..........#######...',
			'..........#######...',
			...ground
		],
		D: [
			'............===.....',
			'....................',
			'..........==....==..',
			'....................',
			'.............===....',
			'....................',
			'..........===.......',
			'...............*....',
			'...1........B.......',
			...ground
		],
		E: [
			...sky(6),
			'................##..',
			'................##..',
			'.....1.......1.3##..',
			...ground
		],
		F: [
			...sky(4),
			'..............2.....',
			...sky(3),
			'...............*.*..',
			'.........======%%%%%',
			...sky(2)
		],
		G: [
			...sky(4),
			'.............######.',
			'.............F..U.#.',
			'.............F....#.',
			'.....2.....==######.',
			'.........==.........',
			'%%%%%=====..........',
			...sky(2)
		],
		H: [
			...sky(6),
			'........2...........',
			'....................',
			'...........B........',
			'######%%%%%#########',
			'######.....#########',
			'######^^^^^#########'
		],
		I: [
			...sky(4),
			'....2.........2.....',
			'..........====......',
			'....................',
			'.........*....*.....',
			'...1..........1.....',
			...ground
		],
		J: [
			...sky(4),
			'.........2..........',
			'....................',
			'.....===....===.....',
			'.......*......*.....',
			'....................',
			'###..............###',
			'###..............###',
			'###..............###'
		],
		K: [...sky(7), '..............h.....', '....B.............3.', ...ground],
		M: [
			...sky(6),
			'.........2..........',
			'....................',
			'..1..........1......',
			...ground
		],
		L: [
			...sky(3),
			'...!..........!.....',
			...sky(4),
			'.[......!......]..E.',
			...ground
		]
	}
};

const CATACOMBS: StageDef = {
	theme: 'catacombs',
	name: 'Neon Catacombs',
	tagline: 'Down through the drowned crypts. Strike the lamps.',
	relic: 'grip',
	fill: '#',
	dark: true,
	grid: ['AB....', '.CDJ..', '..EF..', '...GHNOPQI'],
	enemies: { '1': { kind: 'crawler' }, '2': { kind: 'wisp' }, '3': { kind: 'phantom' } },
	upgrades: ['cell-1', 'heart-2'],
	waves: [
		['crawler', 'wisp', 'wisp'],
		['phantom', 'crawler', 'crawler'],
		['phantom', 'wisp', 'crawler']
	],
	screens: {
		N: chamber(3, [[4,8,'^']], [[4,7,'o'],[8,6,'o'],[11,7,'o'],[15,6,'L'],[16,8,'1']]),
		O: chamber(2, [], [[0,3,'####'],[3,6,'==='],[4,5,'L'],[8,8,'1'],[11,6,'o'],[14,5,'3'],[16,8,'##']]),
		P: chamber(3, [[3,13,'^']], [[3,7,'o'],[7,5,'o'],[10,6,'o'],[14,5,'o'],[6,4,'L'],[16,6,'=='],[18,8,'B']]),
		Q: chamber(3, [], [[3,6,'2'],[5,7,'####'],[9,5,'L'],[10,8,'1'],[14,7,'=='],[16,8,'h']]),
		A: [
			...rock(2),
			'##..............####',
			'#................###',
			'#.................##',
			'#..................#',
			'#....L..............',
			'#.@........L........',
			'#...................',
			...rock(3)
		],
		B: [
			...rock(3),
			'###........#########',
			'##..........########',
			'#............#######',
			'..............######',
			'.......1.......#####',
			'..L.......*.*...####',
			'###########...######',
			'##########....######',
			'##########....######'
		],
		C: [
			'##########....######',
			'##########....######',
			'###.......L....#####',
			'##..............####',
			'##...............###',
			'##................##',
			'##.....2............',
			'##.........o..o..o..',
			'##..................',
			'##########^^^^^^^^^^',
			...rock(2)
		],
		D: [
			...rock(3),
			'###########.....####',
			'#########.........##',
			'#......L...........#',
			'...................#',
			'............3.......',
			'...B................',
			'######....##########',
			'######....##########',
			'######....##########'
		],
		J: [
			...rock(6),
			'#................###',
			'....o....o.....X..##',
			'...........*...X.U##',
			'###^^^^^^^^^^#######',
			...rock(2)
		],
		E: [
			'######....##########',
			'######....##########',
			'######....##########',
			'####..........######',
			'###.....L.......####',
			'##..............####',
			'##......====.......#',
			'##...............1..',
			'##..1...............',
			...rock(3)
		],
		F: [
			...rock(4),
			'######.....L.....###',
			'####...............#',
			'##.................#',
			'.........o.....3...#',
			'...........U.......#',
			'######^^^^^#^#..####',
			'##############..####',
			'##############..####'
		],
		G: [
			'##############..####',
			'##############..####',
			'##########......####',
			'########.........###',
			'#######...........##',
			'######....L.........',
			'#####...............',
			'####.......2........',
			'####........B.......',
			...rock(3)
		],
		H: [
			...rock(5),
			'......L.............',
			'....................',
			'.......o....o.......',
			'...1................',
			'#####^^^^^^^^^^^####',
			...rock(2)
		],
		I: [
			...rock(3),
			'####...!....!...####',
			'###..............###',
			'...................#',
			'...................#',
			'..................h#',
			'.[.......!.....].E.#',
			...rock(3)
		]
	}
};

const FOUNDRY: StageDef = {
	theme: 'foundry',
	name: 'Reactor Foundry',
	tagline: 'Climb the forge shafts. Mind the steam.',
	relic: 'arc',
	fill: '#',
	grid: ['..JGNOPQH', '..EF.', '.CD..', 'AB...'],
	enemies: {
		'1': { kind: 'golem' },
		'2': { kind: 'spark' },
		'3': { kind: 'spark', vertical: true },
		'4': { kind: 'turret', face: -1 }
	},
	upgrades: ['sigil-2', 'heart-3'],
	waves: [['golem'], ['spark', 'spark', 'golem'], ['golem', 'spark', 'spark']],
	screens: {
		N: chamber(2, [[5,5,'~']], [[4,7,'==='],[7,5,'=='],[13,8,'v'],[16,8,'1']]),
		O: chamber(2, [[6,8,'~']], [[3,7,'==='],[6,6,'||||'],[6,7,'||||'],[6,8,'||||'],[11,4,'==='],[15,6,'=='],[16,8,'4']]),
		P: chamber(2, [], [[4,8,'v'],[8,6,'==='],[9,5,'2'],[12,8,'v'],[16,8,'1'],[18,8,'B']]),
		Q: chamber(2, [[5,9,'~']], [[3,7,'=='],[7,6,'==='],[12,7,'==='],[13,6,'v'],[17,8,'h']]),
		A: [
			...rock(4),
			'###.................',
			'##..................',
			'#...................',
			'#.@.................',
			'#...........v.......',
			'#####~~~~###########',
			...rock(2)
		],
		B: [
			'#############....###',
			'#############....###',
			'#############....###',
			'#############....###',
			'#############....###',
			'#############....###',
			'.................###',
			'.....1...........###',
			'.........v.....B.###',
			...rock(3)
		],
		C: [
			...rock(2),
			'########............',
			'###....X............',
			'###....X......*.....',
			'###.U..X............',
			'#############....###',
			'#############....###',
			'#############....###',
			'#############....###',
			'#############....###',
			'#############....###'
		],
		D: [
			'##############||||##',
			'##############||||##',
			'..............||||##',
			'..............||||##',
			'......2.......||||##',
			'..............||||##',
			'####....==....||||##',
			'####..........||||##',
			'####..........||||##',
			'####~~~~~~~~~~######',
			...rock(2)
		],
		E: [
			'##....##############',
			'##....##############',
			'##....##############',
			'##..................',
			'##..................',
			'##........1.........',
			'##..................',
			'##############||||##',
			'##############||||##',
			'##############||||##',
			'##############||||##',
			'##############||||##'
		],
		J: [
			...rock(6),
			'##.......###########',
			'##...U...###########',
			'##....##############',
			'##....##############',
			'##....##############',
			'##....##############'
		],
		F: [
			'#############....###',
			'#############....###',
			'#############....###',
			'..................##',
			'....3.............##',
			'........B.........##',
			'...........v......##',
			...rock(5)
		],
		G: [
			...rock(3),
			'####....2.......####',
			'###..............###',
			'###.................',
			'##..................',
			'##.......=====......',
			'##..........h.......',
			'#############....###',
			'#############....###',
			'#############....###'
		],
		H: [
			...rock(3),
			'###...!.....!....###',
			'##................##',
			'...................#',
			'...................#',
			'...................#',
			'.[......!.....].E..#',
			...rock(3)
		]
	}
};

const GARDENS: StageDef = {
	theme: 'gardens',
	name: 'Orbital Gardens',
	tagline: 'Seed domes adrift in thin gravity.',
	relic: 'thrust',
	fill: '.',
	grid: ['...EF.....', 'ABCDGHIKNOPQJ'],
	enemies: { '1': { kind: 'spitter' }, '2': { kind: 'moth' }, '3': { kind: 'stalker' } },
	upgrades: ['heart-4', 'cell-2'],
	waves: [
		['stalker', 'moth', 'moth'],
		['spitter', 'stalker', 'moth'],
		['stalker', 'stalker', 'moth', 'moth']
	],
	screens: {
		N: chamber(0, [[5,7,'.']], [[4,9,'O'],[8,6,'==='],[9,4,'*'],[12,3,'1'],[13,4,'####'],[17,8,'3']]),
		O: chamber(0, [[3,13,'.']], [[2,9,'O'],[6,7,',,,,,,,'],[6,6,',,,,,,,'],[7,5,',,=,,,'],[12,6,'==O'],[17,8,'2']]),
		P: chamber(0, [], [[4,8,'3'],[8,6,'===='],[10,5,'1'],[14,8,'P'],[14,7,'P'],[14,6,'P'],[18,8,'B']]),
		Q: chamber(0, [[5,7,'^']], [[4,9,'O'],[8,6,'==O'],[11,3,'==='],[13,6,'2'],[16,8,'h']]),
		A: [
			...sky(5),
			'..............====..',
			'...............*....',
			'.@..................',
			'..........1.........',
			'###############O####',
			...rock(2)
		],
		B: [
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,,,,,*,*,,,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,,,,,==,,,,,,,,,',
			',,,,2,,,,,,,,,2,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			'###,,,,,,,,,,,,,,###',
			'###,,,,,,,,,,,,,,###',
			'###,,,,,,,,,,,,,,###'
		],
		C: [
			...sky(5),
			'............P.......',
			'............P.......',
			'............P.......',
			'....3.......P.......',
			'######^^^###########',
			...rock(2)
		],
		D: [
			'.....,,,,...........',
			'.....,,,,...........',
			'.....,O==......==O..',
			'.....,,,*...........',
			'.....,,,,...==......',
			'.....,,,,.===.......',
			'.....,,,,...........',
			'.....,,,==..........',
			'......1.........B...',
			'#####O##############',
			...rock(2)
		],
		E: [
			'....................',
			'.U..................',
			'###.................',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,==,,,,,,,,,,,,,,',
			',,,,,,,,===,,,,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,==,,,,,,2,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,,,,,,,,,,,,,,,,,',
			',,,,====,,,,,,=====,',
			',,,,,,,,,,,,,,,,,,,,'
		],
		F: [
			...sky(5),
			'....*.*.............',
			'..........2.........',
			'===.....===....====.',
			...sky(4)
		],
		G: [
			...sky(8),
			'....1..........1....',
			'#####^^^^^##########',
			...rock(2)
		],
		H: [
			...sky(8),
			'...B......3.........',
			'########O.....O#####',
			'#########.....######',
			'#########.....######'
		],
		I: [
			...sky(4),
			'........1...........',
			'......#####.....P...',
			'................P...',
			'................P...',
			'..........2.....P...',
			...ground
		],
		K: [
			...sky(3),
			'.........U..........',
			'........###.........',
			'....................',
			'.....====...........',
			'....................',
			'...3.........h......',
			...ground
		],
		J: [
			...sky(3),
			'...!.........!......',
			...sky(4),
			'.[.......!....].E...',
			...ground
		]
	}
};

const CITADEL: StageDef = {
	theme: 'citadel',
	name: 'Eclipse Citadel',
	tagline: 'Every dash turns the eclipse.',
	relic: 'astral',
	fill: '#',
	grid: ['...EFGI', 'ABCD..NOPQJ'],
	enemies: {
		'1': { kind: 'duelist' },
		'2': { kind: 'sentinel' },
		'3': { kind: 'sentry' },
		'4': { kind: 'gargoyle' }
	},
	upgrades: ['sigil-3', 'heart-5'],
	waves: [['duelist'], ['sentry', 'gargoyle', 'gargoyle'], ['duelist', 'sentry']],
	screens: {
		N: chamber(2, [], [[0,0,'########......######'],[0,1,'########......######'],[2,2,'######......####'],[8,8,'M'],[12,6,'S'],[12,7,'S'],[12,8,'S'],[16,8,'1']]),
		O: chamber(2, [[3,14,'^']], [[3,8,'SSSS'],[8,6,'MMMM'],[12,7,'SSSS'],[9,4,'4']]),
		P: chamber(3, [], [[4,8,'1'],[7,6,'MMM'],[10,5,'SSS'],[14,6,'==='],[15,5,'3'],[18,8,'B']]),
		Q: chamber(2, [[4,10,'^']], [[4,8,'MMM'],[8,6,'SSS'],[12,7,'MMM'],[16,6,'4'],[17,8,'h']]),
		A: [
			...rock(4),
			'##.............S...#',
			'#..............S...#',
			'#..............S....',
			'#.@............S....',
			'#..........M...S....',
			...rock(3)
		],
		B: [
			...rock(4),
			'##########2#########',
			'#..................#',
			'....................',
			'....................',
			'....................',
			'####SSSSMMMMSSSS####',
			'####^^^^^^^^^^^^####',
			'####################'
		],
		C: [
			...rock(4),
			'####...U....F..#####',
			'##...=====....==####',
			'....................',
			'..............*.....',
			'..B.....1...........',
			...rock(3)
		],
		D: [
			'####..........######',
			'####..........######',
			'####....SSSS..######',
			'####..........######',
			'####MMMM......######',
			'####.....4....######',
			'..........SSSS######',
			'..............######',
			'..............######',
			...rock(3)
		],
		E: [
			...rock(3),
			'#########2##########',
			'####..............##',
			'####................',
			'####................',
			'####........MMMM....',
			'####................',
			'####......SSSS......',
			'####..........######',
			'####======....######'
		],
		F: [
			...rock(4),
			'####################',
			'....................',
			'....................',
			'....................',
			'......3.............',
			'....................',
			'######MMMMSSSS######',
			'######^^^^^^^^######'
		],
		G: [
			'####################',
			'######U...F.......##',
			'######....F.......##',
			'##########====....##',
			'##................##',
			'....................',
			'....................',
			'........4.....===...',
			'....................',
			'....................',
			...rock(2)
		],
		I: [
			...rock(4),
			'####################',
			'..............######',
			'..............######',
			'.....3........######',
			'..............######',
			'...B..........######',
			'########......######',
			'########......######'
		],
		J: [
			'########......######',
			'##................##',
			'#...!........!.....#',
			'#..................#',
			'#..................#',
			'#..................#',
			'#..................#',
			'...................#',
			'..[.....!......].E.#',
			...rock(3)
		]
	}
};

const THRONE: StageDef = {
	theme: 'throne',
	name: 'The Astral Throne',
	tagline: 'The King waits beyond the last door.',
	relic: null,
	fill: '#',
	grid: ['AB'],
	enemies: {},
	upgrades: [],
	waves: [],
	screens: {
		A: [
			...rock(4),
			'####################',
			'##..................',
			'#...................',
			'#.@.................',
			'#.........B.........',
			...rock(3)
		],
		B: [
			'####################',
			'#..................#',
			'#..................#',
			'#..................#',
			'#..................#',
			'...................#',
			'...................#',
			'...................#',
			'.[........K........#',
			...rock(3)
		]
	}
};

export const STAGES: readonly StageDef[] = [RAMPARTS, CATACOMBS, FOUNDRY, GARDENS, CITADEL, THRONE];
export const STAGE_COUNT = STAGES.length;
export const BOSS_STAGE = STAGES.length - 1;

export type Point = { x: number; y: number };
export type Spawn = Point & { kind: EnemyKind; face: 1 | -1; vertical: boolean };
export type Gate = { col: number; rows: number[] };
export type Arena = {
	left: Gate;
	right: Gate;
	/** Pixel span between the gates. */
	x0: number;
	x1: number;
	spawns: Point[];
	waves: EnemyKind[][];
};

export type Level = {
	index: number;
	stage: StageDef;
	w: number;
	h: number;
	tiles: Uint8Array;
	start: Point;
	/** Feet positions, x at the tile's middle. */
	beacons: Point[];
	exit: Point | null;
	spawns: Spawn[];
	shards: Point[];
	tonics: Point[];
	upgrades: (Point & { id: UpgradeId })[];
	lamps: Point[];
	vents: Point[];
	arena: Arena | null;
	boss: Point | null;
};

const TILE_CHARS: Record<string, TileCode> = {
	'.': T.EMPTY,
	'#': T.SOLID,
	'=': T.ONEWAY,
	'^': T.SPIKE,
	'~': T.LAVA,
	'%': T.CRUMBLE,
	X: T.BREAK,
	P: T.PLATE,
	O: T.POD,
	o: T.BULB,
	'|': T.DRAFT,
	',': T.LOWG,
	S: T.SUN,
	M: T.MOON,
	F: T.FALSE
};

/** Characters that place a thing and leave open air behind. */
const MARKS = new Set(['@', 'B', 'E', '*', 'h', 'U', 'L', 'v', '[', ']', '!', 'K']);

/** Parses a stage into tiles and placements. Throws on a malformed screen so tests catch it. */
export function buildLevel(index: number): Level {
	const stage = STAGES[index];
	if (!stage) throw new Error(`No stage ${index}`);
	const gw = Math.max(...stage.grid.map((row) => row.length));
	const gh = stage.grid.length;
	const w = gw * SCREEN_W;
	const h = gh * SCREEN_H;
	const tiles = new Uint8Array(w * h).fill(stage.fill === '#' ? T.SOLID : T.EMPTY);
	const level: Level = {
		index,
		stage,
		w,
		h,
		tiles,
		start: { x: TILE * 2, y: TILE * 9 },
		beacons: [],
		exit: null,
		spawns: [],
		shards: [],
		tonics: [],
		upgrades: [],
		lamps: [],
		vents: [],
		arena: null,
		boss: null
	};
	const ups: Point[] = [];
	const gates: { col: number; row: number; side: 'left' | 'right' }[] = [];
	const arenaSpawns: Point[] = [];
	for (let gy = 0; gy < gh; gy++) {
		for (let gx = 0; gx < gw; gx++) {
			const key = stage.grid[gy][gx];
			if (!key || key === '.') continue;
			const screen = stage.screens[key];
			if (!screen) throw new Error(`${stage.name}: no screen ${key}`);
			if (screen.length !== SCREEN_H) throw new Error(`${stage.name} ${key}: ${screen.length} rows`);
			screen.forEach((line, row) => {
				if (line.length !== SCREEN_W) throw new Error(`${stage.name} ${key} row ${row}: ${line.length} columns`);
				for (let col = 0; col < SCREEN_W; col++) {
					const ch = line[col];
					const tx = gx * SCREEN_W + col;
					const ty = gy * SCREEN_H + row;
					const at = { x: tx * TILE + TILE / 2, y: (ty + 1) * TILE };
					const air = line[col - 1] === ',' || line[col + 1] === ',' ? T.LOWG : T.EMPTY;
					if (ch in TILE_CHARS) {
						tiles[ty * w + tx] = TILE_CHARS[ch];
						continue;
					}
					tiles[ty * w + tx] = air;
					const enemy = stage.enemies[ch];
					if (enemy) {
						level.spawns.push({ ...at, kind: enemy.kind, face: enemy.face ?? -1, vertical: enemy.vertical ?? false });
						continue;
					}
					if (!MARKS.has(ch)) throw new Error(`${stage.name} ${key}: unknown mark ${ch}`);
					if (ch === '@') level.start = at;
					else if (ch === 'B') level.beacons.push(at);
					else if (ch === 'E') level.exit = at;
					else if (ch === '*') level.shards.push({ x: at.x, y: at.y - TILE / 2 });
					else if (ch === 'h') level.tonics.push(at);
					else if (ch === 'U') ups.push(at);
					else if (ch === 'L') level.lamps.push({ x: at.x, y: at.y - TILE / 2 });
					else if (ch === 'v') level.vents.push(at);
					else if (ch === 'K') level.boss = at;
					else if (ch === '!') arenaSpawns.push(at);
					else gates.push({ col: tx, row: ty, side: ch === '[' ? 'left' : 'right' });
				}
			});
		}
	}
	ups.sort((a, b) => a.x - b.x || a.y - b.y);
	if (ups.length !== stage.upgrades.length) throw new Error(`${stage.name}: ${ups.length} U marks for ${stage.upgrades.length} upgrades`);
	level.upgrades = ups.map((p, i) => ({ ...p, id: stage.upgrades[i] }));
	level.beacons.sort((a, b) => a.x - b.x);
	const left = gates.find((g) => g.side === 'left');
	const right = gates.find((g) => g.side === 'right');
	if (left) {
		const gate = (g: { col: number; row: number }): Gate => {
			const rows: number[] = [];
			for (let ty = g.row; ty >= 0 && rows.length < 8; ty--) {
				if (tiles[ty * w + g.col] === T.SOLID) break;
				rows.push(ty);
			}
			return { col: g.col, rows };
		};
		level.arena = {
			left: gate(left),
			right: right ? gate(right) : { col: w - 1, rows: [] },
			x0: (left.col + 1) * TILE,
			x1: right ? right.col * TILE : w * TILE,
			spawns: arenaSpawns,
			waves: stage.waves
		};
	}
	return level;
}

export const tileIndex = (level: Level, p: Point) => Math.floor((p.y - 1) / TILE) * level.w + Math.floor(p.x / TILE);
