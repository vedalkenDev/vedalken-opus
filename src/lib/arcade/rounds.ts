import type { GuardianId, Power, Round } from './sim.ts';
import { PLANET_IDS, isPlanetWave, type PlanetId, type PlanetWave } from './planets.ts';

export const ROUND_MODIFIERS = {
	drift: { name: 'Opposing drift', tell: 'Follow one swaying row.' },
	lock: { name: 'Locked salvo', tell: 'Move after the diver marks your lane.' },
	relay: { name: 'Dive relay', tell: 'Hit the diver on its way back.' },
	debris: { name: 'Loose debris', tell: 'Shoot a gap in the falling rocks.' },
	comet: { name: 'Comet pursuit', tell: 'Move off the comet’s mark.' },
	clear: { name: 'Clear skies', tell: 'Aim for the formation.' }
};

export type RoundModifier = keyof typeof ROUND_MODIFIERS;

export type EncounterPlan = {
	formations: readonly RoundModifier[];
	guardians: Readonly<Record<GuardianId, Power>>;
	worlds: Readonly<Record<PlanetWave, PlanetId>>;
};

/** Plan the run on its own stream. Combat, visual effects and pickups cannot change later rounds. */
export function planEncounters(seed: number, rounds: readonly Round[], isIntroduction: (round: Round) => boolean): EncounterPlan {
	seed ^= 0x3c6ef372;
	function draw<T>(options: readonly [T, ...T[]]): T {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		const random = ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
		return options[Math.floor(random * options.length)];
	}

	let previous: RoundModifier | undefined;
	const formations = rounds.map((round) => {
		const options: RoundModifier[] = [];
		if (round.wave >= 2 && !isIntroduction(round)) {
			options.push('relay');
			if (round.wave >= 4 && !isPlanetWave(round.wave)) options.push('clear', round.wave < 7 ? 'debris' : 'comet');
		}
		// The two introductory patterns always leave at least one choice different from the last round.
		const first = previous === 'drift' ? 'lock' : 'drift';
		if (previous !== 'lock' && first !== 'lock') options.push('lock');
		const modifier = draw<RoundModifier>([first, ...options.filter((id) => id !== previous)]);
		previous = modifier;
		return modifier;
	});

	const sentinel = draw<Power>(['rapid', 'spread', 'dash']);
	const [first, second] = (['rapid', 'spread', 'dash'] satisfies Power[]).filter((power) => power !== sentinel);
	const manta = draw<Power>([first, second]);
	const near = draw(PLANET_IDS);
	const farOptions = PLANET_IDS.filter((id) => id !== near);
	const middle = draw<PlanetId>([farOptions[0], farOptions[1]]);
	const far = middle === farOptions[0] ? farOptions[1] : farOptions[0];
	return {
		formations,
		guardians: { sentinel, manta, unwritten: manta === first ? second : first },
		worlds: { 2: near, 5: middle, 8: far }
	};
}

export function roundModifier(plan: EncounterPlan, round: Round): RoundModifier {
	return plan.formations[(round.wave - 1) * 2 + round.formation - 1];
}
