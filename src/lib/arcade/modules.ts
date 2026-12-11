/** What a run can fit to its ship. Every module changes how it flies or fires, and stacks to its limit. */

import type { Mods } from './world.ts';

/** The first eight are older than the rest. Their ids are stored in saves and drawn by the upgrade icons. */
export type UpgradeId = 'thrusters' | 'twin' | 'pierce' | 'shield' | 'reserve' | 'boost' | 'rapidcache' | 'spreadcache';
export type ModuleId = UpgradeId | 'seeker' | 'magnet' | 'ricochet' | 'arc' | 'wing' | 'static';

type Module = { name: string; note: string; limit: number; /** Stardust to add it to the pool. Zero is there from the start. */ cost: number };

export const MODULES: Record<ModuleId, Module> = {
	thrusters: { name: 'Thrusters', note: 'Fly 14% faster.', limit: 2, cost: 0 },
	twin: { name: 'Twin guns', note: 'Fire two bolts side by side.', limit: 1, cost: 0 },
	shield: { name: 'Shield', note: 'Absorb one hit on every wave.', limit: 2, cost: 0 },
	reserve: { name: 'Spare ship', note: 'Add one ship now.', limit: 2, cost: 0 },
	rapidcache: { name: 'Rapid cycler', note: 'Fire 22% faster.', limit: 2, cost: 0 },
	spreadcache: { name: 'Fan guns', note: 'Add a bolt on each side.', limit: 2, cost: 0 },
	boost: { name: 'Capacitor', note: 'Charge your special 50% faster.', limit: 1, cost: 50 },
	magnet: { name: 'Magnet', note: 'Pull pickups toward you.', limit: 1, cost: 60 },
	static: { name: 'Static field', note: 'Slow the bolts that come close.', limit: 1, cost: 70 },
	ricochet: { name: 'Ricochet', note: 'Bolts bounce once off the walls.', limit: 1, cost: 80 },
	pierce: { name: 'Piercing', note: 'Bolts pass through one more ship.', limit: 2, cost: 90 },
	seeker: { name: 'Seekers', note: 'Launch homing missiles as you fire.', limit: 2, cost: 120 },
	arc: { name: 'Arc coil', note: 'A kill shocks the nearest ship.', limit: 1, cost: 140 },
	wing: { name: 'Wingman', note: 'A small ship flies and fires beside you.', limit: 2, cost: 160 }
};

export const MODULE_IDS = Object.keys(MODULES) as ModuleId[];
export const SHOP: readonly ModuleId[] = MODULE_IDS.filter((id) => MODULES[id].cost > 0);
export const isModule = (id: unknown): id is ModuleId => typeof id === 'string' && Object.hasOwn(MODULES, id);

export function modsOf(fitted: readonly ModuleId[]): Mods {
	const n = (id: ModuleId) => fitted.filter((f) => f === id).length;
	return {
		speed: 1 + n('thrusters') * 0.14, twin: n('twin') > 0, pierce: n('pierce'), shields: n('shield'), boost: n('boost') > 0,
		rapid: n('rapidcache'), spread: n('spreadcache'), seeker: n('seeker'), magnet: n('magnet') > 0, ricochet: n('ricochet') > 0,
		arc: n('arc') > 0, wing: n('wing'), static: n('static') > 0
	};
}
