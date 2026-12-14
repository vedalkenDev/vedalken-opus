/**
 * The cast. Ships face up and foes face down. Most pictures are typed as the left half of a symmetric
 * body, with the centre line last; `pixel.ts` mirrors them and adds the ink edge.
 */

import { mirrored, drawn, outlined, patch, sculpt, tone, turned, type Pix, type Ramp } from './pixel.ts';
import type { ShipId } from './ships.ts';

const half = (ramps: readonly Ramp[], rows: readonly string[]) => outlined(mirrored(ramps, rows));
const frames = (ramps: readonly Ramp[], rows: readonly string[], ...changes: Readonly<Record<number, string>>[]): Pix[] =>
	[rows, ...changes.map((change) => patch(rows, change))].map((r) => half(ramps, r));

export const SHIP_ART: Record<ShipId, Pix> = {
	rook: half(['silver', 'amber', 'teal'], [
		'..........5',
		'.........54',
		'....5....43',
		'....4...4ed',
		'....3...4cb',
		'...543.44b1',
		'...4d3243AC',
		'...3c434BDE',
		'..42b343BCD',
		'..43a232ABC',
		'.54d542331A',
		'443c3444ded',
		'332b223cbab',
		'3d1a1143211',
		'2b14323de43',
		'21.2dc2bb32',
		'...121.1211',
		'...DED..EDC',
		'....B....CB'
	]),
	moth: half(['violet', 'teal', 'rose'], [
		'..e.......d',
		'..dc.....ce',
		'e..b....4de',
		'dd.1...43bc',
		'dec...34ADE',
		'cde54332ACD',
		'b34ed5421AB',
		'a2DEdc3431B',
		'.2CB3ba4cec',
		'..3232a3ded',
		'...2ba132bc',
		'..4cd43113a',
		'.4dedb4acec',
		'.3CAcb321a1',
		'..3ba21.ded',
		'..2a1...cdc',
		'..11.....bc',
		'..1.......a'
	]),
	/** Pathfinder: a survey interceptor with swept wings and one long glass canopy. */
	basic: half(['silver', 'blue', 'amber'], [
		'..........5',
		'..........4',
		'.........45',
		'.........d5',
		'.........c4',
		'........45e',
		'........34d',
		'........3dc',
		'...5....2cb',
		'...4...342a',
		'...3...4534',
		'...d..345D5',
		'..cd.34d345',
		'..bc34c2345',
		'.34d4c2D234',
		'.4dc32#D#3d',
		'4dc22#343#c',
		'c32#.234323',
		'b....#2d2#3',
		'......#c#.D'
	]),
	/** Reliquary: a slab of armour around a lit vault. */
	heavy: half(['silver', 'amber', 'coral'], [
		'.........45',
		'....43..45D',
		'...345..34C',
		'...34D.2344',
		'..434C23455',
		'..3232245dd',
		'.5434D34eee',
		'45324C3ddee',
		'34D2342cddd',
		'34C2342bccc',
		'23234D2aabb',
		'2D234C32#22',
		'2C23423D#34',
		'.234423C#23',
		'.#223#22D32',
		'...DC#3#C#3',
		'...CB.DD#DD',
		'......CC.CC'
	]),
	/** Pale Comet: a needle with a swallow tail. */
	swift: half(['silver', 'teal', 'violet'], [
		'..........5',
		'..........e',
		'..........4',
		'.........45',
		'.........de',
		'.........ce',
		'.........cd',
		'........4bc',
		'........342',
		'........45D',
		'.......d45C',
		'.......c35B',
		'......dc234',
		'.....dc345d',
		'...d4c34#4c',
		'..d4c34D.32',
		'.d4c34#C.2D',
		'd4c34..B..C',
		'c32.......B',
		'b2.........'
	]),
	/** Sunder Twins: two lean hulls clamped to a shared core. */
	twin: half(['silver', 'rose', 'blue'], [
		'....5......',
		'....e......',
		'...45......',
		'...d54.....',
		'...ce4.....',
		'..34d43....',
		'..34c42...D',
		'..d4b4d..CD',
		'.3c434c3BDE',
		'.4d454d2CDE',
		'34c4D4c32CD',
		'3c34C43c23C',
		'2b32#23b22B',
		'.2334332.#2',
		'.#3D4D3#..2',
		'..2C3C2....',
		'...#D#.....',
		'....C......'
	]),
	/** Wraith: a folded cloak with one violet eye. */
	dodger: half(['slate', 'violet', 'silver'], [
		'..........E',
		'.........4D',
		'.........5d',
		'........45c',
		'........5de',
		'.......45cd',
		'.......5cbc',
		'......5c34b',
		'.....5c34D5',
		'....5c34DC4',
		'...5c.4DB35',
		'..5c.4DB3dc',
		'.Dc..DB3dcb',
		'.c..DB3dcb4',
		'D..DB3dc23D',
		'c.DC3dc.23C',
		'.DC3dc..#2B',
		'.C3dD....#d',
		'.3b.c.....c'
	])
};

