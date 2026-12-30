#!/usr/bin/env node
// Builds the site as it ships, serves it the way Vercel does, and uses it like a visitor would.
// node verify.mjs [journey…|all] [--desktop|--phone|--still] [--shots] [--trace]
// node verify.mjs speed /path [another build folder to compare with]
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import http from 'node:http';
import { homedir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { journeys } from './journeys.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
process.chdir(root);
const words = process.argv.slice(2).filter(a => !a.startsWith('--')), flags = process.argv.slice(2).filter(a => a.startsWith('--'));
const known = ['--desktop', '--phone', '--still', '--shots', '--trace'];
for (const flag of flags) assert(known.includes(flag), `Unknown option ${flag}. Use ${known.join(' ')}`);

const screens = {
	desktop: { viewport: { width: 1280, height: 900 } },
	phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true },
	still: { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }
};

const files = dir => existsSync(dir) ? statSync(dir).isDirectory() ? readdirSync(dir, { recursive: true }).map(f => join(dir, f)).filter(f => statSync(f).isFile()) : [dir] : [];

/** Builds only when a source file has changed since the last build made here. */
function build() {
	const hash = createHash('sha256');
	for (const file of ['src', 'static', 'vite.config.ts', 'package-lock.json'].flatMap(files).sort()) {
		const { size, mtimeMs } = statSync(file);
		hash.update(`${file} ${size} ${mtimeMs}\n`);
	}
	const page = 'build/index.html', stamp = '.svelte-kit/verified-build', source = hash.digest('hex');
	const made = () => existsSync(page) ? `${source} ${statSync(page).mtimeMs}` : '';
	if (made() && existsSync(stamp) && readFileSync(stamp, 'utf8') === made()) return;
	console.log('Building…');
	// Production sends the contact form directly, so test that version. The page can't reach a mail service from here.
	const run = spawnSync('npx', ['vite', 'build'], { encoding: 'utf8', env: { ...process.env, VITE_CONTACT_DIRECT_SEND: 'true' } });
	if (run.status) { console.error((run.stdout + run.stderr).split('\n').filter(l => !/kB │|PLUGIN_TIMINGS|plugin /.test(l)).join('\n').slice(-1500)); process.exit(1); }
	writeFileSync(stamp, made());
}

const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', xml: 'application/xml', txt: 'text/plain', pdf: 'application/pdf', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', woff2: 'font/woff2' };
/** The build, compressed as the live host does it. Anything missing gets the 404 page and a 404 status. */
function serve(folder) {
	const dir = resolve(folder), packed = new Map();
	const find = path => [path, path + '.html', path + '/index.html'].map(p => join(dir, p)).find(f => f.startsWith(dir) && existsSync(f) && statSync(f).isFile());
	const server = http.createServer((request, response) => {
		const path = decodeURIComponent(new URL(request.url, 'http://x').pathname), found = find(path), file = found ?? join(dir, '404.html');
		const kind = extname(file).slice(1), { size } = statSync(file), headers = { 'content-type': types[kind] ?? 'application/octet-stream', 'cache-control': 'no-store' };
		if (/^(html|js|css|svg|json|xml|txt)$/.test(kind)) {
			if (!packed.has(file)) packed.set(file, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
			const body = packed.get(file);
			response.writeHead(found ? 200 : 404, { ...headers, 'content-encoding': 'br', 'content-length': body.length });
			return response.end(request.method === 'HEAD' ? undefined : body);
		}
		// Video asks for parts of a file.
		const range = /bytes=(\d+)-(\d*)/.exec(request.headers.range ?? ''), start = range ? +range[1] : 0, end = range?.[2] ? Math.min(+range[2], size - 1) : size - 1;
		response.writeHead(range ? 206 : 200, { ...headers, 'accept-ranges': 'bytes', 'content-length': end - start + 1, ...(range && { 'content-range': `bytes ${start}-${end}/${size}` }) });
		if (request.method === 'HEAD') response.end(); else createReadStream(file, { start, end }).on('error', () => response.destroy()).pipe(response);
	});
	return new Promise(ready => server.listen(0, '127.0.0.1', () => ready({ url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } })));
}

