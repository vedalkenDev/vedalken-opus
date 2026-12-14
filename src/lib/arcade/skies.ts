import { tierOf, type CampaignId } from './campaigns.ts';
import { Clay, dither, tone, type Ramp, type Pix } from './pixel.ts';
import { H, W, rand } from './world.ts';

const skies = new Map<CampaignId, Pix>();

/** A fixed star chart, baked once per sector. Its dice never advance the simulation. */
export function sky(id: CampaignId): Pix {
	const cached = skies.get(id);
	if (cached) return cached;
	const c = new Clay(W, H);
	const dice = { dice: 131 + tierOf(id) };
	const roll = (n: number) => Math.floor(rand(dice) * n);
	const cloud: Ramp = ({
		salvage: 'blue', tides: 'teal', foundry: 'coral', dark: 'violet', fall: 'rose',
		array: 'blue', cathedral: 'violet', hive: 'green', clockwork: 'amber', edge: 'violet'
	} as const)[id];
	const steel = tone('slate', 2);
	const light = tone('slate', 4);
	const spark = tone(cloud, 4);
	const { sin, cos, PI } = Math;
	for (let x = 0; x < W; x++) {
		for (let y = 0; y < H; y++) {
			const band = y + x * 0.58 - 204 + sin(x * 0.048 + sin(y / 9)) * 12 + sin(y / 5 + x / 8) * 5;
			const mist = 1.8 - Math.abs(band) / 44 + sin(y / 27 + x / 17) * 0.5 + dither(x, y) * 0.6;
			c.dot(x, y, mist < -0.2 ? 1 : mist < 0.8 ? tone('slate', 1) : tone(cloud, Math.floor(mist)));
		}
	}
	for (let i = 0; i < 510; i++) {
		const x = roll(W), y = roll(H);
		if (i < 11) c.line(x - 1, y, x + 1, y, light).line(x, y - 2, x, y + 2, light);
		c.dot(x, y, i < 11 ? tone('silver', 5) : tone('slate', 2 + roll(4)));
	}

	function planet(cx: number, cy: number, r: number, hue: Ramp, sea: Ramp) {
		c.disc(cx, cy, r + 2, tone(hue, 2)).disc(cx, cy, r + 1, tone(sea, 4));
		for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
			const zz = r * r - x * x - y * y;
			if (zz < 0) continue;
			const z = Math.sqrt(zz);
			const l = (-x * 0.72 - y * 0.74 - z * 0.27) / r;
			const stripe = y + x / 4 + z * 0.32 + sin(y / 7 + x / 9) * 2 + sin(x / 2 + y) * 0.7;
			const wind = sin(stripe / 5) + sin(stripe * 0.51) * 0.38 + sin(stripe * 2.3) * 0.25;
			const shade = Math.floor(1.5 + 2.8 * l + wind * 0.65 + dither(x, y) * 0.8);
			c.dot(cx + x, cy + y, shade < 1 ? steel : tone(wind > 0.42 ? sea : hue, shade));
		}
	}

	function spire(x: number, y: number, width: number, hue: Ramp) {
		c.rect(x, y, width, H - y, steel).line(x, y, x, H, tone(hue, 2));
		c.line(x + 3, y, x + 3, y - 12, light).dot(x + 3, y - 13, spark);
		for (let dy = y + 3; dy < H; dy += 5) c.rect(x + roll(width - 3), dy, 3, 1, tone(hue, 1 + roll(3)));
	}

	switch (id) {
		case 'salvage':
			planet(165, 146, 77, 'rust', 'amber');
			planet(47, 94, 16, 'blue', 'silver');
			for (let i = 0; i < 480; i++) {
				const x = roll(W), y = 224 - x * 0.44 + roll(23) - roll(11);
				c.rect(x, y, 1 + roll(4), 1 + roll(2), tone(i % 2 ? 'slate' : 'rust', 1 + roll(4)));
			}
			for (const [x, y] of [[32, 216], [183, 150], [76, 210]]) {
				c.line(x - 10, y + 3, x + 11, y - 3, light, 3);
				for (let i = -2; i <= 2; i++) c.line(x + i * 4 - 1, y - i - 7, x + i * 4 + 1, y - i + 6, steel, 3);
				c.dot(x + 8, y - 3, spark);
			}
			// The cargo spine continues on both sides of a torn coupling.
			for (let i = 0; i < 8; i++) {
				if (i === 4) continue;
				const x = 8 + i * 10, y = 272 - i * 4 + (i > 4 ? -8 : 0);
				c.line(x - 3, y, x + 9, y - 5, light, 3);
				c.plate([[x - 2, y - 5], [x + 5, y - 8], [x + 8, y + 1], [x, y + 4]], i % 3 ? 'slate' : 'rust', { hi: 4 });
				c.dot(x + 2, y, spark);
			}
			break;
		case 'tides':
			planet(64, 123, 48, 'teal', 'blue');
			for (let y = 180; y < H; y++) {
				c.line(0, y, W, y, tone('teal', y > 196 ? 1 : 2));
				for (let i = 0; i < 20; i++) c.rect(roll(W), y, roll(14), 1, tone(i % 3 ? 'blue' : 'teal', 1 + roll(3)));
			}
			for (let i = 0; i < 52; i++) c.rect(42 + roll(49), 181 + roll(94), roll(13), 1, spark);
			for (let i = 0; i < 16; i++) {
				const x = 110 + i * 9, y = 177 - roll(23);
				c.plate([[x, 180], [x + 6, y], [x + 9, 180]], 'teal', { hi: 3 });
				c.line(x + 5, y + 2, x + 5, 180, steel);
				c.line(x + 5, 181, x + 2, 180 + (180 - y) / 2, tone('teal', 3));
			}
			break;
		case 'foundry':
			planet(120, 214, 105, 'coral', 'amber');
			for (let i = 0; i < 30; i++) spire(roll(W), 189 + roll(90), 7 + roll(16), 'amber');
			for (let i = 0; i < 14; i++) c.line(roll(W), 244 + roll(80), roll(W), 244 + roll(80), 1, 4);
			for (let i = 0; i < 6; i++) {
				const x = 6 + i * 39, y = 230 + roll(40);
				c.rect(x, y, 17, H - y, steel).rect(x + 2, y + 3, 12, 5, tone('coral', 3));
				for (let j = 0; j < 3; j++) c.rect(x + 3 + j * 4, y + 4, 2, 3, tone('amber', 4));
				c.line(x, y + 15, x + 44, y + 24, 1, 6).line(x, y + 12, x + 44, y + 21, light);
			}
			break;
		case 'dark':
			c.ring(99, 128, 44, 50, 'violet').disc(99, 128, 47, 1).disc(99, 129, 46, tone('slate', 1));
			for (let i = 0; i < 72; i++) {
				const x = roll(W), y = roll(H);
				c.line(x, y, x - 5, y + 17, steel).dot(x, y, tone('violet', 3));
			}
			for (let i = 0; i < 17; i++) {
				const a = i * PI / 9;
				const r = i % 3 ? 53 : 62;
				c.line(99 + cos(a) * 51, 128 + sin(a) * 51, 99 + cos(a) * r, 128 + sin(a) * r, light, 2);
			}
			c.ring(99, 128, 64, 66, 'violet', { from: 0.47, to: 0.82, hi: 3 });
			break;
		case 'fall':
			c.ring(122, 145, 48, 68, 'rose').disc(122, 145, 52, 1);
			for (let r = 48; r < 143; r++) for (let x = -r; x < r; x++) {
				const y = Math.sqrt(r * r - x * x) * 0.14;
				c.dot(x + 122, 145 - x / 4 + y, tone(r < 65 ? 'amber' : 'rose', 4 - (r - 48) / 32 + rand(dice)));
				if (Math.abs(x) > 50) c.dot(x + 122, 145 - x / 4 - y, tone('violet', 2 + roll(3)));
			}
			for (let i = 0; i < 100; i++) {
				const a = rand(dice) * PI * 2, r = 72 + roll(65);
				const x = 122 + cos(a) * r, y = 145 + sin(a) * r * 0.7;
				c.line(x, y, x - sin(a) * 5, y + cos(a) * 3, tone(i % 3 ? 'rose' : 'amber', 1 + roll(3)));
			}
			break;
		case 'array':
			for (let i = 0; i < 17; i++) {
				const x = roll(W), y = 64 + roll(205), r = 7 + roll(29);
				c.plate([[x, y - r], [x + r / 2, y], [x, y + r], [x - r / 2, y]], 'blue', { hi: 3, tilt: 0.1 });
				c.plate([[x, y - r], [x, y + r], [x - r / 2, y]], 'silver', { lo: 1, hi: 4 });
			}
			for (let i = 0; i < 3; i++) {
				const x = 44 + i * 80, y = 82 + i * 55;
				c.ring(x, y, 22, 25, 'slate', { flat: 0.35 });
				c.line(x - 16, y - 5, x + 16, y - 5, light);
				c.line(x, y + 7, x, y + 34, light, 2).dot(x, y + 35, spark);
			}
			break;
		case 'cathedral':
			c.ring(120, 133, 71, 73, 'blue').ring(120, 133, 57, 62, 'violet');
			for (let i = 0; i < 12; i++) c.line(120, 133, 120 + cos(i * PI / 6) * 71, 133 + sin(i * PI / 6) * 71, light);
			for (let i = 0; i < 38; i++) {
				const x = roll(W), y = 112 + (120 - Math.abs(x - 120)) + roll(45);
				spire(x, y, 9, 'blue');
				c.plate([[x, y], [x + 4, y - 42], [x + 9, y]], 'slate', { hi: 4 });
			}
			for (let i = 0; i < 12; i++) {
				const a = (i + 0.5) * PI / 6;
				const x = 120 + cos(a) * 39, y = 133 + sin(a) * 39;
				c.ring(x, y, 8, 10, 'violet', { hi: 3 }).disc(x, y, 4, tone('blue', 2));
			}
			c.ring(120, 133, 19, 23, 'bone', { hi: 3 }).ball(120, 133, 10, 10, 'violet');
			break;
		case 'hive':
			for (let row = 0; row < 13; row++) for (let col = -1; col < 9; col++) {
				const x = col * 32 + (row % 2) * 16, y = row * 27;
				if (roll(4) === 0 || Math.abs(x - 110) < 50 && y < 195) continue;
				for (let i = 0; i < 6; i++) {
					const a = i * PI / 3;
					c.line(x + sin(a) * 17, y + cos(a) * 17, x + sin(a + PI / 3) * 17, y + cos(a + PI / 3) * 17, tone('green', 2), 2);
				}
				c.ball(x, y, 9, 13, roll(5) ? 'green' : 'amber', { hi: 3 });
			}
			for (let i = 0; i < 11; i++) {
				const x = 116 + 33 * cos(i * PI * 2 / 11), y = 129 + 47 * sin(i * PI * 2 / 11);
				c.line(x, y, 116, 129, tone('green', 1), 3).ball(x, y, 7, 9, 'green', { hi: 3 });
			}
			c.ball(116, 129, 22, 33, 'green', { hi: 3 }).ball(116, 127, 13, 24, 'amber', { hi: 3 });
			c.line(117, 105, 109, 124, steel, 2).line(109, 124, 119, 130, steel, 2).line(119, 130, 114, 150, steel, 2);
			break;
		case 'clockwork':
			for (const [x, y, r] of [[46, 102, 39], [160, 139, 75], [40, 256, 83], [189, 263, 34]]) {
				for (let i = 0; i < 32; i++) {
					const a = PI * i / 16;
					c.line(x + cos(a) * (i % 4 ? r - 3 : 0), y + sin(a) * (i % 4 ? r - 3 : 0), x + cos(a) * (r + 6), y + sin(a) * (r + 6), tone('bone', 2), 5);
				}
				c.ring(x, y, r - 9, r, 'bone', { hi: 4 }).ball(x, y, 15, 15, 'amber');
			}
			for (const [x, y] of [[46, 102], [160, 139], [40, 256], [189, 263]]) {
				c.ring(x, y, 9, 12, 'rust').disc(x, y, 5, steel).line(x - 3, y + 3, x + 3, y - 3, light, 2);
			}
			break;
		case 'edge':
			for (let i = 0; i < 32; i++) {
				const w = 125 * Math.pow(0.91, i);
				c.line(120 - w, 140 - w, 120 + w, 140 - w, tone('violet', 2));
				c.line(120 + w, 140 - w, 120 + w, 140 + w, tone('rose', 2));
				c.line(120 + w, 140 + w, 120 - w, 140 + w, tone('blue', 3));
				c.line(120 - w, 140 + w, 120 - w, 140 - w, tone('violet', 3));
			}
			for (let i = 0; i < 210; i++) c.rect(roll(W), roll(H), roll(88), roll(4), 1);
			for (let i = 0; i < 44; i++) {
				const a = i * 2.4, r = 30 + roll(106);
				const x = 120 + cos(a) * r, y = 140 + sin(a) * r;
				const w = 4 + roll(14);
				c.rect(x, y, w, w, 1).line(x, y, x + w, y, tone('rose', 2)).line(x, y, x, y + w, tone('blue', 3));
			}
			break;
	}
	skies.set(id, c.pix);
	return c.pix;
}

