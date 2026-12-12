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
			break;
		case 'tides':
			planet(64, 123, 48, 'teal', 'blue');
			for (let y = 180; y < H; y++) {
				c.line(0, y, W, y, tone('teal', y > 196 ? 1 : 2));
				for (let i = 0; i < 20; i++) c.rect(roll(W), y, roll(14), 1, tone(i % 3 ? 'blue' : 'teal', 1 + roll(3)));
			}
			for (let i = 0; i < 52; i++) c.rect(42 + roll(49), 181 + roll(94), roll(13), 1, spark);
			break;
		case 'foundry':
			planet(120, 214, 105, 'coral', 'amber');
			for (let i = 0; i < 30; i++) spire(roll(W), 189 + roll(90), 7 + roll(16), 'amber');
			for (let i = 0; i < 14; i++) c.line(roll(W), 244 + roll(80), roll(W), 244 + roll(80), 1, 4);
			break;
		case 'dark':
			c.ring(99, 128, 44, 50, 'violet').disc(99, 128, 47, 1).disc(99, 129, 46, tone('slate', 1));
			for (let i = 0; i < 72; i++) {
				const x = roll(W), y = roll(H);
				c.line(x, y, x - 5, y + 17, steel).dot(x, y, tone('violet', 3));
			}
			break;
		case 'fall':
			c.ring(122, 145, 48, 68, 'rose').disc(122, 145, 52, 1);
			for (let r = 48; r < 143; r++) for (let x = -r; x < r; x++) {
				const y = Math.sqrt(r * r - x * x) * 0.14;
				c.dot(x + 122, 145 - x / 4 + y, tone(r < 65 ? 'amber' : 'rose', 4 - (r - 48) / 32 + rand(dice)));
				if (Math.abs(x) > 50) c.dot(x + 122, 145 - x / 4 - y, tone('violet', 2 + roll(3)));
			}
			break;
		case 'array':
			for (let i = 0; i < 17; i++) {
				const x = roll(W), y = 64 + roll(205), r = 7 + roll(29);
				c.plate([[x, y - r], [x + r / 2, y], [x, y + r], [x - r / 2, y]], 'blue', { hi: 3, tilt: 0.1 });
				c.plate([[x, y - r], [x, y + r], [x - r / 2, y]], 'silver', { lo: 1, hi: 4 });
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
			break;
		case 'clockwork':
			for (const [x, y, r] of [[46, 102, 39], [160, 139, 75], [40, 256, 83], [189, 263, 34]]) {
				for (let i = 0; i < 32; i++) {
					const a = PI * i / 16;
					c.line(x + cos(a) * (i % 4 ? r - 3 : 0), y + sin(a) * (i % 4 ? r - 3 : 0), x + cos(a) * (r + 6), y + sin(a) * (r + 6), tone('bone', 2), 5);
				}
				c.ring(x, y, r - 9, r, 'bone', { hi: 4 }).ball(x, y, 15, 15, 'amber');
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
			break;
	}
	skies.set(id, c.pix);
	return c.pix;
}