/** Any Chromium will do. It always gets a new, empty profile, never yours. */
async function open() {
	const { chromium } = await import('playwright-core');
	const found = [process.env.VERIFY_BROWSER, join(homedir(), '.local/lib/ardia/chrome'), '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => f && existsSync(f));
	assert(found, 'No browser found. Set VERIFY_BROWSER to the path of a Chromium-based one.');
	return chromium.launch({ executablePath: found });
}

/** The files a set of files leads to, following their imports. */
function reach(starts) {
	const seen = new Set(starts.flatMap(files)), queue = [...seen];
	for (const file of queue) {
		if (!/\.(svelte|ts|js)$/.test(file)) continue;
		for (const [, name] of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
			const path = name.startsWith('#lib/') ? 'src/lib/' + name.slice(5) : name.startsWith('.') ? join(dirname(file), name) : '';
			if (path && existsSync(path) && !seen.has(path)) { seen.add(path); queue.push(path); }
		}
	}
	return seen;
}
/** What changed since the last push, saved or not, decides which journeys run. */
function affected() {
	const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
	const base = git('rev-parse', '--abbrev-ref', '@{upstream}')[0];
	const changed = new Set([...git('diff', '--name-only', '--no-ext-diff', base), ...git('ls-files', '--others', '--exclude-standard')]);
	const all = Object.keys(journeys);
	// The layout and the tooling are under every page.
	const shared = [...changed].find(f => /^(src\/routes\/\+layout|src\/app\.|vite\.config|package)/.test(f));
	if (shared) return [all, `${shared} is on every page`];
	const picked = all.filter(id => { const near = reach(journeys[id].needs); return [...changed].some(f => near.has(f)); });
	return [picked, picked.length ? 'touched by your changes' : 'your changes touch no journey, so pages only'];
}

const watch = async (context, page, base, problems) => {
	const replies = new Map();
	page.on('pageerror', error => problems.push('Error on page: ' + error.message));
	// SvelteKit catches a crash while a page starts, and only says so in the console.
	page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) problems.push('Error in console: ' + m.text().split('\n')[0]); });
	page.on('response', r => {
		const url = new URL(r.url());
		if (url.origin === base && r.status() >= 400 && !url.pathname.startsWith('/_vercel/') && !replies.has(url.pathname) && r.request().resourceType() !== 'document') problems.push(`${r.status()} ${url.pathname}`);
	});
	await context.route('**/*', route => {
		const request = route.request(), { pathname } = new URL(request.url()), reply = replies.get(pathname);
		if (reply) { reply.data = request.postData(); return route.fulfill({ status: reply.status, json: {} }); }
		if (['GET', 'HEAD'].includes(request.method())) return route.continue();
		problems.push(`Tried to send data: ${request.method()} ${pathname}`);
		return route.abort();
	});
	return (path, status) => { const reply = { status, body: () => JSON.parse(reply.data) }; replies.set(path, reply); return reply; };
};
const wide = page => page.evaluate(() => {
	const over = document.documentElement.scrollWidth - innerWidth;
	if (over <= 0) return '';
	const guilty = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).at(-1);
	return `Page scrolls sideways by ${over}px, near <${guilty?.tagName.toLowerCase()} class="${guilty?.getAttribute('class') ?? ''}">`;
});

async function journey(browser, site, id, screen) {
	const context = await browser.newContext({ baseURL: site.url, serviceWorkers: 'block', ...screens[screen] }), page = await context.newPage(), problems = [], name = `${id}-${screen}`;
	page.setDefaultTimeout(8000);
	let last = 'start';
	const reply = await watch(context, page, site.url, problems);
	if (flags.includes('--trace')) await context.tracing.start({ screenshots: true, snapshots: true });
	const shot = async label => {
		await page.evaluate(() => document.fonts.ready);
		// Only animations that end. Looping ones never would.
		await page.evaluate(() => Promise.race([new Promise(r => setTimeout(r, 1500)), Promise.allSettled(document.getAnimations().filter(a => a.effect?.getComputedTiming().endTime < 1500).map(a => a.finished))]));
		if (flags.includes('--shots')) await page.screenshot({ path: join(out, `${name}-${label}.png`) });
		const over = await wide(page);
		assert(!over, `${over} (${label})`);
		last = label;
	};
	try {
		await page.goto('/');
		await page.getByRole('heading', { level: 1, name: /Luqmaan\s*Sayed/ }).waitFor();
		await page.locator('.helmet-still.painted').waitFor({ state: 'attached' });
		await journeys[id].run({ p: page, shot, reply, touch: screen === 'phone', still: screen === 'still', save: file => join(out, file) });
	} catch (error) {
		problems.unshift(`After "${last}": ${error.message.replace(/\x1b\[\d+m/g, '').split('\n').filter(l => l.trim() && !/Call log/.test(l)).slice(0, 4).join(' ')}`);
		await page.screenshot({ path: join(out, `${name}-FAILED.png`) }).catch(() => {});
	}
	if (flags.includes('--trace')) await context.tracing.stop({ path: join(out, name + '.zip') });
	await context.close();
	return problems;
}

