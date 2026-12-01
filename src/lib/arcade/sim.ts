/**
 * Cosmic arcade simulation. Plain data plus a fixed-step update: no DOM, no clocks, no randomness
 * outside the seeded generator. The overlay owns one Game, steps it, and drains `events`.
 */
import { chipRock, clearHazards, createHazards, enterWave, hazardPlan, rockAt, sectorBegins, smashRock, stepHazards, touchHazard, ROCK_R, type Hazards } from './hazards.ts';
import {
	ANOMALY_WARN, POD_R, PLANETS, createAtmosphere, driftInAtmosphere, isPlanetId, isPlanetWave, planetAttackTouches,
	planetCover, stepAtmosphere, stepPlanetMove, swayPlanetBoss, withinRing,
	type Atmosphere, type PlanetAttack, type PlanetId, type PlanetMove
} from './planets.ts';
import { planEncounters, roundModifier, type EncounterPlan } from './rounds.ts';
import { EVADE_COOLDOWN, EVADE_TIME, FUSE_COOLDOWN, SHIPS, SPLIT_OFFSET, shipFrame, type ShipFrame, type ShipId } from './ships.ts';

export const W = 240;
export const H = 320;
export const STEP = 1 / 60;
export const LIVES = 3;
export const SEGMENTS = 10;
/** Seconds the last explosion plays before the overlay shows results. */
export const END_DELAY = 1.8;
/** The ship flies only in the lower playfield. */
export const ZONE_TOP = Math.round(H * 0.6);
export const ZONE_BOTTOM = H - 24;
export const ZONE_MID = (ZONE_TOP + ZONE_BOTTOM) / 2;
/** Half the ship's width: its centre stays this far from the side walls. */
export const SHIP_EDGE = 15;

export const SHIP_SPEED = 118;
export const SHIP_R = 4.5;
const SHOT_SPEED = 290;
const SHOT_COOLDOWN = 0.19;
const MAX_SHOTS = 3;
/** Hit radius per kind, sized to the drawn sprite. */
const ENEMY_R: Record<EnemyKind, number> = { drone: 7.5, wisp: 8, warden: 9, comet: 7, moth: 8, prism: 8.5, fry: 6 };
/** Formation pitch, sized so the illustrated sprites never touch. */
const PITCH_X = 28;
const PITCH_Y = 24;
const INVULN = 2.4;
const RESPAWN = 1.4;
const BANNER = 1.9;
/** The second formation of a wave arrives quickly; a round that brings a new kind holds longer to read. */
const REGROUP = 1.2;
const INTRO = 2.6;
/** A comet flares in its slot for this long before it dives. */
export const POISE = 0.45;
const DIVE_TELL = 0.32;
const COMET_PACE = 1.55;
/** Upper bound on any dive's path speed, so carrier and kind bonuses never stack into an unreadable dive. */
const MAX_DIVE = 2.2;
/** A moth sidesteps this far, holds, drifts back, then rests before it can sidestep again. */
export const DODGE_SHIFT = 13;
const DODGE_OUT = 0.14;
const DODGE_HOLD = 0.32;
const DODGE_BACK = 0.4;
export const DODGE_REST = 2.4;
const DODGE_SIGHT = 64;
/** A prism is open, then warns, then shuts for exactly WARD_SHUT, then opens again. */
const WARD_OPEN = 2.6;
export const WARD_WARN = 0.45;
export const WARD_SHUT = 0.5;
const MAX_PARTICLES = 420;
/** Every guardian descends over this long, and burns out over this long once its health is gone. */
const ARRIVE = 2.6;
const DYING = 2.6;
const SHIFT = 1.6;
const BOSS_Y = 74;
const BOSS_RX = 31;
const BOSS_RY = 16;
const LASH_TELEGRAPH = 0.75;
const LASH_STRIKE = 0.6;
const LASH_RETRACT = 0.5;
/** The Sentinel's armour ring. Only shots that reach it through one of the two openings land. */
export const SENTINEL_Y = 70;
export const RING_R = 27;
/** Half the angular width of each opening, in radians. Two openings sit opposite each other. */
export const OPENING = 0.42;
const SPIN = [0.7, 1.05] as const;
/** In its second phase the ring stops, holds still for BRACE, then turns the other way. */
export const BRACE = 0.8;
const FLIP_EVERY = 5.2;
export const CHARGE = 0.8;
export const AIM = 1.0;
export const LANCE = 0.5;
/** Half the width of a lance column, as drawn and as it hits. */
export const LANCE_HALF = 6;
/** The Manta glides here between moves, and sweeps a lane through the ship's zone. */
export const MANTA_Y = 66;
const MANTA_RX = 28;
const MANTA_RY = 9;
/** Off-stage x the Manta sweeps from and to, past the walls. */
const OFFSTAGE = 40;
/** Half the height of the band a sweep clears: the Manta's body plus the ship's own reach. */
export const SWEEP_HALF = MANTA_RY + SHIP_R;
export const MARK = 1.2;
const DIVE = 0.45;
const SWEEP = [1.5, 1.15] as const;
const RISE = 1.1;
export const BROOD = 0.8;
export const STING = 0.6;

export type Vec = { x: number; y: number };
export type Input = { x: number; y: number; fire: boolean; dash?: Vec; special?: boolean };
export type Power = 'rapid' | 'spread' | 'dash';
export const POWERS: readonly Power[] = ['rapid', 'spread', 'dash'];
export type Outcome = 'victory' | 'defeat';
/** Checkpoints in play order. The final guardian ends the run. */
export const RUN = [1, 2, 3, 'sentinel', 4, 5, 6, 'manta', 7, 8, 9, 'unwritten'] as const;
export type Reached = (typeof RUN)[number];
export type WaveNumber = Extract<Reached, number>;
/** Each wave flies two formations in turn. */
export type Formation = 1 | 2;
export type Round = { wave: WaveNumber; formation: Formation };
/** The three guardians, in the order the run meets them. */
export type GuardianId = Extract<Reached, string>;
export type BossId = GuardianId | PlanetId;
/** What a banner announces: the next formation, a planetary boss, or a guardian. */
export type Next = Round | BossId;
export type Tone = 'cream' | 'teal' | 'coral' | 'amber' | 'sage' | 'blue' | 'violet';

type FormationSpec = {
	rows: readonly EnemyKind[];
	cols: number;
	diveEvery: number;
	divers: number;
	shots: number;
	speed: number;
};

type WaveSpec = { name: string; formations: readonly [FormationSpec, FormationSpec] };

/**
 * Each formation is smaller than a whole old wave; new kinds arrive one per round and then mix.
 * Waves 1 to 4 and 6 are the original run's waves 1 to 5; 5, 7, 8 and 9 ramp between and past them.
 */
export const WAVES: readonly WaveSpec[] = [
	{
		name: 'Outer drift',
		formations: [
			{ rows: ['drone', 'drone'], cols: 5, diveEvery: 2.6, divers: 1, shots: 1, speed: 1 },
			{ rows: ['comet', 'drone', 'drone'], cols: 5, diveEvery: 2.4, divers: 1, shots: 1, speed: 1.04 }
		]
	},
	{
		name: 'Signal bloom',
		formations: [
			{ rows: ['wisp', 'drone', 'drone'], cols: 5, diveEvery: 2.2, divers: 2, shots: 1, speed: 1.08 },
			{ rows: ['moth', 'wisp', 'comet'], cols: 5, diveEvery: 2.1, divers: 2, shots: 1, speed: 1.1 }
		]
	},
	{
		name: 'Ash nebula',
		formations: [
			{ rows: ['wisp', 'moth', 'drone'], cols: 5, diveEvery: 1.9, divers: 2, shots: 2, speed: 1.16 },
			{ rows: ['moth', 'comet', 'wisp', 'drone'], cols: 5, diveEvery: 1.85, divers: 2, shots: 2, speed: 1.18 }
		]
	},
	{
		name: 'The curators',
		formations: [
			{ rows: ['warden', 'wisp', 'comet', 'drone'], cols: 5, diveEvery: 1.6, divers: 3, shots: 2, speed: 1.24 },
			{ rows: ['prism', 'warden', 'moth', 'wisp'], cols: 5, diveEvery: 1.55, divers: 3, shots: 2, speed: 1.26 }
		]
	},
	{
		name: 'Glass orbit',
		formations: [
			{ rows: ['prism', 'wisp', 'moth', 'drone'], cols: 5, diveEvery: 1.5, divers: 3, shots: 2, speed: 1.28 },
			{ rows: ['warden', 'comet', 'prism', 'wisp'], cols: 5, diveEvery: 1.45, divers: 3, shots: 2, speed: 1.3 }
		]
	},
	{
		name: 'Event horizon',
		formations: [
			{ rows: ['warden', 'prism', 'moth', 'comet'], cols: 5, diveEvery: 1.35, divers: 3, shots: 3, speed: 1.32 },
			{ rows: ['prism', 'warden', 'moth', 'comet'], cols: 6, diveEvery: 1.3, divers: 3, shots: 3, speed: 1.36 }
		]
	},
	{
		name: 'Tidal dark',
		formations: [
			{ rows: ['moth', 'warden', 'comet', 'moth'], cols: 6, diveEvery: 1.4, divers: 3, shots: 2, speed: 1.38 },
			{ rows: ['prism', 'comet', 'wisp', 'prism'], cols: 6, diveEvery: 1.35, divers: 3, shots: 2, speed: 1.4 }
		]
	},
	{
		name: 'Unlit choir',
		formations: [
			{ rows: ['warden', 'moth', 'prism', 'comet'], cols: 6, diveEvery: 1.3, divers: 3, shots: 2, speed: 1.42 },
			{ rows: ['prism', 'warden', 'comet', 'moth', 'drone'], cols: 6, diveEvery: 1.25, divers: 3, shots: 3, speed: 1.44 }
		]
	},
	{
		name: 'Last light',
		formations: [
			{ rows: ['warden', 'prism', 'moth', 'comet', 'wisp'], cols: 6, diveEvery: 1.25, divers: 3, shots: 3, speed: 1.46 },
			{ rows: ['prism', 'warden', 'moth', 'comet', 'warden'], cols: 6, diveEvery: 1.2, divers: 4, shots: 3, speed: 1.5 }
		]
	}
];

/** Every round in play order. A guardian follows waves 3, 6 and 9. */
export const ROUNDS: readonly Round[] = RUN.flatMap((wave): Round[] =>
	typeof wave === 'number' ? [{ wave, formation: 1 }, { wave, formation: 2 }] : []
);

/** One-based position in the run, with each guardian counted separately. */
export const checkpoint = (reached: Reached): number => RUN.indexOf(reached) + 1;

