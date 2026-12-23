import { CAMPAIGNS, WAVE_COUNT } from '../src/lib/arcade/campaigns.ts';
import { parseProgress, pool, recordClear, type Progress } from '../src/lib/arcade/progress.ts';
import { collection, fleetClears } from '../src/lib/arcade/relics.ts';
import { flyMission, TARGET_TICKS } from '../tests/arcade-bot.ts';

let save: Progress = { ...parseProgress({}), persistent: true };
let wins = 0;
for (const c of CAMPAIGNS) {
	const finale = c.id === 'edge';
	const relics = collection({
		slots: ['phase', 'fire'],
		mutations: finale ? ['phase'] : c.id === 'hive' ? [] : ['fire'],
		ranks: { phase: finale ? 3 : 0 }
	}, fleetClears(save.logbook));
	const run = flyMission({
		mission: { kind: 'campaign', campaign: c.id, from: 0, overdrive: false },
		ship: 'basic', seed: 1234, assist: false, pool: pool(save), relics
	}, 240, 'deliberate');
	wins += run.legs.length;
	if (run.outcome !== 'victory' || run.legs.length !== c.waves.length + 1) {
		console.error(c.id, run.outcome, run.game.wave.name, run.why.at(-1));
		process.exitCode = 1;
	} else save = recordClear(save, run.game);
}
console.log(`Arcade  ${wins}/${WAVE_COUNT + CAMPAIGNS.length} stages · starter ship · Assist off · ${TARGET_TICKS} ticks per target · seed 1234`);
