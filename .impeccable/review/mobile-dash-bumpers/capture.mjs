// Drives emulated-touch headless Chrome over CDP against the dev server and records the dash bumpers.
// Usage: node capture.mjs <width> <height> <normal|reduced> <outdir> [hull]
// Game state is reached through a conditional breakpoint in the frame loop (no app code change):
// it exposes `game` as window.__g and, while window.__safe is set, holds the wave still (ship invulnerable,
// not firing, no dives) so a formation clear cannot open the upgrade offer mid-capture.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const [w, h, motion, out, hull] = process.argv.slice(2);
const W = Number(w);
const H = Number(h);
mkdirSync(out, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const URL = 'http://localhost:4792/';
const profile = join(out, '.profile');
rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CHROME, [
	'--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
	'--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
	`--window-size=${W},${H}`
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('exit', () => chrome.kill());
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });

let ws;
for (let i = 0; i < 50 && !ws; i++) {
	try {
		const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
		const page = list.find((t) => t.type === 'page');
		if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
	} catch {}
	if (!ws) await sleep(200);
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
const key = async (code, k = code) => {
	const extra = code === 'Enter' ? { windowsVirtualKeyCode: 13, text: '\r' } : {};
	await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, ...extra });
	await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k });
};
const button = (text) => evaluate(`(() => {
	const b = [...document.querySelectorAll('dialog button, .flight-actions button')].find((b) => b.textContent.trim().toLowerCase().startsWith(${JSON.stringify(text.toLowerCase())}));
	if (!b) return false; b.click(); return true;
})()`);
const center = (sel) => evaluate(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
const touch = (type, points) => send('Input.dispatchTouchEvent', {
	type, touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 }))
});
/** Reads both bumpers and the authoritative dash state in one go; installed in the page as window.__read. */
const READ = `() => {
	const g = window.__g;
	const b = [...document.querySelectorAll('.bumper')].map((el) => ({
		side: el.dataset.side, dash: el.dataset.dash, disabled: el.getAttribute('aria-disabled'),
		charge: getComputedStyle(el).getPropertyValue('--charge').trim(),
		svgTransform: getComputedStyle(el.querySelector('svg')).transform
	}));
	return { t: Math.round(performance.now()), bumpers: b, ship: g && { kind: g.ship.kind, x: +g.ship.x.toFixed(2) },
		dash: g && { remaining: +g.dash.remaining.toFixed(3), cooldown: +g.dash.cooldown.toFixed(3), dir: { ...g.dash.direction }, power: +g.powers.dash.remaining.toFixed(2), boost: g.mods.boost } };
}`;
const state = () => evaluate(`(${READ})()`);
/** Records the state on every animation frame until `sampled()` collects it, so short bursts are not missed between screenshots. */
const sample = () => evaluate(`(() => { const read = ${READ}; window.__samples = []; const tick = () => { if (!window.__samples) return; window.__samples.push(read()); requestAnimationFrame(tick); }; tick(); })()`);
/** Waits until both bumpers read `kind`. */
const until = async (kind) => {
	for (let i = 0; i < 100 && !(await state()).bumpers.every((b) => b.dash === kind); i++) await sleep(50);
};
const sampled = () => evaluate(`(() => { const s = window.__samples; window.__samples = null; return s; })()`);
let shots = 0;
/** A short motion sequence: `count` viewport screenshots with the state read alongside each. */
const film = async (prefix, count, gap) => {
	const frames = [];
	for (let i = 0; i < count; i++) {
		const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
		writeFileSync(join(out, `${prefix}-${String(i).padStart(2, '0')}.jpg`), Buffer.from(data, 'base64'));
		shots++;
		frames.push(await state());
		if (gap) await sleep(gap);
	}
	return frames;
};
const log = { viewport: `${W}x${H}`, motion, hull: hull ?? 'basic', checks: {}, sequences: {} };
const check = (name, ok, detail) => {
	log.checks[name] = { ok: !!ok, detail };
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`);
};

await send('Page.enable');
await send('Runtime.enable');
await send('Debugger.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true, screenOrientation: W > H ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion === 'reduced' ? 'reduce' : 'no-preference' }] });
const src = await (await fetch(`${URL}src/lib/components/Arcade.svelte`)).text();
const line = src.split('\n').findIndex((l) => l.includes('const readiness = dashReadiness(game);'));
await send('Debugger.setBreakpointByUrl', {
	urlRegex: 'Arcade\\.svelte', lineNumber: line, columnNumber: 0,
	condition: `(window.__g = game, window.__safe && game.ship.kind === 'alive' && (game.ship.invuln = 9, game.ship.cooldown = 1), window.__safe && game.stage.kind === 'wave' && (game.stage.diveIn = 9), false)`
});
await send('Page.navigate', { url: URL });
await sleep(3500);
// A non-basic hull is seeded as owned and selected, the same record the hangar writes.
if (hull) await evaluate(`localStorage.setItem('cosmic-arcade:progress:v1', JSON.stringify({ dust: 0, unlocked: [], fleet: { selected: '${hull}', unlocked: ['${hull}'] } }))`);
for (let i = 0; i < 4; i++) {
	await evaluate(`document.querySelector('.activate')?.click()`);
	await sleep(250);
}
await sleep(700);
await key('Space', ' ');
await sleep(1500);
await evaluate(`(() => {
	window.__ptr = [];
	for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'gotpointercapture', 'lostpointercapture', 'click']) {
		document.addEventListener(type, (e) => window.__ptr.push({ type, id: e.pointerId ?? null, detail: e.detail, target: e.target.closest?.('.bumper, .stick')?.className?.split(' ')[0] ?? e.target.tagName }), true);
	}
})()`);
await button('Start');
for (let i = 0; i < 60 && !(await evaluate(`!!document.querySelector('.bumper') && !!window.__g`)); i++) await sleep(150);
await evaluate(`window.__safe = true`);
await sleep(2500);

// Layout: centred stick, symmetric bumpers, 44px targets, nothing clipped or overlapping.
console.log('phase', await evaluate(`({ phase: document.querySelector('[data-phase]')?.dataset.phase, bumpers: document.querySelectorAll('.bumper').length, dialog: document.querySelector('dialog[open]')?.textContent.slice(0, 120) })`));
for (let i = 0; i < 40 && (await evaluate(`document.querySelectorAll('.bumper').length`)) < 2; i++) await sleep(100);
const layout = await evaluate(`(() => {
	const box = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
	const [L, R] = [...document.querySelectorAll('.bumper')].map((b) => { const r = b.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; });
	return { stick: box('.stick'), left: L, right: R, pause: box('.flight-pause'), action: box('.ship-action'), screen: box('.screen'),
		vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth };
})()`);
log.layout = layout;
const s = layout.stick;
const stickMid = (s.l + s.r) / 2;
check('targets >= 44px', [layout.left, layout.right].every((b) => b.w >= 44 && b.h >= 44), { left: [layout.left.w, layout.left.h], right: [layout.right.w, layout.right.h] });
check('bumpers symmetric about the stick', Math.abs((stickMid - layout.left.r) - (layout.right.l - stickMid)) < 2 && Math.abs(layout.left.w - layout.right.w) < 1);
if (W < H) check('stick centred in viewport', Math.abs(stickMid - W / 2) < 3, { stickMid, half: W / 2 });
const inside = (b) => b && b.l >= 0 && b.r <= W && b.t >= 0 && b.b <= H;
check('controls inside the viewport', [layout.left, layout.right, layout.stick, layout.pause].every(inside) && (!layout.action || inside(layout.action)));
check('no horizontal page scroll', layout.scrollW <= W, layout.scrollW);
const overlap = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
check('no overlapping controls', ![[layout.left, layout.pause], [layout.right, layout.pause], [layout.left, layout.action], [layout.right, layout.action], [layout.left, layout.stick], [layout.right, layout.stick]].some(([a, b]) => overlap(a, b)));

// 1. Unavailable: dashed, dim, inert. A tap does nothing.
const left = await center('.bumper[data-side="left"]');
const right = await center('.bumper[data-side="right"]');
const st = await center('.stick');
log.sequences.unavailable = await film('01-unavailable', 3, 120);
let before = await state();
await touch('touchStart', [{ ...left, id: 1 }]);
await touch('touchEnd', []);
await sleep(250);
let after = await state();
check('unavailable: both dim and aria-disabled', before.bumpers.every((b) => b.dash === 'unavailable' && b.disabled === 'true'));
check('unavailable: a tap does not dash', after.dash.remaining === 0 && after.dash.cooldown === 0, after.dash);

// 2. Pickup: a real D capsule dropped on the ship lights both bumpers.
await evaluate(`window.__g.drops.push({ x: window.__g.ship.x, y: window.__g.ship.y, power: 'dash' })`);
log.sequences.pickup = await film('02-pickup', 6, 40);
const lit = log.sequences.pickup.at(-1);
check('pickup: both ready', lit.bumpers.every((b) => b.dash === 'ready' && b.disabled === 'false'), lit.bumpers.map((b) => b.dash));

// 3. Left bumper press: pointerdown dashes left; the matching chevron flashes amber, then both recharge.
await evaluate(`window.__ptr.length = 0`);
before = await state();
await sample();
await touch('touchStart', [{ ...left, id: 2 }]);
log.sequences.pressLeft = await film('03-press-left', 3, 0);
await touch('touchEnd', [{ ...left, id: 2 }]);
log.sequences.cooldown = await film('04-cooldown', 6, 0);
await until('ready');
const pl = await sampled();
log.samples = { pressLeft: pl };
check('left press dashes left', pl.some((f) => f.dash.dir.x === -1 && f.dash.remaining > 0) && pl.at(-1).ship.x < before.ship.x, { from: before.ship.x, to: pl.at(-1).ship.x });
check('left press lights only the left chevron', pl.some((f) => f.bumpers[0].dash === 'lit' && f.bumpers[1].dash === 'cooling'));
const litFrame = pl.find((f) => f.bumpers[0].dash === 'lit');
check('lit chevron shows for at least 100ms', pl.filter((f) => f.bumpers[0].dash === 'lit').map((f) => f.t).reduce((a, t, i, all) => all.at(-1) - all[0], 0) >= 100);
check(`lit chevron ${motion === 'reduced' ? 'stays still' : 'nudges outward'}`, motion === 'reduced' ? litFrame?.bumpers[0].svgTransform === 'none' : /matrix\(1, 0, 0, 1, -4, 0\)/.test(litFrame?.bumpers[0].svgTransform ?? ''), litFrame?.bumpers[0].svgTransform);
const charges = pl.filter((f) => f.bumpers[0].dash === 'cooling').map((f) => Number(f.bumpers[0].charge));
check('cooldown charge only rises and returns to ready', charges.length > 10 && charges.every((c, i) => !i || c >= charges[i - 1]) && pl.at(-1).bumpers.every((b) => b.dash === 'ready'), { frames: charges.length, first: charges[0], last: charges.at(-1) });
const ptr = await evaluate(`window.__ptr`);
log.pointerLeft = ptr;
check('tap dashes once: the click after pointerdown is ignored', ptr.filter((p) => p.type === 'pointerdown' && p.target === 'bumper').length === 1 && ptr.some((p) => p.type === 'click' && p.detail === 1) && new Set(pl.filter((f) => f.dash.remaining > 0).map((f) => f.dash.dir.x)).size === 1 && pl.filter((f, i) => i && f.dash.remaining > pl[i - 1].dash.remaining).length === 1);

// 5. Right bumper press.
before = await state();
await sample();
await touch('touchStart', [{ ...right, id: 3 }]);
log.sequences.pressRight = await film('05-press-right', 4, 0);
await touch('touchEnd', [{ ...right, id: 3 }]);
await until('ready');
const pr = await sampled();
check('right press dashes right and lights the right chevron', pr.some((f) => f.dash.dir.x === 1 && f.bumpers[1].dash === 'lit') && pr.at(-1).ship.x > before.ship.x, { from: before.ship.x, to: pr.at(-1).ship.x });

// 6. Keyboard activation still works (Enter on a focused bumper).
await evaluate(`document.querySelector('.bumper[data-side="right"]').focus()`);
await key('Enter');
await sleep(40);
const kb = await state();
check('keyboard Enter on a focused bumper dashes', kb.dash.dir.x === 1 && kb.dash.cooldown > 0, kb.dash);
await evaluate(`document.activeElement.blur()`);
await until('ready');

// 7. Joystick held (touch A) + bumper (touch B) at the same time. CDP touchEnd lists the points that lift.
await evaluate(`window.__ptr.length = 0`);
const held = { x: st.x - 40, y: st.y, id: 10 };
await touch('touchStart', [{ ...st, id: 10 }]);
await touch('touchMove', [held]);
await sleep(300);
await sample();
await touch('touchStart', [held, { ...right, id: 11 }]);
log.sequences.concurrent = await film('07-stick-plus-right', 3, 0);
await touch('touchEnd', [{ ...right, id: 11 }]);
log.sequences.concurrentAfter = await film('07-stick-after-bumper-lifts', 3, 0);
const conc = await sampled();
log.samples.concurrent = conc;
const stickHeld = await evaluate(`window.__ptr.filter((p) => p.target === 'stick').map((p) => p.type)`);
await touch('touchEnd', [held]);
await sleep(200);
const ptrC = await evaluate(`window.__ptr`);
log.pointerConcurrent = ptrC;
const ids = new Set(ptrC.filter((p) => p.type === 'pointerdown').map((p) => p.id));
check('two distinct pointer ids', ids.size === 2, [...ids]);
const dashAt = conc.findIndex((f) => f.dash.dir.x === 1 && f.dash.remaining > 0);
const burst = conc.slice(dashAt).filter((f) => f.dash.remaining > 0);
check('bumper dashes right while the stick is held left', dashAt > 0 && conc[dashAt - 1].ship.x > conc[0].ship.x - 50 && conc[dashAt - 1].ship.x < conc[0].ship.x && burst.at(-1).ship.x > conc[dashAt - 1].ship.x, { drifting: [conc[0].ship.x, conc[dashAt - 1]?.ship.x], burst: burst.at(-1)?.ship.x });
const afterDash = conc.slice(dashAt).filter((f) => f.dash.remaining === 0);
check('stick keeps steering left after the dash and after the bumper lifts', afterDash.length > 5 && afterDash.at(-1).ship.x < afterDash[0].ship.x, { from: afterDash[0]?.ship.x, to: afterDash.at(-1)?.ship.x });
check('stick holds its capture until its own release', !stickHeld.includes('pointerup') && !stickHeld.includes('lostpointercapture') && !stickHeld.includes('pointercancel'), stickHeld);
check('stick releases cleanly', await evaluate(`(() => { const x = window.__g.ship.x; return new Promise((r) => setTimeout(() => r(Math.abs(window.__g.ship.x - x) < 0.01), 250)); })()`));

// 8. Expiry: the pickup fading dims both bumpers again.
await until('ready');
await evaluate(`window.__g.powers.dash.remaining = 0.25`);
log.sequences.expiry = await film('08-expiry', 8, 50);
check('expiry dims both', log.sequences.expiry.at(-1).bumpers.every((b) => b.dash === 'unavailable'));

// 9. Pause: no bumpers and no queued dash on resume.
await touch('touchStart', [{ ...(await center('.flight-pause')), id: 20 }]);
await touch('touchEnd', []);
await sleep(400);
const paused = await evaluate(`({ bumpers: document.querySelectorAll('.bumper').length, dialog: !!document.querySelector('dialog[open]') })`);
log.sequences.paused = await film('09-paused', 2, 200);
check('pause hides the bumpers', paused.bumpers === 0 && paused.dialog, paused);
await button('Resume');
await sleep(150);
log.sequences.resumed = await film('09-resumed', 4, 80);
check('resume queues no dash', log.sequences.resumed.every((f) => f.dash.remaining === 0 && f.dash.cooldown === 0));

// 10. Flight Boost: dash available without a pickup.
await evaluate(`window.__g.mods.boost = true`);
log.sequences.boost = await film('10-boost-ready', 3, 60);
check('Flight Boost lights both without a pickup', log.sequences.boost.at(-1).bumpers.every((b) => b.dash === 'ready') && log.sequences.boost.at(-1).dash.power === 0);
await touch('touchStart', [{ ...left, id: 30 }]);
await touch('touchEnd', []);
log.sequences.boostCooldown = await film('10-boost-cooldown', 12, 110);
check('boost recharge fills to ready', log.sequences.boostCooldown.some((f) => f.bumpers[0].dash === 'cooling') && log.sequences.boostCooldown.at(-1).bumpers.every((b) => b.dash === 'ready'));

// 11. Downed ship: dimmed while down, and a tap does not queue a dash for the respawn.
await evaluate(`(() => { window.__safe = false; const g = window.__g; g.ship = { kind: 'down', x: g.ship.x, y: g.ship.y, t: 0 }; })()`);
await sleep(80);
const down = await state();
await touch('touchStart', [{ ...left, id: 40 }]);
await touch('touchEnd', []);
log.sequences.down = await film('11-down', 6, 250);
check('downed ship dims both bumpers', down.bumpers.every((b) => b.dash === 'cooling' && b.disabled === 'true'), down.bumpers.map((b) => b.dash));
check('no dash fires on respawn', log.sequences.down.every((f) => f.dash.remaining === 0));

log.screenshots = shots;
writeFileSync(join(out, 'log.json'), JSON.stringify(log, null, 2));
const failed = Object.entries(log.checks).filter(([, c]) => !c.ok).map(([n]) => n);
console.log(failed.length ? `FAILED: ${failed.join(', ')}` : 'all checks pass');
ws.close();
chrome.kill();
await sleep(300);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
