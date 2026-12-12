/** Paints the shooter's sprite grids to one PNG without a browser: node scripts/arcade-sheet.mjs out.png [scale] */
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { PALETTE } from '../src/lib/arcade/pixel.ts';
import * as cast from '../src/lib/arcade/sprites.ts';
import * as bosses from '../src/lib/arcade/boss-art.ts';

const sprites = { ...cast, ...bosses };
const [out = 'sheet.png', scaleArg = '4', only] = process.argv.slice(2);
const scale = Number(scaleArg);
const isPix = (v) => v && v.data instanceof Uint8Array;
const collect = (v) => (isPix(v) ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(collect) : []);

const rows = Object.entries(sprites).filter(([name]) => !only || name.includes(only)).map(([, v]) => collect(v)).filter((r) => r.length);
const W = 360;
const placed = [];
let y = 4;
for (const row of rows) {
	let x = 4;
	let tall = 0;
	for (const pix of row) {
		if (x + pix.w > W - 4) { x = 4; y += tall + 4; tall = 0; }
		placed.push({ pix, x, y });
		x += pix.w + 4;
		tall = Math.max(tall, pix.h);
	}
	y += tall + 8;
}

const w = W * scale;
const h = y * scale;
const raw = Buffer.alloc((w * 3 + 1) * h);
const put = (px, py, hex) => {
	const n = parseInt(hex.slice(1), 16);
	for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
		const at = (py * scale + sy) * (w * 3 + 1) + 1 + (px * scale + sx) * 3;
		raw[at] = n >> 16; raw[at + 1] = (n >> 8) & 255; raw[at + 2] = n & 255;
	}
};
for (let py = 0; py < y; py++) for (let px = 0; px < W; px++) put(px, py, '#101420');
for (const { pix, x, y: top } of placed) {
	for (let py = 0; py < pix.h; py++) for (let px = 0; px < pix.w; px++) {
		const index = pix.data[py * pix.w + px];
		if (index) put(x + px, top + py, PALETTE[index]);
	}
}
const chunk = (type, data) => {
	const body = Buffer.concat([Buffer.from(type), data]);
	const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
	const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
	return Buffer.concat([len, body, crc]);
};
const head = Buffer.alloc(13);
head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`${placed.length} sprites, ${w}x${h}`);
