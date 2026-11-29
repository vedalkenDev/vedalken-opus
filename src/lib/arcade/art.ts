/**
 * Illustrated text art for the arcade, drawn the way the site's helmet is: one glyph per cell,
 * outline glyphs on the silhouette, shade blocks for volume, and colour that comes from light.
 *
 * Each frame is two grids of equal size. `glyphs` is the drawing. `paint` is a sparse accent
 * layer over it: a space means "shade this cell from the light", and a letter pins a colour.
 *
 *   +  brighter than the light gives      -  darker (a crease or underside)
 *   k  charcoal panel line                w  cream
 *   t  teal    c  coral    a  amber    s  sage    p  violet
 *   v  iridescent, cycles the visor gradient every frame
 *   e  ember, flickers every frame
 *   o  an eye: an ink pupil with a catchlight, drawn live so it can look and blink
 *   m  ink etched into the body: a mouth, a closed eye
 */

export type Frame = { glyphs: readonly string[]; paint: readonly string[] };
export type Sheet = readonly Frame[];

export const SHIP: Sheet = [
	{
		glyphs: [
			'       ^       ',
			'      /█\\      ',
			'      |◆|      ',
			'     /▓◆▓\\     ',
			'  ,  |▓▀▓|  ,  ',
			' /|  /▓█▓\\  |\\ ',
			'/▓▓\\/▒▓█▓▒\\/▓▓\\',
			'▓▓▓▓▓▓▓█▓▓▓▓▓▓▓',
			"'▀▀ \\▓▀ ▀▓/ ▀▀'",
			"     '   '     "
		],
		paint: [
			'       +       ',
			'      +        ',
			'      kvk      ',
			'     + v -     ',
			'  t  k k k  c  ',
			' +k  +   -  k- ',
			'+  kk     kk  -',
			't             c',
			't-- k - - k --c',
			'     e   e     '
		]
	}
];

/** A puff saucer: a teal dome, two eyes, a little smile, ember jets. */
export const DRONE: Sheet = [
	{
		glyphs: [
			'  _.-._  ',
			' /▓▓▓▓▓\\ ',
			'(▓●▓▓▓●▓)',
			'(▓▓▓ᴗ▓▓▓)',
			" '▀▀▀▀▀' ",
			"  ' ' '  "
		],
		paint: [
			'         ',
			'  +      ',
			'  o   o  ',
			'    m    ',
			'  -----  ',
			'  e e e  '
		]
	},
	{
		glyphs: [
			'  _.-._  ',
			' /▓▓▓▓▓\\ ',
			'(▓●▓▓▓●▓)',
			'(▓▓▓ᴗ▓▓▓)',
			" '▀▀▀▀▀' ",
			"   ' '   "
		],
		paint: [
			'         ',
			'  +      ',
			'  o   o  ',
			'    m    ',
			'  -----  ',
			'   e e   '
		]
	}
];

/** A star sprite: a round amber face under an iridescent tuft, on gossamer wings. */
export const WISP: Sheet = [
	{
		glyphs: [
			'    _*_    ',
			' .-./▓\\.-. ',
			'(░░(●▓●)░░)',
			" '-(▓ᴗ▓)-' ",
			'    \\▓/    ',
			'     °     '
		],
		paint: [
			'    -v-    ',
			'     +     ',
			' tt o o tt ',
			'     m     ',
			'     -     ',
			'     e     '
		]
	},
	{
		glyphs: [
			'    _*_    ',
			'    /▓\\    ',
			'.-.(●▓●).-.',
			'(░░(▓ᴗ▓)░░)',
			" '-'\\▓/'-' ",
			'     °     '
		],
		paint: [
			'    -v-    ',
			'     +     ',
			'    o o    ',
			' tt  m  tt ',
			'     -     ',
			'     e     '
		]
	}
];

