// node scripts/arcade-pacing.mjs [seed ...]
import { CAMPAIGNS } from '../src/lib/arcade/campaigns.ts';
import { pool } from '../src/lib/arcade/progress.ts';
import { flyMission } from '../tests/arcade-bot.ts';

const seeds = process.argv.slice(2).map(Number);
const starter = pool({ dust: 0, unlocked: [], persistent: false });
for (const seed of seeds.length ? seeds : [1234]) {
	for (const assist of [false, true]) {
		const rows = CAMPAIGNS.map(({ id }) => {
			const result = flyMission({ ship: 'basic', seed, assist, pool: starter, mission: { kind: 'campaign', campaign: id, from: 0, overdrive: false } });
			if (result.outcome === 'stuck') process.exitCode = 1;
			return { sector: id, seed, assist, result: result.outcome, cleared: result.legs.length, seconds: Math.round(result.time),
				score: result.game.score, retries: result.why.length, stopped: result.outcome === 'victory' ? '' : result.game.wave.name };
		});
		console.table(rows);
	}
}
