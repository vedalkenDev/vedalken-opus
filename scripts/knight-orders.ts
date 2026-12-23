import { controls } from '../src/lib/knight/controls.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import type { World } from '../src/lib/knight/world.ts';

export function order(w: World, code: string, frames: number) {
	const pad = controls();
	for (const [key, button] of Object.entries({ L:'left', R:'right', U:'up', D:'down', J:'jump', S:'attack', X:'dash', B:'fire', C:'fire' } as const))
		if (code.includes(key)) pad.set(key, button);
	for (let i = 0; i < frames && w.mode === 'play'; i++) {
		if (i === 3) { pad.set('S'); pad.set('B'); }
		if (i === 41) pad.set('C');
		stepWorld(w, pad.sample(w.knight));
		if (w.knight.hazard) pad.recover(w.knight);
	}
}
