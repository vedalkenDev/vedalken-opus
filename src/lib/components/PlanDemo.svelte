<script lang="ts">
	import { paint } from '#lib/edition/accent.ts';

	let player: HTMLVideoElement;
	let started = $state(false);
	let failed = $state(false);

	function play(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		failed = false;
		started = true;
		player.focus({ preventScroll: true });
		if (player.error) player.load();
		player.play().catch(() => { failed = true; });
	}
</script>

<div class="demo" style={paint('plancheck')}>
	<video bind:this={player} onerror={() => failed = true} controls playsinline muted preload="none" poster="/work/plancheck/details.webp"
		src="/work/plancheck/details.mp4" tabindex={started ? 0 : -1} aria-hidden={!started} aria-label="PlanCheck architectural film"></video>
	{#if failed}
		<div class="retry" role="alert">
			<p>The film couldn’t play.</p>
			<a href="/work/plancheck/details.mp4" onclick={play}>Try again</a>
			<a href="/work/plancheck/details.mp4" download>Download video</a>
		</div>
	{:else if !started}
		<a href="/work/plancheck/details.mp4" onclick={play} aria-label="Play film · 0:18 for PlanCheck">
			<span><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M2 0 12 6 2 12Z"/></svg> Play film · 0:18</span>
		</a>
	{/if}
</div>

<style>
	.demo { position: relative; aspect-ratio: 16/9; }
	video, .demo > a { display: block; width: 100%; height: 100%; position: absolute; inset: 0; }
	.retry { position: absolute; inset: 0; background: var(--plate); text-align: center; display: grid; place-content: center; grid-template-columns: auto auto; column-gap: 1rem; border: 1px solid var(--line); }
	.retry p { grid-column: 1/-1; margin: 0; }
	.retry a { display: inline-flex; min-height: 44px; align-items: center; color: var(--accent); }
	.demo > a { background: center / cover url('/work/plancheck/details.webp'); display: grid; place-items: end start; text-decoration: none; }
	span { margin: 4%; padding: .8rem 1rem; display: flex; align-items: center; gap: .75rem; background: var(--ink); color: var(--plate); font: var(--text-sm) var(--mono); }
	a:is(:hover,:focus-visible) span { background: var(--accent); }
	@media (prefers-reduced-motion: no-preference) {
		svg { transition: transform 180ms ease-out; }
		a:is(:hover,:focus-visible) svg { transform: translateX(3px); }
	}
</style>
