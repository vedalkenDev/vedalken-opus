// @ts-nocheck
// The radio dish on the 404 page. Drawn as real characters in the helmet's way: same shell, glass and dial.
// Built from Vedalken-Brand/motion/src, with only the parts the dish uses.
const COLS = 118, ROWS = 80;
const { sin, cos, hypot, atan2, min, max, exp, PI, floor, round } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const FILM = ['#583ba9', '#508df2', '#55ead6', '#b7dec3', '#ffb269', '#ec6b84', '#583ba9'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const CREAM = [244, 243, 232], GRAY = [36, 42, 48];
const FLOW = [[.2, .2, .62], [1.4, -.17, .58], [2.6, .14, .55], [-.8, .22, .6], [.5, -.12, .48], [2.1, .18, .58], [3.5, -.16, .52], [-1.7, .21, .57], [1.1, -.19, .54]];
const table = (t, out) => FLOW.forEach(([a, s, m], k) => { out[k * 2] = cos(a + t * s) * m; out[k * 2 + 1] = sin(a + t * s) * m; });
const f0 = new Float64Array(18), f1 = new Float64Array(18), F = [0, 0], C = [0, 0, 0];
function flow(u, v, tab) {
	const gx = clamp(u * 2, 0, 1.999), gy = clamp(v * 2, 0, 1.999), x = gx | 0, y = gy | 0, fx = gx - x, fy = gy - y;
	const at = (r, c, k) => tab[(r * 3 + c) * 2 + k];
	for (let k = 0; k < 2; k++) { const a = at(y, x, k) + (at(y, x + 1, k) - at(y, x, k)) * fx, b = at(y + 1, x, k) + (at(y + 1, x + 1, k) - at(y + 1, x, k)) * fx; F[k] = a + (b - a) * fy; }
}
/** The visor's thin film with its horizon, sun and window glints, at a point on the glass (-1 to 1). */
function film(px, py, yaw, pitch) {
	const X = px + yaw * .95, Y = py + pitch * 1.25;
	let u = (px + 1) / 2 + .18 * yaw, v = (py + 1) / 2 + .28 * pitch;
	flow(u, v, f0); u += F[0] * .28; v += F[1] * .28; flow(u, v, f1); u += F[0] * .2; v += F[1] * .2;
	const thick = u * .31 + v * .27 + sin((u * 2.1 - v * 1.8) * PI) * .18, s = ((thick % 1) + 1) % 1 * 6, j = min(5, floor(s)), f = s - j;
	const hz = Y - .23 - X * (.13 + X * .42), rim = 1 / (1 + 620 * hz * hz), ground = clamp(.5 + hz * 15), sun = 1 / (1 + 55 * ((X - .31) ** 2 + hz * hz));
	const pane = X + .62 - Y * Y * .35, glint = max(0, 1 - (Y + .4) ** 2 * 7) * (.62 / (1 + pane * pane * 400) + .27 / (1 + (pane - .13) ** 2 * 720));
	const light = glint + rim * .28, value = (1 - ground * .38) * (1 - .3 * min(1, px * px + py * py)), flare = sun * .53;
	for (let k = 0; k < 3; k++) C[k] = min(255, (FILM[j][k] + (FILM[j + 1][k] - FILM[j][k]) * f) * value + [180, 234, 255][k] * light + [220, 170, 112][k] * flare);
	return C;
}
const css = (c, s = 1) => `rgb(${c[0] * s | 0},${c[1] * s | 0},${c[2] * s | 0})`;
/** The same colour packed for the pixel buffer. */
const ink = (c, s = 1) => min(255, c[2] * s) << 16 | min(255, c[1] * s) << 8 | min(255, c[0] * s);

/**
 * Characters drawn straight into a pixel buffer. Asking the browser for this many characters a frame
 * is slow on phones, and the block characters are missing from some of their fonts.
 */
class Print {
	constructor(W, cols, rows) {
		this.W = W; this.cw = Math.ceil(W / cols * 1.03); this.ch = Math.ceil(W / rows * 1.03);
		this.layer = document.createElement('canvas'); this.layer.width = this.layer.height = W; this.g = this.layer.getContext('2d');
		this.image = this.g.createImageData(W, W); this.px = new Uint32Array(this.image.data.buffer);
		const { cw, ch } = this, t = max(1, round(cw * .17));
		const mask = f => Uint8Array.from({ length: cw * ch }, (_, i) => f(i % cw, i / cw | 0) * 255);
		const bar = (y, at) => Math.abs(y + .5 - ch * at) < t * .5 + .01 ? 1 : 0, mid = x => Math.abs(x + .5 - cw / 2) < t * .5 + .01 ? 1 : 0, inset = x => x > 0 && x < cw - 1 ? 1 : 0;
		// Blocks are solid, in three tones: seam, thread and fill. The darker first row and column give the
		// woven look of the helmet's characters, and cells overlap by a pixel so no cracks open as they turn.
		const weave = Uint8Array.from({ length: cw * ch }, (_, i) => 2);
		this.tones = { '█': [.84, .93, 1], '▓': [.5, .78, .9], '▒': [.3, .5, .62] }; this.weave = weave; this.flat = new Uint32Array(3);
		this.ink = {
			':': mask((x, y) => mid(x) * max(bar(y, .35), bar(y, .7)) * .9), '-': mask((x, y) => inset(x) * bar(y, .5) * .85),
			'=': mask((x, y) => inset(x) * max(bar(y, .36), bar(y, .66)) * .9), '+': mask((x, y) => max(inset(x) * bar(y, .5), mid(x) * (y > ch * .22 && y < ch * .78 ? 1 : 0))),
			'*': mask((x, y) => inset(x) * (y > ch * .25 && y < ch * .75 ? .8 : 0)), '#': mask((x, y) => (y > ch * .12 && y < ch * .88 ? (x % 2 ? .95 : .7) : 0))
		};
	}
	/** While `rise` is set ([show, top, foot] in pixels), only what has arrived is printed. */
	rise = null;
	gone(x, y) { const [show, top, foot] = this.rise; return arrived(show, clamp((foot - y) / (foot - top)), (y / this.ch | 0) * 151 + (x / this.cw | 0)); }
	put(ch, c, x, y) { if (this.rise) { const k = this.gone(x, y); if (!k) return; if (k < 7) return this.stamp(this.ink[RAMP[k - 1]], c, x, y); } const t = this.tones[ch]; t ? this.block(c, x, y, t) : this.stamp(this.ink[ch], c, x, y); }
	/** A solid woven cell. */
	block(c, x, y, tones) {
		const { W, cw, ch, px, weave, flat } = this, X = round(x - cw / 2), Y = round(y - ch / 2);
		if (X < 0 || Y < 0 || X + cw > W || Y + ch > W) return;
		for (let k = 0; k < 3; k++) { const v = tones[k]; flat[k] = (255 << 24 | (c >> 16 & 255) * v << 16 | (c >> 8 & 255) * v << 8 | (c & 255) * v) >>> 0; }
		for (let j = 0, k = 0, o = Y * W + X; j < ch; j++, o += W - cw) for (let i = 0; i < cw; i++) px[o++] = flat[weave[k++]];
	}
	/** A woven block cut to an exact rectangle, the way ▁▂▃▄ cut a cell. */
	cut(c, x0, y0, x1, y1, tones) {
		const { W, cw, ch, px, weave, flat } = this; const e = 1e-4; x0 = max(0, round(x0 + e)); y0 = max(0, round(y0 + e)); x1 = min(W, round(x1 + e)); y1 = min(W, round(y1 + e)); // neighbours must round a shared edge the same way
		for (let k = 0; k < 3; k++) { const v = tones[k]; flat[k] = (255 << 24 | min(255, (c >> 16 & 255) * v) << 16 | min(255, (c >> 8 & 255) * v) << 8 | min(255, (c & 255) * v)) >>> 0; }
		for (let y = y0; y < y1; y++) for (let x = x0, row = (y % ch) * cw; x < x1; x++) px[y * W + x] = flat[weave[row + x % cw]];
	}
	stamp(m, c, x, y) {
		const { W, cw, ch, px } = this, X = round(x - cw / 2), Y = round(y - ch / 2);
		if (X < 0 || Y < 0 || X + cw > W || Y + ch > W) return;
		const R = c & 255, G = c >> 8 & 255, B = c >> 16 & 255;
		for (let j = 0, k = 0; j < ch; j++) for (let i = 0, o = (Y + j) * W + X; i < cw; i++, k++, o++) {
			const a = m[k]; if (!a) continue;
			const d = px[o], e = d >>> 24;
			if (a > 250 || !e) { px[o] = (a << 24 | c) >>> 0; continue; }
			const n = 255 - a, mix = (s, t) => (s * a + t * n) / 255 | 0;
			px[o] = (min(255, a + (e * n / 255 | 0)) << 24 | mix(B, d >> 16 & 255) << 16 | mix(G, d >> 8 & 255) << 8 | mix(R, d & 255)) >>> 0;
		}
	}
	/** Lays what has been printed over the canvas, and starts again. */
	flush(g) { this.g.putImageData(this.image, 0, 0); g.drawImage(this.layer, 0, 0); this.px.fill(0); }
}

/* ---- Characters. A piece is drawn small and out of sight, then written out in type: every cell gets the character whose ink sits most like the drawing under it. ---- */
// A phone shows fewer characters, so it needs a smaller drawing behind them.
const SMALL = innerWidth < 700, PAGE = SMALL ? 208 : 296, FONT = 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace', KEYS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
const sheetOf = (w, h, scale = 1) => { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; return c.getContext('2d', { willReadFrequently: true }); };
/** Where each character's ink sits: two columns by three rows. */
let SHAPES, PICK, TONES;
/** Inside a surface the characters only carry tone, so they come from one calm family, thin to full. */
const LIFT = Float32Array.from({ length: 256 }, (_, i) => ((i + .5) / 256) ** .72);
const TONE = '.:-~=+*ox%#8&@';
const learn = () => {
	const w = 24, h = 40, g = sheetOf(w, h); g.font = `600 ${h * .98}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
	SHAPES = KEYS.map(k => { g.clearRect(0, 0, w, h); g.fillText(k, w / 2, h * .52); const d = g.getImageData(0, 0, w, h).data, v = [0, 0, 0, 0, 0, 0]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[min(2, y / h * 3 | 0) * 2 + (x < w / 2 ? 0 : 1)] += d[(y * w + x) * 4 + 3]; return v; });
	const top = [0, 1, 2, 3, 4, 5].map(i => max(...SHAPES.map(v => v[i]))); SHAPES = SHAPES.map(v => v.map((n, i) => n / top[i])); PICK = new Uint8Array(1 << 18); TONES = [...TONE].map(k => KEYS.indexOf(k));
};
/** The nearest character to six levels from 0 to 7, remembered once found. */
const nearest = key => {
	let best = 0, far = 1e9;
	for (let n = 0; n < 95; n++) { let d = 0; for (let i = 0; i < 6; i++) { const e = SHAPES[n][i] - (key >> i * 3 & 7) / 7; d += e * e; } if (d < far) { far = d; best = n; } }
	return PICK[key] = best + 1;
};
/** Writes a drawing out as type. */
class Type {
	constructor(W, cols) {
		SHAPES || learn(); this.W = W; this.cols = cols; this.rows = round(cols * .6); this.cw = Math.ceil(W / cols); this.ch = Math.ceil(W / this.rows);
		const { cw, ch, rows } = this, g = sheetOf(cw, ch); g.font = `600 ${W / rows * .98}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
		this.masks = KEYS.map(k => { g.clearRect(0, 0, cw, ch); g.fillText(k, cw / 2, ch * .52); const d = g.getImageData(0, 0, cw, ch).data; return Uint8Array.from({ length: cw * ch }, (_, i) => d[i * 4 + 3]); });
		this.image = new ImageData(W, W); this.px = new Uint32Array(this.image.data.buffer); this.sum = new Float32Array(cols * rows * 6 * 4); this.lum = new Float32Array((cols * 2 + 2) * (rows * 3 + 2)); this.solid = PAGE * PAGE / cols / rows;
		this.sx = Uint16Array.from({ length: PAGE }, (_, i) => (i + .5) / PAGE * cols * 2); this.sy = Uint16Array.from({ length: PAGE }, (_, i) => (i + .5) / PAGE * rows * 3); this.nx = new Float32Array(cols * 2); this.ny = new Float32Array(rows * 3); this.sx.forEach(i => this.nx[i]++); this.sy.forEach(i => this.ny[i]++);
	}
	write(from, g) {
		const { W, cols, rows, cw, ch, masks, px, sum, lum, sx, sy, nx, ny } = this, d = from.getImageData(0, 0, PAGE, PAGE).data, sw = cols * 2, lw = sw + 2;
		sum.fill(0); px.fill(0);
		for (let y = 0, i = 0; y < PAGE; y++) for (let x = 0; x < PAGE; x++, i += 4) { const a = d[i + 3]; if (!a) continue; const k = (sy[y] * sw + sx[x]) * 4, q = a / 255; sum[k] += d[i] * q; sum[k + 1] += d[i + 1] * q; sum[k + 2] += d[i + 2] * q; sum[k + 3] += q; }
		for (let y = 0; y < rows * 3; y++) for (let x = 0; x < sw; x++) { const k = (y * sw + x) * 4, v = (sum[k] * .3 + sum[k + 1] * .59 + sum[k + 2] * .11) / (nx[x] * ny[y]) / 255; lum[(y + 1) * lw + x + 1] = v ? LIFT[min(255, v * 286 | 0)] : 0; }
		const v = [0, 0, 0, 0, 0, 0];
		for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
			let R = 0, G = 0, B = 0, A = 0, top = 0, hi = 0, lo = 1, all = 0;
			for (let i = 0; i < 6; i++) {
				const x = c * 2 + (i & 1), y = r * 3 + (i >> 1), k = (y * sw + x) * 4, j = (y + 1) * lw + x + 1, out = i & 1 ? 1 : -1; R += sum[k]; G += sum[k + 1]; B += sum[k + 2]; A += sum[k + 3];
				hi = max(hi, lum[j]); lo = min(lo, lum[j]); all += lum[j] / 6;
				// An edge is sharpened against what lies just outside the cell, so its character follows the outline.
				let m = max(lum[j], lum[j + out], lum[j + out - lw], lum[j + out + lw]); if (i < 2) m = max(m, lum[j - lw]); if (i > 3) m = max(m, lum[j + lw]);
				v[i] = m ? lum[j] * lum[j] / m : 0; top = max(top, v[i]);
			}
			if (top < .05) continue;
			let n;
			if (hi - lo < .06 + hi * .13) n = TONES[min(13, all * 14 | 0)];
			else { let key = 0; for (let i = 0; i < 6; i++) key |= round(v[i] / top * Math.sqrt(v[i] / top) * min(1, top * 1.15) * 7) << i * 3; n = (PICK[key] || nearest(key)) - 1; if (!n) continue; }
			// Weight carries some of the light, colour the rest.
			const big = max(R, G, B) / A, lift = 255 * (big / 255) ** .38 / big / A, col = min(255, B * lift) << 16 | min(255, G * lift) << 8 | min(255, R * lift), m = masks[n], X = round(c * W / cols), Y = round(r * W / rows), full = A > this.solid * .9, X1 = min(W, round((c + 1) * W / cols)), Y1 = min(W, round((r + 1) * W / rows));
			// A solid cell keeps a trace of its own colour behind the character, which holds the object together.
			if (full) { const bg = (255 << 24 | (B / A * .26) << 16 | (G / A * .26) << 8 | R / A * .26) >>> 0; for (let j = Y; j < Y1; j++) for (let i = X; i < X1; i++) px[j * W + i] = bg; }
			for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k++) if (m[k] && X + i < W && Y + j < W) { const o = (Y + j) * W + X + i, a = m[k]; if (!(px[o] >>> 24)) px[o] = (a << 24 | col) >>> 0; else { const e = px[o], q = a / 255, b = 1 - q; px[o] = (255 << 24 | ((col >> 16) * q + (e >> 16 & 255) * b) << 16 | ((col >> 8 & 255) * q + (e >> 8 & 255) * b) << 8 | (col & 255) * q + (e & 255) * b) >>> 0; } }
		}
		g.putImageData(this.image, 0, 0);
	}
}
const types = [], typeOf = (W, cols) => { let i = types.findIndex(p => p.W === W && p.cols === cols); const p = i < 0 ? new Type(W, cols) : types.splice(i, 1)[0]; types.unshift(p); types.length = min(types.length, 4); return p; };
const draft = sheetOf(PAGE, PAGE);