/** A little helmet: a sage dome whose iridescent visor carries its eyes, like the site's own. */
export const WARDEN: Sheet = [
	{
		glyphs: [
			'     *     ',
			"  .-'▓'-.  ",
			' /▓▄▄▄▄▄▓\\ ',
			'|(█●███●█)|',
			'|▓\\▀▀▀▀▀/▓|',
			' \\▓▓▓▓▓▓▓/ ',
			"  '-' '-'  "
		],
		paint: [
			'     e     ',
			'   + +     ',
			'  +vvvvv   ',
			'  vovvvov  ',
			'   vvvvv   ',
			'           ',
			'  - - - -  '
		]
	},
	{
		glyphs: [
			'     +     ',
			"  .-'▓'-.  ",
			' /▓▄▄▄▄▄▓\\ ',
			'|(█●███●█)|',
			'|▓\\▀▀▀▀▀/▓|',
			' \\▓▓▓▓▓▓▓/ ',
			"   '-'-'   "
		],
		paint: [
			'     e     ',
			'   + +     ',
			'  +vvvvv   ',
			'  vovvvov  ',
			'   vvvvv   ',
			'           ',
			'   - - -   '
		]
	}
];

/**
 * A comet: a coral teardrop with an ember tail. Frames 0 and 1 trail the tail; frame 2 is the
 * flare it shows while it lines up a dive, its tail flung wide and its eyes squeezed to chevrons.
 */
export const COMET: Sheet = [
	{
		glyphs: [
			"  ' | '  ",
			'  \\ | /  ',
			'  /▓▓▓\\  ',
			' (●▓▓▓●) ',
			'  \\▓ᴗ▓/  ',
			'   \\▓/   '
		],
		paint: [
			'  e e e  ',
			'  e e e  ',
			'   +     ',
			'  o   o  ',
			'    m    ',
			'    -    '
		]
	},
	{
		glyphs: [
			"   '|'   ",
			'  \\ |/   ',
			'  /▓▓▓\\  ',
			' (●▓▓▓●) ',
			'  \\▓ᴗ▓/  ',
			'   \\▓/   '
		],
		paint: [
			'   eee   ',
			'  e e    ',
			'   +     ',
			'  o   o  ',
			'    m    ',
			'    -    '
		]
	},
	{
		glyphs: [
			'\\ \\ | / /',
			' \\ \\|/ / ',
			'  /▓▓▓\\  ',
			' (>▓▓▓<) ',
			'  \\▓▄▓/  ',
			'   \\▓/   '
		],
		paint: [
			'e e e e e',
			' e eee e ',
			'   +     ',
			'  m   m  ',
			'    m    ',
			'    -    '
		]
	}
];

/**
 * A moth: a violet body under two dusty wings with iridescent feelers. Frames 0 and 1 flutter;
 * frame 2 is its rest after a sidestep, wings folded and eyes shut, a little "z" over its head.
 */
export const MOTH: Sheet = [
	{
		glyphs: [
			'  \\     /  ',
			'/▒▒\\.-./▒▒\\',
			'\\▒▒(●▓●)▒▒/',
			" '▒(▓ᴗ▓)▒' ",
			'   /▓▓▓\\   ',
			"    ' '    "
		],
		paint: [
			'  v     v  ',
			' +       - ',
			'    o o    ',
			'     m     ',
			'     -     ',
			'    e e    '
		]
	},
	{
		glyphs: [
			"  '     '  ",
			' .\\ .-. /. ',
			'/▒▒(●▓●)▒▒\\',
			'\\▒▒(▓ᴗ▓)▒▒/',
			'   /▓▓▓\\   ',
			"    ' '    "
		],
		paint: [
			'  v     v  ',
			'           ',
			' +  o o  - ',
			'     m     ',
			'     -     ',
			'    e e    '
		]
	},
	{
		glyphs: [
			'   \\   / z ',
			'    .-.    ',
			'  /(-▓-)\\  ',
			'  |(▓ᴗ▓)|  ',
			"  '\\▓▓▓/'  ",
			"    ' '    "
		],
		paint: [
			'         w ',
			'           ',
			'    m m    ',
			'     m     ',
			'     -     ',
			'           '
		]
	}
];

