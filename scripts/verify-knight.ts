import { readFileSync } from 'node:fs';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { PLAY_RATE, STEP } from '../src/lib/knight/physics.ts';
import { beginning, isOpen, outfitFor, settle } from '../src/lib/knight/progress.ts';
import { newWorld } from '../src/lib/knight/world.ts';
import { order } from './knight-orders.ts';

const minimum = Math.ceil(.5 * PLAY_RATE / STEP);
const routes = new Map(readFileSync(new URL('../tests/fixtures/knight-orders.txt', import.meta.url), 'utf8')
	.trim().split(/\r?\n/).map(line => {
		const [id, ...commands] = line.split(' ');
		return [id, commands] as const;
	}));
let save = beginning();
let wins = 0;
for (const mission of MISSIONS) {
	const w = newWorld(mission, outfitFor({ ...beginning(), stage: mission.sector }, mission));
	for (const command of routes.get(mission.id) ?? []) {
		const match = /^(-|[LR]?[UD]?J?[SXBC]?)([1-9]\d*)$/.exec(command);
		if (!match?.[1] || Number(match[2]) < minimum || Number(match[2]) > 600)
			throw new Error(`${mission.id}: invalid or too short order ${command}`);
		order(w, match[1], Number(match[2]));
	}
	if (w.mode !== 'clear' || !isOpen(save, mission)) {
		console.error(mission.id, w.mode, 'at', w.time.toFixed(2), 'seconds');
		process.exitCode = 1;
		continue;
	}
	save = settle(save, w).save;
	wins++;
}
console.log(`Knight  ${wins}/${MISSIONS.length} missions · sector gear · ≥${minimum} ticks per order at ${PLAY_RATE}×`);