/** Pieces are drawn one after another, so those of one size share a printer. */
const printers = [];
const printer = (W, cols, rows) => { let i = printers.findIndex(p => p.W === W && p.cols === cols); const p = i < 0 ? new Print(W, cols, rows) : printers.splice(i, 1)[0]; p.cols = cols; p.rise = null; printers.unshift(p); printers.length = min(printers.length, 4); return p; };

const RAMP = ':-=+*#';
/** The dial is drawn clockwise from the top (or the back, when it lies flat). How much of tick n is there yet, 0 to 1. */
const drawn = (n, dial) => clamp((dial * 80 - n) / 8);
const SCATTER = Float32Array.from({ length: 1 << 14 }, (_, i) => Math.abs(sin(i * 12.9898) * 43758.5453) % 1);
/** A cell at a height (0 at the foot, 1 at the top) while its object is arriving: 0 gone, 1 to 6 a loose character, 7 solid. */
const arrived = (show, height, i) => { const d = show * 1.3 - height - .3 * SCATTER[i & 16383]; return d <= 0 ? 0 : d < .16 ? 1 + min(5, floor(d / .16 * 6)) : 7; };

const near = a => ((a + PI) % TAU + TAU) % TAU - PI;
/** Every tap is answered at once: light runs both ways round the dial from the tick nearest the finger. */
const touch = (s, at) => {
	const t = s.tap; if (!t || t.age > .7 || s.calm) return () => 0;
	if (t.a === undefined) { const [cx, cy] = at(0, 0); let best = -2; for (let i = 0; i < 72; i++) { const a = i * 5 / 180 * PI, [x, y] = at(cos(a), sin(a)), u = x - cx, v = y - cy, p = t.x * s.W - cx, q = t.y * s.W - cy, k = (u * p + v * q) / (hypot(u, v) * hypot(p, q) || 1); if (k > best) { best = k; t.a = a; } } }
	const age = t.age + .05; t.age += s.dt;
	return a => { const d = Math.abs(near(a - t.a)) / PI, k = age * 2.3 - d; return k < 0 ? 0 : exp(-k * 6.5) * clamp(k * 16) * (1 - d * .7); };
};
/** Canvas, clock, gaze and sleep, shared by every piece. `frame` draws once; nothing runs offscreen. */
function stage(el, label, frame, cols = COLS, rows = ROWS, idle = true) {
	el.setAttribute('role', 'img'); el.ariaLabel ||= label;
	el.style.display ||= 'block'; el.style.aspectRatio ||= '1';
	const cv = el.querySelector('canvas') ?? el.appendChild(document.createElement('canvas')); cv.style.cssText = 'display:block;width:100%;height:100%';
	const g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
	const s = { g: draft, W: PAGE, dt: 0, T: 0, yaw: 0, pitch: 0, over: false, x: 0, y: 0, calm: false, dial: 0, body: 0, show: 0, live: false };
	// The entrance: the dial is drawn first, then the object. Leaving, the object goes first, and faster.
	// Both are springs, so turning back halfway carries on from where it is.
	let shown = false, begun = false, vd = 0, vb = 0, done = null;
	const chase = (x, v, to, w, close, slow) => { for (let n = 0, m = Math.ceil(s.dt / .016), h = s.dt / m; n < m; n++) { v += (w * w * (to - x) - 2 * w * v) * h; x += v * h; } return Math.abs(to - x) < close && Math.abs(v) < slow ? [to, 0] : [clamp(x), v]; };
	const finish = ok => { const d = done; done = null; d?.(ok); };
	const enter = () => {
		const to = +shown;
		if (s.dial !== to || s.body !== to) {
			[s.dial, vd] = chase(s.dial, vd, shown || s.body > .5 ? 1 : 0, shown ? 15 : 24, .01, .3);
			[s.body, vb] = chase(s.body, vb, shown && s.dial > .4 ? 1 : 0, shown ? 11 : 13, .09, 9);
		}
		s.live = shown && s.body > .97; if (s.dial === to && s.body === to) finish(true);
	};
	let vy = 0, vp = 0, seen = false, peek = false, raf = 0, last = 0, cost = 0;
	const pull = (x, v, t) => { for (let n = 0, m = Math.ceil(s.dt / .016), h = s.dt / m; n < m; n++) { v += (-22 * v - 121 * (x - t)) * h; x += v * h; } return [x, v]; };
	const draw = now => {
		raf = 0;
		// Characters this size don't need more than 30 frames a second. On a slow device the page keeps more than half the time.
		if (last && now - last < min(100, max(29, cost * 2.4))) return void (raf = requestAnimationFrame(draw));
		// Getting the characters ready takes a frame of its own, twice, so the page never stops for long.
		const type = () => typeOf(cv.width, clamp(round(el.clientWidth / 6.4), 50, 96));
		if (!SHAPES) { learn(); return void (raf = requestAnimationFrame(draw)); }
		if (!types.length) { type(); return void (raf = requestAnimationFrame(draw)); }
		const began = performance.now();
		s.dt = last ? min(.13, (now - last) / 1000) : .016; last = now; s.calm = calm.matches;
		if (!s.calm) {
			s.T += s.dt;
			[s.yaw, vy] = pull(s.yaw, vy, s.over ? s.x * .32 : idle ? sin(s.T * .67) * .06 : 0); [s.pitch, vp] = pull(s.pitch, vp, s.over ? s.y * .22 : idle ? sin(s.T * .91) * .035 : 0);
		}
		if (!s.calm) enter();
		// The slow ends of the spring fall outside what shows.
		s.show = clamp(s.body * 1.24 - .12);
		table(s.T * 3.2, f0); table(s.T * 3.2 * .85 + 1.7, f1);
		draft.clearRect(0, 0, PAGE, PAGE);
		s.print = printer(s.W, cols, rows);
		// Until it has arrived, a piece's own clock stands still.
		const dt = s.dt; if (!s.live) s.dt = 0; frame(s); s.dt = dt;
		s.print.flush(draft); type().write(draft.canvas.getContext('2d'), g);
		cost += (performance.now() - began - cost) * .3;
		// Opening and closing run to the end even when only part of the piece shows.
		const moving = s.dial !== +shown || s.body !== +shown;
		// Nothing is drawn while the piece is still. The mouse, a tap or coming back into view wakes it.
		if (!s.calm && !document.hidden && (moving ? peek : seen && shown && !s.still)) raf = requestAnimationFrame(draw);
	};
	const wake = () => { if (!raf && cv.width === cv.height) { last = 0; raf = requestAnimationFrame(draw); } };
	const jump = () => { s.dial = s.body = +shown; s.live = shown; vd = vb = 0; };
	/** Shows or hides the piece. Resolves true once it has finished, or false if it was turned back first. */
	const set = on => new Promise(ok => {
		finish(false); begun = true; if (on && !shown && !s.body) el.dispatchEvent(new Event('dish-reset')); shown = on; done = ok;
		if (calm.matches) { jump(); cv.style.transition = 'opacity .2s'; cv.style.opacity = +on; setTimeout(() => done === ok && finish(true), 200); }
		else { cv.style.opacity = 1; if (!peek || document.hidden) { jump(); finish(true); } }
		wake();
	});
	if (calm.matches) { cv.style.opacity = 0; jump(); s.dial = s.body = 1; }
	el.open = () => set(true); el.close = () => set(false);
	el.addEventListener('click', e => { const b = el.getBoundingClientRect(); s.tap = { age: 0, x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }; wake(); });
	// It can't be played until it is there.
	for (const type of ['click', 'pointerdown']) el.addEventListener(type, e => { if (!s.live) e.stopImmediatePropagation(); }, true);
	new ResizeObserver(() => { const w = min(1000, round(el.clientWidth * min(2, devicePixelRatio))); if (w > 8 && (w !== cv.height || w !== cv.width)) { cv.width = cv.height = w; wake(); } }).observe(el);
	// Drawn as soon as any of it shows, moving once most of it does.
	new IntersectionObserver(e => { const v = e.at(-1), h = v.intersectionRect.height; seen = v.isIntersecting && (v.intersectionRatio > .6 || h > innerHeight * .6); peek = v.isIntersecting; if (!begun && v.intersectionRatio >= .3) el.open(); if (v.isIntersecting) wake(); }, { threshold: [0, .1, .2, .3, .45, .61, .8] }).observe(el);
	document.addEventListener('visibilitychange', wake); calm.addEventListener('change', wake);
	el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = el.getBoundingClientRect(); wake(); s.over = true; s.x = (e.clientX - b.left) / b.width * 2 - 1; s.y = (e.clientY - b.top) / b.height * 2 - 1; });
	el.addEventListener('pointerleave', () => { s.over = false; wake(); });
}