/** Remnants drift in front of the star chart. Bake the moving parts once per sector. */
const relics = new Map<CampaignId, Pix[]>();
export function relic(id: CampaignId, frame: number): Pix {
	let frames = relics.get(id);
	if (!frames) {
		frames = [];
		relics.set(id, frames);
	}
	if (frames[frame]) return frames[frame];
	const c = new Clay(72, 74);
	const iron = tone('slate', 3), rim = tone('slate', 5), shadow = tone('slate', 1);
	const lamp = tone('amber', 3 + frame % 2);
	const pulse = 2 + [0, 1, 2, 1][frame];
	switch (id) {
		case 'salvage':
			// A split orbital dock with one powered gantry.
			c.ring(34, 36, 23, 30, 'slate', { from: 0.36, to: 0.14 });
			c.ring(34, 36, 26, 27, 'rust', { from: 0.39, to: 0.12 });
			for (let i = 0; i < 12; i++) {
				const a = 2.35 + i * 0.33;
				const x = 34 + 26 * Math.cos(a), y = 36 + 26 * Math.sin(a);
				c.rect(x - 3, y - 2, 7, 5, shadow).rect(x - 2, y - 2, 5, 2, rim).dot(x, y + 1, i % 4 === frame ? lamp : iron);
			}
			c.line(11, 26, 47, 42, iron, 5).line(12, 24, 47, 40, rim);
			c.line(33, 33, 33, 51, iron, 3).rect(30, 51, 8, 4, rim);
			break;
		case 'tides':
			// A flooded beacon and its broken reflection.
			c.plate([[24, 47], [32, 18], [39, 18], [44, 47]], 'teal', { tilt: 0 });
			c.rect(27, 16, 17, 6, iron).rect(31, 10, 9, 6, tone('teal', pulse));
			c.line(35, 9, 35, 2, rim).line(28, 9, 42, 9, rim, 2);
			c.plate([[36, 13], [70, 2 + frame * 3], [70, 15 + frame * 3]], 'blue', { hi: 2 });
			for (let i = 0; i < 10; i++) c.rect(21 + (frame + i * 7) % 12, 47 + i * 2, 28 - i * 2, 1, tone('teal', 2 + i % 3));
			break;
		case 'foundry':
			c.line(6, 12, 61, 23, iron, 7).line(6, 9, 61, 20, rim);
			for (let x = 12; x < 60; x += 8) c.line(x, 11 + x / 5, x - 4, 15 + x / 5, shadow, 2);
			c.line(26, 16, 26, 34, rim).line(42, 19, 42, 34, rim);
			c.plate([[20, 32], [49, 32], [42, 48], [26, 48]], 'rust');
			c.rect(23, 33, 23, 2, lamp);
			for (let i = 0; i < 6; i++) c.rect(26 + i * 3, 49 + (i * 7 + frame * 5) % 20, 2, 4, tone('amber', 2 + i % 3));
			break;
		case 'dark':
			c.line(16, 61, 36, 32, iron, 5).line(9, 60, 38, 60, rim, 2);
			c.ring(39, 15, 22, 27, 'slate', { from: 0.04, to: 0.37 });
			c.line(25, 34, 44, 12, rim).line(62, 24, 44, 12, iron).disc(44, 12, 2, tone('violet', pulse));
			c.ring(44, 12, 5 + frame * 3, 6 + frame * 3, 'violet', { from: 0.72, to: 0.97, hi: 3 });
			break;
		case 'fall':
			// The last lift tether is being stretched into the well.
			for (let i = 0; i < 9; i++) {
				const x = 9 + i * 5, y = 7 + i * i * 0.84;
				c.line(x, y, x + 5, y + i * 1.25, iron, 3).rect(x, y, 3, 2, i % 4 === frame ? lamp : rim);
				c.line(x, y - 2, x + 11, y - 5, tone('rose', 2));
			}
			c.ring(13, 12, 7, 10, 'rust', { from: 0.45, to: 0.24 });
			break;
		case 'array':
			c.line(4, 55, 66, 22, rim, 3);
			for (let i = 0; i < 4; i++) {
				const x = 11 + i * 15, y = 52 - i * 8;
				c.plate([[x - 7, y - 11], [x + 4, y - 17], [x + 7, y + 11], [x - 4, y + 17]], 'blue', { hi: i === frame ? 5 : 3 });
				for (let j = -9; j < 12; j += 5) c.line(x - 5, y + j + 2, x + 5, y + j - 3, iron);
			}
			break;
		case 'cathedral':
			for (const x of [15, 49]) {
				c.rect(x, 32, 8, 34, iron).rect(x, 32, 2, 34, rim);
				c.plate([[x - 3, 32], [x + 3, 8], [x + 11, 32]], 'slate');
				c.rect(x + 3, 38, 2, 14, tone('violet', pulse));
			}
			c.ring(36, 46, 13, 17, 'bone', { from: 0.5, to: 0.93 });
			c.line(36, 32, 36, 46, rim).ball(36, 48, 4, 6, 'violet');
			break;
		case 'hive':
			for (let i = 0; i < 5; i++) {
				const x = 12 + i * 11, y = 29 + i * 3 - (i % 2) * 17;
				c.line(x, 4, x, y, tone('green', 2), 2).ball(x, y, 8, 12, 'green', { hi: 3 });
				c.ball(x, y + 3, 4, 7, 'amber', { hi: frame === i ? 5 : 3 });
				c.line(x, y + 12, x + frame - 1, y + 21, tone('green', 2));
			}
			break;
		case 'clockwork':
			c.ring(36, 36, 21, 25, 'bone').ring(36, 36, 13, 15, 'rust');
			for (let i = 0; i < 12; i++) {
				const a = (i + frame / 4) * Math.PI / 6;
				c.line(36 + Math.cos(a) * 15, 36 + Math.sin(a) * 15, 36 + Math.cos(a) * 30, 36 + Math.sin(a) * 30, tone('bone', 3), 4);
			}
			c.ball(36, 36, 8, 8, 'amber');
			break;
		case 'edge':
			for (let i = 0; i < 13; i++) {
				const x = 10 + (i * 7 + frame * 3) % 11, y = i * 5 + 4;
				c.rect(x, y, 40, 4, shadow).rect(x, y, 4, 4, tone('violet', 3));
				c.rect(x + 37, y, 3, 4, tone('rose', 3)).rect(x + 4, y, (i * 13 + frame * 9) % 29, 1, iron);
			}
			break;
	}
	frames[frame] = c.pix;
	return c.pix;
}

export const debris = Array.from({ length: 4 }, (_, i) => {
	const c = new Clay(17, 15);
	c.plate([[1, 6], [4 + i, 1], [12, 2], [16, 7 + i], [11, 13], [4, 11]], 'slate', { hi: 4 });
	c.plate([[1, 6], [8, 4], [12, 2], [16, 7 + i], [9, 9]], i % 2 ? 'rust' : 'slate', { hi: 3 });
	c.disc(6, 6, 2, tone('slate', 2)).dot(10, 3, tone('slate', 5));
	return c.pix;
});
