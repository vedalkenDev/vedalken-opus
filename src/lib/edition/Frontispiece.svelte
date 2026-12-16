<script lang="ts">
	import { selectedWork } from '#lib/projects.ts';
	import Inspector from '#lib/inspection/Inspector.svelte';
	let { slug, children }: { slug: string; children?: import('svelte').Snippet } = $props();
	const lines: Record<string, string> = {
		plancheck: 'Check a building plan before it goes to council.',
		toolmac: 'I designed and built the entire WooCommerce store from the ground up, with 500+ products.',
		'ai-training': 'Two workshops with our designers. Try the exercises yourself.',
		'leaflet-to-feed': 'Grocery leaflet offers, redesigned as social posts with an AI agent.',
		'ascii-image-generator': 'Make a print or a moving image out of type.'
	};
	const item = $derived(selectedWork.find(entry => entry.slug === slug)!);
</script>

<header class="opening">
	<div class="folio">
		<a href="/work">← Work</a>
		<span>{item.discipline}{'year' in item ? ' · ' + item.year : ''}</span>
	</div>
	<div class="title"><h1>{item.title}</h1><p>{lines[slug]}</p></div>
	{#if children}{@render children()}{:else}{#key slug}<Inspector {slug} />{/key}{/if}
</header>

<style>
	.folio { display: flex; justify-content: space-between; align-items: center; gap: .5rem; color: var(--accent); font: clamp(.74rem,1.2vw,.88rem) var(--mono); }
	.folio a { display: inline-flex; min-height: 44px; align-items: center; }
	.title { margin: .75rem 0 clamp(1rem, 2vw, 1.65rem); }
	.title p { margin: .65rem 0 0; font-size: clamp(1.05rem,1.4vw,1.24rem); line-height: 1.5; color: var(--muted); }
</style>
