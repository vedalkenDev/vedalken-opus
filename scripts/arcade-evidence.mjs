// Run after npm run build. Set PLAYWRIGHT_PATH and CHROME_CHANNEL for a separate Chrome install.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright');
const folder = resolve(process.env.ARCADE_SHOTS ?? 'media/verification');
await mkdir(folder, { recursive: true });
const out = await mkdtemp(folder + '/shooter-');
console.log(out);
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const baseURL = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
const errors = [];
async function flight(width, height, touch) {
	const context = await browser.newContext({ baseURL, viewport: { width, height }, hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
	const page = await context.newPage();
	page.setDefaultTimeout(8000);
	page.on('pageerror', e => errors.push(String(e)));
	page.on('response', r => {
		if (r.status() >= 400 && r.url().startsWith(baseURL) && !r.url().includes('/_vercel/')) errors.push(r.status() + ' ' + r.url());
	});
	const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
	const click = name => touch ? button(name).tap() : button(name).click();
	const shot = name => page.screenshot({ path: out + '/' + width + '-' + name + '.png' });
	await context.tracing.start({ screenshots: true, snapshots: true });
	try {
		await page.goto('/');
		await page.locator('.helmet-still.painted').waitFor({ state: 'attached' });
		const helmet = button(/helmet/i);
		const activate = () => touch ? helmet.tap() : helmet.press('Enter');
		for (let i = 0; i < 3; i++) await activate();
		assert.equal(await page.getByRole('dialog').count(), 0);
		await activate();
		await click('Play Cosmic Arcade');
		await button('Start').waitFor();
		await button('Sound off').waitFor();
		await shot('deck');
		await click('Sound off');
		await click('Sound on');
		await click('Next sector');
		await page.getByText('Glass Tides', { exact: true }).waitFor();
		await click('Previous sector');
		await click(/^Hangar/);
		await shot('hangar');
		await click('Test flight');
		await page.getByLabel(/flight demonstration/).waitFor();
		await click('Back to bay');
		await click(/Flight deck/);
		if (touch) await click('Start');
		else await button('Start').press('Enter');
		await button('Pause').waitFor();
		const canvas = page.locator('dialog canvas[aria-label^="Flight controls"]:visible');
		await canvas.waitFor();
		await shot('brief');
		const r = await canvas.boundingBox();
		assert(r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height);
		const session = await context.newCDPSession(page);
		const move = (type, x = 0.5) => session.send('Input.dispatchTouchEvent', {
			type, touchPoints: type === 'touchEnd' ? [] : [{ x: r.x + r.width * x, y: r.y + r.height * 0.92 }]
		});
		// The 3 by 3 white cockpit is the pilot's hit marker, even when banked.
		const pilotX = () => canvas.evaluate(el => {
			const pixels = el.getContext('2d').getImageData(0, 239, 240, 81).data;
			const white = i => pixels[i * 4] === 239 && pixels[i * 4 + 1] === 250 && pixels[i * 4 + 2] === 255;
			for (let i = 241; i < 240 * 80; i++) if ([0, -1, 1, -240, 240, -241, 241, -239, 239].every(d => white(i + d))) return i % 240;
			return -1;
		});
		if (touch) {
			await move('touchStart');
			await move('touchMove', 0.76);
		} else {
			await page.keyboard.down('Space');
			await page.keyboard.down('ArrowRight');
		}
		await page.waitForTimeout(520);
		if (!touch) await page.keyboard.up('ArrowRight');
		assert(await pilotX() > 145, 'Pilot moved to the right');
		await page.getByRole('status').filter({ hasText: 'First Contact' }).waitFor({ state: 'hidden' });
		for (let i = 0; i < 5; i++) {
			if (touch) await move('touchMove', 0.76 - i * 0.11);
			else if (!i) await page.keyboard.down('ArrowLeft');
			await page.waitForTimeout(200);
		}
		if (!touch) await page.keyboard.up('ArrowLeft');
		await shot('play');
		assert(await pilotX() > 0 && await pilotX() < 130, 'Pilot crossed the middle');
		if (touch) await move('touchEnd');
		else await page.keyboard.up('Space');
		await page.getByText(/[1-9]\d* destroyed/).waitFor();
		if (touch) await click('Pause');
		else await page.keyboard.press('Escape');
		await button('Resume').waitFor();
		const paused = await canvas.evaluate(el => el.toDataURL());
		await shot('paused');
		await page.waitForTimeout(250);
		assert.equal(await canvas.evaluate((el, snapshot) => el.toDataURL() === snapshot, paused), true);
		await click('Resume');
		await page.waitForTimeout(300);
		assert.equal(await canvas.evaluate((el, snapshot) => el.toDataURL() !== snapshot, paused), true);
		await click('Pause');
		await click('Leave run');
		await click(/^Wave chart/);
		await shot('chart');
		await click(/The Wreckwright/);
		await click('Fly solo');
		await page.waitForTimeout(5600);
		await shot('guardian');
		await click('Pause');
		await click('Leave run');
		if (!touch) {
			await click(/^Assist off/);
			await click(/^Wave chart/);
			await click(/First Contact/);
			await click('Fly solo');
			await button('Pause').waitFor();
			await page.keyboard.down('Space');
			for (let i = 0; i < 52 && !await button('Play again').isVisible(); i++) {
				const key = i % 2 ? 'ArrowLeft' : 'ArrowRight';
				await page.keyboard.down(key);
				await page.waitForTimeout(i ? 1330 : 650);
				await page.keyboard.up(key);
			}
			await page.keyboard.up('Space');
			await page.getByText('Mission complete', { exact: true }).waitFor();
			await page.getByLabel('Initials', { exact: true }).fill('A91');
			await click('Save score');
			await page.getByText('Score saved').waitFor();
			await shot('victory');
			await page.reload();
			await page.locator('.helmet-still.painted').waitFor({ state: 'attached' });
			for (let i = 0; i < 4; i++) await activate();
			await click('Play Cosmic Arcade');
			await click('High scores');
			await page.getByText('A91', { exact: false }).waitFor();
			await shot('saved');
			await click('Return to flight deck');
			await click(/^Hangar/);
			await click(/^Module shop/);
			await click(/Capacitor · Buy/);
			await button(/Capacitor · Owned/).waitFor();
			await click(/Flight deck/);
		}
		await click('Back to arcade');
		await button('Play Cosmic Arcade').waitFor();
		await click(/Return to site/);
		await page.getByRole('dialog').waitFor({ state: 'hidden' });
		assert.deepEqual(errors, []);
		console.log(width, 'passed');
	} catch (e) {
		await shot('failure');
		console.error(width, errors);
		throw e;
	} finally {
		await context.tracing.stop({ path: out + '/' + width + '.zip' });
		await context.close();
	}
}
try {
	browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
	const results = await Promise.allSettled([flight(1280, 900, false), flight(390, 844, true)]);
	for (const r of results) if (r.status === 'rejected') throw r.reason;
} finally {
	await browser?.close();
	await server.close();
	await writeFile(out + '/errors.json', JSON.stringify(errors));
}