/** Every page there is: opens without errors, fits and says what it is. Broken links already stop the build. */
async function sweep(browser, site, screen, path) {
	const context = await browser.newContext({ baseURL: site.url, serviceWorkers: 'block', ...screens[screen] }), page = await context.newPage(), problems = [];
	await watch(context, page, site.url, problems);
	try {
		await page.goto(path, { waitUntil: 'load' });
		await page.waitForTimeout(400);
		const over = await wide(page);
		if (over) problems.push(over);
		const seen = await page.evaluate(() => ({
			title: document.title, h1: document.querySelectorAll('h1').length, text: document.body.innerText }));
		if (!seen.title) problems.push('No title');
		if (seen.h1 !== 1) problems.push(`${seen.h1} main headings, expected 1`);
		const leak = /\bundefined\b|\bNaN\b|\[object \w+\]/.exec(seen.text);
		if (leak) problems.push(`Shows "${leak[0]}"`);
	} catch (error) { problems.push(error.message.split('\n')[0]); }
	if (problems.length) await page.screenshot({ path: join(out, `page${path.replaceAll('/', '-')}-${screen}-FAILED.png`) }).catch(() => {});
	await context.close();
	return problems;
}

/** Times a fixed piece of work. If it changes between rounds, the computer did, and the page's numbers mean nothing. */
const pace = () => { const start = performance.now(); let x = 0; for (let i = 0; i < 4e7; i++) x += Math.sqrt(i); return x && performance.now() - start; };

