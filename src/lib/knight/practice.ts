import { MOVES, type Loadout } from './armory.ts';
import { chart } from './atlas.ts';
import { MISSIONS } from './missions.ts';
import { CHARGE_TIME, NO_INPUT, STEP } from './physics.ts';
import { beginning, outfitFor } from './progress.ts';
import { stepWorld } from './sim.ts';
import { newFoe, newWorld, type Mission } from './world.ts';

const court: Mission = {
	...MISSIONS[0], id: 'practice', theme: 'citadel', goal: { kind: 'purge' },
	level: () => chart({
		theme: 'citadel', legend: {},
		rows: ['............', '............', '............', '...@........', '############']
	})
};

// The Armory runs ordinary combat in a disposable world. Only the equipment crosses over.
export function practice(loadout: Loadout, ranged: boolean) {
	const outfit = outfitFor({ ...beginning(), loadout }, court);
	outfit.gear.arc = true;
	outfit.gear.cells = 4;
	const world = newWorld(court, outfit);
	const { weapon } = loadout;
	const gun = loadout.arsenal?.gun ?? 'bolter';
	if (!ranged) world.knight.x += 16;
	const distance = ranged ? (gun === 'scatter' ? 45 : 76) : MOVES[weapon].cut.reach - 2;
	const targets = [distance];
	const mods = loadout.arsenal?.mods[gun] ?? [];
	if (ranged && (gun === 'disc' || gun === 'rail' || mods.includes('seek'))) targets.push(distance + 24);
	if (ranged && mods.includes('seek') && mods.includes('frost')) targets.push(distance + 46);
	if (!ranged && (weapon === 'hammer' || weapon === 'scythe')) targets.push(-29);
	if (!ranged && weapon === 'sword') {
		if (loadout.runes.includes('storm')) {
			targets.push(52, 76);
			if (loadout.runes.includes('frost')) targets.push(100);
		} else if (loadout.runes.includes('void')) targets.push(67);
	}
	for (const offset of targets) {
		const { x, y } = world.level.start;
		const foe = newFoe({ x: x + offset + (ranged ? 0 : 16), y, face: offset < 0 ? 1 : -1, vertical: false, kind: 'sentry' }, world.nextId++);
		foe.phase = 'rest';
		foe.clock = 60;
		foe.hp = foe.max = 1000;
		world.foes.push(foe);
	}
	const moves = MOVES[weapon];
	const ticks = (seconds: number) => Math.ceil(seconds / STEP);
	const second = 12 + ticks(moves.cut.gap) + 4;
	const third = second + ticks(moves.follow.gap) + 4;
	const hold = ranged ? 66 : third + ticks(moves.finisher.duration) + 28;
	const release = hold + ticks(ranged ? CHARGE_TIME : moves.charge) + 10;
	const duration = release + (ranged ? 90 : ticks(moves.heavy.duration) + 36);
	let frame = 0;
	function advance() {
		frame++;
		const held = frame >= hold && frame < release;
		stepWorld(world, {
			...NO_INPUT,
			attack: !ranged && (frame === 12 || frame === second || frame === third || held),
			fire: ranged && (frame === 12 || held)
		});
	}
	return { world, advance, get done() { return frame >= duration; }, get charging() { return frame >= hold; } };
}
