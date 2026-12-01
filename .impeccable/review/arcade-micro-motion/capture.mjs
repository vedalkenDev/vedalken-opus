// Drives headless Chrome over CDP and records real arcade frames across time.
// Usage: node capture.mjs <desktop|mobile> <normal|reduced> <outdir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const [mode, motion, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const profile = join(out, '.profile');
rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CHROME, [
	'--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
	'--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
	'--window-size=1280,860'
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
for (let i = 0; i < 50 && !ws; i++) {
	try {
		const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
		const page = list.find((t) => t.type === 'page');
		if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
	} catch { await sleep(200); }
}
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (m) => {
	const msg = JSON.parse(m.data);
	if (msg.id && pending.has(msg.id)) {
		pending.get(msg.id)(msg);
		pending.delete(msg.id);
	}
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
	const n = ++id;
	pending.set(n, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
	ws.send(JSON.stringify({ id: n, method, params }));
});
const evaluate = async (expression) => {
	const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
	if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
	return r.result.value;
};
const shot = async (name) => {
	const { data } = await send('Page.captureScreenshot', { format: 'png' });
	writeFileSync(join(out, name), Buffer.from(data, 'base64'));
};
const key = async (code, k = code) => {
	await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k });
	await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k });
};
const button = (text) => evaluate(`(() => {
	const b = [...document.querySelectorAll('dialog button')].find((b) => b.textContent.trim().toLowerCase().startsWith(${JSON.stringify(text.toLowerCase())}));
	if (!b) return false; b.click(); return true;
})()`);
/** Samples a canvas `count` times, `gap` ms apart, inside the page, and writes each frame out. */
const film = async (selector, prefix, count, gap) => {
	const frames = await evaluate(`(async () => {
		const c = document.querySelector(${JSON.stringify(selector)});
		const out = [];
		for (let i = 0; i < ${count}; i++) {
			out.push({ at: performance.now(), url: c.toDataURL('image/png') });
			await new Promise((r) => setTimeout(r, ${gap}));
		}
		return out;
	})()`);
	const t0 = frames[0].at;
	frames.forEach((f, i) => writeFileSync(join(out, `${prefix}-${String(i).padStart(2, '0')}.png`), Buffer.from(f.url.split(',')[1], 'base64')));
	return frames.map((f) => Math.round(f.at - t0));
};

await send('Page.enable');
await send('Runtime.enable');
const mobile = mode === 'mobile';
await send('Emulation.setDeviceMetricsOverride', mobile
	? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
	: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion === 'reduced' ? 'reduce' : 'no-preference' }] });
await send('Page.navigate', { url: 'http://localhost:4791/' });
await sleep(2500);
for (let i = 0; i < 4; i++) {
	await evaluate(`document.querySelector('.activate')?.click()`);
	await sleep(250);
}
await sleep(700);
await key('Space', ' ');
await sleep(1500);
const log = { mode, motion, steps: [] };
const note = (s) => { log.steps.push(s); console.log(s); };
note(`title menu: ${await evaluate(`!!document.querySelector('.launch-menu')`)}`);

// Hangar: the selected hull animates; thumbnails stay still.
note(`hangar: ${await button('Hangar')}`);
await sleep(600);
await shot('hangar.png');
for (const hull of ['basic', 'heavy', 'swift', 'twin', 'dodger']) {
	await evaluate(`[...document.querySelectorAll('.hull-list button')][${['basic', 'heavy', 'swift', 'twin', 'dodger'].indexOf(hull)}]?.click()`);
	await sleep(200);
	note(`hangar ${hull} times ${await film('.hull-portrait', `hangar-${hull}`, 10, 110)}`);
}
await film('.hull-thumb', 'thumb', 3, 400);
await key('Escape');
await sleep(500);

// Flight: let the formation settle, then film the live canvas.
note(`start: ${await button('Start')}`);
await sleep(4200);
await shot('flight.png');
note(`flight times ${await film('.screen canvas', 'flight', 14, 90)}`);
await shot('flight-hud.png');

// Pause freezes everything; resume picks up again.
await key('KeyP', 'p');
await sleep(400);
note(`paused times ${await film('.screen canvas', 'paused', 3, 500)}`);
await shot('paused.png');
note(`resume: ${await button('Resume')}`);
await sleep(300);
note(`resumed times ${await film('.screen canvas', 'resumed', 4, 120)}`);
writeFileSync(join(out, 'log.json'), JSON.stringify(log, null, 2));
ws.close();
chrome.kill();
await sleep(300);
rmSync(profile, { recursive: true, force: true });
