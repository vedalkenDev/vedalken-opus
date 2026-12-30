<script lang="ts">
	import Frontispiece from '#lib/edition/Frontispiece.svelte';
	import CosmicArchiveAscii from '#lib/case-studies/cosmic-archive-ascii.svelte';
	import PlanCheck from '#lib/case-studies/plancheck.svelte';
	import Toolmac from '#lib/case-studies/toolmac.svelte';
	import { selectedWork } from '#lib/projects.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const project = $derived(data.project);
	const position = $derived(selectedWork.findIndex(item => item.slug === project.slug));
	const chapters: Record<string, string[][]> = {
		plancheck: [['sample', 'Sample review'], ['testing', 'Testing with architects'], ['report', 'The report'], ['outcome', 'Beta results']],
		toolmac: [['decisions', 'Make the call'], ['layout', 'Layout'], ['navigation', 'Store navigation'], ['outcome', 'Load time']],
		'ascii-image-generator': [['workflow', 'Editor'], ['print', 'Print Studio'], ['motion', 'Motion'], ['engineering', 'Benchmarks'], ['examples', 'Before & after']]
	};
	const next = $derived(selectedWork[position + 1]);
</script>

<Frontispiece slug={project.slug} />
<p class="overview">{project.summary}</p>
<dl class="credit">
	<div><dt>My role</dt><dd>{project.role}</dd></div>
	<div><dt>{project.slug === 'plancheck' ? 'Status' : project.slug === 'ascii-image-generator' ? 'Output' : 'Performance'}</dt><dd>{project.result}</dd></div>
</dl>
{#if project.liveUrl || project.githubUrl}
	<p class="links">
		{#if project.liveUrl}<a href={project.liveUrl} rel="noreferrer">{project.liveLabel ?? 'Try the generator'}</a>{/if}
		{#if project.githubUrl}<a href={project.githubUrl} rel="noreferrer">GitHub</a>{/if}
	</p>
{/if}
<nav class="chapters" aria-label="In this case study">
	{#each chapters[project.slug] ?? [] as [id, label]}
		<a href="#{id}">{label}</a>
	{/each}
</nav>

{#if project.slug === 'plancheck'}
	<PlanCheck />
{:else if project.slug === 'toolmac'}
	<Toolmac />
{:else if project.slug === 'ascii-image-generator'}
	<CosmicArchiveAscii />
{:else if project.features?.length}
	<ul class="features">
		{#each project.features as line}
			<li>{line}</li>
		{/each}
	</ul>
{:else}
	<p>{project.summary}</p>
{/if}

{#if project.stills?.length}
	<section class="stills" aria-label="Before and after">
		{#each project.stills as shot}
			<figure>
				<div class="pair">
					<img src={shot.before} alt="Original photograph of the {shot.subject}" loading="lazy" decoding="async" />
					<img src={shot.after} alt="{shot.subject} rendered as a grid of coloured glyphs in the Visor palette" loading="lazy" decoding="async" />
				</div>
				<figcaption>{shot.caption}</figcaption>
			</figure>
		{/each}
	</section>
{/if}

<nav aria-label="Continue exploring">
	<a href="/work">← All work</a>
	{#if next}<a href="/work/{next.slug}">Next · {next.title} →</a>{:else}<a href="/about">About me →</a>{/if}
</nav>

<style>
	.chapters { display: flex; flex-wrap: wrap; column-gap: 1.25rem; border-block: 1px solid var(--line); margin-bottom: 1.5rem; }
	.chapters a { display: inline-flex; align-items: center; font: var(--text-sm) var(--mono); min-height: 44px; }
	.chapters a::before { content: '↓'; margin-right: .4rem; }
	:global(main > article > [id]) { scroll-margin-top: 2rem; }
	:global(main > article > :target) { color: var(--accent); }
	@media (prefers-reduced-motion: no-preference) {
		:global(main > article > :target) { animation: locate 500ms ease-out; }
		@keyframes locate { from { transform: translateX(.5rem); } }
	}
	nav:not(.chapters) { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; border-top: 1px solid var(--line); padding-top: 1.5rem; margin-top: 4rem; }
	.credit { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin: 1.5rem 0 0; padding-top: 1rem; border-top: 1px solid var(--line); }
	.credit dt { color: var(--accent); font: var(--text-xs) var(--mono); }
	.credit dd { margin: .35rem 0 0; font-size: var(--text-md); line-height: 1.5; }
	@media(max-width:550px) {
		.credit { grid-template-columns: 1fr; gap: .65rem; }
		.credit div { display: grid; grid-template-columns: 6rem 1fr; align-items: baseline; }
		.credit dd { margin: 0; }
	}


	 :global(main > article) { line-height: 1.65; }
	:global(main > article > :is(p,ul,ol,dl)) { color: #c7d3e5; }
	:global(main > article > dl) { display: grid; grid-template-columns: auto 1fr; align-items: baseline; column-gap: 1.5rem; padding-block: 1rem; border-bottom: 1px solid var(--line); }
	:global(main > article > dl dt) { color: var(--accent); font: var(--text-xs) var(--mono); text-transform: uppercase; letter-spacing: .08em; }
	:global(main > article > dl dd) { margin: .2rem 0 1rem; }
	:global(main > article > h2) { margin: 3rem 0 1rem; }
	:global(main > article > h3) { margin: 1.7rem 0 .5rem; }
	:global(main > article > details) { border-block: 1px solid var(--line); margin-top: 2rem; padding: 1rem 0; }
	:global(main > article > details summary) { color: var(--accent); cursor: pointer; }
	.overview { font-size: clamp(1.15rem,2vw,1.5rem); line-height: 1.5; }
	.links { display: flex; gap: 1.5rem; flex-wrap: wrap; margin: .7rem 0; }
	.links a { display: inline-flex; align-items: center; min-height: 44px; }

	.features {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.45rem;
	}

	.features li {
		display: flex;
		gap: 0.55rem;
	}

	.features li::before {
		content: '>';
		opacity: 0.45;
		flex-shrink: 0;
	}

	.stills {
		grid-template-columns: minmax(0, 1fr);
		margin-top: 2rem;
		display: grid;
		gap: 1.5rem;
	}

	figure {
		margin: 0;
	}

	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
		padding: 0.35rem;
		border: 1px solid color-mix(in srgb, var(--cream) 18%, transparent);
		background: color-mix(in srgb, var(--cream) 4%, var(--ground));
	}

	.pair img {
		width: 100%;
		aspect-ratio: 1.3;
		object-fit: contain;
		display: block;
	}

	figcaption {
		margin-top: 0.45rem;
		font-size: var(--text-sm);
		opacity: 0.7;
	}
</style>
