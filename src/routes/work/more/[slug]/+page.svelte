<script lang="ts">
	import PackshotMotion from '#lib/components/PackshotMotion.svelte';
	import { thumbnailSet } from '#lib/work-images.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const project = $derived(data.project);
</script>

<p class="back"><a href="/work">← Work</a></p>
<h1>{project.title}</h1>
<p class="intro">{project.summary}</p>
{#if project.contribution}
	<dl>
		<div><dt>My contribution</dt><dd>{project.contribution}</dd></div>
		<div><dt>Platform</dt><dd>WordPress</dd></div>
	</dl>
{:else if project.slug === 'mrbuild-landing'}
	<dl><div><dt>Project</dt><dd>Landing page design concept</dd></div></dl>
{:else if project.slug === 'ffs-refiners'}
	<dl><div><dt>Project</dt><dd>WordPress site build</dd></div></dl>
{:else}
	<dl>
		<div><dt>My contribution</dt><dd>Web design and development</dd></div>
		<div><dt>Collaboration</dt><dd>Senior director</dd></div>
		<div><dt>Platform</dt><dd>WordPress and Divi</dd></div>
	</dl>
{/if}
{#if project.agent}
	<section class="agent">
		<h2>The packshot agent</h2>
		<PackshotMotion batch={project.agent.batch} />
		<p class="note">One batch, {project.agent.batch.date}, {project.agent.batch.minutes} minutes from start to finish. Each card stands for one photo.</p>
		<div class="figures">
			{#each project.agent.figures as { value, detail }}
				<p><strong>{value}</strong>{detail}</p>
			{/each}
		</div>
	</section>
{/if}
<figure>
	<img src={project.image} srcset={thumbnailSet(project.image, 2560)} sizes="(max-width: 840px) 90vw, min(88vw, 1180px)" alt="{project.title} website homepage" width="1280" height="800" />
	<figcaption>{project.caption ?? (project.slug === 'mrbuild-landing' ? 'Landing page concept, captured November 2026.' : 'The live homepage, captured November 2026.')}</figcaption>
</figure>
<p><a href={project.url}>{project.slug === 'mrbuild-landing' ? 'View the concept' : 'Visit the live site'} ↗</a></p>
<p><a href={project.agent ? '/work/ai' : '/work'}>← More {project.agent ? 'AI work' : 'projects'}</a></p>

<style>
	.intro { line-height: 1.6; }
	dl { display: grid; gap: 0.75rem; margin: 1.5rem 0 2rem; }
	dl div { display: grid; grid-template-columns: minmax(8rem, 10rem) 1fr; gap: 1rem; }
	dt { color: var(--sage); } dd { margin: 0; }
	.agent { margin: 2.5rem 0; }
	.agent h2 { margin: 0 0 .75rem; }
	.note { margin: .75rem 0 0; color: var(--sage); font-size: var(--text-xs); }
	.figures { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 1.75rem 2rem; margin-top: 2.25rem; }
	.figures p { margin: 0; line-height: 1.5; }
	.figures strong { display: block; margin-bottom: .4rem; font: 600 clamp(1.6rem, 3vw, 2.1rem)/1.08 var(--display); letter-spacing: -.05em; }
	figure { margin: 0; }
	img { display: block; width: 100%; height: auto; border: 1px solid color-mix(in srgb, var(--cream) 24%, transparent); }
	figcaption { color: var(--sage); font-size: var(--text-xs); margin-top: 0.5rem; }
	@media (max-width: 420px) { dl div { grid-template-columns: 1fr; gap: 0; } }
</style>