export type FoeKind =
	| 'drone' | 'skimmer' | 'gunner' | 'aegis' | 'lancer' | 'bomber' | 'phantom' | 'leech' | 'prism' | 'shard'
	| 'weaver' | 'echo' | 'snare' | 'mender' | 'carrier' | 'fry' | 'raider' | 'turret' | 'node' | 'courier';

export const FOE_ART: Record<FoeKind, readonly Pix[]> = {
	/** A round riveted scout with two lamps and beating vanes. */
	drone: frames(['teal', 'amber', 'slate'], [
		'....D.C4',
		'....C345',
		'.D.23444',
		'DD2345D4',
		'DC23D4C3',
		'C.233333',
		'..3#ee##',
		'..3#dc#2',
		'..23##32',
		'...12D2C',
		'....C1#1',
		'...C..C.'
	], { 2: '...23444', 3: 'D.234445', 4: 'DD234455', 5: 'DC233333', 6: 'C.3#ee##', 11: '....C..C' }),
	/** A flat ray. Its wings roll as it glides. */
	skimmer: frames(['blue', 'rose', 'slate'], [
		'........D.4',
		'.......3C45',
		'44...334455',
		'.34433344ee',
		'..334433#ed',
		'....33322#c',
		'.....D2C342',
		'.......C2D3',
		'.........2c',
		'..........b'
	], {
		2: '.....334455',
		3: '..4333444ee',
		4: '.3443333#ed',
		5: '44..33322#c'
	}),
	/** A squat gun platform. The barrel glows before a burst. */
	gunner: frames(['rust', 'amber', 'silver'], [
		'..C.CDDDD',
		'..B.CDEEE',
		'.3345D44C',
		'33D45C543',
		'34C54#344',
		'34454#e#4',
		'33444#d#4',
		'.32443C32',
		'..2B3B2CB',
		'..2B2#2CB',
		'.......CD',
		'.......BD',
		'.......BC'
	], { 5: '34454#e#4', 10: '.......Ce', 11: '.......Be', 12: '.......Bd' }),
	/** A beetle behind a heavy visor; the second picture has the visor up. */
	aegis: frames(['violet', 'silver', 'coral'], [
		'...D.233344',
		'...C2344455',
		'..2345D4555',
		'.23434C3444',
		'.2323232323',
		'aaaabbbbbbb',
		'abcccdddddd',
		'bccdddeeeee',
		'bcddeeedddd',
		'.bccddddccc',
		'..abccccccc',
		'....aabbbbb'
	], {
		5: 'abb33222222',
		6: 'bcc.2##DDD#',
		7: 'bcd.2#DEEED',
		8: 'bcd.2##DDD#',
		9: 'bcc..222222',
		10: 'abb...11222',
		11: '.a......111'
	}),
	/** A lance with a pilot strapped to it. */
	lancer: frames(['coral', 'silver', 'amber'], [
		'..4...34',
		'.43..345',
		'.43.3455',
		'.4333455',
		'..33#D#5',
		'...3#E#2',
		'...23D34',
		'....2C23',
		'.....bcd',
		'.....acD',
		'......cd',
		'......cd',
		'......ce',
		'.......e',
		'.......e'
	], { 0: '.4....34', 1: '43...345', 2: '43..3455', 3: '.4433455' }),
	/** A pot-bellied carrier of one bomb. */
	bomber: frames(['bone', 'coral', 'slate'], [
		'....DDDDD',
		'..33D3445',
		'.33D43455',
		'34D445C54',
		'C44#b#444',
		'C44#d#444',
		'C334D3442',
		'.22C22C32',
		'..2#22#22',
		'.D...1ccd',
		'.D..1ccde',
		'.C..1bccd',
		'.....1bbc'
	], { 9: 'D....1ccd', 10: 'D...1ccde', 11: 'C...1bccd' }),
	/** A moth of static. It is never all there. */
	phantom: frames(['violet', 'teal', 'slate'], [
		'3.......4',
		'43.....44',
		'.ed3..345',
		'.34c3.3d5',
		'..344#e#4',
		'..334#e#4',
		'...32dc45',
		'.33.33444',
		'33...3344',
		'3..33.334',
		'..3..3.33',
		'.....3..3'
	], { 0: '.3......4', 1: '.43....44', 7: '..33.3444', 8: '.33..3344', 9: '.3.33.334', 10: '..33..3.3', 11: '..3..3..3' }),
	/** A mouth and a fin. */
	leech: frames(['rose', 'bone', 'green'], [
		'......3',
		'.....34',
		'....344',
		'.4..345',
		'4d.3445',
		'4333D#4',
		'.333D#4',
		'..32D24',
		'.33ede#',
		'.33###e',
		'..33e#e',
		'...3333'
	], { 8: '.33eeee', 9: '.33e#e#', 10: '..33eee' }),
	/** Cut glass holding three colours. It breaks into two shards. */
	prism: frames(['silver', 'blue', 'rose'], [
		'.......5',
		'......45',
		'.....4d5',
		'....4dc5',
		'...4dcC4',
		'..4dcCD4',
		'.4dc#D#4',
		'4dcC#E#2',
		'.4cCD3d4',
		'..4DE444',
		'...4DE45',
		'....4E45',
		'.....445',
		'......45',
		'.......5'
	], { 3: '....4cC5', 4: '...4cCD4', 5: '..4cCDE4', 9: '..4dc444', 10: '...4dc45', 11: '....4d45' }),
	shard: frames(['rose', 'silver'], [
		'....5',
		'...45',
		'..4e4',
		'.34e4',
		'.34d4',
		'..3c4',
		'..334',
		'...34',
		'....3'
	]),
	/** A spindle of legs that leaves mines along its thread. */
	weaver: frames(['green', 'bone', 'slate'], [
		'4...4....',
		'.4...4...',
		'..4...433',
		'3..433344',
		'.333.3445',
		'...3D#e#5',
		'.33C.3#24',
		'3..333344',
		'..3...334',
		'.3...3..3',
		'3...3...b',
		'........c'
	], { 0: '.4..4....', 1: '..4..4...', 3: '.3.433344', 4: '3333.3445', 7: '.3.333344', 8: '3.3...334', 9: '..3..3..3', 10: '.3..3...b' }),
	/** Your own outline, badly remembered. */
	echo: frames(['blue', 'rose', 'silver'], [
		'33..332..22',
		'233.223.222',
		'.23D32C32d2',
		'..23D32C3d3',
		'...23D32C3a',
		'....23D2C3b',
		'......3233c',
		'......3234d',
		'.......334e',
		'.......334d',
		'........33c',
		'........334',
		'.........34',
		'.........34',
		'..........4',
		'..........4'
	], { 6: '.......233c', 7: '......3.34d', 10: '.......3.3c' }),
	/** Half of an arc gate. Two of them hold a live wire. */
	snare: frames(['silver', 'amber', 'blue'], [
		'....234',
		'...2344',
		'.ccc345',
		'.dde334',
		'.ccc345',
		'...23C4',
		'..23#E4',
		'..23#E4',
		'...23C4',
		'.ccc345',
		'.dde334',
		'.ccc345',
		'...2344',
		'....234'
	], { 2: '.bbb345', 3: '.ccd334', 4: '.bbb345', 9: '.bbb345', 10: '.ccd334', 11: '.bbb345' }),
	/** A drifting field nurse with a lamp. */
	mender: frames(['green', 'silver', 'amber'], [
		'.......3',
		'.....344',
		'....3445',
		'...34D55',
		'..34Cee5',
		'.3344ee5',
		'.34eeeee',
		'.34eeeee',
		'.33C4ee4',
		'..34D4e4',
		'...33333',
		'..3.3..3',
		'.3..3..3',
		'.3.3..3.'
	], { 11: '..3..3.3', 12: '..3..3.3', 13: '.3..3..3' }),
	/** A whale with a hangar for a belly. */
	carrier: frames(['slate', 'rose', 'amber'], [
		'........D.33445',
		'.......3C444455',
		'.....33D34D4555',
		'..b3344C43C3445',
		'.bc344#D#444444',
		'bcd344#E#444444',
		'cd34b4343432333',
		'cd33444433#####',
		'bc333333#bccccc',
		'.b23333#bccdddd',
		'...2333#bcddeee',
		'.....233#bccddd',
		'.......223#bbcc',
		'.........222###'
	], { 7: 'cd33444433333##', 8: 'bc33333333#####', 9: '.b2333333#bcccc', 10: '...233333#bccdd', 11: '.....2333##bbcc', 12: '.......22233###', 13: '.........222222' }),
	fry: frames(['rose', 'amber'], [
		'....4',
		'.4.45',
		'43445',
		'.3#e4',
		'..3c4',
		'...3b',
		'....c'
	], { 1: '4..45', 2: '.3445', 5: '...3c', 6: '....d' }),
	/** A grapnel pirate. It wants the cargo and not you. */
	raider: frames(['amber', 'slate', 'coral'], [
		'33......3',
		'.33....34',
		'..33..344',
		'..34C3445',
		'.33C44D55',
		'334#E#455',
		'33.32C344',
		'3..3dd344',
		'...3d.d34',
		'...d..d.d',
		'..dd.d..d',
		'..d..d...'
	], { 9: '..dd.d..d', 10: '..d..d..d', 11: '..d..dd..' }),
	/** Bolted to the architecture. */
	turret: frames(['silver', 'coral', 'slate'], [
		'.CCCDDDDD',
		'CDDDEEEEE',
		'CD23b33C3',
		'CD33444D4',
		'.C34#b#45',
		'.C34#d#45',
		'.C2344444',
		'..C22C323',
		'....C2334',
		'......334',
		'......223'
	]),
	/** A numbered lock, dark until its turn. The second picture is lit. */
	node: frames(['slate', 'silver', 'blue'], [
		'....bbccc',
		'..bbc4444',
		'.bc4D33C3',
		'.b4332222',
		'bc432####',
		'bc432####',
		'bc432####',
		'bc432####',
		'bc432####',
		'.b4332222',
		'.bc4D33C3',
		'..bbc4444',
		'....bbccc'
	], { 3: '.b43CCCCC', 4: 'bc4CDDDDD', 5: 'bc4CDEEEE', 6: 'bc4CDEEEE', 7: 'bc4CDEEEE', 8: 'bc4CDDDDD', 9: '.b43CCCCC' }),
	/** The quarry: a gilded messenger with a sealed drum. */
	courier: frames(['amber', 'violet', 'silver'], [
		'........5',
		'4......45',
		'.44...345',
		'..444.345',
		'C..444D44',
		'.CC.44#d#',
		'...C44#e#',
		'....34D34',
		'...C3cccc',
		'..C.3dddd',
		'.C..3cccc',
		'....3C4C3',
		'.....3.3.'
	], { 1: '.4.....45', 2: '..44..345', 3: '...44.345', 4: '.C..44D44', 12: '....3..3.' })
};

