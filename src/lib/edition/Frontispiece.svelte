<script lang="ts">
	import { selectedWork } from '#lib/projects.ts';
	import Inspector from '#lib/inspection/Inspector.svelte';
	let { slug, children }: { slug: string; children?: import('svelte').Snippet } = $props();
	const lines: Record<string, string> = {
		plancheck: 'A pre-submission checklist for South African architects.',
		toolmac: 'One catalogue for trade buyers and people shopping for their first drill.',
		'ai-training': 'Two workshops and a working starter kit for the design team.',
		'ascii-image-generator': 'A browser studio for type, print and motion.'
	};
	const item = $derived(selectedWork.find(entry => entry.slug === slug)!);
</script>

<header class="opening {slug}">
	<div class="folio">
		<a href="/work">← Work</a>
		<span>{item.discipline}{'year' in item ? ' · ' + item.year : ''}</span>
	</div>
	<div class="title"><h1>{item.title}</h1><p>{lines[slug]}</p></div>
	{#if children}{@render children()}{:else}{#key slug}<Inspector {slug} />{/key}{/if}
</header>

<style>
	.opening { margin-top: clamp(-2.5rem,-2vw,-1rem); width: min(1180px,88vw); margin-inline: calc((100% - min(1180px,88vw)) / 2); }
	.folio { display: flex; justify-content: space-between; align-items: center; gap: .5rem; color: var(--accent); font: clamp(.74rem,1.2vw,.88rem) var(--mono); }
	.folio a { display: inline-flex; min-height: 44px; align-items: center; }
	.title { display: flex; align-items: center; gap: 1rem 6%; justify-content: space-between; margin: .75rem 0 1.65rem; }
	.title p { max-width: 32ch; margin: 0; font-size: clamp(1.05rem,1.31vw,1.24rem); line-height: 1.5; color: var(--muted); }
	h1 { font: 600 clamp(2.8rem,max(7vw,2.4rem + 3.4vw),6.8rem)/1 var(--display); letter-spacing: -.065em; margin: 0; }
	.toolmac h1 { font: 850 clamp(3rem,7.25vw,7rem)/1 Inter,sans-serif; letter-spacing: -.07em; }
	.ascii-image-generator h1 { font: clamp(2.05rem,5.6vw,5.25rem)/1.08 var(--mono); letter-spacing: -.085em; }
	@media(max-width: 1050px) {
		.title { display: grid; gap: .55rem; margin-bottom: 1rem; }
		.title p { max-width: 50ch; }
	}
	@media(max-width:840px) {
		.opening { width: 100%; margin-inline: 0; }
		.title { gap: 1rem; margin: 1.25rem 0 2rem; }
	}
</style>
