import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(
	process.env.PLAYWRIGHT_PATH ? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright'
);
const url = process.env.ARCADE_URL ?? 'http://127.0.0.1:5173/';
const baseline = process.env.ARCADE_BASELINE_URL;
const out = resolve('.impeccable/shots/cosmic-arcade/planetary');
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
const phones = [[320, 568], [390, 844], [667, 375], [844, 390]];
const metrics = [];

function viewport(width, height, touch = true) {
	return { viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' };
}

const phase = (page, state) => page.locator(`dialog[open][data-phase="${state}"]`).waitFor();
const button = (page, name) => page.getByRole('dialog').getByRole('button', { name, exact: typeof name === 'string' });
const shot = (page, name) => page.screenshot({ path: resolve(out, name + '.png'), animations: 'disabled', scale: 'css' });

async function launch(page, origin, touch = true) {
	const arcadeRequests = [];
	page.on('request', (request) => { if (request.url().includes('/Arcade.svelte')) arcadeRequests.push(request.url()); });
	await page.goto(origin, { waitUntil: 'networkidle' });
	const helmet = page.getByRole('button', { name: 'Helmet' });
	await helmet.waitFor();
	assert.equal(arcadeRequests.length, 0, 'Only the home page has loaded');
	const activate = () => touch ? helmet.tap() : helmet.press('Enter');
	for (let i = 0; i < 3; i++) await activate();
	assert.equal(arcadeRequests.length, 0, 'Three activations leave the arcade unloaded');
	await activate();
	await phase(page, 'title');
	assert.ok(arcadeRequests.length > 0, 'The fourth activation loads the arcade');
}

async function layout(origin, revision, width, height) {
	const page = await browser.newPage(viewport(width, height));
	try {
		await launch(page, origin);
		await button(page, /^Start/).tap();
		await phase(page, 'playing');
		await page.waitForTimeout(2750);
		const size = await page.locator('.screen > canvas').evaluate((canvas) => {
			const { x, y, width, height } = canvas.getBoundingClientRect();
			const stick = document.querySelector('.stick').getBoundingClientRect();
			return { canvas: [width, height], position: [x, y], backing: [canvas.width, canvas.height], joystick: [stick.width, stick.height] };
		});
		assert.ok(size.canvas[0] > 0 && size.canvas[1] > 0);
		if (revision === 'after') {
			const pause = await button(page, 'Pause').boundingBox();
			assert.ok(pause && pause.width >= 44 && pause.height >= 44);
			assert.ok(pause.x + pause.width <= width && pause.y + pause.height <= height);
			assert.ok(size.joystick.every((length) => length >= 44));
		}
		metrics.push({ revision, viewport: [width, height], ...size });
		await shot(page, `${revision}-${width}x${height}`);
	} finally {
		await page.close();
	}
}

/** Observe the real game object through a Vite test import. The assisted pilot uses step and normal collisions. */
async function instrument(page) {
	await page.route(/\/src\/lib\/arcade\/sim\.ts(?:\?[^#]*)?$/, async (route) => {
		const original = new URL(route.request().url());
		if (original.searchParams.has('evidenceOriginal')) return route.continue();
		original.searchParams.set('evidenceOriginal', '1');
		const source = JSON.stringify(original.pathname + original.search);
		await route.fulfill({ contentType: 'text/javascript', body: `
			export * from ${source};
			import { createGame as make, step as advance, isPlanetBoss, SHIP_EDGE, W, ZONE_TOP, ZONE_BOTTOM, ZONE_MID, RING_R } from ${source};
			import { sleetX } from '/src/lib/arcade/planets.ts';
			const qa = window.arcadeQA = { g: null, pilot: false, gate: '', marks: [], bosses: [], planetLosses: 0 };
			export function createGame(_, mods, hull) {
				qa.g = make(7, mods, hull);
				return qa.g;
			}
			const clamp = (x) => Math.max(-1, Math.min(1, x));
			function steer(g) {
				const ship = g.ship;
				const boss = g.stage.kind === 'boss' ? g.stage.boss : null;
				let x = W / 2;
				let y = ZONE_BOTTOM - 6;
				if (boss) {
					x = boss.x;
					if (boss.id === 'sentinel') {
						const down = Math.sin(boss.spin) >= 0 ? boss.spin : boss.spin + Math.PI;
						x += Math.cos(down) * RING_R * 0.8;
					}
					if (isPlanetBoss(boss) && boss.move.kind !== 'rest') {
						const attack = boss.move.attack;
						if (attack.kind === 'rake') y = attack.gap;
						if (attack.kind === 'craters') {
							y = attack.rings[0].y > (ZONE_TOP + ZONE_BOTTOM) / 2 ? ZONE_TOP + 5 : ZONE_BOTTOM - 5;
						}
						if (attack.kind === 'pods') {
							x = [SHIP_EDGE, 51, 74, 97, 120, 143, 166, 189, W - SHIP_EDGE]
								.filter((lane) => attack.pods.every((pod) => pod.hp <= 0 || Math.abs(pod.x - lane) >= 18))
								.sort((a, b) => Math.abs(a - boss.x) - Math.abs(b - boss.x))[0];
						}
						if (attack.kind === 'sleet') {
							y = ZONE_MID + 20;
							x = sleetX(attack.lull, attack.dir, y);
						}
						if (attack.kind === 'dayside') x = attack.edge - attack.side * 26;
						if (attack.kind === 'toll') {
							const { origin, cloud } = attack;
							y = ZONE_MID;
							x = origin.x + ((cloud.x - origin.x) * (ZONE_MID - origin.y)) / (cloud.y - origin.y);
						}
					}
				} else {
					let best = Infinity;
					for (const foe of g.enemies) {
						const distance = Math.abs(ship.x - foe.x) + (foe.y < 0 ? 999 : 0);
						if (distance < best) { x = foe.x; best = distance; }
					}
				}
				return { x: clamp((x - ship.x) / 6), y: clamp((y - ship.y) / 6), fire: true };
			}
			export function step(g, input, dt) {
				if (!qa.pilot) return advance(g, input, dt);
				if (qa.gate) return;
				for (let i = 0; i < 150; i++) {
					const boss = g.stage.kind === 'boss' ? g.stage.boss : null;
					const planetaryBoss = boss && isPlanetBoss(boss);
					if (g.ship.kind === 'alive') g.ship.invuln = planetaryBoss ? 0 : 1;
					const before = g.events.length;
					advance(g, steer(g), dt);
					for (const event of g.events.slice(before)) {
						if (event.kind === 'bossDown') qa.bosses.push(event.boss);
						if (event.kind === 'down' && planetaryBoss) qa.planetLosses++;
						const key = event.kind === 'anomaly' ? 'field-' + event.planet
							: event.kind === 'planetAttack' ? 'boss-' + event.planet : '';
						if (key && !qa.marks.includes(key)) {
							qa.marks.push(key);
							qa.gate = key;
						}
						if (event.kind === 'formationCleared') return;
					}
					if (qa.gate || g.stage.kind === 'ended') return;
				}
			}
		` });
	});
}

async function seedStorage(page) {
	await page.addInitScript(() => {
		if (localStorage.getItem('cosmic-arcade:progress:v1')) return;
		localStorage.setItem('cosmic-arcade:progress:v1', JSON.stringify({
			dust: 260, unlocked: ['twin', 'pierce', 'shield'], fleet: { unlocked: ['dodger', 'twin'], selected: 'dodger' }
		}));
		localStorage.setItem('cosmic-arcade:scores:v1', JSON.stringify([
			{ initials: 'NIN', score: 24000, reached: 8, victory: false, run: 9, at: 2 },
			{ initials: 'OLD', score: 15000, reached: 6, victory: true, at: 1 }
		]));
	});
}

async function touchControls(page, width, height) {
	await button(page, /^Start/).tap();
	await phase(page, 'playing');
	const cdp = await page.context().newCDPSession(page);
	const stick = await page.locator('.stick').boundingBox();
	const center = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
	const initial = await page.evaluate(() => window.arcadeQA.g.ship.x);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...center, x: center.x + 24 }] });
	await page.waitForFunction((x) => window.arcadeQA.g.ship.x > x + 8, initial);
	assert.match(await page.locator('.knob').getAttribute('style'), /translate\([1-9]/);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await page.waitForFunction(() => document.querySelector('.knob').style.transform === 'translate(0px, 0px)');
	await button(page, 'Evade').tap();
	await button(page, /^Evade.*cooling/i).waitFor();
	await page.evaluate(() => {
		const { g } = window.arcadeQA;
		g.drops.push({ x: g.ship.x, y: g.ship.y, power: 'dash' });
	});
	await button(page, 'Dash').waitFor();
	await button(page, 'Dash').tap();
	await page.waitForFunction(() => window.arcadeQA.g.dash.cooldown > 0 && window.arcadeQA.g.dash.direction.x > 0.9);
	await button(page, /^Dash.*cooling/i).waitFor();
	for (const control of await page.locator('.flight-actions button').all()) {
		const r = await control.boundingBox();
		assert.ok(r && r.width >= 44 && r.height >= 44 && r.x >= 0 && r.x + r.width <= width && r.y + r.height <= height);
	}
	await shot(page, `controls-${width}x${height}`);
	await button(page, 'Pause').tap();
	await phase(page, 'paused');
	assert.ok(await button(page, /^sound:/i).isVisible());
	await button(page, /^Resume/).tap();
	await phase(page, 'playing');
	await button(page, 'Pause').tap();
	await button(page, /quit to title/i).tap();
	await phase(page, 'title');
}

