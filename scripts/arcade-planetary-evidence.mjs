// Supplemental contact sheets, separate from the unseeded production browser journey.
// Run with the same PLAYWRIGHT_PATH and CHROME_CHANNEL as arcade-evidence.mjs.
import { mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright');
const folder = resolve(process.env.ARCADE_SHOTS ?? 'media/verification');
await mkdir(folder, { recursive: true });
const out = await mkdtemp(folder + '/sectors-');
console.log(out);
const bundle = await build({
	configFile: false, publicDir: false, logLevel: 'error',
	build: { write: false, lib: { entry: resolve('tests/arcade-scenes.ts'), formats: ['iife'], name: 'scenes' } }
});
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 640 } });
	await page.addScriptTag({ content: bundle[0].output[0].code });
	for (const index of [9,0,1,2,3,4,5,6,7,8]) {
		await page.evaluate(i => window.scenes.paint(i), index);
		await page.screenshot({ path: out + '/' + (index === 9 ? 'guardians' : 'wave-' + (index + 1)) + '.png' });
	}
} finally {
	await browser.close();
}
