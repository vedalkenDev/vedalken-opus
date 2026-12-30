<script lang="ts">
	import ProjectMotion from '#lib/edition/ProjectMotion.svelte';
	import { additionalWork, workGroups } from '#lib/projects.ts';
</script>

<div class="archive-page">
	<div class="mast">
		<h1>Work</h1>
		<a href="/work/for-recruiters">My CV and design files</a>
	</div>
	{#each workGroups as group}
		<h2 id={group.id}>{#if group.id === 'ai'}<a href="/work/ai">AI</a>{:else}{group.title}{/if}</h2>
		{#each group.items as item, i}
			<a class="record" href={item.href}>
				<span aria-hidden="true">0{i+1}</span>
				<div class="art"><ProjectMotion slug={item.slug} /></div>
				<strong>{item.title}</strong>
				<small>{item.discipline}</small>
				<span aria-hidden="true">→</span>
			</a>
		{/each}
	{/each}
	<h2><a href="/work/earlier">Earlier websites</a></h2>
	<div class="earlier">
		{#each additionalWork as item}
			{#if item.slug && item.image}
				<a href="/work/more/{item.slug}">
					<ProjectMotion slug={item.slug} />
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
	h2 { scroll-margin-top: 1rem; margin: 3rem 0 1rem; font: var(--text-md) var(--mono); letter-spacing: .03em; }
	.record, .earlier a { text-decoration: none; display: grid; align-items: center; border-top: 1px solid var(--line); }
	.record { grid-template-columns: 3ch 16% 1fr 22% auto; gap: 3%; padding-block: 1.1rem; }
	strong { font: 550 var(--text-h2)/1.1 var(--display); letter-spacing: -.045em; }
	span, small { font: var(--text-sm) var(--mono); color: var(--muted); }
	span:last-child { font-size: var(--text-h3); color: var(--ice); }
	.earlier { display: grid; grid-template-columns: repeat(2, 1fr); column-gap: 5%; }
	.earlier a { grid-template-columns: 32% 1fr; gap: 6%; padding-block: 1rem; }
	:is(.record,.earlier a):is(:hover,:focus-visible) { border-color: var(--ice); }
	@media(prefers-reduced-motion: no-preference) {
		.record strong, .record span:last-child { transition: transform .2s ease-out; }
		.record:is(:hover,:focus-visible) strong { transform: translateX(.25rem); }
		.record:is(:hover,:focus-visible) span:last-child { transform: translateX(.4rem); }
	}
	@media(max-width: 700px) {
		.record { grid-template-columns: 25% 1fr auto; gap: .35rem 4%; }
		span:first-child { display: none; }
		.record .art { grid-row: 1 / 3; }
		strong { align-self: end; font-size: var(--text-h4); }
		small { grid-column: 2; align-self: start; font-size: var(--text-xs); }
		span:last-child { grid-area: 1 / 3 / 3; }
		.earlier { grid-template-columns: 1fr; }
	}
</style>