const RED = [203, 74, 58];
const noise = (a, b) => sin(a * 3 + b * 9) * .5 + sin(a * 7 - b * 21 + 1.3) * .3 + sin(a * 13 + b * 5) * .2;
/* ---- Solids: a few exact shapes, one ray per character. Everything below is built from these. ---- */
const SC = SMALL ? 80 : 104, SR = SMALL ? 54 : 70, EYE = 4.2, LAMPX = -1.5, LAMPY = 1.6, LAMPZ = 2.3;
// A placement: nine numbers of rotation, three of position.
const mul = (a, b) => { const o = Array(12); for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; o[9 + r] = a[r * 3] * b[9] + a[r * 3 + 1] * b[10] + a[r * 3 + 2] * b[11] + a[9 + r]; } return o; };
const move = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
const rx = a => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a), 0, 0, 0], ry = a => [cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a), 0, 0, 0], rz = a => [cos(a), -sin(a), 0, sin(a), cos(a), 0, 0, 0, 1, 0, 0, 0];
const chain = (...m) => m.reduce(mul);
const N = [0, 0, 0]; let D = 0, FACE = 0; // Last hit: its normal, distance in from an edge, and which face.
/** x²/a² + z²/b² = p + qy + ry², between two heights: cylinder, cone, ball or dish. `cap` closes the top, 2 closes both ends, and `keep` can leave holes. */
const lathe = (a, b, [p, q, r], y0, y1, cap = false, keep) => {
	const A = 1 / a / a, B = 1 / b / b, f = y => p + q * y + r * y * y, w = Math.sqrt(max(f(y0), f(y1), r < 0 ? f(clamp(-q / 2 / r, y0, y1)) : 0));
	return {
		box: [-a * w, y0, -b * w, a * w, y1, b * w],
		hit(ox, oy, oz, dx, dy, dz) {
			let best = 0; FACE = 0;
			const qa = dx * dx * A + dz * dz * B - r * dy * dy, qb = 2 * (ox * dx * A + oz * dz * B) - q * dy - 2 * r * oy * dy, qc = ox * ox * A + oz * oz * B - f(oy), disc = qb * qb - 4 * qa * qc;
			if (disc >= 0) for (const s of [-1, 1]) {
				const t = (-qb + s * Math.sqrt(disc)) / (2 * qa || 1e-9), y = oy + dy * t;
				if (t > 0 && y >= y0 && y <= y1 && (!best || t < best) && (!keep || keep(ox + dx * t, y, oz + dz * t))) { best = t; N[0] = (ox + dx * t) * A; N[1] = -(q + 2 * r * y) / 2; N[2] = (oz + dz * t) * B; }
			}
			if (cap) { const t = (y1 - oy) / dy, x = ox + dx * t, z = oz + dz * t; if (t > 0 && (!best || t < best) && x * x * A + z * z * B <= f(y1)) { best = t; N[0] = N[2] = 0; N[1] = 1; FACE = 1; } }
			if (cap === 2) { const t = (y0 - oy) / dy, x = ox + dx * t, z = oz + dz * t; if (t > 0 && (!best || t < best) && x * x * A + z * z * B <= f(y0)) { best = t; N[0] = N[2] = 0; N[1] = -1; FACE = 2; } }
			return best;
		}
	};
};
const cone = (r0, r1, h, cap = true) => { const k = (r1 - r0) / h; return lathe(1, 1, [r0 * r0, 2 * r0 * k, k * k], 0, h, cap); };
/** A thin sheet facing z. `inside` gives the distance in from its edge. */
const sheet = (a, y0, y1, inside) => ({
	box: [-a, y0, 0, a, y1, 0],
	hit(ox, oy, oz, dx, dy, dz) { const t = -oz / dz; if ((D = inside(ox + dx * t, oy + dy * t)) < 0) return 0; N[0] = N[1] = 0; N[2] = 1; FACE = 0; return t; }
});
class Scene {
	constructor() { const n = SC * SR; for (const k of 'zxyuvwabcd') this[k] = new Float32Array(n); this.id = new Int16Array(n); }
	show = 1; sweep = 1;
	start(view, W, print) { this.view = view; this.W = W; this.print = print; this.id.fill(-1); this.z.fill(1e9); this.all = []; }
	/** World to canvas. */
	at(x, y, z) { const m = this.view, X = m[0] * x + m[1] * y + m[2] * z + m[9], Y = m[3] * x + m[4] * y + m[5] * z + m[10], Z = m[6] * x + m[7] * y + m[8] * z + m[11], k = EYE / (EYE - Z), h = this.W / 2; return [h + X * k * h, h - Y * k * h, 1 - Z / EYE]; }
	/** `cast` throws a shadow, `take` receives them. */
	add(place, shape, paint, { cast, take } = {}) {
		const m = mul(this.view, place), entry = { m, paint, shape, cast, take }, id = this.all.push(entry) * 4 - 4, [x0, y0, z0, x1, y1, z1] = shape.box;
		if (cast) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2; entry.at = [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]]; entry.far = ((x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2) / 4; }
		let l = 9, r = -9, t = 9, b = -9;
		for (let i = 0; i < 8; i++) {
			const x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0, k = EYE / (EYE - (m[6] * x + m[7] * y + m[8] * z + m[11])), X = (m[0] * x + m[1] * y + m[2] * z + m[9]) * k, Y = -(m[3] * x + m[4] * y + m[5] * z + m[10]) * k;
			l = min(l, X); r = max(r, X); t = min(t, Y); b = max(b, Y);
		}
		const c0 = max(0, floor((l + 1) / 2 * SC)), c1 = min(SC - 1, floor((r + 1) / 2 * SC)), r0 = max(0, floor((t + 1) / 2 * SR)), r1 = min(SR - 1, floor((b + 1) / 2 * SR));
		const e = [-m[9], -m[10], EYE - m[11]], o = [0, 1, 2].map(k => m[k] * e[0] + m[3 + k] * e[1] + m[6 + k] * e[2]); entry.o = o;
		for (let j = r0; j <= r1; j++) for (let c = c0, sy = 1 - (j + .5) / SR * 2; c <= c1; c++) {
			const sx = (c + .5) / SC * 2 - 1, dx = m[0] * sx + m[3] * sy - m[6] * EYE, dy = m[1] * sx + m[4] * sy - m[7] * EYE, dz = m[2] * sx + m[5] * sy - m[8] * EYE, i = j * SC + c;
			const q = shape.hit(o[0], o[1], o[2], dx, dy, dz);
			if (q <= 0 || q >= this.z[i]) continue;
			this.z[i] = q; this.id[i] = id + FACE; this.x[i] = o[0] + dx * q; this.y[i] = o[1] + dy * q; this.w[i] = o[2] + dz * q; this.d[i] = D;
			// Seen from behind, a surface shows its inside.
			const s = N[0] * dx + N[1] * dy + N[2] * dz > 0 ? -1 : 1, n = s / hypot(N[0], N[1], N[2]); this.a[i] = N[0] * n; this.b[i] = N[1] * n; this.c[i] = N[2] * n; this.u[i] = s;
		}
	}
	/** Does this face still cover the picture at a point between characters? */
	covers(e, face, sx, sy) { const { m, o, shape } = e; return shape.hit(o[0], o[1], o[2], m[0] * sx + m[3] * sy - m[6] * EYE, m[1] * sx + m[4] * sy - m[7] * EYE, m[2] * sx + m[5] * sy - m[8] * EYE) > 0 && FACE === face; }
	/** How far a face reaches from the middle of a cell towards the next, in cells. */
	reach(e, face, sx, sy, dx, dy) { let a = 0, b = 1; for (let n = 0; n < 4; n++) { const k = (a + b) / 2; this.covers(e, face, sx + dx * k, sy + dy * k) ? a = k : b = k; } return a; }
	finish() {
		const { id, all, W, print } = this, casters = all.filter(e => e.cast), cw = W / SC, ch = W / SR, late = [];
		// ext: how far this cell's block runs left, right, up and down.
		const ext = [.5, .5, .5, .5], o = { small: true, put: (g, c) => { if (o.loose) return print.put(RAMP[o.loose - 1], c, o.X, o.Y); const t = print.tones[g]; if (t && o.solid) print.cut(c, o.X - ext[0] * cw, o.Y - ext[2] * ch, o.X + ext[1] * cw, o.Y + ext[3] * ch, t); else if (t || min(...ext) > .3) print.put(g, c, o.X, o.Y); } };
		// Arriving or leaving, the object is cut off at a height, with a loose, ragged edge.
		const part = this.show < 1; let top = SR, low = 0;
		if (part) for (let i = 0; i < SC * SR; i++) if (id[i] >= 0 && all[id[i] >> 2].take !== 'ground') { const r = i / SC | 0; top = min(top, r); low = max(low, r); }
		const draw = (i, r, c) => {
			o.loose = 0;
			if (all[id[i] >> 2].take === 'ground') { if (SCATTER[i & 16383] >= this.sweep) return; }
			else if (part) { const k = arrived(this.show, (low - r) / (low - top + 1), r * SC + c); if (!k) return; if (k < 7) o.loose = k; }
			const { m, paint, shape, take } = all[id[i] >> 2], a = this.a[i], b = this.b[i], n = this.c[i];
			o.X = (c + .5) * cw; o.Y = (r + .5) * ch; o.x = this.x[i]; o.y = this.y[i]; o.z = this.w[i]; o.nx = a; o.ny = b; o.nz = n; o.back = this.u[i] < 0; o.d = this.d[i]; o.r = r; o.c = c; o.solid = !!shape;
			// A lamp near the upper left: its light falls off across a surface, and other parts can stand in it.
			const px = m[0] * o.x + m[1] * o.y + m[2] * o.z + m[9], py = m[3] * o.x + m[4] * o.y + m[5] * o.z + m[10], pz = m[6] * o.x + m[7] * o.y + m[8] * o.z + m[11];
			const lx = LAMPX - px, ly = LAMPY - py, lz = LAMPZ - pz, l = hypot(lx, ly, lz), nx = m[0] * a + m[1] * b + m[2] * n, ny = m[3] * a + m[4] * b + m[5] * n, nz = m[6] * a + m[7] * b + m[8] * n;
			o.lit = shape ? (nx * lx + ny * ly + nz * lz) / l * min(1.3, 9.6 / (l * l)) : .6; o.shade = 0;
			if (take && o.lit > 0) for (const e of casters) {
				if (e.paint === paint) continue;
				// Too far from the line to the lamp to be in the way.
				const qx = e.at[0] - px, qy = e.at[1] - py, qz = e.at[2] - pz, f = (qx * lx + qy * ly + qz * lz) / (l * l); if ((qx - lx * f) ** 2 + (qy - ly * f) ** 2 + (qz - lz * f) ** 2 > e.far) continue;
				const w = e.m, X = px - w[9], Y = py - w[10], Z = pz - w[11];
				if (e.shape.hit(w[0] * X + w[3] * Y + w[6] * Z, w[1] * X + w[4] * Y + w[7] * Z, w[2] * X + w[5] * Y + w[8] * Z, w[0] * lx + w[3] * ly + w[6] * lz, w[1] * lx + w[4] * ly + w[7] * lz, w[2] * lx + w[5] * ly + w[8] * lz) > .004) { o.shade = 1; o.by = e; o.lit *= .3; break; }
			}
			paint(o);
		};
		const STEP = [[-1, -1, 0], [1, 1, 0], [-SC, 0, -1], [SC, 0, 1]];
		// Surfaces first, running on under whatever stands in front. Then the front edges, cut to their true outline.
		for (let pass = 0; pass < 2; pass++) for (let q = 0, i = 0; q < (pass ? late.length : SC * SR); q++) {
			i = pass ? late[q] : q; const k = id[i]; if (k < 0) continue;
			const r = i / SC | 0, c = i % SC, e = all[k >> 2]; let edge = false, under = -1; const cut = [.5, .5, .5, .5];
			if (e.shape && c && r && c < SC - 1 && r < SR - 1) for (let s = 0; s < 4; s++) {
				const j = i + STEP[s][0], n = id[j]; if (n === k) continue;
				const sx = (c + .5) / SC * 2 - 1, sy = 1 - (r + .5) / SR * 2, dx = STEP[s][1] * 2 / SC, dy = -STEP[s][2] * 2 / SR;
				// A neighbour that carries on behind this cell is behind it. Where neither does, the two meet at a corner and the first takes it.
				const behind = n >= 0 && all[n >> 2].shape && this.covers(all[n >> 2], n & 3, sx, sy), front = n < 0 || !all[n >> 2].shape || behind || !this.covers(e, k & 3, sx + dx, sy + dy) && i < j;
				if (front) { edge = true; if (pass && (cut[s] = this.reach(e, k & 3, sx, sy, dx, dy)) < .5 && behind) under = j; } else cut[s] = 1;
			}
			if (edge && !pass) { late.push(i); continue; }
			// The surface behind shows in whatever a cut leaves open.
			if (under >= 0) { ext.fill(.5); draw(under, r, c); }
			for (let s = 0; s < 4; s++) ext[s] = cut[s];
			draw(i, r, c);
		}
	}
	/** The 72-tick dial, flat on the ground. */
	dial(g, R, level) {
		const u = this.W / 400, tapped = touch(this.s, (x, z) => this.at(x * R, 0, z * R));
		for (let i = 0; i < 72; i++) {
			const a = i * 5 / 180 * PI, v = clamp(max(level(a, i), tapped(a))), len = ((i % 18 ? i % 3 ? .025 : .05 : .085) + v * .06) * drawn((i + 18) % 72, this.sweep), p = this.at(cos(a) * R, 0, sin(a) * R), q = this.at(cos(a) * (R + len), 0, sin(a) * (R + len));
			if (!len) continue;
			tick(g, i, v, film(cos(a) * .9, sin(a) * .9, 0, 0)); g.lineWidth = (1.2 + v * .5) * u; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
		}
	}
}
const tick = (g, i, v, c) => g.strokeStyle = i % 18 === 0 && v < .3 ? '#8ecaff' : `rgba(${171 + (c[0] - 171) * v | 0},${188 + (c[1] - 188) * v | 0},${211 + (c[2] - 211) * v | 0},${.38 + .62 * v})`;
/** The helmet's shell: solid where lit, loose characters where the light runs out, charcoal beyond. No seams between the three. */
const shell = (o, base, k = 1) => {
	const v = clamp((o.lit - .15) / .95), l = (.4 + .56 * v) * k;
	if (o.lit > .15) return o.put('▓', ink(base, l));
	const q = clamp((o.lit + .15) / .3), f = q * q, d = base === RED ? [70, 34, 34] : GRAY;
	o.put('▓', ink([0, 1, 2].map(i => d[i] * .85 + (base[i] * .4 - d[i] * .85) * f), k));
	if (q > .1 && q < .9) o.put(RAMP[min(5, floor(q * 6))], ink(base, (.2 + .24 * q) * k));
};
/** 1 on a thin mark, 0 off it, fading over about a character so sloping marks don't break into dashes. */
const mark = (v, half, soft = .014) => clamp((half - Math.abs(v)) / soft + .5);
const dark = (o, k = 1) => o.put('█', ink(GRAY, (.6 + clamp(o.lit) * .7) * k));
const grain = Float32Array.from({ length: 256 * 128 }, (_, i) => noise((i % 256 / 127.5 - 1) * 9, ((i >> 8) / 63.5 - 1) * 5) * .5 + .5);
/** Quiet ground characters, darker under the object. */
const plain = (R, shade) => [rx(-PI / 2), sheet(R, -R, R, (x, y) => R - hypot(x, y)), o => {
	const n = grain[(clamp(o.y * .5 + .5) * 127 | 0) * 256 + (clamp(o.x * .5 + .5) * 255 | 0)], k = clamp(o.d / .22) * (.25 + n * .6) * (shade ? shade(o.x, -o.y) : 1) * (o.shade ? .3 : 1);
	if (k > (o.small ? .3 : .1)) o.put(o.small ? ':' : RAMP[min(3, floor(k * 5))], ink([62, 86, 112], k * (o.small ? .55 : 1)));
}, { take: 'ground' }];
const SCENE = new Scene();
const define = (name, label, setup) => customElements.define(name, class extends HTMLElement {
	connectedCallback() { if (this.on) return; this.on = true; const scene = SCENE, draw = setup(this); stage(this, label, s => { scene.s = s; scene.show = s.show; scene.sweep = s.dial; draw(s, scene); }, SC, SR, false); }
});