async function flightRoute(page, width, height) {
	await page.evaluate(() => { window.arcadeQA.pilot = true; });
	await button(page, /^Start/).tap();
	const offers = [];
	const captures = [];
	while (true) {
		const stop = await page.waitForFunction(() => {
			const gate = window.arcadeQA.gate;
			const phase = document.querySelector('.arcade').dataset.phase;
			return gate || (['upgrade', 'initials', 'results'].includes(phase) ? phase : false);
		}).then((handle) => handle.jsonValue());
		if (stop === 'initials' || stop === 'results') break;
		if (stop !== 'upgrade') {
			await shot(page, `${stop}-${width}x${height}`);
			captures.push(stop);
			await page.evaluate(() => { window.arcadeQA.gate = ''; });
			continue;
		}
		const cards = page.locator('.choices button');
		assert.equal(await cards.count(), 3);
		assert.equal(await cards.locator('.choice-icon').count(), 3);
		offers.push(await page.locator('#arcade-upgrade-help').innerText());
		if (offers.length === 1) await shot(page, `upgrade-${width}x${height}`);
		await page.waitForTimeout(500);
		await cards.first().tap();
		await phase(page, 'playing');
	}
	assert.equal(offers.length, 18);
	assert.equal(new Set(offers).size, 18);
	assert.deepEqual(captures.toSorted(), ['boss-cinder', 'boss-glass', 'boss-haze', 'field-cinder', 'field-glass', 'field-haze']);
	const route = await page.evaluate(() => {
		const { g, bosses, planetLosses } = window.arcadeQA;
		return { worlds: g.encounters.worlds, outcome: g.stage.outcome, bosses, planetLosses };
	});
	assert.deepEqual(route.bosses, [route.worlds[2], 'sentinel', route.worlds[5], 'manta', route.worlds[8], 'unwritten']);
	assert.equal(route.outcome, 'victory');
	assert.equal(route.planetLosses, 0, 'The scripted pilot dodges the three bosses without invulnerability');
	await page.getByRole('textbox', { name: 'Your initials' }).fill('NEW');
	await button(page, 'Save').tap();
	await phase(page, 'results');
	await shot(page, `victory-${width}x${height}`);
	await button(page, /^high scores/i).tap();
	await phase(page, 'scores');
	const pilots = await page.locator('.board li > span:nth-child(2)').allTextContents();
	assert.deepEqual(pilots.map((name) => name.replace(/^Pilot\s*/, '')), ['NEW', 'NIN', 'OLD']);
	assert.match(await page.locator('.board li[aria-current="true"] > span:nth-child(2)').textContent(), /^Pilot\s*NEW$/);
	await shot(page, `scores-${width}x${height}`);
}

