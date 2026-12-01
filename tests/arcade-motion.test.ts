import { test } from 'node:test';
import assert from 'node:assert/strict';
// The simulation loads before the renderer, as it does in the app; planets and sim import each other.
import '../src/lib/arcade/sim.ts';
import { breath, enemyFrame, hullPainter, idleFrame } from '../src/lib/arcade/render.ts';
import type { Enemy, EnemyKind, EnemyMotion } from '../src/lib/arcade/sim.ts';
import { DRONE, WISP, WARDEN, COMET, MOTH, PRISM, FRY, type Sheet } from '../src/lib/arcade/art.ts';
import { SHIP_IDS } from '../src/lib/arcade/ships.ts';

const SHEETS: Record<EnemyKind, Sheet> = { drone: DRONE, wisp: WISP, warden: WARDEN, comet: COMET, moth: MOTH, prism: PRISM, fry: FRY };
const KINDS = Object.keys(SHEETS) as EnemyKind[];
const TIMES = Array.from({ length: 400 }, (_, i) => i * 0.037);

const formation: EnemyMotion = { kind: 'formation' };
const path = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, c: { x: 0, y: 0 }, d: { x: 0, y: 0 }, dur: 1 };
const diving: EnemyMotion = { kind: 'diving', path, t: 0, shots: 0, nextShot: 0, speed: 1 };
const poised: EnemyMotion = { kind: 'poised', t: 0, shots: 0, speed: 1, targetX: 0 };

function foe(kind: EnemyKind, id: number, motion: EnemyMotion = formation): Enemy {
	const core = { id, hp: 1, slot: null, x: 0, y: 0, flash: 0, motion };
	if (kind === 'moth') return { ...core, kind, dodge: { kind: 'ready' } };
	if (kind === 'prism') return { ...core, kind, ward: { kind: 'open', t: 1 } };
	return { ...core, kind };
}

test('reduced motion holds every critter on its first open frame', () => {
	for (const kind of KINDS)
		for (const t of TIMES) {
			assert.equal(idleFrame(kind, 7, t, true), 0);
			assert.equal(enemyFrame(foe(kind, 7), t, true), 0);
		}
});

test('idle frames are deterministic and stay inside each sheet', () => {
	for (const kind of KINDS)
		for (const t of TIMES)
			for (const motion of [formation, diving, poised]) {
				const e = foe(kind, 3, motion);
				const frame = enemyFrame(e, t, false);
				assert.equal(frame, enemyFrame(e, t, false));
				assert.ok(frame >= 0 && frame < SHEETS[kind].length, `${kind} frame ${frame}`);
			}
});

test('a formation never idles in unison, and each critter keeps cycling', () => {
	const ids = [1, 2, 3, 4, 5, 6, 7, 8];
	for (const kind of KINDS) {
		if (kind === 'prism') continue;
		for (const t of TIMES) {
			const frames = new Set(ids.map((id) => idleFrame(kind, id, t, false)));
			assert.equal(frames.size, 2, `${kind} at ${t.toFixed(2)}s moved as one`);
		}
	}
	for (const kind of KINDS) assert.equal(new Set(TIMES.map((t) => idleFrame(kind, 4, t, false))).size, 2, kind);
	// A prism's crown glints now and then rather than blinking on the beat.
	const glints = TIMES.filter((t) => idleFrame('prism', 4, t, false) === 1).length / TIMES.length;
	assert.ok(glints > 0.08 && glints < 0.25, `prism glints ${glints}`);
});

test('attack tells hold their silhouette whatever the idle is doing', () => {
	for (const t of TIMES) {
		for (const kind of KINDS) assert.equal(enemyFrame(foe(kind, 9, diving), t, false), 1, `${kind} dive`);
		assert.equal(enemyFrame(foe('comet', 9, poised), t, false), 2);
		assert.equal(enemyFrame({ ...foe('moth', 9), kind: 'moth', dodge: { kind: 'resting', t: 1 } }, t, false), 2);
		assert.equal(enemyFrame({ ...foe('prism', 9), kind: 'prism', ward: { kind: 'warning', t: 1 } }, t, false), 2);
		assert.equal(enemyFrame({ ...foe('prism', 9, diving), kind: 'prism', ward: { kind: 'shut', t: 1 } }, t, false), 3);
	}
});

test('engine breath eases between bounds without snapping', () => {
	let previous = breath(0, 4);
	for (let t = 0; t < 6; t += 1 / 120) {
		const b = breath(t, 4);
		assert.ok(b >= 0 && b <= 1);
		assert.ok(Math.abs(b - previous) < 0.1, `jump at ${t.toFixed(3)}s`);
		previous = b;
	}
});

type Mark = { glyph: string; x: number; y: number; alpha: number };

/** A canvas that records each glyph a painter sets, and the bake canvases it asks for. */
function canvas(marks: Mark[]) {
	const ctx = {
		font: '',
		fillStyle: '',
		globalAlpha: 1,
		textAlign: '',
		textBaseline: '',
		scale() {},
		setTransform() {},
		translate() {},
		save() {},
		restore() {},
		clearRect() {},
		drawImage() {},
		measureText: () => ({ actualBoundingBoxLeft: 1, actualBoundingBoxRight: 1, actualBoundingBoxAscent: 1, actualBoundingBoxDescent: 1 }),
		fillText(glyph: string, x: number, y: number) {
			marks.push({ glyph, x, y, alpha: ctx.globalAlpha });
		}
	};
	return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
}

test('the hangar portrait breathes, holds still under reduced motion, and keeps its plume on canvas', () => {
	const offscreen: Mark[] = [];
	(globalThis as { document?: unknown }).document = { createElement: () => canvas(offscreen) };
	for (const id of SHIP_IDS) {
		const marks: Mark[] = [];
		const target = canvas(marks);
		const paint = hullPainter(target);
		assert.ok(paint);
		const take = (t: number, reduced: boolean) => {
			marks.length = 0;
			paint(id, t, reduced);
			return marks.map((m) => ({ ...m }));
		};
		assert.deepEqual(take(0.3, true), take(2.9, true), `${id} is still under reduced motion`);
		assert.notDeepEqual(take(0.3, false), take(0.9, false), `${id} breathes`);
		const size = target.width / 7;
		for (const t of TIMES) {
			for (const m of take(t, false).filter((m) => m.glyph === '╵' || m.glyph === '·')) {
				// A '╵' inks the upper half of its cell; a '·' sits on its centre.
				const bottom = m.glyph === '╵' ? m.y : m.y + 0.5;
				assert.ok(bottom <= size && m.alpha <= 0.71, `${id} plume at ${m.y} alpha ${m.alpha}`);
			}
		}
	}
});