const CRATE = drawn(['bone', 'amber', 'slate'], [
	'.2222222222.',
	'234444444432',
	'24dd4444dd42',
	'24dd4444dd42',
	'233333333332',
	'1cccccccccc1',
	'1dddeeeeddd1',
	'1cccccccccc1',
	'233333333332',
	'243344443342',
	'233333333332',
	'.1111111111.'
]);

const capsule = (glyph: readonly string[], ramp: Ramp): Pix => outlined(drawn(['silver', ramp], [
	'..33444433..',
	'.3bbbbbbbb3.',
	'3bccccccccb3',
	...glyph.map((row) => `4b${row}b4`),
	'3bccccccccb3',
	'.3bbbbbbbb3.',
	'..22333322..'
]));

/** Things that can be caught. */
export const PICKUP_ART = {
	crate: outlined(CRATE),
	/** A sleeper from a lost crew, waving. */
	pod: frames(['silver', 'blue', 'amber'], [
		'...334',
		'..3445',
		'.34bbb',
		'.3bccc',
		'.3bc4D',
		'.3bcDE',
		'.3bcDD',
		'.3bccD',
		'.34bbb',
		'..3344',
		'...2BB'
	], { 4: '.3b4cD', 5: '.3bcDE' }),
	charge: [capsule(['cccceecc'.slice(0, 8), 'ccceeccc', 'cceeeecc', 'ccceeccc', 'cceecccc'], 'blue')],
	repair: [capsule(['ccceeccc', 'ccceeccc', 'ceeeeeec', 'ccceeccc', 'ccceeccc'], 'green')],
	dust: [0, 1].map((turn) => outlined(drawn(['silver', 'violet'], turn
		? ['..e..', '.ede.', 'edcde', '.ede.', '..e..']
		: ['..5..', '..e..', '5ede5', '..e..', '..5..'])))
} as const satisfies Record<string, Pix | readonly Pix[]>;

