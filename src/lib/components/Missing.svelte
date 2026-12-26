<script lang="ts">
	import { onMount } from 'svelte';

	let { status = 404 } = $props();
	// Every page can show an error, so the dish only loads once one does.
	onMount(() => { if (status === 404) void import('#lib/dish.js').catch(() => {}); });
</script>
<svelte:head><meta name="robots" content="noindex" /></svelte:head>
<div class="missing">
	<div class="signal" aria-hidden="true">
		{#if status === 404}4<vedalken-dish></vedalken-dish>4{:else}{status}{/if}
	</div>
	<h1>{status === 404 ? 'I can’t find that page' : 'This page couldn’t load'}</h1>
	<p>{status === 404 ? 'You might have an old link. My projects are all on the Work page.' : 'Try refreshing the page, or open another part of the archive.'}</p>
	<nav aria-label="Recovery"><a href="/work">Browse projects →</a><a href="/">Back home</a></nav>
</div>
<style>
	.missing { text-align: center; padding: 4vh 0; }
	.signal { display: flex; align-items: center; justify-content: center; gap: .07em; font: 650 clamp(7rem,20vw,15rem)/1 var(--display); letter-spacing: -.055em; margin-bottom: 2rem; }
	/* The dish stands in for the 0. Its picture has air around it, which the 4s move into. */
	vedalken-dish { display: block; flex: none; width: min(1.75em, 48vw); aspect-ratio: 1; margin: -.22em -.09em -.1em; letter-spacing: 0; }
	h1 { font-size: clamp(2rem,4vw,3.5rem); }
	p { color: var(--muted); }
	nav { display: flex; justify-content: center; flex-wrap: wrap; gap: 0 1.5rem; }
	a { display: inline-flex; align-items: center; min-height: 44px; }
</style>
