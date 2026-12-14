/** Equipment, sockets and melee timing. */

export const WEAPON_IDS = ['sword', 'lance', 'hammer', 'twins', 'scythe'] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];
export const RUNE_IDS = ['ember', 'frost', 'storm', 'void'] as const;
export type RuneId = (typeof RUNE_IDS)[number];
export const GUN_IDS = ['bolter', 'scatter', 'rail', 'wisp', 'disc'] as const;
export type GunId = (typeof GUN_IDS)[number];
export const MOD_IDS = ['ember', 'frost', 'seek', 'echo'] as const;
export type ModId = (typeof MOD_IDS)[number];
export type Arsenal = { gun: GunId; mods: Partial<Record<GunId, ModId[]>> };
export type Loadout = { weapon: WeaponId; runes: RuneId[]; arsenal?: Arsenal };

export const GUNS: Record<GunId, { name: string; line: string; delay: number }> = {
	bolter: { name: 'Star Bolter', delay: .45, line: 'Straight shots with the quickest cell recharge.' },
	scatter: { name: 'Nova Fan', delay: .6, line: 'Three short rays overlap at close range.' },
	rail: { name: 'Prism Rail', delay: .8, line: 'Pierces a line of foes and shields. Slowest recharge.' },
	wisp: { name: 'Wisp Choir', delay: .55, line: 'A slow wisp bends toward nearby foes.' },
	disc: { name: 'Moon Disc', delay: .7, line: 'A returning disc can hit again on its way back.' }
};
export const MODS: Record<ModId, { name: string; line: string }> = {
	ember: { name: 'Ember', line: 'Hits set foes alight.' },
	frost: { name: 'Frost', line: 'Hits chill and slow foes.' },
	seek: { name: 'Seeker', line: 'Shots track foes. Wisps turn more sharply.' },
	echo: { name: 'Echo', line: 'Each volley adds a weaker trailing shot.' }
};
export const MOD_SLOTS = 2;

export const equipGun = (a: Arsenal, gun: GunId): Arsenal => a.gun === gun ? a : { ...a, gun };

export function toggleMod(a: Arsenal, id: ModId): Arsenal {
	const current = a.mods[a.gun] ?? [];
	if (!current.includes(id) && current.length >= MOD_SLOTS) return a;
	const mods = current.includes(id) ? current.filter((m) => m !== id) : [...current, id];
	return { ...a, mods: { ...a.mods, [a.gun]: mods } };
}

export const WEAPONS: Record<WeaponId, { name: string; line: string }> = {
	sword: { name: 'Star Sword', line: 'Quick, even cuts. Its hilt holds two runes.' },
	lance: { name: 'Comet Lance', line: 'Long, narrow thrusts. The tip hits harder and the third pierces shields.' },
	hammer: { name: 'Meteor Hammer', line: 'Slow, crushing blows that stagger armor. The third shakes the ground on both sides.' },
	twins: { name: 'Gemini Blades', line: 'Short, rapid cuts. Hits hasten your dash and the third strikes twice.' },
	scythe: { name: 'Eclipse Scythe', line: 'Wide sweeps that cut behind you. Hits wounded foes harder and kills return a cell.' }
};
export const RUNES: Record<RuneId, { name: string; line: string; color: string }> = {
	ember: { name: 'Solar Ember', line: 'Cuts set foes alight for a short burn.', color: '#ff8a3d' },
	frost: { name: 'Comet Frost', line: 'Cuts slow foes to half speed and lengthen boss openings.', color: '#8fe3ff' },
	storm: { name: 'Ion Storm', line: 'The third cut arcs to two nearby foes.', color: '#ffe45e' },
	void: { name: 'Void Rift', line: 'The third cut opens a rift that gathers foes, then bursts.', color: '#b07cff' }
};
export const RUNE_SLOTS = 2;

export const equipWeapon = (loadout: Loadout, id: WeaponId): Loadout =>
	loadout.weapon === id ? loadout : { ...loadout, weapon: id };
/** Sockets or removes a rune. With both sockets full, a new rune changes nothing. */
export function toggleRune(loadout: Loadout, id: RuneId): Loadout {
	if (loadout.runes.includes(id)) return { ...loadout, runes: loadout.runes.filter((r) => r !== id) };
	return loadout.runes.length >= RUNE_SLOTS ? loadout : { ...loadout, runes: [...loadout.runes, id] };
}

