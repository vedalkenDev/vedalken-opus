import type { GuardianId, Power, Round } from './sim.ts';
import { PLANET_IDS, isPlanetWave, type PlanetId, type PlanetWave } from './planets.ts';

export const ROUND_MODIFIERS = {
	drift: { name: 'Opposing drift', tell: 'Rows sway in opposite directions. Follow one row.' },
	lock: { name: 'Locked salvo', tell: 'Divers aim at the marked lane. Move after the mark.' },
	relay: { name: 'Dive relay', tell: 'Divers take turns. Hit the returning ship.' },
	debris: { name: 'Loose debris', tell: 'Quick volleys of fragile rocks. Shoot a gap.' },
	comet: { name: 'Comet pursuit', tell: 'One comet tracks your lane. Move off the mark.' },
	clear: { name: 'Clear skies', tell: 'Sector hazards fall quiet. Focus on the formation.' }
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

export const GUARDIAN_CACHE: Readonly<Record<Power, string>> = {
	rapid: 'Rapid fire cache',
	spread: 'Spread fire cache',
	dash: 'Dash cache'
};

export const CACHE_TELL = 'A pickup drops at center when the guardian shifts.';