/** Wreckage, pre-turned so the render loop never rotates a bitmap. */
const WRECKS = [
	drawn(['silver', 'rust', 'blue'], [
		'...2233322.......',
		'..233444332......',
		'.2344ddd43322....',
		'.234dcbcd43332...',
		'22344ddd44c3332..',
		'2233344443bb2332.',
		'.22233332b..2233.',
		'..2bb222......232',
		'...c............2'
	]),
	drawn(['silver', 'rust', 'amber'], [
		'......22.....',
		'.22..2332....',
		'2332233432...',
		'23433344432..',
		'.2343#D#4432.',
		'..234#C#3432.',
		'.2334444332..',
		'23322b332c...',
		'222.bc22.c...',
		'....c..2.....'
	]),
	drawn(['bone', 'rust', 'silver'], [
		'..22223322...',
		'.2344443332..',
		'234443333322.',
		'234433bb3332.',
		'23433bccb3322',
		'2333bccb33222',
		'.2333bb332222',
		'.2233332222..',
		'..22222222...',
		'....1111.....'
	])
];
export const WRECK_ART: readonly (readonly Pix[])[] = WRECKS.map((wreck) =>
	Array.from({ length: 12 }, (_, i) => outlined(turned(wreck, (i / 12) * Math.PI * 2))));