export const BOSS_NAME: Record<BossId, string> = {
	sentinel: 'Starforged Sentinel', manta: 'Astral Manta', unwritten: 'The Unwritten',
	glass: PLANETS.glass.boss, cinder: PLANETS.cinder.boss, haze: PLANETS.haze.boss
};
export const BOSS_SHORT: Record<BossId, string> = {
	sentinel: 'sentinel', manta: 'manta', unwritten: 'the unwritten',
	glass: PLANETS.glass.short, cinder: PLANETS.cinder.short, haze: PLANETS.haze.short
};
export const BOSS_HP: Record<BossId, number> = { sentinel: 68, manta: 100, unwritten: 134, glass: 28, cinder: 32, haze: 30 };
const BOSS_HIT_SCORES: Record<BossId, number> = { sentinel: 480, manta: 640, unwritten: 900, glass: 180, cinder: 180, haze: 180 };
export const BOSS_LORE: Record<BossId, string> = {
	sentinel: 'aim for the ring gaps. strike while it braces',
	manta: 'leave the marked lane. strike as it climbs',
	unwritten: 'leave the lash mark. strike as it retracts',
	glass: PLANETS.glass.tell, cinder: PLANETS.cinder.tell, haze: PLANETS.haze.tell
};
/** Guardian bonuses, with a life bonus and one recovered hull after the first two. */
const GUARDIAN_BONUS: Record<GuardianId, number> = { sentinel: 2000, manta: 3000, unwritten: 5000 };

export const formationSpec = (round: Round): FormationSpec => WAVES[round.wave - 1].formations[round.formation - 1];

export const ENEMY_TONE: Record<EnemyKind, Tone> = {
	drone: 'teal',
	wisp: 'amber',
	warden: 'sage',
	comet: 'coral',
	moth: 'violet',
	prism: 'blue',
	fry: 'teal'
};
const POINTS: Record<EnemyKind, number> = { drone: 50, wisp: 80, warden: 150, comet: 100, moth: 120, prism: 130, fry: 40 };
const HP: Record<EnemyKind, number> = { drone: 1, wisp: 2, warden: 3, comet: 1, moth: 2, prism: 2, fry: 1 };
const ARMOR = { wisp: 0.16, warden: 0.32 };
/** What a newcomer does, shown and announced the first round it flies. */
export const LORE: Partial<Record<EnemyKind, string>> = {
	comet: 'flares, then dives fast',
	moth: 'sidesteps one shot, then rests',
	wisp: 'armour drops during a dive',
	warden: 'heavy armour drops during a dive',
	prism: 'shuts for half a second, then opens'
};
const SPARKS = ['*', '+', '·', 'x', '°', '.'];

/** Cubic Bézier. `d` of an entry path is rewritten every step to track the swaying slot. */
type Path = { a: Vec; b: Vec; c: Vec; d: Vec; dur: number };

/** `t` is seconds into the path. A negative entry `t` waits off stage. */
export type EnemyMotion =
	| { kind: 'entering'; path: Path; t: number }
	| { kind: 'formation' }
	/** The attacker flares in its slot before diving. */
	| { kind: 'poised'; t: number; shots: number; speed: number; targetX: number; aim?: Vec }
	| { kind: 'diving'; path: Path; t: number; shots: number; nextShot: number; speed: number; aim?: Vec }
	| { kind: 'returning' };

/** A moth's sidestep. `t` counts up while evading and down while resting. */
export type Dodge = { kind: 'ready' } | { kind: 'evading'; t: number; dir: -1 | 1 } | { kind: 'resting'; t: number };

/** A prism's shutters. `t` is the seconds left in the current state. */
export type Ward = { kind: 'open'; t: number } | { kind: 'warning'; t: number } | { kind: 'shut'; t: number };

type EnemyCore = {
	id: number;
	hp: number;
	/** Formation slot in grid units. Null for boss spawn, which vanishes after one dive. */
	slot: Vec | null;
	x: number;
	y: number;
	motion: EnemyMotion;
	flash: number;
	power?: Power;
};

export type Enemy = EnemyCore &
	/** A fry is the Manta's brood: it only ever flies one dive. */
	({ kind: 'drone' | 'wisp' | 'warden' | 'comet' | 'fry' } | { kind: 'moth'; dodge: Dodge } | { kind: 'prism'; ward: Ward });

export type EnemyKind = Enemy['kind'];

export type Bullet = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	from: 'player' | 'enemy';
	spent: boolean;
	/** Player bolts fired together share their guardian damage allowance. */
	volley?: { bossDamageLeft: number };
	/** Further enemies a piercing shot passes through, and the ones it has already struck. */
	pierce?: number;
	struck?: number[];
	/** Extra hit radius against ordinary enemies. */
	caliber?: number;
	damage?: number;
	formationDamage?: number;
	/** Near miss: an enemy bullet skimming a hull, then past it without a hit. */
	graze?: 'near' | 'scored';
};

export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; glyph: string; tone: Tone };

export type Ship =
	| { kind: 'alive'; x: number; y: number; invuln: number; cooldown: number }
	| { kind: 'down'; x: number; y: number; t: number };

export type Lash =
	| { kind: 'idle' }
	| { kind: 'telegraph'; t: number; targetX: number }
	| { kind: 'strike'; t: number; targetX: number }
	| { kind: 'retract'; t: number; targetX: number };

export type Tentacle = { root: number; phase: number; lash: Lash };

export type BossMood =
	| { kind: 'arriving'; t: number }
	| { kind: 'fighting' }
	| { kind: 'shifting'; t: number }
	| { kind: 'dying'; t: number };

type BossCore = {
	x: number;
	y: number;
	hp: number;
	phase: 1 | 2;
	mood: BossMood;
	/** Animation clock. Always runs. */
	clock: number;
	/** Drift angle. Integrated so phase changes never jump. */
	drift: number;
	flash: number;
};

export type Unwritten = BossCore & {
	id: 'unwritten';
	amp: number;
	volley: number;
	stream: number;
	spawn: number;
	lash: number;
	tentacles: Tentacle[];
};

/** The Sentinel's attacks. Each one holds a readable tell before anything leaves the core. */
export type SentinelMove =
	| { kind: 'idle'; t: number }
	/** The core gathers light for CHARGE, then fans a volley at the ship. */
	| { kind: 'charge'; t: number }
	/** Dotted columns mark where lances will fall for AIM, then they burn for LANCE. */
	| { kind: 'aim'; t: number; lanes: number[] }
	| { kind: 'lance'; t: number; lanes: number[] };

export type Sentinel = BossCore & {
	id: 'sentinel';
	/** Angle of the first opening, in radians; the second sits opposite. Zero points right, π/2 down. */
	spin: number;
	turn: 1 | -1;
	/** Seconds left in a brace, while the ring stands still before it reverses. */
	brace: number;
	flipIn: number;
	move: SentinelMove;
	/** Index into the attack pattern. */
	beat: number;
};

/** The Manta's moves. A sweep marks its lane through the whole of MARK and DIVE before it flies. */
export type MantaMove =
	| { kind: 'glide'; t: number }
	| { kind: 'mark'; t: number; lane: number; dir: 1 | -1; from: Vec }
	| { kind: 'dive'; t: number; lane: number; dir: 1 | -1 }
	| { kind: 'sweep'; t: number; lane: number; dir: 1 | -1 }
	| { kind: 'rise'; t: number; from: Vec }
	/** Its wing pods glow for BROOD, then release fry. */
	| { kind: 'brood'; t: number }
	/** Its tail curls for STING, then it fires a fan. */
	| { kind: 'sting'; t: number };

export type Manta = BossCore & { id: 'manta'; move: MantaMove; beat: number };

export type PlanetBoss = BossCore & { id: PlanetId; move: PlanetMove; beat: number };
export type Boss = Unwritten | Sentinel | Manta | PlanetBoss;
export const isPlanetBoss = (boss: Boss): boss is PlanetBoss => isPlanetId(boss.id);

export type Stage =
	| { kind: 'banner'; next: Next; t: number }
	| { kind: 'wave'; wave: WaveNumber; formation: Formation; diveIn: number }
	| { kind: 'boss'; boss: Boss }
	| { kind: 'ended'; outcome: Outcome; t: number; boss: Boss | null };

export type GameEvent =
	| { kind: 'shot' }
	| { kind: 'hit' }
	| { kind: 'kill'; points: number }
	| { kind: 'down'; lives: number }
	| { kind: 'banner'; next: Next }
	| { kind: 'formationCleared'; round: Round }
	| { kind: 'cleared'; wave: WaveNumber; bonus: number }
	| { kind: 'lockedAim' }
	| { kind: 'cometMarked' }
	| { kind: 'anomaly'; planet: PlanetId }
	| { kind: 'planetAttack'; planet: PlanetId; attack: PlanetAttack['kind'] }
	| { kind: 'planetGuard' }
	| { kind: 'lastLight' }
	| { kind: 'scrapReady' }
	| { kind: 'scrapSpent' }
	| { kind: 'cache'; power: Power }
	| { kind: 'intercepted' }
	| { kind: 'rammed' }
	| { kind: 'split'; active: boolean }
	| { kind: 'evade' }
	| { kind: 'blocked' }
	| { kind: 'bossPhase'; boss: BossId }
	| { kind: 'bossDown'; boss: BossId }
	/** A guardian before the last has burned out: its bonus is paid and the run goes on. */
	| { kind: 'felled'; boss: GuardianId; bonus: number; lives: number }
	| { kind: 'power'; power: Power; level: number; seconds: number }
	| { kind: 'shielded'; left: number }
	| { kind: 'faded'; power: Power }
	| { kind: 'ended'; outcome: Outcome };

/**
 * Run-only modifiers from the upgrades picked between formations. Every run starts from `baseMods()`,
 * the basic ship; nothing here outlives the run.
 */
export type Mods = {
	/** Ship speed and fire rate multipliers. */
	speed: number;
	fireRate: number;
	/** Extra player shots allowed on screen. */
	shotCap: number;
	/** Each lane fires a parallel pair. */
	twin: boolean;
	/** Enemies a shot passes through after its first. */
	pierce: number;
	/** Shield charges restored after every cleared wave. */
	shields: number;
	/** Extra invulnerable seconds after any hit. */
	guard: number;
	/** Radius at which falling pickups drift to the ship. */
	magnet: number;
	/** Extra seconds on every timed pickup. */
	linger: number;
	/** Added chance that a carrier drops its pickup. */
	luck: number;
	boltSpeed: number;
	caliber: number;
	pursuit: number;
	armorCut: number;
	pointDefense: boolean;
	slim: number;
	reboot: number;
	scoop: number;
	dropSlow: number;
	vent: boolean;
	climb: number;
	skim: number;
	breakaway: number;
	boost: boolean;
	dashLength: number;
	phase: boolean;
	breach: boolean;
	quarry: boolean;
	revenant: boolean;
	scrapguard: boolean;
	retrojets: number;
	grounding: boolean;
	/** Hammer cycle level: each one fires the heavy volley one volley sooner. */
	hammer: number;
	/** Ram plate charges restored each wave. */
	ram: number;
	bounty: boolean;
	graze: boolean;
};

