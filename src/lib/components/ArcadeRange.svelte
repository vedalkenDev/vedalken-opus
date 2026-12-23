<script lang="ts">
	import { hatch } from '#lib/arcade/foes.ts';
	import { setGoal } from '#lib/arcade/goals.ts';
	import { createView } from '#lib/arcade/render.ts';
	import { createGame, stepGame } from '#lib/arcade/sim.ts';
	import { IDLE } from '#lib/arcade/pilot.ts';
	import { SHIPS, type ShipId } from '#lib/arcade/ships.ts';
	import type { ModuleId } from '#lib/arcade/modules.ts';
	import { WEAPONS } from '#lib/arcade/weapons.ts';
	import { W, H, STEP } from '#lib/arcade/world.ts';

	let { id, fitted, upgrade, build, relics }: { relics?: import("#lib/arcade/relics.ts").Collection; id: ShipId; fitted: ModuleId[]; upgrade: boolean; build?: import("#lib/arcade/mastery.ts").Circuits } = $props();
	const evolved = $derived(upgrade || WEAPONS[id].pair.every(m => fitted.includes(m)));
	let canvas: HTMLCanvasElement;
	let paused = $state(typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
	let phase = $state(0);

	$effect(() => {
		const starter = upgrade ? [...new Set([...fitted, ...WEAPONS[id].pair])] : fitted;
		const g = createGame({ mission: { kind: 'single', campaign: 'salvage', wave: 0 }, ship: id, pool: [], seed: 1, starter, build, relics });
		g.stage = { kind: 'play', t: 0 };
		g.wave = { name: 'Range', brief: '', goal: { k: 'survive', time: Infinity }, par: 0 };
		g.goal = setGoal(g, g.wave.goal);
		const view = createView(canvas, false);
		let frame = 0;
		function step() {
			const f = frame++ % 420;
			phase = f < 106 ? 0 : f < 205 ? 1 : 2;
			if (f === 205) g.ship.charge = 1;
			g.ship.safe = 1;
			if (f % 70 === 0) {
				for (const x of [60, 120, 180]) {
					if (g.foes.some(enemy => Math.abs(enemy.x - x) < 24)) continue;
					hatch(g, 'drone', { x, y: 87 }, { k: 'hold' }, { cool: 2, hp: 3, max: 3 });
				}
			}
			stepGame(g, { ...IDLE, to: { x: 120 + Math.sin(frame / 38) * 47, y: 220 },
				fire: f < 105 || f > 211, alt: f >= 106 && f < 163, special: f === 205 });
			g.ship.safe = 0;
			for (const event of g.events) view.event(event, g.t);
			g.events.length = 0;
		}
		for (let i = 0; i < 33; i++) step();
		view.draw(g);
		$effect(() => {
			if (paused) return;
			let last = performance.now(), elapsed = 0, handle = 0;
			function loop(now: number) {
				elapsed += Math.min(0.08, (now - last) / 1000);
				last = now;
				if (elapsed >= STEP) {
					while (elapsed >= STEP) { step(); elapsed -= STEP; }
					view.draw(g);
				}
				handle = requestAnimationFrame(loop);
			}
			handle = requestAnimationFrame(loop);
			return () => cancelAnimationFrame(handle);
		});
	});
</script>

<div class="range">
	<canvas bind:this={canvas} width={W} height={H} aria-label={SHIPS[id].name + ' flight demonstration'}></canvas>
	<div>
		<strong>{[evolved ? WEAPONS[id].evolution : WEAPONS[id].primary, WEAPONS[id].alt, SHIPS[id].special][phase]}</strong>
		<button onclick={() => paused = !paused}>{paused ? 'Play demo' : 'Pause demo'}</button>
	</div>
</div>

<style>
	.range { width: 100%; height: 100%; background: #040913; position: relative; }
	canvas { display: block; position: absolute; width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; }
	.range::before, .range::after {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 36px;
		background: url('/arcade/gantry.svg') repeat-y;
		z-index: 1;
		pointer-events: none;
	}
	.range::after { left: auto; right: 0; transform: scaleX(-1); }
	.range div { z-index: 2; display: flex; align-items: center; justify-content: space-between; position: absolute; inset: auto 0 0; padding: 5px 18px; background: #060d1ed9; }
	strong { color: #ffdc8d; }
	button { font: inherit; color: #a2defe; background: none; cursor: pointer; border: 0; min-height: 44px; }
	@media(max-width:780px) {
		.range { height: 228px; }
		.range::before, .range::after { width: 18px; background-size: 18px 96px; }
		canvas { width: 100%; height: 310px; top: -49px; }
		.range div { inset: 0 0 auto; padding: 0 8px; background: linear-gradient(#060d1e, transparent); }
	}
</style>