/**
 * A prism: a blue crystal face with a facet on each side. Frames 0 and 1 are open. Frame 2 is the
 * warning, facets folding in behind chevrons. Frame 3 is shut: one solid iridescent gem, no face.
 */
export const PRISM: Sheet = [
	{
		glyphs: [
			'     *     ',
			'    /▓\\    ',
			'/▓\\/●▓●\\/▓\\',
			'\\▓/\\▓ᴗ▓/\\▓/',
			'    \\▓/    ',
			"     '     "
		],
		paint: [
			'     v     ',
			'     +     ',
			' +  o o  - ',
			'     m     ',
			'     -     ',
			'     e     '
		]
	},
	{
		glyphs: [
			'     +     ',
			'    /▓\\    ',
			'/▓\\/●▓●\\/▓\\',
			'\\▓/\\▓ᴗ▓/\\▓/',
			'    \\▓/    ',
			'     .     '
		],
		paint: [
			'     v     ',
			'     +     ',
			' +  o o  - ',
			'     m     ',
			'     -     ',
			'     e     '
		]
	},
	{
		glyphs: [
			'     *     ',
			'   ,/▓\\,   ',
			' >/▓●▓●▓\\< ',
			' >\\▓▓ᴗ▓▓/< ',
			'    \\▓/    ',
			"     '     "
		],
		paint: [
			'     v     ',
			'     +     ',
			' e  o o  e ',
			' e   m   e ',
			'     -     ',
			'     e     '
		]
	},
	{
		glyphs: [
			'     ^     ',
			'    /█\\    ',
			'   /███\\   ',
			'  <█████>  ',
			'   \\███/   ',
			'    \\█/    '
		],
		paint: [
			'     w     ',
			'    +v+    ',
			'   +vvv-   ',
			'  +vvvvv-  ',
			'   -vvv-   ',
			'    -v-    '
		]
	}
];

/**
 * Power capsules. Each has its own silhouette so it reads without its colour, and a dark window
 * where the renderer sets its letter. Rapid fire is a tall rocket, spread shot a fan of rays,
 * and dash a wide capsule with chevrons out both sides.
 */
export const RAPID: Sheet = [
	{
		glyphs: [
			'   ^   ',
			'  /▓\\  ',
			' |   | ',
			' |   | ',
			'/\\▓▓▓/\\',
			"  ' '  "
		],
		paint: [
			'   w   ',
			'  +    ',
			' +   - ',
			' +   - ',
			'+     -',
			'  e e  '
		]
	}
];

export const SPREAD: Sheet = [
	{
		glyphs: [
			'\\   |   /',
			' \\ .▓. / ',
			'  (   )  ',
			'  (   )  ',
			"   '▀'   "
		],
		paint: [
			'e   e   e',
			' e  +  e ',
			'  +   -  ',
			'  +   -  ',
			'    -    '
		]
	}
];

export const DASH: Sheet = [
	{
		glyphs: [
			'   .---.   ',
			'<<(     )>>',
			'<<(     )>>',
			"   '---'   "
		],
		paint: [
			'   +++     ',
			'ee+     -ee',
			'ee+     -ee',
			'     ---   '
		]
	}
];

/** Where the boss's eyes centre, in cells. The renderer paints the pupils live so they follow the ship. */
export const BOSS_EYES = [
	{ col: 11, row: 6 },
	{ col: 21, row: 6 }
] as const;

/** Rows 4 to 7 of the boss: brows, lids and eyes. Every other row is shared by all its frames. */
type Face = { glyphs: readonly string[]; paint: readonly string[] };

const BOSS_TOP = {
	glyphs: [
		'              ^ * ^              ',
		"          .-'▓▓▓▓▓▓▓'-.          ",
		"▄      .-'▓▓▓▓▓▓▓▓▓▓▓▓▓'-.      ▄",
		"▓▓▄   /▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓\\   ▄▓▓"
	],
	paint: [
		'              v v v              ',
		'             +++                 ',
		'p         ++                    p',
		'ppp       +                   ppp'
	]
};