export const baseMods = (): Mods => ({
	speed: 1, fireRate: 1, shotCap: 0, twin: false, pierce: 0, shields: 0, guard: 0, magnet: 0, linger: 0, luck: 0,
	boltSpeed: 1, caliber: 0, pursuit: 0, armorCut: 0, pointDefense: false, slim: 0, reboot: 0,
	scoop: 0, dropSlow: 0, vent: false, climb: 0, skim: 0, breakaway: 0, boost: false, dashLength: 0, phase: false,
	breach: false, quarry: false, revenant: false, scrapguard: false, retrojets: 0, grounding: false,
	hammer: 0, ram: 0, bounty: false, graze: false
});

/** Seconds a timed pickup lasts before upgrades. */
export const POWER_TIME = 40;
const POWER_CAP = 3;
const DROP_CHANCE = 0.10;
const MAX_DROP_CHANCE = 0.15;
const BOSS_VOLLEY_DAMAGE = 1.5;
/** Hammer cycle at level one: every this many volleys hits ordinary enemies at double damage. */
const HAMMER_EVERY = 4;
/** Near miss: an enemy bullet that comes this close to a hull and leaves without hitting scores once. */
const GRAZE_R = 14;
const GRAZE_POINTS = 20;
export const DASH_TIME = 0.16;
export const FRONT_LINE = (ZONE_TOP + ZONE_BOTTOM) / 2;

