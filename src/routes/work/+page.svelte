<script lang="ts">
	import { thumbnailSet } from '#lib/work-images.ts';
	import { additionalWork, selectedWork } from '#lib/projects.ts';
</script>

<div class="archive-page">
	<div class="mast">
		<h1>Work</h1>
		<a href="/work/for-recruiters">CV &amp; design files</a>
	</div>
	<h2>Case studies</h2>
	{#each selectedWork as item, i}
		<a class="record" href="/work/{item.slug}">
			<span aria-hidden="true">0{i+1}</span>
			<img src={item.preview} srcset={thumbnailSet(item.preview)} sizes="(max-width: 700px) 22.5vw, min(14vw, 189px)" alt="" />
			<strong>{item.title}</strong>
			<small>{item.discipline}</small>
			<span aria-hidden="true">→</span>
		</a>
	{/each}
	<h2><a href="/work/earlier">Earlier websites</a></h2>
	<div class="earlier">
		{#each additionalWork as item}
			{#if item.slug && item.image}
				<a href="/work/more/{item.slug}">
					<img src={item.image} srcset={thumbnailSet(item.image)} sizes="(max-width: 700px) 22vw, min(10vw, 135px)" loading="lazy" alt="" />
					{item.title}{item.slug === 'mrbuild-landing' ? ' (concept)' : ''}
				</a>
			{/if}
		{/each}
	</div>
</div>

<style>
	.mast { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
	h1 { margin: 0; }
	.mast a, h2 { color: var(--ice); }
	h2 { margin: 3rem 0 1rem; font: .88rem var(--mono); letter-spacing: .03em; }
	.record, .earlier a { text-decoration: none; display: grid; align-items: center; border-top: 1px solid var(--line); }
	.record { grid-template-columns: 3ch 16% 1fr 22% auto; gap: 3%; padding-block: 1.1rem; }
	strong { font: 550 clamp(1.4rem, 3vw, 2.65rem)/1.1 var(--display); letter-spacing: -.045em; }
	img { width: 100%; aspect-ratio: 2; object-fit: cover; object-position: top; }
	span, small { font: .85rem var(--mono); color: var(--muted); }
	span:last-child { font-size: 1.4rem; color: var(--ice); }
	.earlier { display: grid; grid-template-columns: repeat(2, 1fr); column-gap: 5%; }
	.earlier a { grid-template-columns: 24% 1fr; gap: 6%; padding-block: 1rem; }
	:is(.record,.earlier a):is(:hover,:focus-visible) { border-color: var(--ice); }
	@media(prefers-reduced-motion: no-preference) {
		.record strong, .record span:last-child { transition: transform .2s ease-out; }
		.record:is(:hover,:focus-visible) strong { transform: translateX(.25rem); }
		.record:is(:hover,:focus-visible) span:last-child { transform: translateX(.4rem); }
	}
	@media(max-width: 700px) {
		.record { grid-template-columns: 25% 1fr auto; gap: .35rem 4%; }
		span:first-child { display: none; }
		.record img { grid-row: 1 / 3; aspect-ratio: 1.35; object-fit: contain; object-position: center; }
		strong { align-self: end; font-size: 1.23rem; }
		small { grid-column: 2; align-self: start; font-size: .72rem; }
		span:last-child { grid-area: 1 / 3 / 3; }
		.earlier { grid-template-columns: 1fr; }
	}
</style>
