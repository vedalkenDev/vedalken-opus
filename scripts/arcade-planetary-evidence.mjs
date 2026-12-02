import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH
	? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright');
const url = process.env.ARCADE_URL ?? 'http://127.0.0.1:5173/';
const out = resolve(process.env.ARCADE_SHOTS ?? '.impeccable/shots/cosmic-arcade/planetary');
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
const pages = [];

// Intercept Vite's module in the test browser only. Fixtures skip travel to a scene;
// the mounted component still renders, handles input, awards dust and writes the score.
async function instrument(page) {
	await page.route(/\/src\/lib\/arcade\/sim\.ts(?:\?.*)?$/, async (route) => {
		const original = new URL(route.request().url());
		if (original.searchParams.has('original')) return route.continue();
		original.searchParams.set('original', '1');
		const source = JSON.stringify(original.pathname + original.search);
		await route.fulfill({ contentType: 'text/javascript', body: `
			export * from ${source};
			import * as sim from ${source};
			const qa = window.arcadeQA = { sim, game: null, hold: false };
			export function createGame(seed, mods, hull) {
				return qa.game = sim.createGame(7, mods, hull);
			}
			export function step(g, input, dt) {
				if (!qa.hold) sim.step(g, input, dt);
			}
		` });
	});
}

async function check(width, height, touch, reducedMotion) {
	const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion });
	try {
		const page = await context.newPage();
		const errors = [];
		page.on('pageerror', (err) => errors.push(err.message));
		page.setDefaultTimeout(12000);
		await instrument(page);
		await page.addInitScript(() => {
			localStorage.setItem('cosmic-arcade:progress:v1', JSON.stringify({
				dust: 170, unlocked: ['twin', 'shield', 'rail'], fleet: { unlocked: ['heavy', 'twin'], selected: 'heavy' }
			}));
		});
		await page.goto(url, { waitUntil: 'networkidle' });
		const helmet = page.getByRole('button', { name: 'Helmet', exact: true });
		for (let i = 0; i < 4; i++) await (touch ? helmet.tap() : helmet.press('Enter'));
		await page.getByRole('button', { name: 'Play Cosmic Arcade' }).click().catch(async error => {
			console.error(await page.locator('[aria-live]').allTextContents(), errors);
			throw error;
		});
		const shooter = page.locator('.arcade[data-phase]');
		const phase = (kind) => page.locator(`.arcade[data-phase="${kind}"]`).waitFor();
		const button = (name) => shooter.getByRole('button', { name, exact: true });
		const press = async (name) => touch ? button(name).tap() : button(name).click();
		const shots = [];
		const snap = async (scene) => {
			await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
			const file = `${width}-${height}-${reducedMotion}-${scene}.png`;
			await page.screenshot({ path: resolve(out, file), scale: 'css' });
			const panel = shooter.locator('.panel');
			const lines = await panel.count() ? await panel.innerText() : await shooter.locator('[aria-live]').innerText();
			const actions = await shooter.getByRole('button').allTextContents();
			shots.push({ scene, file, lines: lines.trim().split(/\n+/), actions: actions.map((s) => s.trim()) });
		};
		await phase('title');
		await page.waitForTimeout(300);
		await snap('title');
		await press('Pilot menu');
		await snap('pilot');
		await press('High scores');
		await snap('empty-scores');
		await press('Back');
		await press('Loadout');
		await snap('loadout');
		await press('Upgrade shop');
		await snap('shop');
		await press('Unlock for 50 stardust');
		assert.ok(await button('Unlocked').isDisabled());
		await press('Back');
		await press('Stardust');
		await snap('wallet');
		assert.match(await shooter.innerText(), /335 stardust/);
		await press('Refund shop unlocks');
		assert.match(await shooter.innerText(), /385 stardust/);
		await press('Back');
		await press('Hangar');
		await snap('hangar');
		await shooter.getByRole('combobox', { name: 'Ship' }).selectOption('twin');
		await press('Equip ship');
		await press('Back');
		await press('Back');
		await press('Back');
		await press('Start');
		await phase('playing');
		await page.evaluate(() => {
			const q = window.arcadeQA;
			q.hold = true;
			q.game.stage.t = 0.8;
		});
		await snap('wave');
		await page.evaluate(() => {
			const q = window.arcadeQA;
			q.hold = false;
			q.game.stage.t = 10;
		});
		await page.waitForFunction(() => window.arcadeQA.game.stage.kind === 'wave');
		if (touch) {
			const stick = await shooter.locator('.stick').boundingBox();
			const left = await shooter.getByRole('button', { name: 'Dash left' }).boundingBox();
			const right = await shooter.getByRole('button', { name: 'Dash right' }).boundingBox();
			assert.ok(left.x + left.width < stick.x && right.x > stick.x + stick.width);
			assert.ok(stick.width >= 44 && left.width >= 44 && right.width >= 44);
		}
		await press('Pause');
		await snap('pause');
		await press('Settings');
		await snap('settings');
		await press('Sound');
		const master = shooter.getByRole('button', { name: /^sound:/i });
		if (await master.getAttribute('aria-pressed') === 'false') await master.click();
		assert.equal(await shooter.getByRole('button').count(), 4);
		await snap('sound');
		await press('Back');
		await press('Flight controls');
		await snap('controls');
		await press('Back');
		await press('Back');
		await press('Leave run');
		await snap('leave');
		await press('Back');
		await press('Resume');
		await page.evaluate(() => { window.arcadeQA.game.enemies = []; });
		await phase('upgrade');
		const choices = shooter.locator('.choices button');
		assert.equal(await choices.count(), 3);
		assert.equal(await shooter.getByRole('button').count(), 3);
		const names = await choices.allTextContents();
		await snap('upgrade');
		await page.keyboard.press('Escape');
		await phase('paused');
		await press('Resume');
		await phase('upgrade');
		assert.deepEqual(await choices.allTextContents(), names);
		await page.waitForTimeout(480);
		if (touch) await choices.first().tap();
		else await page.keyboard.press('1');
		await phase('playing');

		for (const [scene, wave, formation] of [
			['regroup', 1, 2], ['first-world', 2, 1], ['second-world', 5, 1], ['third-world', 8, 1],
			['belt', 4, 1], ['wake', 7, 1]
		]) {
			await page.evaluate(({ wave, formation }) => {
				const q = window.arcadeQA;
				q.hold = true;
				const next = { wave, formation };
				q.game.stage = { kind: 'banner', next, t: 0.5 };
				q.game.events = [{ kind: 'banner', next }];
			}, { wave, formation });
			await snap(scene);
		}
		for (const boss of ['glass', 'cinder', 'haze', 'sentinel', 'manta', 'unwritten']) {
			await page.evaluate((id) => {
				const q = window.arcadeQA;
				const g = q.game;
				q.hold = true;
				g.reached = 8;
				g.enemies = [];
				g.bullets = [];
				g.drops = [];
				g.stage = { kind: 'banner', next: id, t: 0.9 };
				g.events = [{ kind: 'banner', next: id }];
			}, boss);
			await snap(boss + '-banner');
			if (!['glass', 'cinder', 'haze'].includes(boss)) continue;
			await page.evaluate(() => {
				const { sim, game: g } = window.arcadeQA;
				const idle = { x: 0, y: 0, fire: false };
				g.stage.t = 10;
				sim.step(g, idle, sim.STEP);
				const b = g.stage.boss;
				for (let i = 0; i < 200 && b.mood.kind === 'arriving'; i++) sim.step(g, idle, sim.STEP);
				b.phase = 2;
				b.beat = 3;
				while (b.move.kind !== 'warning' || b.move.t < 0.8) sim.step(g, idle, sim.STEP);
			});
			await snap(boss + '-warning');
			await page.evaluate(() => {
				const { sim, game: g } = window.arcadeQA;
				const b = g.stage.boss;
				while (b.move.kind !== 'strike' || b.move.t < 0.95) sim.step(g, { x: 0, y: 0, fire: false }, sim.STEP);
			});
			await snap(boss + '-strike');
			await page.evaluate(() => {
				const { sim, game: g } = window.arcadeQA;
				while (g.stage.boss.move.kind !== 'rest') sim.step(g, { x: 0, y: 0, fire: false }, sim.STEP);
			});
			await snap(boss + '-recovery');
		}
		for (const outcome of ['defeat', 'victory']) {
			await page.evaluate((outcome) => {
				const q = window.arcadeQA;
				q.hold = true;
				q.game.stage = { kind: 'ended', outcome, boss: null, t: 0.5 };
				q.game.score = outcome === 'victory' ? 14200 : 1540;
				q.game.reached = outcome === 'victory' ? 'unwritten' : 3;
			}, outcome);
			await snap(outcome + '-ending');
			await page.evaluate(() => {
				const q = window.arcadeQA;
				q.game.stage.t = q.sim.END_DELAY;
				q.hold = false;
			});
			await phase('initials');
			assert.equal(await shooter.getByRole('button').count(), 2);
			await snap(outcome + '-initials');
			await shooter.getByRole('textbox').fill('FLY');
			await press('Save');
			await phase('results');
			await snap(outcome);
			await press('Run report');
			await snap(outcome + '-report');
			await press('High scores');
			await snap(outcome + '-scores');
			assert.match(await shooter.getByRole('combobox').inputValue(), /^0$/);
			await shooter.locator('.menu button.primary').click();
			assert.match(await shooter.innerText(), /Reached/);
			await snap(outcome + '-record');
			await press('Back');
			await press('Back');
			await phase('report');
			await press('Title');
			if (outcome === 'defeat') await press('Start');
		}
		await press('Back to arcade');
		await page.getByRole('button', { name: 'Play Cosmic Arcade' }).waitFor();
		assert.deepEqual(errors, []);
		pages.push({ width, height, motion: reducedMotion, shots });
		console.log(`${width}×${height}, ${reducedMotion}: ${shots.length} shooter captures`);
	} finally {
		await context.close();
	}
}
try {
	for (const [w, h, touch] of [[1280, 800, false], [360, 640, true]]) {
		for (const motion of ['no-preference', 'reduce']) await check(w, h, touch, motion);
	}
	await writeFile(resolve(out, 'screens.json'), JSON.stringify(pages, null, 2) + '\n');
} finally {
	await browser.close();
}
