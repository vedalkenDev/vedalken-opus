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

export const DRONE: Sheet = [
	{
		glyphs: [
			'  ╭┴┬┴╮  ',
			' ╱▓╫█╫▓╲ ',
			'╭▓●╎█╎●▓╮',
			'╰╥▓╫▾╫▓╥╯',
			" ╵╘╧╧╧╛╵ ",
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
			'  ╭┴┬┴╮  ',
			' ╱▓╫█╫▓╲ ',
			'╭▓●╎█╎●▓╮',
			'╰╥▓╫▾╫▓╥╯',
			" ╵╘╧╧╧╛╵ ",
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

/** A winged signal wisp under an iridescent relay. */
export const WISP: Sheet = [
	{
		glyphs: [
			'    ╵◆╵    ',
			' ╭╼╮╱▓╲╭╾╮ ',
			'╰▒╼(●╎●)╾▒╯',
			" '-(▓▿▓)-' ",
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
			'    ╵◆╵    ',
			'    /▓\\    ',
			'╭╼╮(●╎●)╭╾╮',
			'╰▒╼(▓▾▓)╾▒╯',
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

/** An armoured warden sealed behind a barred visor. */
export const WARDEN: Sheet = [
	{
		glyphs: [
			'     *     ',
			"  .-'▓'-.  ",
			' ╱▐╞═══╡▌╲ ',
			'│║▓●╎╫╎●▓║│',
			'│▒╲╥╥╨╥╥╱▒│',
			' ╲▓║▓╎▓║▓╱ ',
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
			' ╱▐╞═══╡▌╲ ',
			'│║▓●╎╫╎●▓║│',
			'│▒╲╥╥╨╥╥╱▒│',
			' ╲▓║▓╎▓║▓╱ ',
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
			'  ╱▓█▓╲  ',
			' ╭●▐▓▌●╮ ',
			'  ╲▓▾▓╱  ',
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
			'  ╱▓█▓╲  ',
			' ╭●▐▓▌●╮ ',
			'  ╲▓▾▓╱  ',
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
			'  ╱▓█▓╲  ',
			' ╭>▓▓▓<╮ ',
			'  ╲▓╥▓╱  ',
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
			'╱▓░╲╭┬╮╱░▓╲',
			'╲╥░(●╎●)░╥╱',
			" '▒(▓▿▓)▒' ",
			'   ╱╥▓╥╲   ',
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
			'╱▓░(●╎●)░▓╲',
			'╲╥░(▓▾▓)░╥╱',
			'   ╱╥▓╥╲   ',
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
			'  |(▓▿▓)|  ',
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
			'╱◇╲╱●▓●╲╱◇╲',
			'╲◆╱╲▓╎▓╱╲◆╱',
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
			'╱◇╲╱●▓●╲╱◇╲',
			'╲◆╱╲▓╎▓╱╲◆╱',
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
			' >\\▓▓▿▓▓/< ',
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
			'   ╱╱█╲╲   ',
			'  ‹█╎█╎█›  ',
			'   ╲╲█╱╱   ',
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
			'   ▲   ',
			'  ╱▓╲  ',
			' ╟   ╢ ',
			' ╟   ╢ ',
			'╱╲▓╥▓╱╲',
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
			'╲   ╵   ╱',
			' ╲ ╭█╮ ╱ ',
			'  ╞   ╡  ',
			'  ╞   ╡  ',
			"   ╰╨╯   "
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
			'   ╭╦═╦╮   ',
			'‹‹╡     ╞››',
			'‹‹╡     ╞››',
			'   ╰╩═╩╯   '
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
		'              ▲ ◆ ▲              ',
		"          ╭═╝▓╎▓█▓╎▓╚═╮          ",
		"▄      .-'▓▓▓▓▓▓▓▓▓▓▓▓▓'-.      ▄",
		"▓▓▄   ╱▒▓╎▓▒█╫█╫█╫█╫█▒▓╎▓▒╲   ▄▓▓"
	],
	paint: [
		'              v v v              ',
		'           ++wk+kw-              ',
		'p         ++                    p',
		'ppp       +                   ppp'
	]
};

const BOSS_BOTTOM = {
	glyphs: [
		'      ╲▓▓▐╫▓╎▓▓▾╎▾▓▓╎▓╫▌▓▓╱      ',
		'       \\▓╎▓▓╎▐╫╎█╫╎╫▌╎▓▓▓/       ',
		"        '-.▓▓▓▓▓▓▓▓▓▓▓.-'        "
	],
	paint: [
		'         ap    mwm    pa         ',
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
 * The Unwritten: an octopoid beneath a broken crown, on vaulted wings. Its tentacles
 * are drawn by the renderer. Frame 0 is wide awake with set brows, frame 1 half-lidded and
 * watching, frame 2 with its lids shuttered.
 */
export const BOSS: Sheet = [
	head({
		glyphs: [
			'▓▓▓▓▄|▓▓▓╞▀▀▀╡▓╎█╎▓╞▀▀▀╡▓▓▓|▄▓▓▓▓',
			"▀ ▀ ▀|▓▓▓▄███▄▓▓▓▓▓▄███▄▓▓▓|▀ ▀ ▀",
			'     |▓╎▓█████▓╎█╎▓█████▓╎▓|     ',
			'     |▓╎▓▀███▀▓╎╫╎▓▀███▀▓╎▓|     '
		],
		paint: [
			'ppppp    kkkkk     kkkkk    ppppp',
			'p p p    kkkkk     kkkkk    p p p',
			'         mmmmm     mmmmm         ',
			'         mmmmm     mmmmm         '
		]
	}),
	head({
		glyphs: [
			'▓▓▓▓▄|▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|▄▓▓▓▓',
			"▀ ▀ ▀|▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓|▀ ▀ ▀",
			'     |▓▓▓▄▄▄▄▄▓▓▓▓▓▄▄▄▄▄▓▓▓|     ',
			'     |▓╎▓▀███▀▓╎╫╎▓▀███▀▓╎▓|     '
		],
		paint: [
			'ppppp                       ppppp',
			'p p p                       p p p',
			'         kkkkk     kkkkk         ',
			'         mmmmm     mmmmm         '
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
 * The Starforged Sentinel: a caged forge-star beneath a crown spark. Its armour
 * ring is drawn by the renderer, so the openings can turn. Frame 0 is calm, frame 1 stokes the forge
 * before a volley (squint, glowing mouth and seams), frame 2 braces as the ring locks to reverse.
 */
export const SENTINEL: Sheet = [
	{
		glyphs: [
			'     ╭╥▲╥╮     ',
			"  ╭═╦▓╫█╫▓╦═╮  ",
			' ╱▒▓╞▓╫█╫▓╡▓▒╲ ',
			'|▓▓●▓▓▓▓▓▓▓●▓▓|',
			'|▓╥▓╎▓▼┷▼▓╎▓╥▓|',
			' ╲▓╎▓▒╬█╬▒▓╎▓╱ ',
			"  '-.▓▓▓▓▓.-'  "
		],
		paint: [
			'      +v+      ',
			'    +++        ',
			'  +          - ',
			'   o       o   ',
			'   c  mmm  c   ',
			'  k +a k a- k- ',
			'     -----     '
		]
	},
	{
		glyphs: [
			'     ╭╥▲╥╮     ',
			"  ╭═╦▓╫█╫▓╦═╮  ",
			' ╱▒▓╞▓╫█╫▓╡▓▒╲ ',
			'|▓▓▄▓▓▓▓▓▓▓▄▓▓|',
			'|▓▓▓▓▓(◆)▓▓▓▓▓|',
			' ╲▓╎▓▒╬█╬▒▓╎▓╱ ',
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
			'     ╭╥▲╥╮     ',
			"  ╭═╦▓╫█╫▓╦═╮  ",
			' ╱▒▓╞▓╫█╫▓╡▓▒╲ ',
			'|▓▓>▓▓▓▓▓▓▓<▓▓|',
			'|▓╥▓╎▓▼┷▼▓╎▓╥▓|',
			' ╲▓╎▓▒╬█╬▒▓╎▓╱ ',
			"  '-.▓▓▓▓▓.-'  "
		],
		paint: [
			'      +v+      ',
			'    +++        ',
			'  +          - ',
			'   m       m   ',
			'   c  mmm  c   ',
			'  k +a k a- k- ',
			'     -----     '
		]
	}
];

/**
 * The Astral Manta: a wide void ray with ribbed wings. Frame 0 glides wings up, frame 1 flaps
 * them down, frame 2 is the brood tell (its wing pods glow), frame 3 the sting tell (squint, lit tail).
 */
export const MANTA: Sheet = [
	{
		glyphs: [
			'\\._          .-.          _./',
			" \\▓▓-._    .'▓▓▓'.    _.-▓▓/ ",
			'  \\▓▒╎╥▓╮.(▓●╎█╎●▓).╭▓╥╎▒▓/  ',
			"   '-.▓╎╥▓(▓╥▓▾▓╥▓)▓╥╎▓.-'   ",
			"      '-._ '.▓▓▓.' _.-'      ",
			'             ╲╫╱             '
		],
		paint: [
			'+t            v            t-',
			'  +         +             -  ',
			'    v v     o   o     v v    ',
			'      t p  c  m  c  p t      ',
			'             ---             ',
			'              t              '
		]
	},
	{
		glyphs: [
			'             .-.             ',
			"   _.-.._  .'▓▓▓'.  _..-._   ",
			' /▓▓▒╎╥▓╮.(▓●╎█╎●▓).╭▓╥╎▒▓▓\\ ',
			'/▓▓▓▓▓▓╎╥▓(▓╥▓▾▓╥▓)▓╥╎▓▓▓▓▓▓\\',
			"'-.__  '-. '.▓▓▓.' .-'  __.-'",
			'             ╲╫╱             '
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
			'  \\▓◉▓▓▓-.(▓●╎█╎●▓).-▓▓▓◉▓/  ',
			"   '-.▓◉▓▓(▓╥▓▾▓╥▓)▓▓◉▓.-'   ",
			"      '-._ '.▓▓▓.' _.-'      ",
			'             ╲╫╱             '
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
			'  \\▓▒╎▓▓-.(▓▄▓▓▓▄▓).-▓▓╎▒▓/  ',
			"   '-.▓╎╥▓(▓╥▓▾▓╥▓)▓╥╎▓.-'   ",
			"      '-._ '.▓▓▓.' _.-'      ",
			'             ╲╫╱             '
		],
		paint: [
			'+t            v            t-',
			'  +         +             -  ',
			'    v v     m   m     v v    ',
			'      t p  c  m  c  p t      ',
			'             ---             ',
			'             eee             '
		]
	}
];

/**
 * A manta fry: a small finned larva the Manta lets loose. Two frames of fin flutter.
 */
export const FRY: Sheet = [
	{
		glyphs: [
			' ╭┴◆┴╮ ',
			'‹╎●▾●╎›',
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
			' ╭┴◆┴╮ ',
			'╲╎●▾●╎╱',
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
			'(▓▓◌▓▓▓▓▓▓)',
			'|▓▓▓▓▓▒◌▓▓|',
			'(▓▒▓▓▓▓▓▒▓)',
			" '.▓▓◌▓▓.' ",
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
			' /▓▓▓▓◌▓▓▓\\',
			'(▓◌▓▓▓▓▓▒▓)',
			'(▓▓▓▒▓▓▓◌▓)',
			'|▓▒▓▓◌▓▓▓▓)',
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
		glyphs: [' .-~-. ', '(▓◌▓▓▓)', '|▓▓▓▒◌|', '(▓▒▓▓▓)', " '~-~' "],
		paint: [' ++    ', '+ -   -', '+    --', '      -', '  ---  ']
	},
	{
		glyphs: [' _.-._ ', '/▓▓▓◌▓\\', '(◌▓▓▓▓)', '\\▓▓▒▓▓/', " '--.' "],
		paint: [' ++    ', '+   - -', '+-    -', '      -', '  ---  ']
	}
];

export const ROCK_SMALL: Sheet = [
	{ glyphs: ['.-~-.', '(▓◌▓)', "'-~-'"], paint: ['++   ', '+ - -', ' --- '] },
	{ glyphs: [' .-. ', '(◌▓▓)', " '-' "], paint: [' ++  ', '+-  -', ' --- '] }
];

/** A falling comet: an icy head under a flickering iridescent tail. Not the comet enemy. */
export const STREAK: Sheet = [
	{
		glyphs: [" ' | ' ", '  \\|/  ', ' (▒█▒) ', "  '▀'  "],
		paint: [' v v v ', '  vvv  ', ' +w  - ', '  -w-  ']
	},
	{
		glyphs: ["  '|'  ", ' \\ | / ', ' (▒█▒) ', "  '▀'  "],
		paint: ['  vvv  ', ' v v v ', ' +w  - ', '  -w-  ']
	}
];

/** Hull sheets keep their original cell bounds so banking and weapon origins stay aligned. */
function hullArt(width: number, rows: readonly string[]): Sheet {
	const glyphs = rows.map((row) => row.padEnd(width));
	const paint = glyphs.map((row) => Array.from(row, (glyph) => {
		switch (glyph) {
			case '◆': return 'v';
			case '•': return 'e';
			case '╎': return 'k';
			case '◈': return 'a';
			case '⊕':
			case '▰': return 'w';
			case '◬': return 'p';
			case '╪': return 'a';
			case '│': return '-';
			case '▲': return '+';
			case '╞': return 't';
			case '╡': return 'c';
			default: return ' ';
		}
	}).join(''));
	return [{ glyphs, paint }];
}

export const HULL_ART = {
	// Split outriggers and a straight keel are the Pathfinder's flight controls.
	basic: hullArt(15, [
		'       ▲',
		'      ╱█╲',
		'      ▓◆▓',
		'     ╱▐◈▌╲',
		' ╷   ▓╎▰╎▓   ╷',
		'╭╥╮ ╱▓╎▰╎▓╲ ╭╥╮',
		'╞█╧═╫▓⊕█⊕▓╫═╧█╡',
		'╰╥╯ ▒▓╜╫╙▓▒ ╰╥╯',
		' ▾   ▀╥▀╥▀   ▾',
		'      • •'
	]),
	// Armoured shoulders flank a ribbed spinal cannon.
	heavy: hullArt(14, [
		'     ▐╥╥▌',
		' ▄▄  ▐╫╫▌  ▄▄',
		'╔╣▓╗ ╔╪╪╗ ╔▓╠╗',
		'║▓▐╚═╣◈◈╠═╝▌▓║',
		'╞╬▰▓▒╠╪╪╣▒▓▰╬╡',
		'╞╬╢▓▓╬╪╪╬▓▓╟╬╡',
		'╚╣▓▓▒╠╪╪╣▒▓▓╠╝',
		' ╚╤╤═╩══╩═╤╤╝',
		'  ••      ••'
	]),
	// The Comet has a needle nose, one engine and long swept fins.
	swift: hullArt(15, [
		'       ▲',
		'       ║',
		'      ╱▰╲',
		'      ▐◆▌',
		'     ╱▓╎▓╲',
		'   ╭╱▓▌⊕▐▓╲╮',
		'  ╱▓╱ ╚╩╝ ╲▓╲',
		' ╱▀    •    ▀╲'
	]),
	// Two separate cockpits and exhausts, with a low coupling between them.
	twin: hullArt(15, [
		'   ▲       ▲',
		'  ╱▰╲     ╱▰╲',
		' ▐▒◆▒▌   ▐▒◆▒▌',
		'╱▓▓◈▓▓╲ ╱▓▓◈▓▓╲',
		'╞▒▐╎▌▓╠⊕╣▓▐╎▌▒╡',
		' ╲▓█▓╱ ╵ ╲▓█▓╱',
		'  ▀╥▀     ▀╥▀',
		'   •       •'
	]),
	// Forward hooks frame the open space around the Wraith's phase core.
	dodger: hullArt(13, [
		'╷           ╷',
		'╚╗    ▲    ╔╝',
		' ▐▌  ╱◬╲  ▐▌',
		' ║▐  ▓◆▓  ▌║',
		' ╰▓╲╱▐◬▌╲╱▓╯',
		'  ╰▒▓▐◈▌▓▒╯',
		'    ▀╲▓╱▀',
		'      •'
	]),
	split: hullArt(9, [
		'    ▲',
		'   ╱▰╲',
		'  ▐▒◆▒▌',
		' ╱▓▓◈▓▓╲',
		' ╞▒█╎█▒╡',
		'   ▀╥▀',
		'    •'
	])
} satisfies Record<import('./ships.ts').ShipId | 'split', Sheet>;

export const SHIP = HULL_ART.basic;
