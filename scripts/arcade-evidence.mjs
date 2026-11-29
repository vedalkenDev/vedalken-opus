import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Run against Vite dev. PLAYWRIGHT_PATH can point to a separate Playwright install's index.mjs.
// Set CHROME_CHANNEL=chrome to use installed Chrome instead of Playwright's bundled Chromium.
const { chromium } = await import(
	process.env.PLAYWRIGHT_PATH ? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright'
);
const [revision, ...requested] = process.argv.slice(2);
const screens = requested.length ? requested : ['title', 'hangar', 'tree', 'upgrade', 'pause', 'scores', 'initials', 'results'];
if (!revision || !/^[a-z\d-]+$/.test(revision)) {
	throw new Error('Usage: node scripts/arcade-evidence.mjs REVISION [title hangar fleet tree upgrade pause scores empty initials results art flight-fleet touch tree-actions motion]');
}

const base = process.env.ARCADE_URL ?? 'http://127.0.0.1:5173/';
const out = resolve('.impeccable/shots/cosmic-arcade', revision);
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
const log = [];

const sizes = [
	{ width: 1440, height: 900 },
	{ width: 390, height: 844, touch: true },
	{ width: 320, height: 568, touch: true },
	{ width: 667, height: 375, touch: true }
];
const sizeFilter = process.env.ARCADE_SIZES?.split(',');
const profiles = sizeFilter ? sizes.filter(({ width }) => sizeFilter.includes(String(width))) : sizes;
assert.ok(profiles.length, 'ARCADE_SIZES must include a supported viewport width');