/** What a page costs. The phone is this computer slowed four times, on slow 4G. Runs alone, so nothing else is in the numbers. */
async function speed(browser, path, builds) {
	const middle = list => list.sort((a, b) => a - b)[list.length >> 1], sites = await Promise.all(builds.map(serve));
	let bad = 0;
	pace();
	const paces = [pace()];
	for (const screen of ['desktop', 'phone']) {
		const phone = screen === 'phone', got = builds.map(() => []);
		for (let round = 0; round < 3; round++) for (const n of round % 2 ? [...sites.keys()].reverse() : sites.keys()) {
			paces.push(pace());
			const context = await browser.newContext({ baseURL: sites[n].url, ...screens[screen] }), page = await context.newPage(), devtools = await context.newCDPSession(page);
			await devtools.send('Network.enable'); await devtools.send('Performance.enable');
			if (phone) {
				await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
				await devtools.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 2e5, uploadThroughput: 9e4 });
			}
			let bytes = 0;
			devtools.on('Network.loadingFinished', e => bytes += e.encodedDataLength);
			await page.addInitScript(() => {
				const m = window.measured = { lcp: 0, cls: 0, tbt: 0 }, on = (type, f) => new PerformanceObserver(l => l.getEntries().forEach(f)).observe({ type, buffered: true });
				on('largest-contentful-paint', e => m.lcp = e.startTime); on('layout-shift', e => m.cls += e.value); on('longtask', e => m.tbt += Math.max(0, e.duration - 50));
			});
			await page.goto(path); await page.waitForTimeout(2200);
			const first = await page.evaluate(() => window.measured), busy = async () => { const { metrics } = await devtools.send('Performance.getMetrics'); return Object.fromEntries(metrics.map(m => [m.name, m.value])); };
			const a = await busy(), frames = await page.evaluate(() => new Promise(done => { let n = 0; const start = performance.now(), tick = now => { n++; now - start < 1800 ? requestAnimationFrame(tick) : done(n / (now - start) * 1000); }; requestAnimationFrame(tick); })), b = await busy();
			got[n].push({ ...first, kb: bytes / 1024, busy: (b.TaskDuration - a.TaskDuration) / (b.Timestamp - a.Timestamp) * 100, fps: frames });
			await context.close();
		}
		console.log(`\n${screen}${phone ? ' (4× slower, slow 4G)' : ''}`);
		got.forEach((runs, n) => {
			const v = Object.fromEntries(Object.keys(runs[0]).map(k => [k, middle(runs.map(r => r[k]))]));
			const over = [v.lcp > 2500 && 'slow to appear', v.cls > .1 && 'jumps while loading', v.tbt > 200 && 'freezes while loading', v.fps < 50 && 'drops frames'].filter(Boolean);
			if (!n) bad += over.length;
			console.log(`  ${builds[n]}: ${v.kb.toFixed(0)} KB · main content ${v.lcp.toFixed(0)}ms · frozen ${v.tbt.toFixed(0)}ms · shift ${v.cls.toFixed(3)} · ${v.fps.toFixed(0)}fps · ${v.busy.toFixed(0)}% busy${over.length ? '  ✗ ' + over.join(', ') : '  ✓'}`);
		});
	}
	sites.forEach(s => s.close());
	// The middle of three rounds survives one bad moment, not a run of them.
	const quickest = Math.min(...paces), slowed = paces.filter(p => p > quickest * 1.5).length;
	if (slowed > paces.length / 4) { console.log(`\nDon't trust these: this computer was slowed down for ${slowed} of ${paces.length} rounds. Let it cool, close other work and run it again.`); return 1; }
	return bad;
}

build();
const out = resolve('media/verification/latest');
const fast = words[0] === 'speed';
for (const id of fast ? [] : words) assert(id === 'all' || journeys[id], `Unknown journey ${id}. Use ${Object.keys(journeys).join(' ')} all speed`);
for (const { needs } of Object.values(journeys)) for (const path of needs) assert(existsSync(path), `journeys.mjs points at ${path}, which is gone. Update its needs`);
const browser = await open();
let failed = 0;
try {
	if (fast) failed = await speed(browser, words[1] ?? '/', ['build', ...words.slice(2)]);
	else {
		rmSync(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
		const site = await serve('build'), [ids, why] = words.length ? [words.includes('all') ? Object.keys(journeys) : words, 'as asked'] : affected();
		const only = Object.keys(screens).filter(s => flags.includes('--' + s)), sizes = only.length ? only : words.includes('all') ? Object.keys(screens) : ['desktop', 'phone'];
		const paths = words.length && !words.includes('all') ? [] : files('build').filter(f => f.endsWith('.html')).map(f => '/' + relative('build', f).replace(/(^|\/)index\.html$|\.html$/, '$1')).map(p => p.replace(/(.)\/$/, '$1'));
		console.log(`${ids.join(', ') || 'No journeys'} (${why})${paths.length ? ` + ${paths.length} pages` : ''} · ${sizes.join(', ')}`);
		const jobs = [...ids.flatMap(id => sizes.map(s => [`${id} · ${s}`, () => journey(browser, site, id, s)])), ...paths.flatMap(p => sizes.filter(s => s !== 'still' || only.length).map(s => [`${p} · ${s}`, () => sweep(browser, site, s, p), true]))];
		let passed = 0;
		// Three at once: quicker, without starving the animations of a laptop's processor.
		await Promise.all(Array.from({ length: 3 }, async () => {
			for (let job; job = jobs.shift();) {
				const problems = await job[1]();
				if (problems.length) { failed++; console.log(`✗ ${job[0]}\n    ${[...new Set(problems)].join('\n    ')}`); } else { passed++; if (!job[2]) console.log(`✓ ${job[0]}`); }
			}
		}));
		site.close();
		console.log(`\n${passed} passed, ${failed} failed${failed || flags.length ? ` · ${relative(root, out)}` : ''}`);
	}
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