export const SHARD_ART: readonly Pix[] = Array.from({ length: 8 }, (_, i) =>
	outlined(turned(drawn(['rose', 'silver'], ['...5...', '..4e4..', '..4e4..', '.34e44.', '.34444.', '..344..', '..334..', '...3...']), (i / 8) * Math.PI * 2)));

/** Escort hull: a long hauler seen from above, nose up. */
export const ALLY_ART = {
	freighter: sculpt(35, 60, (c) => {
		c.plate([[12, 14], [22, 14], [24, 50], [10, 50]], 'silver', { lo: 2, hi: 4, tilt: 0.1 });
		for (let i = 0; i < 3; i++) {
			const y = 18 + i * 11;
			c.plate([[2, y], [12, y], [12, y + 8], [2, y + 8]], 'amber', { lo: 2, hi: 4 });
			c.plate([[22, y], [32, y], [32, y + 8], [22, y + 8]], 'blue', { lo: 2, hi: 4 });
			c.rect(2, y + 3, 11, 1, tone('amber', 1)).rect(22, y + 3, 11, 1, tone('blue', 1));
			c.rect(15, y + 2, 5, 3, tone('slate', 2)).rect(16, y + 3, 3, 1, tone('green', 4));
		}
		c.plate([[17, 1], [21, 8], [23, 15], [11, 15], [13, 8]], 'silver', { lo: 3, hi: 5 });
		c.rect(15, 8, 5, 3, tone('blue', 3)).rect(16, 8, 3, 1, tone('blue', 5));
		for (const x of [11, 16, 21]) c.rect(x, 51, 3, 3, tone('slate', 3)).rect(x, 54, 3, 2, tone('amber', 4)).rect(x + 1, 56, 1, 2, tone('amber', 3));
	}),
	/** Ground station for defence waves. */
	station: sculpt(33, 21, (c) => {
		c.plate([[4, 13], [28, 13], [32, 20], [0, 20]], 'slate', { lo: 2, hi: 5 });
		c.ball(16, 12, 9, 8, 'silver', { lo: 2, hi: 5 });
		c.rect(6, 13, 21, 2, tone('silver', 2));
		c.ball(16, 10, 3, 3, 'blue', { lo: 3, hi: 5 });
		c.line(27, 3, 27, 13, tone('silver', 3)).line(24, 3, 30, 3, tone('silver', 4)).dot(27, 1, tone('coral', 4));
		for (const x of [4, 8, 22, 26]) c.rect(x, 17, 2, 1, tone('amber', 4));
	})
};

