import { Clay, drawn, outlined, tone, type Pix, type Ramp } from './pixel.ts';
import type { ShipId } from './ships.ts';

type Rig = { hue: Ramp; engines: number[]; nozzle: number; mount: number; plumes: Pix[]; pod: Pix };

function rig(hue: Ramp, engines: number[], nozzle: number, mount: number, length: number): Rig {
	const pod = outlined(drawn(['silver', hue], ['.4.', '.d.', '345', '2c4', '2b3', '.2.']));
	const plumes = Array.from({ length: 4 }, (_, i) => {
		const c = new Clay(5, 16);
		const h = length + [0, 2, -1, 1][i];
		c.rect(0, 0, 5, 2, tone(hue, 2)).rect(1, 1, 3, h - 3, tone(hue, 3));
		c.rect(2, 2, 1, h, tone(hue, 3)).rect(1, 0, 3, 3, tone(hue, 4));
		c.rect(2, 0, 1, h - 2, tone(hue, 5)).dot(2, h + 3, tone(hue, 3));
		return c.pix;
	});
	return { hue, engines, nozzle, mount, plumes, pod };
}

export const RIGS: Record<ShipId, Rig> = {
	rook: rig('teal', [-6, -1, 1, 6], 8, 8, 6),
	moth: rig('rose', [-2, 2], 7, 6, 9),
	basic: rig('blue', [-3, 3], 9, 7, 7),
	heavy: rig('amber', [-6, -1, 1, 6], 8, 6, 6),
	swift: rig('teal', [0], 8, 4, 10),
	twin: rig('rose', [-6, 6], 8, 6, 8),
	dodger: rig('violet', [-5, 0, 5], 8, 5, 7)
};

const fireballs = new Map<Ramp, Pix[]>();
export function fireball(hue: Ramp, frame: number): Pix {
	let frames = fireballs.get(hue);
	if (!frames) {
		frames = Array.from({ length: 7 }, (_, i) => {
			const c = new Clay(33, 33);
			for (let j = 0; j < 8; j++) {
				const a = j * 2.4;
				const d = i * (j % 2 ? 1.7 : 2.2);
				const x = 16 + Math.cos(a) * d, y = 16 + Math.sin(a) * d;
				const r = 6 - Math.abs(i - 2) + j % 2;
				c.disc(x, y, r, tone(i > 3 ? 'slate' : hue, 2));
				c.disc(x, y - 1, r - 1, tone(hue, i > 3 ? 3 : 4));
				if (i < 4) c.disc(x, y - 1, r - 2, tone(hue, 5));
			}
			if (i < 3) c.line(3, 16, 29, 16, tone('silver', 5)).line(16, 7, 16, 25, tone('silver', 5));
			return c.pix;
		});
		fireballs.set(hue, frames);
	}
	return frames[frame];
}