const BOSS_BOTTOM = {
	glyphs: [
		'      \\▓▓▄▄▓▓▓▓╰─╯▓▓▓▓▄▄▓▓/      ',
		'       \\▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓/       ',
		"        '-.▓▓▓▓▓▓▓▓▓▓▓.-'        "
	],
	paint: [
		'         cc    mmm    cc         ',
		'                                 ',
		'           -----------           '
	]
};

const BOSS_LID = '     |▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|     ';

const head = (face: Face): Frame => ({
	glyphs: [...BOSS_TOP.glyphs, ...face.glyphs, ...BOSS_BOTTOM.glyphs],
	paint: [...BOSS_TOP.paint, ...face.paint, ...BOSS_BOTTOM.paint]
});

/**
 * The Unwritten: a dreaming octopoid under a small star crown, on little bat wings. Its tentacles
 * are drawn by the renderer. Frame 0 is wide awake with set brows, frame 1 half-lidded and
 * dreamy, frame 2 a slow blink.
 */
export const BOSS: Sheet = [
	head({
		glyphs: [
			'▓▓▓▓▄|▓▓▓▄▀▀▀▄▓▓▓▓▓▄▀▀▀▄▓▓▓|▄▓▓▓▓',
			"▀ ▀ ▀|▓▓▓▄███▄▓▓▓▓▓▄███▄▓▓▓|▀ ▀ ▀",
			'     |▓▓▓█████▓▓▓▓▓█████▓▓▓|     ',
			'     |▓▓▓▀███▀▓▓▓▓▓▀███▀▓▓▓|     '
		],
		paint: [
			'ppppp    kkkkk     kkkkk    ppppp',
			'p p p    wwwww     wwwww    p p p',
			'         wwwww     wwwww         ',
			'         wwwww     wwwww         '
		]
	}),
	head({
		glyphs: [
			'▓▓▓▓▄|▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|▄▓▓▓▓',
			"▀ ▀ ▀|▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|▀ ▀ ▀",
			'     |▓▓▓▄▄▄▄▄▓▓▓▓▓▄▄▄▄▄▓▓▓|     ',
			'     |▓▓▓▀███▀▓▓▓▓▓▀███▀▓▓▓|     '
		],
		paint: [
			'ppppp                       ppppp',
			'p p p                       p p p',
			'         wwwww     wwwww         ',
			'         wwwww     wwwww         '
		]
	}),
	head({
		glyphs: [
			'▓▓▓▓▄|▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|▄▓▓▓▓',
			"▀ ▀ ▀|▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|▀ ▀ ▀",
			'     |▓▓▓╰───╯▓▓▓▓▓╰───╯▓▓▓|     ',
			BOSS_LID
		],
		paint: [
			'ppppp                       ppppp',
			'p p p                       p p p',
			'         mmmmm     mmmmm         ',
			'                                 '
		]
	})
];

/**
 * The Starforged Sentinel: a little forge-star with a cheerful face and a crown spark. Its armour
 * ring is drawn by the renderer, so the openings can turn. Frame 0 is calm, frame 1 stokes the forge
 * before a volley (squint, glowing mouth and seams), frame 2 braces as the ring locks to reverse.
 */