/** Module cards and shop rows: 13 pixel pictograms in console blue. */
const icon = (rows: readonly string[]) => drawn(['blue', 'silver', 'amber'], rows);
export const MODULE_ART = {
	thrusters: icon(['......4......', '.....454.....', '....45554....', '...4443444...', '..44.343.44..', '.....343.....', '.....343.....', '.....333.....', '......C......', '.....CDC.....', '....CDEDC....', '.....CDC.....', '......C......']),
	twin: icon(['...5.....5...', '...5.....5...', '...4.....4...', '...4.....4...', '...3.....3...', '.............', '...5.....5...', '..444...444..', '..444...444..', '..343...343..', '.33333333333.', '..222222222..', '.............']),
	pierce: icon(['......5......', '......5......', '......5......', '.....555.....', '......5......', '.cddd.5.dddc.', '.cbbb.5.bbbc.', '......4......', '.cddd.4.dddc.', '.cbbb.4.bbbc.', '......3......', '......3......', '......2......']),
	shield: icon(['.............', '..444444444..', '..455555554..', '..453333354..', '..453444354..', '..453444354..', '..453444354..', '...4534354...', '...4533354...', '....45554....', '.....454.....', '......4......', '.............']),
	reserve: icon(['......5......', '......5......', '.....454.....', '.....4d4.....', '....34d43....', '....34d43....', '...3344433...', '..334444433..', '.33344444333.', '.33.34443.33.', '.2...3.3...2.', '.....D.D.....', '.....C.C.....']),
	boost: icon(['...ccccccc...', '...cdddddc...', '..ccccccccc..', '..c.......c..', '..c...5...c..', '..c..55...c..', '..c.5555..c..', '..c...55..c..', '..c...5...c..', '..c.33333.c..', '..c.33333.c..', '..ccccccccc..', '.............']),
	rapidcache: icon(['......5......', '.....555.....', '......5......', '.............', '......5......', '.....444.....', '......4......', '.............', '......4......', '.....333.....', '......3......', '..ccccccccc..', '..bbbbbbbbb..']),
	spreadcache: icon(['5.....5.....5', '.5....5....5.', '.4....5....4.', '..4...4...4..', '..4...4...4..', '...3..4..3...', '...3..3..3...', '....3.3.3....', '....3.3.3....', '.....333.....', '....ccccc....', '....cdddc....', '....bbbbb....']),
	seeker: icon(['....44444....', '..44.....44..', '.4....E....4.', '.4...EDE...4.', '4....EDE....4', '4...........4', '4....333....4', '4...3...3...4', '4...3.......4', '.4...333...4.', '.4......3..4.', '..44...3.44..', '....44.3.....']),
	magnet: icon(['.DDD.....DDD.', '.DDD.....DDD.', '.444.....444.', '.444.....444.', '.444.....444.', '.444.....444.', '.444.....444.', '.3444...4443.', '..344444443..', '...3444443...', '.............', '...e.e.e.....', '.............']),
	ricochet: icon(['.......ccc...', '........dc...', '...5....dc...', '....5...dc...', '.....4..dc...', '......4.dc...', '.......4dc...', '......3.dc...', '.....3..dc...', '....3...dc...', '...2....dc...', '..2.....dc...', '.......ccc...']),
	arc: icon(['.......55....', '......55.....', '.....55......', '....55.......', '...5555555...', '.......55....', '......44.....', '.....44......', '....44.......', '...44........', '..33.........', '.3...........', '.............']),
	wing: icon(['......5......', '......5......', '.....454.....', '.....454.....', 'D...34443...D', 'D..3344433..D', 'ED.3344433.DE', 'DD3.33333.3DD', 'D....3.3....D', '.............', '..b.......b..', '.ccc.....ccc.', '.............']),
	static: icon(['......5......', '..4...4...4..', '...4..4..4...', '....4...4....', '.....ddd.....', '44...dEd...44', '.....ddd.....', '....4...4....', '...4..4..4...', '..4...4...4..', '......5......', '.............', '.............'])
} as const;