export type Game = {
	seed: number;
	time: number;
	score: number;
	lives: number;
	reached: Reached;
	ship: Ship;
	frame: ShipFrame;
	enemies: Enemy[];
	bullets: Bullet[];
	particles: Particle[];
	powers: Record<Power, { level: number; remaining: number }>;
	drops: (Vec & { power: Power })[];
	/** `period` is the cooldown the last dash started, so its recharge can be shown as a fraction. */
	dash: { direction: Vec; remaining: number; cooldown: number; period: number };
	mods: Mods;
	/** Shield charges left this wave. */
	shield: number;
	intercept: boolean;
	refits: { lastLightVolleys: number; scrapKills: number; scrapShield: boolean; grounded: boolean; hammerVolleys: number; ram: number };
	atmosphere: Atmosphere;
	encounters: EncounterPlan;
	stage: Stage;
	shake: number;
	nextId: number;
	/** Sector hazards: asteroids and comets. See hazards.ts. */
	hazards: Hazards;
	/** Drained by the overlay after each frame. */
	events: GameEvent[];
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const dist2 = (a: Vec, b: Vec) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const easeOut = (u: number) => 1 - (1 - u) ** 3;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

/** mulberry32 over the game's own seed. */
const rand = (g: Game) => {
	g.seed = (g.seed + 0x6d2b79f5) | 0;
	let t = g.seed;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const bez = (p: Path, u: number, out: Vec) => {
	const v = 1 - u;
	const k0 = v * v * v;
	const k1 = 3 * v * v * u;
	const k2 = 3 * v * u * u;
	const k3 = u * u * u;
	out.x = k0 * p.a.x + k1 * p.b.x + k2 * p.c.x + k3 * p.d.x;
	out.y = k0 * p.a.y + k1 * p.b.y + k2 * p.c.y + k3 * p.d.y;
};

/** Squared distance from p to segment ab. */
const segDist2 = (p: Vec, a: Vec, b: Vec) => {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len = dx * dx + dy * dy;
	const u = len === 0 ? 0 : clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1);
	return (p.x - a.x - dx * u) ** 2 + (p.y - a.y - dy * u) ** 2;
};

export function createGame(seed = 1, mods: Mods = baseMods(), id: ShipId = 'basic'): Game {
	return {
		seed,
		time: 0,
		score: 0,
		lives: LIVES,
		reached: 1,
		ship: { kind: 'alive', x: W / 2, y: ZONE_BOTTOM - 6, invuln: 0, cooldown: 0 },
		frame: shipFrame(id),
		enemies: [],
		bullets: [],
		particles: [],
		powers: { rapid: { level: 0, remaining: 0 }, spread: { level: 0, remaining: 0 }, dash: { level: 0, remaining: 0 } },
		drops: [],
		dash: { direction: { x: 0, y: 0 }, remaining: 0, cooldown: 0, period: 1 },
		mods,
		shield: mods.shields,
		intercept: mods.pointDefense,
		refits: { lastLightVolleys: 0, scrapKills: 0, scrapShield: false, grounded: mods.grounding, hammerVolleys: 0, ram: mods.ram },
		atmosphere: createAtmosphere(),
		encounters: planEncounters(seed, ROUNDS, (round) => newcomers(round).length > 0 || sectorBegins(round) !== null),
		stage: { kind: 'banner', next: ROUNDS[0], t: 0 },
		shake: 0,
		nextId: 1,
		hazards: createHazards(seed),
		events: [{ kind: 'banner', next: ROUNDS[0] }]
	};
}

/** Kinds that fly for the first time in this round and have something to teach. */
export function newcomers(round: Round): EnemyKind[] {
	if (round.formation === 2 && isPlanetWave(round.wave)) return [];
	const seen = new Set<EnemyKind>();
	for (const r of ROUNDS) {
		const rows = formationSpec(r).rows;
		if (r.wave === round.wave && r.formation === round.formation) {
			return [...new Set(rows)].filter((kind) => !seen.has(kind) && LORE[kind]);
		}
		if (r.formation !== 2 || !isPlanetWave(r.wave)) for (const kind of rows) seen.add(kind);
	}
	return [];
}

/** The route only assigns worlds to the three planetary wave slots. */
export function planetAt(g: Pick<Game, 'encounters'>, wave: number): PlanetId | null {
	return isPlanetWave(wave) ? g.encounters.worlds[wave] : null;
}

export function activePlanet(g: Game): PlanetId | null {
	const st = g.stage;
	if (st.kind === 'banner') return typeof st.next === 'string' ? (isPlanetId(st.next) ? st.next : null) : planetAt(g, st.next.wave);
	if (st.kind === 'wave') return planetAt(g, st.wave);
	const id = st.boss?.id;
	return isPlanetId(id) ? id : st.kind === 'ended' && typeof g.reached === 'number' ? planetAt(g, g.reached) : null;
}

/** Seconds the banner before `next` holds. A guardian with something to teach holds as long as a newcomer. */
export function bannerLength(next: Next): number {
	if (typeof next === 'string') return next === 'unwritten' ? BANNER : INTRO;
	if (newcomers(next).length || (next.formation === 1 && isPlanetWave(next.wave))) return INTRO;
	return next.formation === 2 ? REGROUP : BANNER;
}

/** A moth's sideways offset from where its motion puts it. */
export function dodgeShift(dodge: Dodge): number {
	if (dodge.kind !== 'evading') return 0;
	const { t, dir } = dodge;
	if (t < DODGE_OUT) return easeOut(t / DODGE_OUT) * DODGE_SHIFT * dir;
	if (t < DODGE_OUT + DODGE_HOLD) return DODGE_SHIFT * dir;
	return (1 - easeInOut(Math.min(1, (t - DODGE_OUT - DODGE_HOLD) / DODGE_BACK))) * DODGE_SHIFT * dir;
}

/** World position of a formation slot. The grid sways and breathes. */
export function slotPos(g: Game, slot: Vec, out: Vec): void {
	const breathe = 1 + Math.sin(g.time * 1.4) * 0.03;
	const opposing = g.stage.kind === 'wave' && roundModifier(g.encounters, g.stage) === 'drift';
	const sway = opposing ? Math.sin(g.time * 0.9) * (slot.y % 2 ? -16 : 16) : Math.sin(g.time * 0.5) * 8;
	out.x = W / 2 + sway + slot.x * PITCH_X * breathe;
	out.y = 42 + slot.y * PITCH_Y * breathe;
}

/** 0 at rest, 1 when a lash is fully extended. */
export function lashReach(lash: Lash): number {
	if (lash.kind === 'strike') return Math.min(1, lash.t / 0.18);
	if (lash.kind === 'retract') return Math.max(0, 1 - lash.t / LASH_RETRACT);
	return 0;
}

/** Segment i of tentacle k. Shared by collision and drawing so they never disagree. */
export function tentacleSegment(boss: Unwritten, k: number, i: number, out: Vec): void {
	const tc = boss.tentacles[k];
	const f = i / (SEGMENTS - 1);
	const speed = boss.phase === 2 ? 2.6 : 1.7;
	const rootX = boss.x + tc.root;
	const rootY = boss.y + 14;
	let x = boss.x + tc.root * (1 + f * 0.7) + Math.sin(boss.clock * speed + tc.phase + i * 0.5) * f * 9;
	let y = rootY + i * 4.4;
	const reach = lashReach(tc.lash);
	if (reach > 0 && tc.lash.kind !== 'idle') {
		const lx = rootX + (tc.lash.targetX - rootX) * f;
		const ly = rootY + (H - 8 - rootY) * f;
		x += (lx - x) * reach;
		y += (ly - y) * reach;
	}
	out.x = x;
	out.y = y;
}

/** Collecting a pickup: a fresh one starts its timer, a held one gains a level. */
export function gainPower(g: Game, power: Power) {
	const effect = g.powers[power];
	if (effect.remaining <= 0) {
		effect.level = 1;
		effect.remaining = POWER_TIME + g.mods.linger;
	} else {
		effect.level = Math.min(POWER_CAP, effect.level + 1);
	}
	g.events.push({ kind: 'power', power, level: effect.level, seconds: effect.remaining });
}

export function step(g: Game, input: Input, dt: number): void {
	g.time += dt;
	if (g.stage.kind !== 'ended') {
		for (const power of POWERS) {
			const effect = g.powers[power];
			if (effect.remaining <= 0) continue;
			effect.remaining = Math.max(0, effect.remaining - dt);
			if (effect.remaining > 0) continue;
			effect.level = 0;
			g.events.push({ kind: 'faded', power });
		}
		g.dash.cooldown = Math.max(0, g.dash.cooldown - dt);
		for (const drop of g.drops) {
			drop.y += 38 * (1 - g.mods.dropSlow) * dt;
			if (g.ship.kind !== 'alive') continue;
			const near = dist2(drop, g.ship);
			if (g.mods.magnet > 0 && near < g.mods.magnet ** 2 && near > 0) {
				const d = Math.sqrt(near);
				const pull = Math.min(d, 120 * dt);
				drop.x += ((g.ship.x - drop.x) / d) * pull;
				drop.y += ((g.ship.y - drop.y) / d) * pull;
			}
			if (hullDistance(g.ship, drop, splitOffset(g.frame)) < (14 + g.mods.scoop) ** 2) {
				gainPower(g, drop.power);
				if (g.mods.vent) {
					for (const bullet of g.bullets) {
						if (bullet.from === 'enemy' && dist2(bullet, g.ship) < 38 ** 2) bullet.spent = true;
					}
					burst(g, g.ship.x, g.ship.y, 'teal', 12, 75, ['·', '+']);
				}
				drop.y = H + 20;
			}
		}
		g.drops = g.drops.filter((drop) => drop.y < H + 12);
	}
	g.shake = Math.max(0, g.shake - dt * 2.5);
	const st = g.stage;
	switch (st.kind) {
		case 'banner':
			st.t += dt;
			if (st.t >= bannerLength(st.next)) begin(g, st.next);
			break;
		case 'wave':
			waveStep(g, st, dt);
			break;
		case 'boss':
			bossStep(g, st.boss, dt);
			break;
		case 'ended':
			st.t += dt;
			if (st.boss) st.boss.clock += dt;
			break;
	}
	hazardsStep(g, dt);
	if (g.stage.kind !== 'ended') shipStep(g, input, dt);
	enemiesStep(g, dt);
	for (const b of g.bullets) {
		b.x += b.vx * dt;
		b.y += b.vy * dt;
	}
	collide(g);
	g.dash.remaining = Math.max(0, g.dash.remaining - dt);
	if (g.frame.id === 'dodger') g.frame.evade = Math.max(0, g.frame.evade - dt);
	g.bullets = g.bullets.filter((b) => !b.spent && b.y > -12 && b.y < H + 12 && b.x > -12 && b.x < W + 12);
	g.enemies = g.enemies.filter((e) => e.hp > 0);
	for (const p of g.particles) {
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.vx *= 0.97;
		p.vy *= 0.97;
		p.life -= dt;
	}
	g.particles = g.particles.filter((p) => p.life > 0);
}

export type DashReadiness =
	| { kind: 'unavailable' }
	| { kind: 'ready' }
	| { kind: 'dashing'; side: -1 | 0 | 1 }
	| { kind: 'cooling'; charge: number };

/** Whether a dash input this step would fire, read from the same state `shipStep` checks. */
export function dashReadiness(g: Game): DashReadiness {
	if (!g.mods.boost && !g.powers.dash.level) return { kind: 'unavailable' };
	if (g.dash.remaining > 0) return { kind: 'dashing', side: Math.sign(g.dash.direction.x) as -1 | 0 | 1 };
	const evading = g.frame.id === 'dodger' && g.frame.evade > 0;
	if (g.dash.cooldown > 0 || evading || g.ship.kind !== 'alive' || g.stage.kind === 'ended') {
		return { kind: 'cooling', charge: clamp(1 - g.dash.cooldown / g.dash.period, 0, 1) };
	}
	return { kind: 'ready' };
}

function announce(g: Game, next: Next) {
	if (typeof next !== 'string') {
		const modifier = roundModifier(g.encounters, next);
		if (planetAt(g, next.wave) || modifier === 'clear' || modifier === 'debris' || modifier === 'comet') clearHazards(g.hazards);
	}
	g.atmosphere = createAtmosphere();
	g.refits.scrapKills = 0;
	g.refits.scrapShield = false;
	g.stage = { kind: 'banner', next, t: 0 };
	g.events.push({ kind: 'banner', next });
}

function announceAfter(g: Game, reached: Exclude<Reached, 'unwritten'>) {
	const next = RUN[checkpoint(reached)];
	announce(g, typeof next === 'number' ? { wave: next, formation: 1 } : next);
}

function spawn(g: Game, kind: EnemyKind, slot: Vec, at: Vec, motion: EnemyMotion, wave: WaveNumber): Enemy {
	const core: EnemyCore = {
		id: g.nextId++,
		hp: HP[kind] + Math.floor(wave / 3),
		slot,
		x: at.x,
		y: at.y,
		flash: 0,
		power: rand(g) < 0.3 ? POWERS[Math.floor(rand(g) * POWERS.length)] : undefined,
		motion
	};
	switch (kind) {
		case 'moth':
			return { ...core, kind, dodge: { kind: 'ready' } };
		case 'prism':
			// Staggered so a row of prisms never shuts in unison.
			return { ...core, kind, ward: { kind: 'open', t: 1.2 + rand(g) * 2 } };
		default:
			return { ...core, kind };
	}
}

function begin(g: Game, next: Next) {
	if (typeof next === 'string') {
		clearHazards(g.hazards);
		if (!isPlanetId(next)) g.reached = next;
		g.stage = { kind: 'boss', boss: createBoss(next) };
		return;
	}
	g.reached = next.wave;
	if (next.formation === 1 && isPlanetWave(next.wave)) g.refits.grounded = g.mods.grounding;
	g.stage = { kind: 'wave', wave: next.wave, formation: next.formation, diveIn: next.formation === 1 ? 3 : 2.2 };
	const spec = formationSpec(next);
	spec.rows.forEach((kind, r) => {
		// The second formation enters mirrored, so the regroup reads as a new flight.
		const side = (r + next.formation) % 2 === 1 ? -1 : 1;
		for (let c = 0; c < spec.cols; c++) {
			const slot = { x: c - (spec.cols - 1) / 2, y: r };
			const order = side < 0 ? spec.cols - 1 - c : c;
			const a = { x: W / 2 + side * (W / 2 + 24), y: 150 + r * 8 };
			const path = {
				a,
				b: { x: W / 2 - side * 10, y: 220 },
				c: { x: W / 2 + slot.x * PITCH_X - side * 40, y: 150 },
				d: { x: 0, y: 0 },
				dur: 1.9 / spec.speed
			};
			g.enemies.push(spawn(g, kind, slot, a, { kind: 'entering', t: -(r * 0.7 + order * 0.11), path }, next.wave));
		}
	});
}

function completeWave(g: Game, wave: WaveNumber) {
	const bonus = 250 * wave;
	g.events.push({ kind: 'formationCleared', round: { wave, formation: 2 } });
	g.score += bonus;
	g.shield = g.mods.shields;
	g.intercept = g.mods.pointDefense;
	g.refits.ram = g.mods.ram;
	g.events.push({ kind: 'cleared', wave, bonus });
	announceAfter(g, wave);
}

function waveStep(g: Game, st: Extract<Stage, { kind: 'wave' }>, dt: number) {
	if (g.enemies.length === 0) {
		if (st.formation === 1) {
			g.events.push({ kind: 'formationCleared', round: { wave: st.wave, formation: 1 } });
			const planet = planetAt(g, st.wave);
			announce(g, planet ?? { wave: st.wave, formation: 2 });
		} else completeWave(g, st.wave);
		return;
	}
	if (g.ship.kind !== 'alive') return;
	st.diveIn -= dt;
	if (st.diveIn > 0) return;
	const spec = formationSpec(st);
	const modifier = roundModifier(g.encounters, st);
	const relay = modifier === 'relay';
	// Stragglers dive harder so a formation never stalls.
	const urgency = g.enemies.length <= 4 ? 0.5 : 1;
	st.diveIn = spec.diveEvery * urgency * (relay ? 0.72 : 1) * (0.75 + rand(g) * 0.5);
	const busy = g.enemies.filter((e) => e.motion.kind === 'diving' || e.motion.kind === 'poised').length;
	const ready = g.enemies.filter((e) => e.motion.kind === 'formation' && !(e.kind === 'moth' && e.dodge.kind === 'evading'));
	let n = Math.min((relay ? 1 : spec.divers) - busy, ready.length);
	const aim = modifier === 'lock' && n > 0 ? { x: g.ship.x, y: g.ship.y } : undefined;
	if (aim) g.events.push({ kind: 'lockedAim' });
	while (n-- > 0) {
		const [e] = ready.splice(Math.floor(rand(g) * ready.length), 1);
		e.motion = { kind: 'poised', t: 0, shots: spec.shots, speed: spec.speed, targetX: g.ship.x, aim };
	}
}

function dive(g: Game, e: Enemy, shots: number, speed: number, targetX = g.ship.x, aim?: Vec) {
	if (e.power === 'dash') speed *= 1.4;
	// A comet trades a shot for speed; its bullets fly at the formation's pace.
	if (e.kind === 'comet') shots = Math.max(0, shots - 1);
	if (e.power === 'rapid') shots += 2;
	const pace = Math.min(MAX_DIVE, speed * (e.kind === 'comet' ? COMET_PACE : 1));
	const side = e.x < W / 2 ? -1 : 1;
	e.motion = {
		kind: 'diving',
		t: 0,
		shots,
		speed,
		aim,
		nextShot: 0.3 + rand(g) * 0.15,
		path: {
			a: { x: e.x, y: e.y },
			b: { x: e.x + side * 38, y: e.y - 34 },
			c: { x: targetX - side * 60, y: H * 0.66 },
			d: { x: clamp(targetX + side * (20 + rand(g) * 30), 10, W - 10), y: H + 24 },
			dur: (2.5 + rand(g) * 0.4) / pace
		}
	};
}

function enemyShot(g: Game, x: number, y: number, speed: number, aim?: Vec) {
	const dx = (aim?.x ?? g.ship.x + (rand(g) - 0.5) * 24) - x;
	const dy = Math.max(40, aim ? aim.y - (y + 8) : g.ship.y - y);
	const len = Math.hypot(dx, dy);
	const v = 100 * speed;
	g.bullets.push({ x, y: y + 8, vx: (dx / len) * v, vy: (dy / len) * v, from: 'enemy', spent: false });
}

const scratch: Vec = { x: 0, y: 0 };

function enemiesStep(g: Game, dt: number) {
	for (const e of g.enemies) {
		e.flash = Math.max(0, e.flash - dt);
		move(g, e, dt);
		if (e.kind === 'prism' && e.motion.kind !== 'entering') e.ward = wardStep(e.ward, dt);
		if (e.kind === 'moth') {
			e.dodge = dodgeStep(g, e, dt);
			if (e.motion.kind === 'formation' || e.motion.kind === 'diving') e.x += dodgeShift(e.dodge);
		}
	}
}

/** Open, then a readable warning, then shut for exactly WARD_SHUT. Never shut longer. */
function wardStep(ward: Ward, dt: number): Ward {
	const t = ward.t - dt;
	if (t > 0) return { kind: ward.kind, t };
	switch (ward.kind) {
		case 'open':
			return { kind: 'warning', t: WARD_WARN + t };
		case 'warning':
			return { kind: 'shut', t: WARD_SHUT + t };
		case 'shut':
			return { kind: 'open', t: WARD_OPEN + t };
	}
}

/** A moth sidesteps the first player shot that would hit it, then rests. Never in the ship's lane. */
function dodgeStep(g: Game, e: Extract<Enemy, { kind: 'moth' }>, dt: number): Dodge {
	const d = e.dodge;
	if (d.kind === 'evading') {
		const t = d.t + dt;
		return t >= DODGE_OUT + DODGE_HOLD + DODGE_BACK ? { kind: 'resting', t: DODGE_REST } : { kind: 'evading', t, dir: d.dir };
	}
	if (d.kind === 'resting') return d.t - dt > 0 ? { kind: 'resting', t: d.t - dt } : { kind: 'ready' };
	if (e.motion.kind !== 'formation' || e.y > ZONE_TOP - 30) return d;
	for (const b of g.bullets) {
		if (b.from !== 'player' || b.spent || b.vy >= 0) continue;
		const dy = b.y - e.y;
		if (dy <= 0 || dy > DODGE_SIGHT) continue;
		const arrival = b.x + (b.vx * dy) / -b.vy;
		const off = arrival - e.x;
		if (Math.abs(off) >= ENEMY_R.moth + 3) continue;
		let dir: -1 | 1 = Math.abs(off) > 1 ? (off > 0 ? -1 : 1) : e.x < W / 2 ? 1 : -1;
		if (e.x + dir * DODGE_SHIFT < 12 || e.x + dir * DODGE_SHIFT > W - 12) dir = dir === 1 ? -1 : 1;
		return { kind: 'evading', t: 0, dir };
	}
	return d;
}

/** Advances an enemy along its motion. */
function move(g: Game, e: Enemy, dt: number) {
	const m = e.motion;
	switch (m.kind) {
		case 'entering': {
			m.t += dt;
			if (m.t < 0) break;
			if (e.slot) slotPos(g, e.slot, m.path.d);
			const u = Math.min(1, m.t / m.path.dur);
			bez(m.path, easeInOut(u), e);
			if (u >= 1) e.motion = { kind: 'formation' };
			break;
		}
		case 'formation':
			if (e.slot) slotPos(g, e.slot, e);
			break;
		case 'poised':
			if (e.slot) slotPos(g, e.slot, e);
			m.t += dt;
			if (m.t >= (e.kind === 'comet' ? POISE : DIVE_TELL) && g.ship.kind === 'alive') dive(g, e, m.shots, m.speed, m.targetX, m.aim);
			break;
		case 'diving': {
			m.t += dt;
			const u = m.t / m.path.dur;
			bez(m.path, Math.min(1, u), e);
			if (m.shots > 0 && u >= m.nextShot && e.y < ZONE_TOP - 28 && g.stage.kind !== 'ended') {
				m.shots--;
				m.nextShot += e.power === 'rapid' ? 0.10 : 0.18;
				enemyShot(g, e.x, e.y, m.speed, m.aim);
				if (e.power === 'spread') enemyShot(g, e.x + 7, e.y, m.speed, m.aim ? { x: m.aim.x + 12, y: m.aim.y } : undefined);
			}
			if (u < 1) break;
			if (!e.slot) {
				e.hp = 0;
				break;
			}
			if (e.kind === 'moth' && e.dodge.kind === 'evading') e.dodge = { kind: 'resting', t: DODGE_REST };
			slotPos(g, e.slot, scratch);
			e.x = scratch.x;
			e.y = -16;
			e.motion = { kind: 'returning' };
			break;
		}
		case 'returning': {
			if (!e.slot) {
				e.hp = 0;
				break;
			}
			slotPos(g, e.slot, scratch);
			const dx = scratch.x - e.x;
			const dy = scratch.y - e.y;
			const d = Math.hypot(dx, dy);
			const v = 95 * dt;
			if (d <= v + 0.5) {
				e.motion = { kind: 'formation' };
				e.x = scratch.x;
				e.y = scratch.y;
			} else {
				e.x += (dx / d) * v;
				e.y += (dy / d) * v;
			}
			break;
		}
	}
}

function shipStep(g: Game, input: Input, dt: number) {
	const s = g.ship;
	const frame = g.frame;
	if (frame.id === 'dodger' || frame.id === 'twin') frame.cooldown = Math.max(0, frame.cooldown - dt);
	if (s.kind === 'down') {
		s.t += dt;
		if (s.t >= RESPAWN - g.mods.reboot) {
			g.ship = { kind: 'alive', x: W / 2, y: ZONE_BOTTOM - 6, invuln: INVULN + g.mods.guard, cooldown: 0.3 };
			if (g.refits.lastLightVolleys > 0) g.events.push({ kind: 'lastLight' });
			for (const b of g.bullets) if (b.from === 'enemy') b.spent = true;
		}
		return;
	}
	let ix = clamp(input.x, -1, 1);
	let iy = clamp(input.y, -1, 1);
	const m = Math.hypot(ix, iy);
	if (m > 1) {
		ix /= m;
		iy /= m;
	}
	if (input.special) {
		if (frame.id === 'twin' && frame.cooldown === 0) {
			frame.split = !frame.split;
			if (!frame.split) frame.cooldown = FUSE_COOLDOWN;
			g.events.push({ kind: 'split', active: frame.split });
		} else if (frame.id === 'dodger' && frame.cooldown === 0 && g.dash.remaining === 0) {
			frame.evade = EVADE_TIME;
			frame.cooldown = EVADE_COOLDOWN;
			g.events.push({ kind: 'evade' });
		}
	}
	const evading = frame.id === 'dodger' && frame.evade > 0;
	if (input.dash && !evading && (g.mods.boost || g.powers.dash.level > 0) && g.dash.cooldown === 0) {
		const length = Math.hypot(input.dash.x, input.dash.y);
		if (length > 0) {
			g.dash.direction = { x: input.dash.x / length, y: input.dash.y / length };
			g.dash.remaining = DASH_TIME + g.mods.dashLength;
			g.dash.cooldown = g.powers.dash.level ? 1.2 - g.powers.dash.level * 0.2 : 1.6;
			g.dash.period = g.dash.cooldown;
		}
	}
	const dashing = g.dash.remaining > 0;
	const hull = SHIPS[frame.id];
	const split = splitOffset(frame);
	const flight = (s.y < FRONT_LINE ? g.mods.skim : 0) + (s.invuln > 0 ? g.mods.breakaway : 0);
	const cruise = SHIP_SPEED * hull.speed * (g.mods.speed + flight);
	const speed = dashing ? cruise * (2 + g.powers.dash.level * 0.35) : evading ? cruise * 1.7 : cruise;
	s.x = clamp(s.x + (dashing ? g.dash.direction.x : ix) * speed * dt, SHIP_EDGE + split, W - SHIP_EDGE - split);
	const retreat = iy > 0 ? 1 + g.mods.retrojets : 1;
	const vertical = dashing ? g.dash.direction.y : iy * (1 + g.mods.climb) * retreat;
	s.y = clamp(s.y + vertical * speed * dt, ZONE_TOP, ZONE_BOTTOM);
	driftInAtmosphere(g.atmosphere, s, split, dt);
	s.invuln = Math.max(0, s.invuln - dt);
	s.cooldown = Math.max(0, s.cooldown - dt);
	if (!input.fire || s.cooldown > 0) return;
	let mine = 0;
	for (const b of g.bullets) if (b.from === 'player') mine++;
	const spread = g.powers.spread.level;
	const { twin, pierce, shotCap, fireRate } = g.mods;
	if (mine >= (MAX_SHOTS + shotCap) * (1 + spread * 2) * (1 + g.powers.rapid.level) * (twin ? 2 : 1) * (split ? 2 : 1)) return;
	const lastLight = g.stage.kind === 'wave' && g.refits.lastLightVolleys > 0;
	const heavy = g.mods.hammer > 0 && ++g.refits.hammerVolleys % (HAMMER_EVERY + 1 - g.mods.hammer) === 0;
	const formationDamage = Math.max(lastLight ? hull.damage + 0.5 : 0, heavy ? hull.damage * 2 : 0) || undefined;
	if (lastLight) g.refits.lastLightVolleys--;
	const volley = spread || twin || split ? { bossDamageLeft: BOSS_VOLLEY_DAMAGE } : undefined;
	for (const center of split ? [-split, split] : [0]) {
		for (let i = -spread; i <= spread; i++) {
			for (const off of twin ? [-3.5, 3.5] : [0]) {
				g.bullets.push({ x: s.x + center + off, y: s.y - 14, vx: i * 38, vy: -SHOT_SPEED * g.mods.boltSpeed, from: 'player', spent: false, pierce, volley, caliber: g.mods.caliber, damage: hull.damage, formationDamage });
			}
		}
	}
	s.cooldown = SHOT_COOLDOWN / ((1 + g.powers.rapid.level * 0.35) * fireRate * hull.rate * (split ? 0.72 : 1));
	g.events.push({ kind: 'shot' });
}

function burst(g: Game, x: number, y: number, tone: Tone, n: number, speed = 70, glyphs = SPARKS) {
	for (let i = 0; i < n; i++) {
		const a = rand(g) * Math.PI * 2;
		const v = 18 + rand(g) * speed;
		const life = 0.45 + rand(g) * 0.55;
		g.particles.push({
			x,
			y,
			vx: Math.cos(a) * v,
			vy: Math.sin(a) * v,
			life,
			max: life,
			glyph: glyphs[Math.floor(rand(g) * glyphs.length)],
			tone
		});
	}
	if (g.particles.length > MAX_PARTICLES) g.particles.splice(0, g.particles.length - MAX_PARTICLES);
}

function end(g: Game, outcome: Outcome) {
	const boss = g.stage.kind === 'boss' ? g.stage.boss : null;
	g.stage = { kind: 'ended', outcome, t: 0, boss };
	g.events.push({ kind: 'ended', outcome });
}

function shipDown(g: Game) {
	const s = g.ship;
	burst(g, s.x, s.y, 'cream', 22, 80);
	burst(g, s.x, s.y, 'coral', 14, 50);
	g.lives--;
	if (g.mods.revenant) g.refits.lastLightVolleys = 3;
	g.dash.remaining = 0;
	if (g.frame.id === 'twin' && g.frame.split) {
		g.frame.split = false;
		g.events.push({ kind: 'split', active: false });
	}
	if (g.frame.id === 'dodger') g.frame.evade = 0;
	g.shake = 1;
	g.ship = { kind: 'down', x: s.x, y: s.y, t: 0 };
	g.events.push({ kind: 'down', lives: g.lives });
	if (g.lives <= 0) end(g, 'defeat');
}

/** A hit on the ship: a shield charge takes it if one is left, otherwise the ship goes down. */
function struck(g: Game) {
	const s = g.ship;
	if (s.kind !== 'alive') return;
	if (g.refits.scrapShield) {
		g.refits.scrapShield = false;
		s.invuln = 0.8 + g.mods.guard;
		burst(g, s.x, s.y, 'amber', 12, 50, ['#', '·']);
		g.events.push({ kind: 'scrapSpent' });
		return;
	}
	if (g.shield <= 0) return shipDown(g);
	g.shield--;
	s.invuln = 1.2 + g.mods.guard;
	g.shake = 0.5;
	burst(g, s.x, s.y, 'blue', 12, 50, ['◇', '+', '·']);
	g.events.push({ kind: 'shielded', left: g.shield });
}

export function enemyArmor(e: Enemy, reached: Reached): number {
	if (e.kind !== 'wisp' && e.kind !== 'warden') return 0;
	if (e.motion.kind === 'diving' || e.motion.kind === 'returning') return 0;
	const tier = typeof reached === 'number' ? Math.floor((reached - 1) / 3) : 0;
	return ARMOR[e.kind] + 0.06 * tier;
}

function damage(g: Game, e: Enemy, amount: number) {
	e.hp -= amount;
	e.flash = 0.12;
	if (e.hp > 1e-8) {
		g.events.push({ kind: 'hit' });
		return;
	}
	e.hp = 0;
	if (g.mods.scrapguard && g.stage.kind === 'wave' && ++g.refits.scrapKills === 10) {
		g.refits.scrapShield = true;
		g.events.push({ kind: 'scrapReady' });
	}
	const diving = e.motion.kind === 'diving';
	const points = POINTS[e.kind] * (diving ? 2 : 1);
	if (e.power && (rand(g) < clamp(DROP_CHANCE + g.mods.luck, DROP_CHANCE, MAX_DROP_CHANCE) || (g.mods.bounty && diving))) {
		g.drops.push({ x: e.x, y: e.y, power: e.power });
	}
	g.score += points;
	burst(g, e.x, e.y, ENEMY_TONE[e.kind], 14);
	g.events.push({ kind: 'kill', points });
}

/** Hazards spawn during formations or active boss phases, while the ship is alive. */
function hazardsStep(g: Game, dt: number) {
	const h = g.hazards;
	const st = g.stage;
	if (st.kind === 'wave') enterWave(h, st.wave);
	const world = activePlanet(g);
	if (st.kind === 'wave' && world && stepAtmosphere(g.atmosphere, world, g.ship.kind === 'alive' ? g.ship : null, dt)) {
		g.events.push({ kind: 'anomaly', planet: world });
	}
	if (world) return;
	const modifier = st.kind === 'wave' ? roundModifier(g.encounters, st) : undefined;
	const plan =
		st.kind === 'wave' ? hazardPlan(st.wave, false, modifier) : st.kind === 'boss' && st.boss.mood.kind === 'fighting' ? hazardPlan(h.wave, true) : null;
	const nextId = h.nextId;
	stepHazards(h, plan, g.ship.kind === 'alive' ? g.ship : null, dt);
	if (modifier === 'comet' && h.nextId !== nextId) g.events.push({ kind: 'cometMarked' });
}

const ROCK_SPARKS = ['·', '.', ',', '°', '*'];

function hitRock(g: Game, b: Bullet) {
	const rock = rockAt(g.hazards, b, 2);
	if (!rock) return;
	b.spent = true;
	let points = chipRock(g.hazards, rock);
	if (points === 0 && g.mods.quarry) points = chipRock(g.hazards, rock);
	if (points === 0) {
		burst(g, b.x, b.y, 'cream', 3, 30, ROCK_SPARKS);
		g.events.push({ kind: 'hit' });
		return;
	}
	g.score += points;
	burst(g, rock.x, rock.y, 'amber', Math.round(ROCK_R[rock.size]), 55, ROCK_SPARKS);
	g.events.push({ kind: 'kill', points });
}

/** Rocks are cover: enemy shots that meet one stop there. */
function absorbShots(g: Game) {
	if (g.hazards.rocks.length === 0) return;
	for (const b of g.bullets) {
		if (b.from === 'enemy' && !b.spent && rockAt(g.hazards, b, 1)) b.spent = true;
	}
}

function ramRocks(g: Game, center: Vec) {
	let rock = rockAt(g.hazards, center, SHIP_R);
	while (rock) {
		smashRock(rock);
		burst(g, rock.x, rock.y, 'teal', 8, 65, ROCK_SPARKS);
		rock = rockAt(g.hazards, center, SHIP_R);
	}
}

/** A rock or a burning wake hits the ship. The rock breaks on impact. */
function hazardStrike(g: Game, center: Vec): boolean {
	const hit = touchHazard(g.hazards, center, SHIP_R);
	if (!hit) return false;
	if (hit.kind === 'rock') {
		smashRock(hit.rock);
		burst(g, hit.rock.x, hit.rock.y, 'amber', 10, 60, ROCK_SPARKS);
	}
	struck(g);
	return true;
}

const live = (e: Enemy) => e.hp > 0 && !(e.motion.kind === 'entering' && e.motion.t < 0);

export const splitOffset = (frame: ShipFrame) => frame.id === 'twin' && frame.split ? SPLIT_OFFSET : 0;

function hullDistance(ship: Vec, point: Vec, split: number): number {
	const dx = Math.abs(point.x - ship.x) - split;
	return dx ** 2 + (point.y - ship.y) ** 2;
}

function collide(g: Game) {
	const boss = g.stage.kind === 'boss' ? g.stage.boss : null;
	const anomaly = g.atmosphere.anomaly;
	const covers = [
		anomaly?.kind === 'condensate' && anomaly.t >= ANOMALY_WARN ? anomaly.ring : null,
		boss && isPlanetBoss(boss) ? planetCover(boss.move) : null
	];
	for (const cover of covers) {
		if (cover) for (const b of g.bullets) if (withinRing(b, cover)) b.spent = true;
	}
	for (const b of g.bullets) {
		if (b.from !== 'player' || b.spent) continue;
		for (const e of g.enemies) {
			if (!live(e) || b.struck?.includes(e.id) || dist2(b, e) >= (ENEMY_R[e.kind] + 2 + (b.caliber ?? 0)) ** 2) continue;
			const shut = e.kind === 'prism' && e.ward.kind === 'shut';
			if (shut) {
				burst(g, b.x, b.y, 'cream', 4, 40, ['+', '×']);
				g.events.push({ kind: 'blocked' });
			} else {
				const armor = Math.max(0, enemyArmor(e, g.reached) - g.mods.armorCut);
				const pursuit = e.motion.kind === 'diving' || e.motion.kind === 'returning' ? g.mods.pursuit : 0;
				damage(g, e, (b.formationDamage ?? b.damage ?? 1) * (1 - armor + pursuit));
			}
			// A shut prism stops even a piercing shot.
			if (!shut && b.pierce) {
				b.pierce--;
				(b.struck ??= []).push(e.id);
			} else b.spent = true;
			break;
		}
		if (!b.spent) hitRock(g, b);
		if (!b.spent && boss) {
			const attack = isPlanetBoss(boss) && boss.move.kind === 'strike' ? boss.move.attack : null;
			if (attack?.kind === 'pods') {
				const pod = attack.pods.find((p) => p.hp > 0 && withinRing(b, { ...p, radius: POD_R }, 2));
				if (pod) {
					pod.hp -= g.mods.quarry ? 2 : 1;
					b.spent = true;
					burst(g, pod.x, pod.y, 'sage', pod.hp <= 0 ? 8 : 3, 40, ['○', '·']);
					g.events.push({ kind: 'hit' });
				}
			}
			if (!b.spent) hitBoss(g, boss, b);
		}
	}
	absorbShots(g);
	if (g.stage.kind === 'ended') return;

	const s = g.ship;
	if (s.kind !== 'alive') return;
	const split = splitOffset(g.frame);
	const left = split ? { x: s.x - split, y: s.y } : s;
	const right = split ? { x: s.x + split, y: s.y } : null;
	if (g.dash.remaining > 0) {
		ramRocks(g, left);
		if (right) ramRocks(g, right);
	}
	if (s.invuln > 0) return;
	const dodging = g.frame.id === 'dodger' && g.frame.evade > 0;
	if (!dodging && (!g.mods.phase || g.dash.remaining <= 0)) {
		for (const b of g.bullets) {
			if (b.from !== 'enemy' || b.spent) continue;
			const near = hullDistance(s, b, split);
			if (near >= (SHIP_R + 1.5 - g.mods.slim) ** 2) {
				if (!g.mods.graze || b.graze === 'scored') continue;
				if (near < GRAZE_R ** 2) b.graze = 'near';
				else if (b.graze === 'near') {
					b.graze = 'scored';
					g.score += GRAZE_POINTS;
					burst(g, b.x, b.y, 'cream', 3, 30, ['·', '+']);
				}
				continue;
			}
			b.spent = true;
			if (g.intercept) {
				g.intercept = false;
				s.invuln = 0.35;
				burst(g, s.x, s.y, 'teal', 10, 50, ['◇', '·']);
				g.events.push({ kind: 'intercepted' });
			} else struck(g);
			return;
		}
	}
	if (!dodging) {
		for (const e of g.enemies) {
			if (!live(e) || e.motion.kind !== 'diving' || hullDistance(s, e, split) >= (ENEMY_R[e.kind] + SHIP_R - 1 - g.mods.slim) ** 2) continue;
			damage(g, e, e.hp);
			if (g.refits.ram > 0) {
				g.refits.ram--;
				s.invuln = 0.5;
				burst(g, s.x, s.y, 'teal', 10, 55, ['▲', '·']);
				g.events.push({ kind: 'rammed' });
			} else struck(g);
			return;
		}
	}
	if (hazardStrike(g, left) || (right && hazardStrike(g, right))) return;
	if (anomaly?.kind === 'fissure' && anomaly.t >= ANOMALY_WARN
		&& (withinRing(left, anomaly.ring, SHIP_R) || (right && withinRing(right, anomaly.ring, SHIP_R)))) {
		planetStrike(g);
		return;
	}
	if (boss && (bossStrikes(boss, left) || (right && bossStrikes(boss, right)))) {
		if (isPlanetId(boss.id)) planetStrike(g);
		else struck(g);
	}
}

function planetStrike(g: Game) {
	if (g.refits.grounded && g.ship.kind === 'alive') {
		g.refits.grounded = false;
		g.ship.invuln = 1;
		burst(g, g.ship.x, g.ship.y, 'blue', 12, 60, ['×', '◇']);
		g.events.push({ kind: 'planetGuard' });
	} else struck(g);
}

/** True when a guardian's body or attack touches the ship this step. */
function bossStrikes(boss: Boss, s: Vec): boolean {
	if (boss.mood.kind === 'dying') return false;
	switch (boss.id) {
		case 'unwritten': {
			const a: Vec = { x: 0, y: 0 };
			const c: Vec = { x: 0, y: 0 };
			for (let k = 0; k < boss.tentacles.length; k++) {
				if (lashReach(boss.tentacles[k].lash) < 0.5) continue;
				tentacleSegment(boss, k, 0, a);
				for (let i = 1; i < SEGMENTS; i++) {
					tentacleSegment(boss, k, i, c);
					if (segDist2(s, a, c) < (SHIP_R + 3) ** 2) return true;
					a.x = c.x;
					a.y = c.y;
				}
			}
			return false;
		}
		case 'sentinel':
			return boss.move.kind === 'lance' && boss.move.lanes.some((x) => Math.abs(s.x - x) < LANCE_HALF + SHIP_R - 1);
		case 'manta': {
			if (boss.move.kind !== 'sweep') return false;
			const dx = (s.x - boss.x) / (MANTA_RX + SHIP_R - 2);
			const dy = (s.y - boss.y) / SWEEP_HALF;
			return dx * dx + dy * dy < 1;
		}
		default:
			return planetAttackTouches(boss.move, s);
	}
}

/** Signed angle from b to a, wrapped to (-π, π]. */
const turnTo = (a: number, b: number) => {
	const d = (a - b) % (Math.PI * 2);
	return d > Math.PI ? d - Math.PI * 2 : d <= -Math.PI ? d + Math.PI * 2 : d;
};

/** True when `angle` (from the core, 0 right, π/2 down) falls inside one of the ring's two openings. */
export function sentinelOpen(boss: Sentinel, angle: number): boolean {
	return Math.abs(turnTo(angle, boss.spin)) < OPENING || Math.abs(turnTo(angle, boss.spin + Math.PI)) < OPENING;
}

/** Where a guardian rests between moves. */
const HOME_Y: Record<BossId, number> = { sentinel: SENTINEL_Y, manta: MANTA_Y, unwritten: BOSS_Y, glass: 73, cinder: 78, haze: 67 };

function createBoss(id: BossId): Boss {
	const core = { x: W / 2, y: -60, hp: BOSS_HP[id], phase: 1 as const, mood: { kind: 'arriving', t: 0 } as BossMood, clock: 0, drift: 0, flash: 0 };
	switch (id) {
		case 'sentinel':
			return { ...core, id, spin: Math.PI / 2, turn: 1, brace: 0, flipIn: FLIP_EVERY, move: { kind: 'idle', t: 1.2 }, beat: 0 };
		case 'manta':
			return { ...core, id, move: { kind: 'glide', t: 1.4 }, beat: 0 };
		case 'unwritten': {
			const roots = [-15, -9, -3, 3, 9, 15];
			return {
				...core,
				id,
				amp: 60,
				volley: 2,
				stream: 0,
				spawn: 6,
				lash: 2.5,
				tentacles: roots.map((root, i) => ({ root, phase: i * 1.1, lash: { kind: 'idle' } }))
			};
		}
		default:
			return { ...core, id, move: { kind: 'rest', t: 1 }, beat: 0 };
	}
}

/** True when a player bullet is over the guardian's body. */
function bossTouched(boss: Boss, b: Vec): boolean {
	const [rx, ry] = boss.id === 'sentinel' ? [RING_R + 1, RING_R + 1] : boss.id === 'manta' ? [MANTA_RX, MANTA_RY] : isPlanetId(boss.id) ? [33, 18] : [BOSS_RX, BOSS_RY];
	const dx = (b.x - boss.x) / rx;
	const dy = (b.y - boss.y) / ry;
	return dx * dx + dy * dy <= 1;
}

/** Drops every attack in flight, so a phase change or a death never lands a hit the pilot could not see coming. */
function calm(boss: Boss, rest: number) {
	switch (boss.id) {
		case 'unwritten':
			for (const t of boss.tentacles) t.lash = { kind: 'idle' };
			return;
		case 'sentinel':
			boss.move = { kind: 'idle', t: rest };
			return;
		case 'manta': {
			const m = boss.move;
			// A Manta caught low or off stage flies home first; the lane it marked goes with it.
			if (m.kind === 'sweep' || m.kind === 'dive' || m.kind === 'rise') boss.move = { kind: 'rise', t: 0, from: { x: boss.x, y: boss.y } };
			else boss.move = { kind: 'glide', t: rest };
			return;
		}
		default:
			boss.move = { kind: 'rest', t: 0 };
	}
}

export function bossGuard(boss: Boss): number {
	if (boss.mood.kind !== 'fighting') return 0;
	switch (boss.id) {
		case 'sentinel':
			return boss.brace === 0 && boss.move.kind !== 'idle' ? 0.25 : 0;
		case 'manta':
			return boss.move.kind !== 'glide' && boss.move.kind !== 'rise' ? 0.3 : 0;
		case 'unwritten':
			return boss.tentacles.some(({ lash }) => lash.kind === 'telegraph' || lash.kind === 'strike') ? 0.35 : 0;
		default:
			return boss.move.kind === 'rest' ? 0 : 0.65;
	}
}

function hitBoss(g: Game, boss: Boss, b: Bullet) {
	if (!bossTouched(boss, b)) return;
	b.spent = true;
	if (boss.mood.kind !== 'fighting') return;
	if (boss.id === 'sentinel' && !sentinelOpen(boss, Math.atan2(b.y - boss.y, b.x - boss.x))) {
		burst(g, b.x, b.y, 'cream', 4, 40, ['+', '×']);
		g.events.push({ kind: 'blocked' });
		return;
	}
	const guard = bossGuard(boss);
	const hitPower = Math.min(1.25, b.damage ?? 1) * (g.mods.breach && guard === 0 ? 1.25 : 1);
	const damage = Math.min(hitPower, b.volley?.bossDamageLeft ?? hitPower);
	if (damage <= 0) return;
	if (b.volley) b.volley.bossDamageLeft -= damage;
	const scoreUnitsPerHp = BOSS_HIT_SCORES[boss.id] / 10 / BOSS_HP[boss.id];
	const before = Math.ceil(boss.hp * scoreUnitsPerHp);
	boss.hp = Math.max(0, boss.hp - damage * (1 - guard));
	boss.flash = 0.08;
	g.score += 10 * (before - Math.ceil(boss.hp * scoreUnitsPerHp));
	burst(g, b.x, b.y, 'cream', 3, 40);
	g.events.push({ kind: 'hit' });
	if (boss.hp <= 0) {
		boss.mood = { kind: 'dying', t: 0 };
		g.shake = 1;
		g.events.push({ kind: 'bossDown', boss: boss.id });
		for (const e of g.enemies) {
			if (e.hp <= 0) continue;
			burst(g, e.x, e.y, ENEMY_TONE[e.kind], 8);
			e.hp = 0;
		}
		for (const o of g.bullets) if (o.from === 'enemy') o.spent = true;
		for (const rock of clearHazards(g.hazards)) burst(g, rock.x, rock.y, 'amber', 6, 50, ROCK_SPARKS);
		calm(boss, DYING);
	} else if (boss.phase === 1 && boss.hp <= BOSS_HP[boss.id] / 2) {
		boss.mood = { kind: 'shifting', t: 0 };
		g.shake = 1;
		g.events.push({ kind: 'bossPhase', boss: boss.id });
		if (!isPlanetId(boss.id)) {
			const power = g.encounters.guardians[boss.id];
			g.drops.push({ x: W / 2, y: ZONE_TOP - 6, power });
			g.events.push({ kind: 'cache', power });
		}
		for (const o of g.bullets) if (o.from === 'enemy') o.spent = true;
		calm(boss, SHIFT);
	}
}

function lashStep(tc: Tentacle, dt: number) {
	const l = tc.lash;
	switch (l.kind) {
		case 'idle':
			return;
		case 'telegraph':
			l.t += dt;
			if (l.t >= LASH_TELEGRAPH) tc.lash = { kind: 'strike', t: 0, targetX: l.targetX };
			return;
		case 'strike':
			l.t += dt;
			if (l.t >= LASH_STRIKE) tc.lash = { kind: 'retract', t: 0, targetX: l.targetX };
			return;
		case 'retract':
			l.t += dt;
			if (l.t >= LASH_RETRACT) tc.lash = { kind: 'idle' };
			return;
	}
}

function fan(g: Game, from: Vec, n: number, spread: number, speed: number) {
	const aim = Math.atan2(g.ship.y - from.y, g.ship.x - from.x);
	for (let i = 0; i < n; i++) {
		const a = aim + (i - (n - 1) / 2) * spread;
		g.bullets.push({ x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, from: 'enemy', spent: false });
	}
}

/** A minion launched from a guardian. It has no slot, so it vanishes after its one dive. */
function launch(g: Game, kind: 'drone' | 'fry', x: number, y: number, shots: number, speed: number) {
	const e: Enemy = { id: g.nextId++, kind, hp: HP[kind], slot: null, x, y, flash: 0, motion: { kind: 'formation' } };
	dive(g, e, shots, speed);
	g.enemies.push(e);
}

function bossStep(g: Game, boss: Boss, dt: number) {
	boss.clock += dt;
	boss.flash = Math.max(0, boss.flash - dt);
	const m = boss.mood;
	if (m.kind === 'arriving') {
		m.t += dt;
		const u = Math.min(1, m.t / ARRIVE);
		boss.y = -60 + (HOME_Y[boss.id] + 60) * easeOut(u);
		if (boss.id === 'sentinel') boss.spin += SPIN[0] * dt;
		if (u >= 1) boss.mood = { kind: 'fighting' };
		return;
	}
	if (m.kind === 'shifting') {
		m.t += dt;
		if (m.t >= SHIFT) {
			boss.phase = 2;
			boss.mood = { kind: 'fighting' };
			if (boss.id === 'unwritten') {
				boss.volley = 1.2;
				boss.lash = 1.4;
			}
		}
	}
	if (m.kind === 'dying') {
		m.t += dt;
		g.shake = Math.max(g.shake, 0.5);
		if (rand(g) < dt * 16) {
			const tones: Tone[] = ['cream', 'coral', 'teal', 'amber'];
			const x = boss.x + (rand(g) - 0.5) * 60;
			const y = boss.y + (rand(g) - 0.3) * 46;
			burst(g, x, y, tones[Math.floor(rand(g) * tones.length)], 10, 90);
		}
		if (m.t >= (isPlanetId(boss.id) ? 1.4 : DYING)) {
			if (boss.id === 'unwritten') {
				g.score += GUARDIAN_BONUS.unwritten + g.lives * 1000;
				end(g, 'victory');
				return;
			}
			if (isPlanetId(boss.id)) {
				const wave = g.reached;
				if (typeof wave === 'number') {
					g.score += 600 + wave * 175;
					completeWave(g, wave);
				}
				return;
			}
			const bonus = GUARDIAN_BONUS[boss.id] + g.lives * 500;
			g.score += bonus;
			if (g.lives < LIVES) g.lives++;
			g.events.push({ kind: 'felled', boss: boss.id, bonus, lives: g.lives });
			announceAfter(g, boss.id);
			return;
		}
	}
	// Moves in flight finish even while a guardian shifts or burns out; new attacks wait for it to fight.
	const fighting = boss.mood.kind === 'fighting' && g.ship.kind === 'alive';
	switch (boss.id) {
		case 'unwritten':
			return unwrittenStep(g, boss, dt, fighting);
		case 'sentinel':
			return sentinelStep(g, boss, dt, fighting);
		case 'manta':
			return mantaStep(g, boss, dt, fighting);
		default: {
			if (boss.mood.kind !== 'fighting') return;
			const prior = boss.move.kind;
			const move = stepPlanetMove(boss, fighting ? g.ship : null, dt);
			boss.move = move;
			if (prior === 'rest' && move.kind === 'warning') {
				boss.beat++;
				g.events.push({ kind: 'planetAttack', planet: boss.id, attack: move.attack.kind });
			}
			swayPlanetBoss(boss, HOME_Y[boss.id], dt);
		}
	}
}

function unwrittenStep(g: Game, boss: Unwritten, dt: number, fighting: boolean) {
	for (const tc of boss.tentacles) lashStep(tc, dt);
	const p2 = boss.phase === 2;
	boss.drift += dt * (p2 ? 0.9 : 0.55);
	boss.amp += ((p2 ? 76 : 60) - boss.amp) * Math.min(1, dt * 2);
	boss.x = W / 2 + Math.sin(boss.drift) * boss.amp;
	boss.y = BOSS_Y + Math.sin(boss.drift * 2) * (p2 ? 8 : 5);
	if (!fighting) return;

	boss.volley -= dt;
	if (boss.volley <= 0) {
		boss.volley = p2 ? 2.4 : 1.6;
		const from = { x: boss.x, y: boss.y + 4 };
		if (p2) fan(g, from, 3, 0.16, 112);
		else fan(g, from, 5, 0.22, 92);
	}
	if (!p2) {
		boss.spawn -= dt;
		if (boss.spawn <= 0) {
			boss.spawn = 6.5;
			for (const side of [-1, 1]) launch(g, 'drone', boss.x + side * 26, boss.y + 14, 1, 1.25);
		}
		return;
	}
	boss.stream -= dt;
	// The stream breathes: on for about two seconds, off for about one and a half.
	if (boss.stream <= 0 && Math.sin(boss.clock * 1.3) > -0.2) {
		boss.stream = 0.12;
		const a = Math.PI / 2 + Math.sin(boss.clock * 1.9) * 1.1;
		g.bullets.push({ x: boss.x, y: boss.y + 17, vx: Math.cos(a) * 82, vy: Math.sin(a) * 82, from: 'enemy', spent: false });
	}
	boss.lash -= dt;
	if (boss.lash <= 0) {
		boss.lash = 3.2;
		const idle = boss.tentacles.filter((t) => t.lash.kind === 'idle');
		const tc = idle[Math.floor(rand(g) * idle.length)];
		if (tc) tc.lash = { kind: 'telegraph', t: 0, targetX: clamp(g.ship.x, 12, W - 12) };
	}
}

/** Attack patterns, one per phase, played in order. A fixed rhythm the pilot can learn. */
const SENTINEL_PATTERN = [['volley', 'lance'], ['lance', 'volley', 'lance']] as const;
const SENTINEL_REST = [1.6, 1.05] as const;

function sentinelStep(g: Game, boss: Sentinel, dt: number, fighting: boolean) {
	const p = boss.phase - 1;
	boss.drift += dt * 0.4;
	boss.x = W / 2 + Math.sin(boss.drift) * 36;
	boss.y = SENTINEL_Y + Math.sin(boss.drift * 2) * 3;
	if (boss.mood.kind === 'dying') return;
	if (boss.brace > 0) boss.brace = Math.max(0, boss.brace - dt);
	else boss.spin += boss.turn * SPIN[p] * dt;
	if (boss.phase === 2 && boss.brace === 0) {
		boss.flipIn -= dt;
		if (boss.flipIn <= 0) {
			boss.flipIn = FLIP_EVERY;
			boss.brace = BRACE;
			boss.turn = boss.turn === 1 ? -1 : 1;
		}
	}
	const mv = boss.move;
	mv.t += mv.kind === 'idle' ? -dt : dt;
	switch (mv.kind) {
		case 'idle': {
			if (mv.t > 0 || !fighting) return;
			const pattern = SENTINEL_PATTERN[p];
			const next = pattern[boss.beat++ % pattern.length];
			if (next === 'volley') boss.move = { kind: 'charge', t: 0 };
			else {
				const x = clamp(g.ship.x, 12, W - 12);
				// The second phase adds a mirrored lance on the far side, so the ship has to pick the gap between.
				const lanes = boss.phase === 2 ? [x, clamp(x + (x < W / 2 ? 72 : -72), 12, W - 12)] : [x];
				boss.move = { kind: 'aim', t: 0, lanes };
			}
			return;
		}
		case 'charge':
			if (mv.t < CHARGE) return;
			fan(g, { x: boss.x, y: boss.y + 6 }, boss.phase === 2 ? 7 : 5, boss.phase === 2 ? 0.2 : 0.24, boss.phase === 2 ? 90 : 80);
			boss.move = { kind: 'idle', t: SENTINEL_REST[p] };
			return;
		case 'aim':
			if (mv.t >= AIM) boss.move = { kind: 'lance', t: 0, lanes: mv.lanes };
			return;
		case 'lance':
			if (mv.t >= LANCE) boss.move = { kind: 'idle', t: SENTINEL_REST[p] };
			return;
	}
}

const MANTA_PATTERN = [['sweep', 'sting', 'brood', 'sting'], ['sweep', 'brood', 'sweep', 'sting', 'brood']] as const;
const MANTA_REST = [1.5, 0.95] as const;

/** The Manta's lane: the band of the ship's zone a sweep flies through. */
export function mantaLane(y: number): number {
	return clamp(y, ZONE_TOP + 8, ZONE_BOTTOM - 8);
}

function mantaStep(g: Game, boss: Manta, dt: number, fighting: boolean) {
	const p = boss.phase - 1;
	const mv = boss.move;
	mv.t += mv.kind === 'glide' ? -dt : dt;
	switch (mv.kind) {
		case 'glide': {
			boss.drift += dt * 0.6;
			const tx = W / 2 + Math.sin(boss.drift) * 62;
			const ty = MANTA_Y + Math.sin(boss.drift * 2.3) * 4;
			const k = Math.min(1, dt * 2.5);
			boss.x += (tx - boss.x) * k;
			boss.y += (ty - boss.y) * k;
			if (mv.t > 0 || !fighting) return;
			const pattern = MANTA_PATTERN[p];
			const next = pattern[boss.beat++ % pattern.length];
			if (next === 'sweep') {
				const dir = boss.x < W / 2 ? 1 : -1;
				boss.move = { kind: 'mark', t: 0, lane: mantaLane(g.ship.y), dir, from: { x: boss.x, y: boss.y } };
			} else boss.move = { kind: next, t: 0 };
			return;
		}
		case 'mark': {
			// It banks out past the wall it will sweep from, while the lane it chose is marked.
			const u = easeInOut(Math.min(1, mv.t / MARK));
			const edge = mv.dir === 1 ? -OFFSTAGE : W + OFFSTAGE;
			boss.x = mv.from.x + (edge - mv.from.x) * u;
			boss.y = mv.from.y + (MANTA_Y - 14 - mv.from.y) * u;
			if (mv.t >= MARK) boss.move = { kind: 'dive', t: 0, lane: mv.lane, dir: mv.dir };
			return;
		}
		case 'dive': {
			const u = easeInOut(Math.min(1, mv.t / DIVE));
			boss.x = mv.dir === 1 ? -OFFSTAGE : W + OFFSTAGE;
			boss.y = MANTA_Y - 14 + (mv.lane - MANTA_Y + 14) * u;
			if (mv.t >= DIVE) boss.move = { kind: 'sweep', t: 0, lane: mv.lane, dir: mv.dir };
			return;
		}
		case 'sweep': {
			const u = Math.min(1, mv.t / SWEEP[p]);
			const from = mv.dir === 1 ? -OFFSTAGE : W + OFFSTAGE;
			boss.x = from + mv.dir * (W + OFFSTAGE * 2) * u;
			boss.y = mv.lane + Math.sin(u * Math.PI * 3) * 2;
			if (u >= 1) boss.move = { kind: 'rise', t: 0, from: { x: boss.x, y: boss.y } };
			return;
		}
		case 'rise': {
			// Up its own wall first, then in to centre, so the climb never crosses the ship's zone mid-screen.
			const u = easeInOut(Math.min(1, mv.t / RISE));
			const path = { a: mv.from, b: { x: mv.from.x, y: MANTA_Y - 30 }, c: { x: W / 2 + (mv.from.x < W / 2 ? -60 : 60), y: MANTA_Y - 20 }, d: { x: W / 2, y: MANTA_Y }, dur: RISE };
			bez(path, u, boss);
			if (mv.t >= RISE) boss.move = { kind: 'glide', t: MANTA_REST[p] };
			return;
		}
		case 'brood':
			if (mv.t < BROOD) return;
			for (const side of boss.phase === 2 ? [-1, 0, 1] : [-1, 1]) launch(g, 'fry', boss.x + side * 24, boss.y + 4, boss.phase === 2 ? 1 : 0, 1.2);
			boss.move = { kind: 'glide', t: MANTA_REST[p] };
			return;
		case 'sting':
			if (mv.t < STING) return;
			fan(g, { x: boss.x, y: boss.y + 8 }, boss.phase === 2 ? 5 : 3, 0.2, boss.phase === 2 ? 100 : 92);
			boss.move = { kind: 'glide', t: MANTA_REST[p] };
			return;
	}
}