try {
	if (!process.argv.includes('--skip-layout')) {
		for (const [width, height] of phones) {
			if (baseline) await layout(baseline, 'before', width, height);
			await layout(url, 'after', width, height);
		}
		await writeFile(resolve(out, 'viewport.json'), JSON.stringify(metrics, null, 2) + '\n');
	}

	for (const [width, height] of [[320, 568], [667, 375], [390, 844]]) {
		const page = await browser.newPage(viewport(width, height));
		try {
			const errors = [];
			page.on('pageerror', (error) => errors.push(error.message));
			await instrument(page);
			await seedStorage(page);
			await launch(page, url);
			await touchControls(page, width, height);
			if (width === 390) await flightRoute(page, width, height);
			assert.deepEqual(errors, []);
			console.log(`Touch controls passed at ${width}x${height}`);
		} finally {
			await page.close();
		}
	}

	const page = await browser.newPage(viewport(1280, 800, false));
	try {
		await instrument(page);
		await seedStorage(page);
		await launch(page, url, false);
		await button(page, /^High scores/).click();
		await phase(page, 'scores');
		const reaches = await page.locator('.board .reach').allTextContents();
		assert.deepEqual(reaches.map((label) => label.replace(/^Reached\s*/, '')), ['manta', '★ classic']);
		await page.keyboard.press('Escape');
		await button(page, /^Skill tree/i).click();
		await phase(page, 'tree');
		assert.equal(await page.locator('[data-state="owned"]').count(), 2);
		await page.keyboard.press('Escape');
		await button(page, /^Hangar/i).click();
		await phase(page, 'hangar');
		await page.locator('.hull-list [data-hull="twin"]').click();
		await button(page, 'Equip ship').click();
		await page.keyboard.press('Escape');
		await page.getByRole('dialog').getByRole('button', { name: /^Start/ }).press('Enter');
		await page.keyboard.down('ArrowRight');
		await page.keyboard.down('Space');
		await page.waitForFunction(() => window.arcadeQA.g.ship.x > 130 && window.arcadeQA.g.bullets.length > 0);
		await page.keyboard.up('ArrowRight');
		await page.keyboard.up('Space');
		await page.keyboard.press('x');
		await page.waitForFunction(() => window.arcadeQA.g.frame.split);
		await page.keyboard.press('Escape');
		await phase(page, 'paused');
		const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmic-arcade:progress:v1')));
		assert.deepEqual(progress.unlocked, ['twin', 'pierce', 'shield']);
		assert.deepEqual(progress.fleet, { unlocked: ['dodger', 'twin'], selected: 'twin' });
		console.log('Keyboard controls, classic and nine-wave scores, skill tree, and fleet passed');
	} finally {
		await page.close();
	}
} finally {
	await browser.close();
}
