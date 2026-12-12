<script lang="ts">
	let { status = 404 } = $props();
</script>
<svelte:head><meta name="robots" content="noindex" /></svelte:head>
<div class="missing">
	<div class="signal" aria-hidden="true">
		{#if status === 404}4<img src="/brand/rom.svg" alt="" />4{:else}{status}{/if}
	</div>
	<h1>{status === 404 ? 'Page missing from the archive' : 'This page couldn’t load'}</h1>
	<p>{status === 404 ? 'The link may be out of date. You can still browse the project index.' : 'Try refreshing the page, or open another part of the archive.'}</p>
	<nav aria-label="Recovery"><a href="/work">Browse projects →</a><a href="/">Back home</a></nav>
</div>
<style>
	.missing { text-align: center; padding: 4vh 0; }
	.signal { display: flex; align-items: center; justify-content: center; gap: .07em; font: 650 clamp(7rem,20vw,15rem)/1 var(--display); letter-spacing: -.055em; margin-bottom: 2rem; }
	img { width: .76em; }
	@media(prefers-reduced-motion:no-preference) { img { animation: drift 3s ease-in-out infinite alternate; } @keyframes drift { to { transform: translateY(-.04em) rotate(6deg); } } }
	h1 { font-size: clamp(2rem,4vw,3.5rem); }
	p { color: var(--muted); }
	nav { display: flex; justify-content: center; flex-wrap: wrap; gap: 0 1.5rem; }
	a { display: inline-flex; align-items: center; min-height: 44px; }
</style>
