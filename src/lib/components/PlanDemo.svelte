<script lang="ts">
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

<div class="demo">
	<video bind:this={player} onerror={() => failed = true} controls playsinline muted preload="none" poster="/work/plancheck/poster.png"
		src="/work/plancheck/demo.mp4" tabindex={started ? 0 : -1} aria-hidden={!started} aria-label="PlanCheck demo, from upload to report"></video>
	{#if failed}
		<div class="retry" role="alert">
			<p>The demo couldn’t play.</p>
			<a href="/work/plancheck/demo.mp4" onclick={play}>Try again</a>
			<a href="/work/plancheck/demo.mp4" download>Download video</a>
		</div>
	{:else if !started}
		<a href="/work/plancheck/demo.mp4" onclick={play} aria-label="Play demo · 0:24 for PlanCheck">
			<span><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M2 0 12 6 2 12Z"/></svg> Play demo · 0:24</span>
		</a>
	{/if}
</div>

<style>
	.demo { position: relative; aspect-ratio: 16/9; }
	video, .demo > a { display: block; width: 100%; height: 100%; position: absolute; inset: 0; }
	.retry { position: absolute; inset: 0; background: var(--ground); text-align: center; display: grid; place-content: center; grid-template-columns: auto auto; column-gap: 1rem; border: 1px solid var(--line); }
	.retry p { grid-column: 1/-1; margin: 0; }
	.retry a { display: inline-flex; min-height: 44px; align-items: center; color: var(--ice); }
	.demo > a { background: center / cover url('/work/plancheck/poster.png'); display: grid; place-items: end start; text-decoration: none; }
	span { margin: 4%; padding: .8rem 1rem; display: flex; align-items: center; gap: .75rem; background: var(--cream); color: var(--ground); font: .82rem var(--mono); }
	a:is(:hover,:focus-visible) span { background: var(--ice); }
	@media (prefers-reduced-motion: no-preference) {
		svg { transition: transform 180ms ease-out; }
		a:is(:hover,:focus-visible) svg { transform: translateX(3px); }
	}
</style>
