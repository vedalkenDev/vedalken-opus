import type { Wave } from './campaigns.ts';
import { TWISTS, type Twist } from './missions.ts';
import { MODULES, SHOP, type ModuleId } from './modules.ts';
import { pick, type Game, type Leg } from './world.ts';

export type Course =
	| { kind: 'dock'; index: number }
	| { kind: 'pact'; index: number; mod: ModuleId; twist: Twist }
	| { kind: 'cache'; index: number; mod: ModuleId }
	| { kind: 'vault'; index: number; mod: ModuleId };

// Each fork chooses the lead encounter of a three-wave flight. Swap within the
// flight so a detour cannot skip objectives, move a guardian or lose a twist.
export function courses(g: Game, at: number): Course[] {
	const dice = { dice: g.seed ^ Math.imul(at + 1, 0x9e3779b1) };
	const result: Course[] = [{ kind: 'dock', index: at }];
	const room = SHOP.filter(id => g.fitted.filter(m => m === id).length < MODULES[id].limit);
	const twists = (Object.keys(TWISTS) as Twist[]).filter(t => !g.legs[at].twists.includes(t));
	if (room.length) {
		const mod = pick(dice, room);
		result.push({ kind: 'pact', index: at + 1, mod, twist: pick(dice, twists) });
		room.splice(room.indexOf(mod), 1);
	}
	const vault = at > 0 && (at % 10 === 0 || !!(g.medals[at - 1] & 2));
	result.push({ kind: vault ? 'vault' : 'cache', index: at + 2, mod: room.length ? pick(dice, room) : 'reserve' });
	return result;
}

export function redirect(legs: readonly Leg[], at: number, route: Course) {
	const next = legs.slice();
	[next[at], next[route.index]] = [next[route.index], next[at]];
	if (route.kind === 'pact') {
		for (let i = at; i < at + 3; i++) next[i] = { ...next[i], twists: [...next[i].twists, route.twist] };
	}
	return next;
}

// The vault is an optional extra fight. Its formation is fixed on retry.
export function vaultWave(seed: number, at: number): Wave {
	const dice = { dice: seed ^ Math.imul(at, 48271) };
	const maps = ['..d.d../.s.d.s./d.....d', 's.....s/.d.d.d./..d.d..', '...s.../..d.d../.d.s.d.', '.ds.sd./d.....d'];
	return {
		name: pick(dice, ['The Glass Archive', 'Ghost Freight', 'Sunken Observatory']),
		brief: 'Destroy the sentries to recover the lost hull plans.',
		goal: { k: 'clear' }, par: 35, tempo: 3,
		env: [{ k: 'wrecks', count: 2, speed: 13 }],
		squads: Array.from({ length: 3 }, () => ({
			map: pick(dice, maps), enter: pick(dice, ['loop','scissor','flank','bloom'] as const),
			drill: pick(dice, ['sway','breathe','ripple'] as const), when: 1
		}))
	};
}