export const SENTINEL: Sheet = [
	{
		glyphs: [
			'     .-^-.     ',
			"  .-'▓▓▓▓▓'-.  ",
			' /▓▓▓▓▓▓▓▓▓▓▓\\ ',
			'|▓▓●▓▓▓▓▓▓▓●▓▓|',
			'|▓▓▓▓▓╰─╯▓▓▓▓▓|',
			' \\▓▓▓▓▓▓▓▓▓▓▓/ ',
			"  '-.▓▓▓▓▓.-'  "
		],
		paint: [
			'      +v+      ',
			'    +++        ',
			'  +          - ',
			'   o       o   ',
			'   c  mmm  c   ',
			'  k    k    k- ',
			'     -----     '
		]
	},
	{
		glyphs: [
			'     .-^-.     ',
			"  .-'▓▓▓▓▓'-.  ",
			' /▓▓▓▓▓▓▓▓▓▓▓\\ ',
			'|▓▓▄▓▓▓▓▓▓▓▄▓▓|',
			'|▓▓▓▓▓(◆)▓▓▓▓▓|',
			' \\▓▓▓▓▓▓▓▓▓▓▓/ ',
			"  '-.▓▓▓▓▓.-'  "
		],
		paint: [
			'      +v+      ',
			'    +++        ',
			'  +          - ',
			'   m       m   ',
			'   c  mem  c   ',
			'  e    e    e- ',
			'     -----     '
		]
	},
	{
		glyphs: [
			'     .-^-.     ',
			"  .-'▓▓▓▓▓'-.  ",
			' /▓▓▓▓▓▓▓▓▓▓▓\\ ',
			'|▓▓>▓▓▓▓▓▓▓<▓▓|',
			'|▓▓▓▓▓╰─╯▓▓▓▓▓|',
			' \\▓▓▓▓▓▓▓▓▓▓▓/ ',
			"  '-.▓▓▓▓▓.-'  "
		],
		paint: [
			'      +v+      ',
			'    +++        ',
			'  +          - ',
			'   m       m   ',
			'   c  mmm  c   ',
			'  k    k    k- ',
			'     -----     '
		]
	}
];

/**
 * The Astral Manta: a broad starlit ray with a kind face. Frame 0 glides wings up, frame 1 flaps
 * them down, frame 2 is the brood tell (its wing pods glow), frame 3 the sting tell (squint, lit tail).
 */
export const MANTA: Sheet = [
	{
		glyphs: [
			'\\._          .-.          _./',
			" \\▓▓-._    .'▓▓▓'.    _.-▓▓/ ",
			'  \\▓▓▓▓▓-.(▓●▓▓▓●▓).-▓▓▓▓▓/  ',
			"   '-.▓▓▓▓(▓▓▓ᴗ▓▓▓)▓▓▓▓.-'   ",
			"      '-._ '.▓▓▓.' _.-'      ",
			'             \\|/             '
		],
		paint: [
			'+t            v            t-',
			'  +         +             -  ',
			'    v v     o   o     v v    ',
			'      t    c  m  c    t      ',
			'             ---             ',
			'              t              '
		]
	},
	{
		glyphs: [
			'             .-.             ',
			"   _.-.._  .'▓▓▓'.  _..-._   ",
			' /▓▓▓▓▓▓-.(▓●▓▓▓●▓).-▓▓▓▓▓▓\\ ',
			'/▓▓▓▓▓▓▓▓▓(▓▓▓ᴗ▓▓▓)▓▓▓▓▓▓▓▓▓\\',
			"'-.__  '-. '.▓▓▓.' .-'  __.-'",
			'             \\|/             '
		],
		paint: [
			'              v              ',
			'     +      +          -     ',
			'  + v v     o   o     v v -  ',
			' t     t   c  m  c   t     t ',
			'             ---             ',
			'              t              '
		]
	},
	{
		glyphs: [
			'\\._          .-.          _./',
			" \\▓▓-._    .'▓▓▓'.    _.-▓▓/ ",
			'  \\▓◉▓▓▓-.(▓●▓▓▓●▓).-▓▓▓◉▓/  ',
			"   '-.▓◉▓▓(▓▓▓ᴗ▓▓▓)▓▓◉▓.-'   ",
			"      '-._ '.▓▓▓.' _.-'      ",
			'             \\|/             '
		],
		paint: [
			'+t            v            t-',
			'  +         +             -  ',
			'    e       o   o       e    ',
			'       e   c  m  c   e       ',
			'             ---             ',
			'              t              '
		]
	},
	{
		glyphs: [
			'\\._          .-.          _./',
			" \\▓▓-._    .'▓▓▓'.    _.-▓▓/ ",
			'  \\▓▓▓▓▓-.(▓▄▓▓▓▄▓).-▓▓▓▓▓/  ',
			"   '-.▓▓▓▓(▓▓▓ᴗ▓▓▓)▓▓▓▓.-'   ",
			"      '-._ '.▓▓▓.' _.-'      ",
			'             \\|/             '
		],
		paint: [
			'+t            v            t-',
			'  +         +             -  ',
			'    v v     m   m     v v    ',
			'      t    c  m  c    t      ',
			'             ---             ',
			'             eee             '
		]
	}
];

