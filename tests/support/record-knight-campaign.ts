/** Regenerate the continuous keeps replay with the equipment earned in earlier keeps. */
import { writeFileSync } from 'node:fs';
import { KEEPS } from '../../src/lib/knight/keeps.ts';
import { keepOf } from '../../src/lib/knight/missions.ts';
import { beginning, equipment, settle } from '../../src/lib/knight/progress.ts';
import { fly, toTape } from './knight-pilot.ts';

let save = beginning();
const tapes: string[] = [];
for (const sector of KEEPS.keys()) {
	const m = keepOf(sector);
	const run = fly(m, equipment(save), m.feat, { width: 105, trace: true });
	if (!run) throw new Error(m.id);
	console.log(m.id, run.world.keep.upgrades, run.time);
	tapes.push(toTape(run.inputs));
	save = { ...settle(save, run.world).save, upgrades: [...save.upgrades, ...run.world.keep.upgrades] };
}
writeFileSync(new URL('../fixtures/knight-campaign.txt', import.meta.url), tapes.join('\n\n') + '\n');
