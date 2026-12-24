<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { reducedMotion } from '#lib/spring.ts';

	/** One short text replacing another. The blur makes it read as a change, not two words. */
	let { text, tick = false, align = 'start' }: { text: string; tick?: boolean; align?: 'start' | 'center' } = $props();

	const shift = (from: number) => (_: number, u: number) =>
		`opacity: ${1 - u}; filter: blur(${2 * u}px);${reducedMotion() ? '' : ` transform: translateY(${from * u}em);`}`;
	const enter = (_: Element) => ({ duration: 200, easing: cubicOut, css: shift(0.35) });
	function leave(node: HTMLElement) {
		// Leave the layout at once, so the new text sets the width.
		node.style.position = 'absolute';
		return { duration: 140, easing: cubicOut, css: shift(-0.35) };
	}
</script>

<span class="swap" style:justify-items={align}>{#key text}<span in:enter out:leave>{#if tick}<svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="M2 10l5 5L18 4" /></svg>{/if}{text}</span>{/key}</span>

<style>
	.swap { position: relative; display: inline-grid; }
	.swap > span { grid-area: 1 / 1; }
	svg { width: 1em; margin-right: .6em; vertical-align: -.12em; fill: none; stroke: currentColor; stroke-width: 1.8; }
	@media (prefers-reduced-motion: no-preference) {
		path { stroke-dasharray: 1; animation: draw 260ms 90ms cubic-bezier(.23, 1, .32, 1) backwards; }
		@keyframes draw { from { stroke-dashoffset: 1; } }
	}
</style>
