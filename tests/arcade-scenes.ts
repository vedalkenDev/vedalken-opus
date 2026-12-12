import { CAMPAIGNS } from '../src/lib/arcade/campaigns.ts';
import { createGame, stepGame } from '../src/lib/arcade/sim.ts';
import { createView } from '../src/lib/arcade/render.ts';
import { H, W } from '../src/lib/arcade/world.ts';
import { createBot } from './arcade-bot.ts';

export function paint(index: number) {
	document.body.style.cssText = 'margin:0;display:grid;grid-template-columns:repeat(5,240px)';
	document.body.replaceChildren();
	for (const { id } of CAMPAIGNS) {
		const canvas = document.createElement('canvas');
		canvas.width = W;
		canvas.height = H;
		document.body.append(canvas);
		const game = createGame({ ship: 'basic', seed: 1234, mission: { kind: 'single', campaign: id, wave: index === 9 ? 'boss' : index }, pool: [] });
		const view = createView(canvas, false);
		const steer = createBot();
		for (let i = 0; i < 480; i++) {
			stepGame(game, steer(game));
			for (const e of game.events) view.event(e, game.t);
			game.events.length = 0;
			if (i % 30 === 0 || i === 479) view.draw(game);
		}
	}
}