type Armed = { loadout?: Loadout };
export const wielded = (gear: Armed): WeaponId => gear.loadout?.weapon ?? 'sword';
/** Runes stay socketed but dormant while another weapon is in hand. */
export const hasRune = (gear: Armed, id: RuneId) => wielded(gear) === 'sword' && Boolean(gear.loadout?.runes.includes(id));

/** One stroke. Times are seconds from the press and distances are pixels. */
export type Move = {
	/** The active frames, then the end of recovery. */
	start: number;
	end: number;
	duration: number;
	/** When the next stroke may cut this one short. */
	gap: number;
	/** Distance in front of the knight. For an upward stroke, 5 more than its height above the helm. */
	reach: number;
	/** Top of a side stroke from the helm, and its height. */
	top: number;
	height: number;
	/** Distance behind the knight, or to each side of an upward stroke. */
	back: number;
	/** Share of running speed kept through a grounded stroke. */
	pace: number;
	/** Damage beyond the weapon's own. */
	heft: number;
	/** When a stroke lands a second time. */
	again?: number;
};
type Moveset = { cut: Move; follow: Move; finisher: Move; up: Move; charge: number; heavy: Move };

const sword: Move = { start: 0.035, end: 0.14, duration: 0.26, gap: 0.16, reach: 27, top: 1, height: 19, back: -7, pace: 0.55, heft: 0 };
const lance: Move = { start: 0.07, end: 0.17, duration: 0.34, gap: 0.24, reach: 46, top: 7, height: 8, back: -7, pace: 0.45, heft: 0 };
const hammer: Move = { start: 0.14, end: 0.24, duration: 0.5, gap: 0.36, reach: 29, top: -6, height: 28, back: -7, pace: 0.3, heft: 0 };
const twins: Move = { start: 0.02, end: 0.07, duration: 0.17, gap: 0.095, reach: 20, top: 3, height: 15, back: -7, pace: 0.85, heft: 0 };
const scythe: Move = { start: 0.09, end: 0.22, duration: 0.4, gap: 0.28, reach: 36, top: -5, height: 27, back: 12, pace: 0.5, heft: 0 };

export const MOVES: Record<WeaponId, Moveset> = {
	sword: {
		charge: .44,
		heavy: { ...sword, start: .05, end: .18, duration: .39, gap: .31, reach: 42, top: -5, height: 27, heft: 4 },
		cut: sword,
		follow: { ...sword, top: -5, height: 25 },
		finisher: { ...sword, reach: 32, heft: 1 },
		up: { ...sword, back: 7 }
	},
	lance: {
		charge: .5,
		heavy: { ...lance, start: .05, end: .19, duration: .42, gap: .34, reach: 72, top: 4, height: 14, heft: 5 },
		cut: lance,
		follow: { ...lance, top: 2, height: 13 },
		finisher: { ...lance, reach: 56, heft: 1 },
		up: { ...lance, reach: 44, back: 0 }
	},
	hammer: {
		charge: .68,
		heavy: { ...hammer, start: .1, end: .27, duration: .58, gap: .48, reach: 55, back: 47, heft: 8 },
		cut: hammer,
		follow: { ...hammer, top: -12, height: 34 },
		finisher: { ...hammer, reach: 42, top: 0, height: 22, back: 34, heft: 2 },
		up: { ...hammer, reach: 30, back: 12 }
	},
	twins: {
		charge: .32,
		heavy: { ...twins, start: .035, end: .2, duration: .32, gap: .25, reach: 32, again: .115, top: -1, height: 23, heft: 2 },
		cut: twins,
		follow: { ...twins, top: -2, height: 20 },
		finisher: { ...twins, end: 0.16, duration: 0.26, gap: 0.19, reach: 24, again: 0.095 },
		up: { ...twins, reach: 22, back: 9 }
	},
	scythe: {
		charge: .56,
		heavy: { ...scythe, start: .07, end: .25, duration: .5, gap: .41, reach: 52, back: 48, heft: 6 },
		cut: scythe,
		follow: { ...scythe, back: 22 },
		finisher: { ...scythe, reach: 42, back: 36, heft: 1 },
		up: { ...scythe, reach: 33, back: 18 }
	}
};

const MIGHT: Record<WeaponId, number> = { sword: 1, lance: 1.2, hammer: 2, twins: 0.75, scythe: 1.5 };
/** Damage of one plain hit, from the knight's blade rank. */
export const force = (weapon: WeaponId, blade: number) => Math.max(1, Math.round(blade * MIGHT[weapon]));
