<script lang="ts">
	import { spectrum } from './helmet-light';

	let { project }: { project: string } = $props();
	const colors = $derived(spectrum(project));
</script>

<div class="orbit" aria-hidden="true" style:--north={colors[2]} style:--south={colors[5]}>
	<svg viewBox="0 0 480 390" fill="none" stroke="currentColor">
		<g class="chart">
			<circle cx="240" cy="195" r="165" stroke-opacity=".26" />
			<circle cx="240" cy="195" r="173" stroke-dasharray="1 8" stroke-width="3" />
			<path d="M240 9v24m0 324v24M22 195h57m322 0h57" />
			<path d="M119 72a173 173 0 0 1 80-45M281 363a173 173 0 0 0 80-45" stroke="var(--north)" stroke-width="2" />
		</g>
		<g transform="rotate(-24 240 195)">
			<ellipse cx="240" cy="195" rx="238" ry="78" stroke-opacity=".55" />
			<ellipse cx="240" cy="195" rx="215" ry="60" stroke-dasharray="2 5" stroke-opacity=".6" />
			<circle cx="2" cy="195" r="2" fill="currentColor" />
			<circle cx="455" cy="195" r="5" fill="var(--south)" stroke="none" />
			<circle cx="455" cy="195" r="10" stroke="var(--south)" stroke-opacity=".47" />
		</g>
		<path stroke="var(--north)" d="M67 69v15m-7.5-7.5h15M393 304v8m-4-4h8M401 23v8m-4-4h8" />
	</svg>
	<img alt="" loading="lazy" src="/helmet-still.webp" width="384" height="388" />
	<canvas data-closing-helmet width="384" height="388"></canvas>
</div>

<style>
	.orbit {
		position: relative;
		width: min(100%, 480px);
		aspect-ratio: 480 / 390;
		color: var(--muted);
		pointer-events: none;
		user-select: none;
		background: radial-gradient(ellipse closest-side, color-mix(in srgb, var(--north) 12%, transparent), transparent);
	}
	svg, img, canvas { position: absolute; display: block; }
	svg { inset: 0; width: 100%; height: 100%; }
	img, canvas { width: 73%; height: auto; left: 50%; top: 50%; transform: translate(-50%, -50%); }
	.orbit:has(:global(canvas[data-painted])) img { visibility: hidden; }
	.chart { transform-origin: center; transform: rotate(var(--bearing, 0deg)); }
</style>
