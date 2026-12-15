// Run from the project root with the same Playwright installation as arcade-evidence.mjs.
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { additionalWork, selectedWork } from '../src/lib/projects.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright');
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const url = file => pathToFileURL(resolve(file)).href;
const projects = [
	...selectedWork.filter(item => item.slug !== 'ai-training' && item.slug !== 'ascii-image-generator'),
	...additionalWork.filter(item => item.slug).map(item => ({
		...item, preview: item.image, discipline: item.contribution ?? (item.slug === 'mrbuild-landing' ? 'Design concept' : 'Web design')
	}))
];

try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
	await mkdir('static/share', { recursive: true });
	await page.goto(url('docs/brand/share.html'));
	await page.evaluate(() => Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())]));
	const paths = { home: 'social-preview', workshop: 'share/ai-training', recruiters: 'social-preview-recruiters' };
	for (const card of await page.locator('section').all()) {
		const id = await card.getAttribute('id');
		await card.screenshot({ path: `static/${paths[id] ?? 'share/' + id}.png` });
	}
	if (!process.argv.includes('--cards-only')) await generateRemainingAssets(page);
} finally {
	await browser.close();
}

async function generateRemainingAssets(page) {
	for (const name of ['cv', 'cv-fde']) {
		await page.goto(url(`docs/brand/${name}.html`));
		await page.evaluate(() => document.fonts.ready);
		const height = await page.locator('body').evaluate(el => el.getBoundingClientRect().height);
		if (height > 297 * 96 / 25.4) throw Error(`${name} exceeds one A4 page`);
		await page.pdf({ path: `static/luqmaan-sayed-${name}.pdf`, preferCSSPageSize: true, printBackground: true, tagged: true });
	}

	await page.setContent(`<!doctype html><style>
		@font-face{font-family:Space;src:url("${url('static/fonts/space-grotesk.woff2')}");font-weight:300 700}
		@font-face{font-family:Plex;src:url("${url('static/fonts/ibm-plex-mono.woff2')}")}
		body{margin:0;background:#050508;color:#e9f1ff;font:550 28px Space;letter-spacing:-1px}
		header,footer{position:absolute;left:60px;right:60px;display:flex;align-items:center;gap:18px}
		header{top:48px}footer{bottom:45px;font:21px Plex;letter-spacing:0;color:#abbcd3}
		footer:after{content:"";height:4px;flex:1;background:linear-gradient(90deg,#592aa4,#4277a2,#3fb6af,#91b9ec,#c18d5d,#d96350)}
		main{position:absolute;left:60px;top:140px;height:350px;width:470px;display:flex;flex-direction:column;justify-content:center}
		small{font:21px Plex;letter-spacing:0;color:#8ecaff}
		h1{font:600 79px/.99 Space;letter-spacing:-4px;margin:24px 0 0;text-wrap:balance}
		#art{position:absolute;left:548px;top:118px;width:638px;height:412px;object-fit:contain;object-position:center}
	</style>
	<header><img width="56" src="${url('static/brand/rom.svg')}">Cosmic Archive</header>
	<main><small></small><h1></h1></main><img id="art"><footer>Luqmaan Sayed · vedalken.dev</footer>`);
	for (const project of projects) {
		await page.evaluate(async ({ title, discipline, src }) => {
			const heading = document.querySelector('h1');
			heading.textContent = title;
			document.querySelector('small').textContent = discipline;
			document.querySelector('#art').src = src;
			heading.style.fontSize = '';
			await Promise.all([...document.images].map(img => img.decode()));
			await document.fonts.ready;
			for (let size = 78; heading.scrollWidth > heading.clientWidth && size >= 48; size--) heading.style.fontSize = size + 'px';
		}, { title: project.title, discipline: project.discipline, src: url('static' + project.preview) });
		await page.screenshot({ path: 'static/share/' + project.slug + '.png' });
	}
	const mark = await readFile('static/brand/rom.svg', 'utf8');
	for (const [path, size, inset] of [['static/brand/touch.png',180,24], ['static/favicon.png',128,0]]) {
		await page.setViewportSize({ width: size, height: size });
		await page.setContent(`<style>body{margin:${inset}px;background:${inset ? '#050508' : 'transparent'}}</style>${mark}`);
		await page.screenshot({ path, omitBackground: !inset });
	}
}
