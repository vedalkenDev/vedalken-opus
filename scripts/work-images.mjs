// Run with cwebp after replacing project artwork. Full-size originals stay available for inspection.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { basename, extname } from 'node:path';

const archive = readdirSync('static/work/additional').filter(file => file.endsWith('.webp')).map(file => 'additional/' + file);
const previews = [
	...archive, 'plancheck/inspection.jpg', 'toolmac/storefront.webp',
	'ai-training/show-and-tell.webp', 'ascii-image-generator/riso.webp'
];
mkdirSync('static/thumbs', { recursive: true });
for (const file of [...previews, 'mip/live-desktop.webp', 'mip/figma-hero.webp']) {
	const widths = previews.includes(file) ? [192, 384, 768] : [768];
	for (const width of widths) {
		execFileSync('cwebp', [
			'-quiet', '-resize', String(width), '0', '-q', width === 192 ? '76' : '82', '-m', '6',
			'static/work/' + file, '-o', `static/thumbs/${basename(file, extname(file))}-${width}.webp`
		]);
	}
}