try {
	for (const { width, height, touch } of profiles) {
		const label = `${width}x${height}`;
		const context = await browser.newContext({
			viewport: { width, height }, hasTouch: Boolean(touch), isMobile: Boolean(touch),
			reducedMotion: screens.includes('motion') ? 'no-preference' : 'reduce'
		});
		const page = await context.newPage();
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		const arcadeRequests = [];
		page.on('request', (request) => {
			if (request.url().includes('/Arcade.svelte')) arcadeRequests.push(request.url());
		});
		await page.addInitScript((dust) => {
			if (localStorage.getItem('cosmic-arcade:evidence')) return;
			localStorage.setItem('cosmic-arcade:evidence', '1');
			localStorage.setItem('cosmic-arcade:progress:v1', JSON.stringify({ dust, unlocked: ['twin', 'shield'] }));
			localStorage.setItem('cosmic-arcade:scores:v1', JSON.stringify([
				{ initials: 'ORX', score: 21780, reached: 12, victory: true, run: 9, at: 1 },
				{ initials: 'VES', score: 7620, reached: 6, victory: false, run: 5, at: 2 },
				{ initials: 'ASH', score: 4320, reached: 5, victory: false, run: 9, at: 3 }
			]));
		}, screens.includes('tree-actions') && screens.includes('touch') ? 256 : 128);

		// Keep the app's choices, scoring, rendering, and persistence paths live. Seed a cleared
		// formation or an ended run in this isolated browser so captures need no playthrough.
		if (screens.some((screen) => ['upgrade', 'initials', 'results', 'art', 'flight-fleet'].includes(screen))) {
			await page.route(/\/src\/lib\/arcade\/sim\.ts(?:\?t=\d+)?$/, async (route) => {
				if (new URL(route.request().url()).searchParams.has('evidenceOriginal')) return route.continue();
				const url = new URL(route.request().url());
				url.searchParams.set('evidenceOriginal', '1');
				const original = JSON.stringify(url.pathname + url.search);
				await route.fulfill({ contentType: 'text/javascript', body: `
					export * from ${original};
					import { createGame as makeGame, step as advance, END_DELAY, STEP } from ${original};
					export function createGame(...args) {
						const game = makeGame(...args);
						if (window.arcadeEvidence === 'upgrade') {
							game.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: 1 };
						}
						if (window.arcadeEvidence === 'loss' || window.arcadeEvidence === 'victory') {
							const victory = window.arcadeEvidence === 'victory';
							game.score = victory ? 28460 : 6140;
							game.reached = victory ? 'unwritten' : 4;
							game.stage = { kind: 'ended', outcome: victory ? 'victory' : 'defeat', t: END_DELAY, boss: null };
						}
						if (window.arcadeEvidence === 'roster') {
							game.stage = { kind: 'wave', wave: 1, formation: 1, diveIn: 100 };
							game.enemies = ['drone', 'wisp', 'warden', 'comet', 'moth', 'prism', 'fry'].map((kind, i) => ({
								id: i + 1, kind, hp: 4, slot: { x: i - 3, y: 2 }, x: 36 + i * 28, y: 90,
								motion: { kind: 'formation' }, flash: 0,
								dodge: { kind: 'ready' }, ward: { kind: 'open', t: 10 }
							}));
							game.nextId = 8;
							game.drops = ['rapid', 'spread', 'dash'].map((power, i) => ({ power, x: 72 + i * 48, y: 157 }));
						}
						if (['sentinel', 'manta', 'unwritten'].includes(window.arcadeEvidence)) {
							game.stage = { kind: 'banner', next: window.arcadeEvidence, t: 100 };
							advance(game, { x: 0, y: 0, fire: false }, STEP);
							game.stage.boss.y = 73;
							game.stage.boss.mood = { kind: 'fighting' };
						}
						return game;
					}
				` });
			});
		}

		const stage = page.getByRole('dialog', { name: 'Cosmic arcade' });
		const phase = async (kind) => {
			await page.locator(`dialog[open][data-phase="${kind}"]`).waitFor({ timeout: 8000 });
		};
		const button = (name) => stage.getByRole('button', { name, exact: typeof name === 'string' });
		const act = async (target) => touch ? target.tap() : target.click();
		const back = async () => {
			await page.keyboard.press('Escape');
			await phase('title');
		};
		const shot = async (name) => {
			await page.evaluate(() => document.fonts.ready);
			await page.mouse.move(0, 0);
			await page.screenshot({ path: resolve(out, `${name}-${label}.png`), scale: 'css', animations: 'disabled' });
			const metrics = await stage.evaluate((dialog) => {
				const panel = dialog.querySelector('.panel');
				const size = panel?.getBoundingClientRect();
				return {
					phase: dialog.dataset.phase,
					panel: size ? [Math.round(size.width), Math.round(size.height)] : null,
					overflowX: panel ? panel.scrollWidth - panel.clientWidth : 0,
					overflowY: panel ? panel.scrollHeight - panel.clientHeight : 0,
					scrollTop: panel?.scrollTop ?? 0,
					focus: dialog.contains(document.activeElement)
						? document.activeElement?.textContent?.trim().replace(/\s+/g, ' ')
						: null
				};
			});
			log.push({ label, screen: name, ...metrics });
		};

		await page.goto(base, { waitUntil: 'networkidle' });
		const helmet = page.getByRole('button', { name: 'Helmet' });
		await helmet.waitFor();
		assert.equal(arcadeRequests.length, 0, 'Arcade loads after the hidden sequence');
		const helmetStill = page.locator('img[src*="helmet-still"]');
		assert.equal(await helmetStill.count(), 1, 'Helmet still is in the initial page');
		assert.ok(await helmetStill.evaluate((image) => image.complete && image.naturalWidth > 0));
		if (touch) {
			for (let i = 0; i < 3; i++) await helmet.tap();
		} else {
			await helmet.focus();
			for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
		}
		assert.equal(await stage.isVisible(), false, 'Three activations keep the arcade hidden');
		if (touch) await helmet.tap();
		else await page.keyboard.press('Enter');
		if (screens.includes('motion')) {
			await phase('reveal');
			assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), false);
		}
		await phase('title').catch(async (error) => {
			throw new Error(JSON.stringify({ errors, arcadeRequests, status: await page.locator('.arcade-status').textContent() }), { cause: error });
		});
		assert.ok(arcadeRequests.length > 0, 'Arcade loads on the fourth activation');
		if (screens.includes('title')) await shot('title');

		if (screens.some((screen) => ['hangar', 'fleet', 'touch'].includes(screen))) {
			if (touch) await act(button(/^Hangar/));
			else {
				await page.keyboard.press('ArrowDown');
				assert.match(await page.locator(':focus').innerText(), /Hangar/i);
				await page.keyboard.press('Enter');
			}
			await phase('hangar');
			if (screens.includes('hangar')) await shot('hangar');
			const hulls = stage.locator('.hull-list button');
			assert.equal(await hulls.count(), 5);
			const portraits = new Set();
			for (let i = 0; i < 5; i++) {
				if (i > 0 && !touch) await page.keyboard.press('ArrowRight');
				else if (touch) await hulls.nth(i).tap();
				const id = await hulls.nth(i).getAttribute('data-hull');
				assert.equal(await hulls.nth(i).getAttribute('aria-pressed'), 'true');
				await page.waitForFunction((id) => document.querySelector('.hull-bay')?.getAttribute('data-hull') === id, id);
				const png = await stage.locator('.hull-portrait').evaluate((canvas) => canvas.toDataURL());
				assert.ok(!portraits.has(png), `${id} has a distinct game sprite`);
				portraits.add(png);
				if (screens.includes('fleet')) await shot(`fleet-${id}`);
			}
			if (screens.includes('touch')) {
				await act(button(/^Unlock/));
				assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cosmic-arcade:progress:v1')).fleet.selected), 'dodger');
			}
			await back();
		}

		if (screens.includes('tree') || screens.includes('tree-actions')) {
			await act(button('Skill tree'));
			await phase('tree');
			if (screens.includes('tree')) {
				await shot('tree');
				for (const branch of ['hull', 'salvage', 'flight', 'weapons']) {
					const tab = button(new RegExp(`^${branch}$`, 'i'));
					await act(tab);
					assert.equal(await tab.getAttribute('aria-pressed'), 'true');
					await shot(`tree-${branch}`);
				}
			}
			if (screens.includes('tree-actions')) {
				const node = button(/^Piercing rounds/i);
				await act(node);
				await act(button(/^Unlock/));
				await page.waitForFunction(() => document.activeElement?.matches('.node button[aria-pressed="true"]'));
				assert.equal(await node.evaluate((element) => element === document.activeElement), true);
				const purchased = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmic-arcade:progress:v1')));
				assert.ok(purchased.unlocked.includes('pierce'));
				await act(button(/^Refund all$/i));
				await page.waitForFunction(() => document.activeElement?.matches('.node button[aria-pressed="true"]'));
				const refunded = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmic-arcade:progress:v1')));
				assert.deepEqual(refunded.unlocked, []);
				assert.ok(refunded.dust > purchased.dust);
				await shot('tree-after-refund');
			}
			await back();
		}

		if (screens.includes('scores') || screens.includes('empty')) {
			await act(button(/^High scores/i));
			await phase('scores');
			assert.match(await stage.innerText(), /ORX/);
			if (screens.includes('scores')) await shot('scores');
			await back();
			if (screens.includes('empty')) {
				await page.evaluate(() => localStorage.removeItem('cosmic-arcade:scores:v1'));
				await act(button(/^High scores/i));
				await phase('scores');
				await shot('scores-empty');
				await back();
			}
		}

		if (screens.includes('pause') || screens.includes('touch')) {
			await act(button(/^Start/i));
			await phase('playing');
			if (screens.includes('touch') && touch) {
				const stick = await stage.locator('.stick').boundingBox();
				assert.ok(stick && stick.height >= 44, 'Touch joystick is available in flight');
				const cdp = await context.newCDPSession(page);
				const start = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
				await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
				await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, x: start.x + 22 }] });
				assert.match(await stage.locator('.knob').getAttribute('style'), /translate\([1-9]/);
				await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
				await act(button(/^Evade/i));
				await button(/cooling/i).waitFor();
				await shot('touch-flight');
			}
			if (touch) await act(button(/^Pause$/i));
			else await page.keyboard.press('KeyP');
			await phase('paused');
			if (screens.includes('pause')) await shot('pause');
			await act(button(/^Resume/i));
			await phase('playing');
			await page.keyboard.press('Escape');
			await phase('paused');
			await act(button(/quit to title/i));
			await phase('title');
		}

		if (screens.includes('upgrade')) {
			await page.evaluate(() => { window.arcadeEvidence = 'upgrade'; });
			await act(button(/^Start/i));
			await phase('upgrade');
			await shot('upgrade');
			await page.keyboard.press('Escape');
			await phase('paused');
			await act(button(/^Resume/i));
			await phase('upgrade');
			// Genuine input follows the existing protection against holding fire through an offer.
			await page.waitForTimeout(475);
			if (touch) await stage.locator('.choices button').first().tap();
			else await page.keyboard.press('Digit1');
			await phase('playing');
			await page.keyboard.press('Escape');
			await phase('paused');
			await act(button(/quit to title/i));
			await phase('title');
		}

		if (screens.includes('initials') || screens.includes('results')) {
			for (const outcome of ['loss', 'victory']) {
				await page.evaluate((variant) => { window.arcadeEvidence = variant; }, outcome);
				await act(button(/^Start/i));
				await phase('initials');
				if (screens.includes('initials') && outcome === 'loss') await shot('initials');
				await stage.getByRole('textbox', { name: /initials/i }).fill('ZX3');
				await act(button(/^Save$/i));
				await phase('results');
				assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('cosmic-arcade:scores:v1')).some(({ initials }) => initials === 'ZX3')));
				if (screens.includes('results')) await shot(`results-${outcome}`);
				if (outcome === 'victory') {
					await act(button(/^High scores/i));
					await phase('scores');
					assert.match(await stage.locator('[aria-current="true"]').innerText(), /ZX3/);
					if (screens.includes('results')) await shot('scores-highlight');
				}
				await back();
			}
		}

		if (screens.includes('art')) {
			for (const scenario of ['roster', 'sentinel', 'manta', 'unwritten']) {
				await page.evaluate((value) => { window.arcadeEvidence = value; }, scenario);
				await act(button(/^Start/i));
				await phase('playing');
				await page.waitForTimeout(100);
				await shot(`art-${scenario}`);
				await page.keyboard.press('Escape');
				await phase('paused');
				await act(button(/quit to title/i));
				await phase('title');
			}
		}

		if (screens.includes('flight-fleet')) {
			for (const id of ['basic', 'heavy', 'swift', 'twin', 'dodger']) {
				await page.evaluate((selected) => {
					window.arcadeEvidence = 'roster';
					const key = 'cosmic-arcade:progress:v1';
					const progress = JSON.parse(localStorage.getItem(key));
					progress.fleet = { unlocked: ['heavy', 'swift', 'twin', 'dodger'], selected };
					localStorage.setItem(key, JSON.stringify(progress));
				}, id);
				await act(button(/^Start/i));
				await phase('playing');
				await page.waitForTimeout(100);
				await shot(`flight-${id}`);
				await page.keyboard.press('Escape');
				await phase('paused');
				await act(button(/quit to title/i));
				await phase('title');
			}
		}

		if (screens.includes('touch') && touch && width === 667) {
			await act(button('Skill tree'));
			await phase('tree');
			const panel = stage.locator('.panel');
			const box = await panel.boundingBox();
			assert.ok(await panel.evaluate((el) => el.scrollHeight > el.clientHeight), 'Landscape skill tree has room to pan');
			const cdp = await context.newCDPSession(page);
			await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
			await cdp.send('Input.synthesizeScrollGesture', {
				x: Math.round(box.x + box.width * 0.8),
				y: Math.round(box.y + box.height * 0.8),
				yDistance: -96,
				gestureSourceType: 'touch',
				preventFling: true
			});
			await page.waitForFunction(() => document.querySelector('dialog[open] .panel.tree')?.scrollTop > 0, undefined, { timeout: 4000 });
			await shot('tree-scrolled');
			await back();
		}

		await page.keyboard.press('Escape');
		assert.equal(await stage.isVisible(), false);
		if (!touch) assert.equal(await helmet.evaluate((element) => element === document.activeElement), true);
		assert.deepEqual(errors, [], `Browser errors at ${label}`);
		await context.close();
	}
} finally {
	await browser.close();
	await writeFile(resolve(out, 'checks.json'), JSON.stringify(log, null, 2) + '\n');
}
console.log(`Saved ${log.length} captures to ${out}`);