const STEEL = [150, 160, 170], AMBER = [255, 178, 105], TABLE = move(0, -.42, 0), RIM = .84, SOLID = { cast: true }, LIT = { take: true }, BOTH = { cast: true, take: true };
/** A colour part of the way to the glass at a point. */
const tint = (base, k, x, y, yaw = 0, pitch = 0) => { const c = film(clamp(x, -1, 1), clamp(y, -1, 1), yaw, pitch); return [0, 1, 2].map(i => base[i] + (c[i] - base[i]) * k); };
/** Places an upright shape so that it runs from p towards q. */
const along = (p, q) => { const d = [0, 1, 2].map(i => q[i] - p[i]), l = hypot(...d), [x, y, z] = d.map(v => v / l), h = hypot(x, z) || 1e-6, a = z / h, b = -x / h; return [a, x, -x * y / h, 0, y, h, b, z, -z * y / h, ...p]; };
const slots = (a, n, w) => { const f = ((a / TAU * n) % 1 + 1) % 1 - .5; return Math.abs(f) < w / 2; };

define('vedalken-dish', 'A radio telescope turns to a new part of the sky and listens', el => {
	const AIM = [[-.62, .62], [.5, .42], [.95, .8], [-.1, .74]], SLEW = 2.3, REST = 3.6, HEARD = 2.1, LOOKS = 3;
	let leg = 0, az = AIM[0][0], up = AIM[0][1], A = az, U = up, t = SLEW + 2.4, va = 0, vu = 0, heat = new Float32Array(72), held = false, looks = 0;
	// It always goes somewhere it isn't already pointing.
	const next = () => { do leg = (leg + 1) % AIM.length; while (Math.abs(AIM[leg][0] - az) < .35); t = 0; held = false; looks++; }; el.onclick = () => { looks = 0; next(); };
	const R = .52, DEEP = .17, FOCUS = .4, reflector = lathe(R, R, [0, 1 / DEEP, 0], 0, DEEP), hub = cone(.15, .112, .096), boss = cone(.075, .06, .03), foot = cone(.23, .2, .045), mast = cone(.12, .08, .5), head = lathe(.085, .085, [1, 0, 0], -.13, .13, true), eye = cone(.03, .055, .07), strut = lathe(.0105, .0105, [1, 0, 0], 0, .52);
	return (s, S) => {
		const { g, W, dt, calm, over, x: mx, y: my, print } = s;
		if (!calm) {
			t += dt;
			// It follows the mouse, except during an act, and listens where it was left.
			if (over && t > SLEW + HEARD) { held = true; t = SLEW + HEARD + .1; A = mx * 1.05; U = .55 - my * .4; }
			else { if (held) { held = false; t = SLEW; } if (t > SLEW + REST && looks < LOOKS) next(); if (t < SLEW) { A = AIM[leg][0]; if (t > .4) U = AIM[leg][1]; } }
			// Heavy things turn first, then tilt.
			const k = held ? 26 : 6.2, c = held ? 10.2 : 3.9; va += (k * (A - az) - c * va) * dt; az += va * dt; vu += (k * (U - up) - c * vu) * dt; up += vu * dt;
		} else t = 9;
		s.still = s.live && t > SLEW + HEARD && (over ? held : looks >= LOOKS) && Math.abs(va) + Math.abs(vu) + Math.abs(A - az) + Math.abs(U - up) < .004 && !(s.tap?.age < .7) && t > SLEW + 3.5 - 1.4 * held;
		S.start(chain(TABLE, rx(.32)), W, print);
		const face = PI / 2 - az, heard = t - SLEW;
		S.dial(g, RIM, (a, i) => heat[i] = max(exp(-((near(a - face) / .12) ** 2)) * (.55 + .45 * clamp(heard * 5)), heat[i] * exp(-dt * 2.4)));
		S.add(...plain(RIM * .95));
		S.add(move(0, 0, 0), foot, o => dark(o, 1.3), BOTH);
		S.add(move(0, .045, 0), mast, o => Math.abs(o.x) < .03 && o.z > 0 && o.y < .13 ? dark(o, .5) : shell(o, CREAM, 1 - .4 * mark(o.y - .4, .008)), BOTH);
		const turn = chain(move(0, .6, 0), ry(az)), aim = chain(turn, rx(PI / 2 - up), move(0, .1, 0));
		S.add(chain(turn, rz(PI / 2)), head, o => dark(o, 1.6), BOTH); S.add(mul(aim, move(0, -.1, 0)), hub, o => shell(o, STEEL, .8), BOTH);
		S.add(aim, reflector, o => {
			const q = hypot(o.x, o.z) / R, a = atan2(o.z, o.x);
			if (o.ny < 0) return shell(o, CREAM, slots(a, 16, .16) || Math.abs(q - .62) < .02 ? .5 : 1);
			if (q > .95) return shell(o, CREAM);
			// What it hears closes in from the rim to the middle, twice.
			let k = 0; for (const s of [.35, .95]) { const f = (heard - s) / 1.1; if (f > 0 && f < 1) k = max(k, exp(-(((q - 1 + f) / .07) ** 2)) * (1 - f * .4)); }
			// Panels, and the shadow of whatever stands at the focus.
			const seam = max(mark(q - .56, .008, .03), q > .2 ? mark(sin(a * 6) * q * R / 6, .003, .016) : 0), c = tint(CREAM, 1 - k * .8, o.x / R, o.z / R, az * .6, up * .4);
			o.put('█', ink(c.map(v => v & 252), (.97 - .2 * seam) * (o.shade ? .72 : 1)));
		}, BOTH);
		S.add(mul(aim, move(0, .004, 0)), boss, o => o.put('█', ink(GRAY, o.ny > .7 ? 1.25 : .7)));
		for (const a of [PI / 2, PI / 2 + TAU / 3, PI / 2 - TAU / 3]) S.add(mul(aim, along([cos(a) * R * .9, DEEP * .82, sin(a) * R * .9], [0, FOCUS, 0])), strut, o => o.put('▓', ink(CREAM, .8)));
		S.add(mul(aim, move(0, FOCUS - .035, 0)), eye, o => shell(o, RED, 1.15), SOLID);
		S.finish();
	};
});