/**
 * A manta fry: a tiny finned blob the Manta lets loose. Two frames of fin flutter.
 */
export const FRY: Sheet = [
	{
		glyphs: [
			' .-^-. ',
			'<(●ᴗ●)>',
			"  ' '  "
		],
		paint: [
			'   v   ',
			' +omo- ',
			'  e e  '
		]
	},
	{
		glyphs: [
			' .-^-. ',
			'((●ᴗ●))',
			"  ' '  "
		],
		paint: [
			'   v   ',
			'++omo--',
			'  e    '
		]
	}
];

/** Belt rocks, two tumble frames each: a lit upper left, craters pressed in shadow. */
export const ROCK_LARGE: Sheet = [
	{
		glyphs: [
			'   _.-~-._ ',
			" .'▓▓▓▓▓▓'.",
			'(▓▓o▓▓▓▓▓▓)',
			'|▓▓▓▓▓▒o▓▓|',
			'(▓▒▓▓▓▓▓▒▓)',
			" '.▓▓o▓▓.' ",
			"   '~--~'  "
		],
		paint: [
			'   ++      ',
			' ++++      ',
			'++ -      -',
			'+      -  -',
			'          -',
			'     -  -- ',
			'   -----   '
		]
	},
	{
		glyphs: [
			'  _.-~~-._ ',
			' /▓▓▓▓o▓▓▓\\',
			'(▓o▓▓▓▓▓▒▓)',
			'(▓▓▓▒▓▓▓o▓)',
			'|▓▒▓▓o▓▓▓▓)',
			' \\▓▓▓▓▓▓▓/ ',
			"  '-.__.-' "
		],
		paint: [
			'  +++      ',
			' ++   -   -',
			'+ -       -',
			'+       - -',
			'     -    -',
			'         - ',
			'  ------   '
		]
	}
];

export const ROCK_MEDIUM: Sheet = [
	{
		glyphs: [' .-~-. ', '(▓o▓▓▓)', '|▓▓▓▒o|', '(▓▒▓▓▓)', " '~-~' "],
		paint: [' ++    ', '+ -   -', '+    --', '      -', '  ---  ']
	},
	{
		glyphs: [' _.-._ ', '/▓▓▓o▓\\', '(o▓▓▓▓)', '\\▓▓▒▓▓/', " '--.' "],
		paint: [' ++    ', '+   - -', '+-    -', '      -', '  ---  ']
	}
];

export const ROCK_SMALL: Sheet = [
	{ glyphs: ['.-~-.', '(▓o▓)', "'-~-'"], paint: ['++   ', '+ - -', ' --- '] },
	{ glyphs: [' .-. ', '(o▓▓)', " '-' "], paint: [' ++  ', '+-  -', ' --- '] }
];

/** A falling comet: an icy head under a flickering iridescent tail. Not the comet enemy. */
export const STREAK: Sheet = [
	{
		glyphs: [" ' | ' ", '  \\|/  ', ' (▓█▓) ', "  '▀'  "],
		paint: [' v v v ', '  vvv  ', ' +w  - ', '  -w-  ']
	},
	{
		glyphs: ["  '|'  ", ' \\ | / ', ' (▓█▓) ', "  '▀'  "],
		paint: ['  vvv  ', ' v v v ', ' +w  - ', '  -w-  ']
	}
];
