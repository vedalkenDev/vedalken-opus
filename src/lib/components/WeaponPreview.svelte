<script lang="ts">
	import { getContext } from 'svelte';
	import { MOVES, type Loadout } from '#lib/knight/armory.ts';
	import { knightAudio } from '#lib/knight/audio.ts';
	import { practice } from '#lib/knight/practice.ts';
	import { createScene } from '#lib/knight/render.ts';
	import { STEP } from '#lib/knight/physics.ts';

	let { loadout, ranged }: { loadout: Loadout; ranged: boolean } = $props();
	let canvas: HTMLCanvasElement;
	let paused = $state(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
	let visible = $state(false);
	let charging = $state(false);
	const audio = getContext<ReturnType<typeof knightAudio>>(knightAudio);

	$effect(() => {
		const observer = new IntersectionObserver(([entry]) => visible = entry.isIntersecting);
		observer.observe(canvas);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!visible) return;
		const kit = loadout, gun = ranged;
		let demo = practice(kit, gun);
		let scene = createScene(canvas, demo.world, true);
		let ready = false;
		function tick(silent: boolean) {
			demo.advance();
			scene.effects(false);
			charging = demo.charging;
			if (!silent) ready = audio.combat(demo.world, ready);
		}
		let last = 0, elapsed = 0, handle = 0, freeze = 0;
		function loop(now: number) {
			elapsed += Math.min(80, now - (last || now));
			last = now;
			while (elapsed >= STEP * 1000) {
				elapsed -= STEP * 1000;
				if (freeze > 0) {
					freeze--;
					continue;
				}
				if (demo.done) {
					demo = practice(kit, gun);
					scene = createScene(canvas, demo.world, true);
				}
				tick(false);
				if (demo.world.events.some(e => e.cue === 'hit' || e.cue === 'clang')) {
					freeze = demo.world.knight.attack?.combo === 2 ? 3 : 1;
				}
			}
			scene.draw(false);
			handle = requestAnimationFrame(loop);
		}
		$effect(() => {
			if (paused) {
				if (!last) for (let i = 0; i < (gun ? 17 : 13 + Math.ceil(MOVES[kit.weapon].cut.start / STEP)); i++) tick(true);
				const paint = () => scene.draw(false);
				paint();
				scene.back.addEventListener('load', paint);
				return () => scene.back.removeEventListener('load', paint);
			}
			last = 0;
			handle = requestAnimationFrame(loop);
			return () => cancelAnimationFrame(handle);
		});
	});
</script>

<div class="stage">
	<canvas bind:this={canvas} width="192" height="80" aria-label="Weapon demonstration"></canvas>
	<div>
		<button onclick={() => paused = !paused}>{paused ? '▶ Play' : 'Ⅱ Pause'}</button>
		<span>{charging ? (ranged ? 'Arc cell' : 'Heavy strike') : (ranged ? 'Quick shot' : 'Light combo')}</span>
	</div>
</div>

<style>
	.stage { min-width: 0; position: relative; }
	canvas { display: block; width: 100%; image-rendering: pixelated; }
	.stage div { display: flex; align-items: center; justify-content: space-between; position:absolute; inset:0 0 auto; padding: 0 14px 10px 4px; background:linear-gradient(#05091adc,transparent); font-size: 12px; }
	span { color: var(--gold); }
	button { font: inherit; color: #cee2ff; cursor: pointer; background: transparent; border: none; padding: 0 10px; min-height: 36px; touch-action: manipulation; }
	button:hover { color: var(--gold); background: #24213a; }
	button:focus-visible { outline: 2px solid var(--gold); }
	@media (pointer: coarse) { button { min-height: 44px; } }
</style>
