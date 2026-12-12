import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const [output, base, pilot] = process.argv.slice(2);
assert.ok(output && base, 'Usage: node scripts/tailwind-evidence.mjs OUTPUT BASE_BUILD [PILOT_BUILD]');
const { chromium } = await import(
	process.env.PLAYWRIGHT_PATH ? pathToFileURL(resolve(process.env.PLAYWRIGHT_PATH)).href : 'playwright'
);
const types = {
	'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
	'.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4'
};
const profiles = {
	desktop: { viewport: { width: 1280, height: 800 } },
	phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
};
const exclusions = ['**/_vercel/insights/script.js', 'https://api.open-meteo.com/**'];
const builds = { base, ...(pilot ? { pilot } : {}) };
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});

async function serve(directory, coding) {
	const sent = [];
	const server = createServer(async (request, response) => {
		const path = new URL(request.url, 'http://localhost').pathname;
		const file = path === '/' ? '/index.html' : path;
		const type = types[extname(file)] ?? 'application/octet-stream';
		try {
			assert.equal(request.headers.range, undefined, `Unexpected partial request for ${file}`);
			const bytes = await readFile(join(directory, file));
			const compressed = coding === 'gzip' && /^(text\/|application\/json|image\/svg)/.test(type);
			if (compressed) assert.match(request.headers['accept-encoding'], /\bgzip\b/);
			const body = compressed ? gzipSync(bytes) : bytes;
			response.writeHead(200, {
				'Content-Type': type, 'Content-Length': body.length, 'Cache-Control': 'no-store',
				...(compressed ? { 'Content-Encoding': 'gzip' } : {})
			});
			response.end(body, () => sent.push({ path, type, coding: compressed ? 'gzip' : 'identity', decoded: bytes.length, encoded: body.length }));
		} catch (error) {
			response.writeHead(error.code === 'ENOENT' ? 404 : 500).end(String(error));
		}
	});
	await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
	return { url: `http://127.0.0.1:${server.address().port}/`, sent, close: () => server.close() };
}

async function openPage(url, profile) {
	const context = await browser.newContext({ ...profile, reducedMotion: 'reduce', serviceWorkers: 'block' });
	const excluded = [];
	for (const pattern of exclusions) {
		await context.route(pattern, (route) => {
			excluded.push(route.request().url().replace(url, '/'));
			return route.fulfill({ status: 204 });
		});
	}
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	await cdp.send('Network.enable');
	await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
	const pending = new Map();
	const requests = [];
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('requestfailed', (request) => errors.push(`${request.failure().errorText} ${request.url()}`));
	cdp.on('Network.responseReceived', ({ requestId, response }) => {
		if (response.url.startsWith(url) && !response.url.endsWith('/_vercel/insights/script.js')) {
			pending.set(requestId, response);
		}
	});
	cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
		const response = pending.get(requestId);
		if (response) {
			pending.delete(requestId);
			requests.push({ path: new URL(response.url).pathname, status: response.status, cached: response.fromDiskCache || response.fromServiceWorker, transfer: encodedDataLength });
		}
	});
	assert.equal((await page.goto(url, { waitUntil: 'networkidle' })).status(), 200);
	return { context, page, pending, requests, errors, excluded };
}

function sum(rows, key) {
	return rows.reduce((total, row) => total + row[key], 0);
}

async function measure(server, profile) {
	server.sent.length = 0;
	const { context, page, pending, requests, errors, excluded } = await openPage(server.url, profile);
	try {
		assert.deepEqual(errors, []);
		assert.equal(pending.size, 0);
		assert.ok(requests.every(({ status, transfer, cached }) => status === 200 && transfer > 0 && !cached));
		assert.deepEqual(requests.map(({ path }) => path).sort(), server.sent.map(({ path }) => path).sort());
		const timing = await page.evaluate(() => [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
			.filter((entry) => entry.name.startsWith(location.origin + '/') && !entry.name.endsWith('/_vercel/insights/script.js'))
			.map(({ name, encodedBodySize, decodedBodySize }) => ({ path: new URL(name).pathname, encoded: encodedBodySize, decoded: decodedBodySize })));
		const order = (left, right) => left.path.localeCompare(right.path);
		assert.deepEqual(timing.sort(order), server.sent.map(({ path, encoded, decoded }) => ({ path, encoded, decoded })).sort(order));
		const css = server.sent.filter(({ type }) => type === 'text/css');
		assert.ok(css.length > 0);
		const cssRequests = requests.filter(({ path }) => path.endsWith('.css'));
		return { excluded, requests, bodies: [...server.sent], css: { count: css.length, decoded: sum(css, 'decoded'), encoded: sum(css, 'encoded'), transfer: sum(cssRequests, 'transfer') },
			page: { count: requests.length, decoded: sum(server.sent, 'decoded'), encoded: sum(server.sent, 'encoded'), transfer: sum(requests, 'transfer') } };
	} finally {
		await context.close();
	}
}

async function capture(server, profile, label) {
	const { context, page, errors } = await openPage(server.url, profile);
	try {
		await page.evaluate(async () => {
			for (const image of document.querySelectorAll('img[loading="lazy"]')) image.loading = 'eager';
			await Promise.all([...document.images].map((image) => image.decode()));
			await document.fonts.ready;
		});
		await page.screenshot({ path: join(output, `${label}-home.png`), fullPage: true, animations: 'disabled' });
		const contact = page.locator('#contact');
		await contact.screenshot({ path: join(output, `${label}-contact.png`), animations: 'disabled' });
		await contact.getByRole('button', { name: /^(> send|Open email app|Send message)$/i }).press('Enter');
		await page.waitForFunction(() => document.activeElement?.matches('input[name="name"]'));
		assert.equal(await contact.getByRole('textbox', { name: /name/i }).getAttribute('aria-describedby'), 'error-name');
		assert.equal(await contact.locator('[aria-invalid=true]').count(), 3);
		await contact.screenshot({ path: join(output, `${label}-validation.png`), animations: 'disabled' });
		assert.deepEqual(errors, []);
	} finally {
		await context.close();
	}
}

const servers = [];
try {
	await mkdir(output, { recursive: true });
	const emitted = {};
	for (const [name, directory] of Object.entries(builds)) {
		const files = (await readdir(join(directory, '_app/immutable/assets'))).filter((file) => file.endsWith('.css'));
		const bodies = await Promise.all(files.map((file) => readFile(join(directory, '_app/immutable/assets', file))));
		emitted[name] = { count: files.length, decoded: bodies.reduce((total, file) => total + file.length, 0), gzip: bodies.reduce((total, file) => total + gzipSync(file).length, 0) };
	}
	const runs = [];
	for (const coding of ['identity', 'gzip']) {
		for (const [name, directory] of Object.entries(builds)) {
			servers.push({ name, coding, ...await serve(directory, coding) });
		}
	}
	for (let trial = 1; trial <= (pilot ? 5 : 1); trial++) {
		for (const [device, profile] of Object.entries(profiles)) {
			for (const server of servers) {
				const { name, coding } = server;
				runs.push({ trial, device, name, coding, ...await measure(server, profile) });
			}
		}
	}
	for (const [device, profile] of Object.entries(profiles)) {
		for (const server of servers.filter(({ coding }) => coding === 'identity')) {
			await capture(server, profile, `${server.name}-${device}`);
		}
	}
	await writeFile(join(output, 'results.json'), JSON.stringify({ node: process.version, zlib: process.versions.zlib, chromium: browser.version(), emitted, runs }, null, 2) + '\n');
} finally {
	await browser.close();
	for (const server of servers) server.close();
}
