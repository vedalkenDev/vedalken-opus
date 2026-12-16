<script lang="ts">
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
		<p>{project.agent.summary}</p>
		<div class="figures">
			{#each project.agent.figures as { label, value, detail }}
				<div><small>{label}</small><strong>{value}</strong><p>{detail}</p></div>
			{/each}
		</div>
	</section>
{/if}
<figure>
	<img src={project.image} srcset={thumbnailSet(project.image, 2560)} sizes="min(90vw, 960px)" alt="{project.title} website homepage" width="1280" height="800" />
	<figcaption>{project.caption ?? (project.slug === 'mrbuild-landing' ? 'Landing page concept, captured November 2026.' : 'The live homepage, captured November 2026.')}</figcaption>
</figure>
<p><a href={project.url}>{project.slug === 'mrbuild-landing' ? 'View the concept' : 'Visit the live site'} ↗</a></p>
<p><a href={project.agent ? '/work#ai' : '/work'}>← More {project.agent ? 'AI work' : 'projects'}</a></p>

<style>
	.intro { max-width: 55ch; line-height: 1.6; }
	dl { display: grid; gap: 0.75rem; margin: 1.5rem 0 2rem; }
	dl div { display: grid; grid-template-columns: minmax(8rem, 10rem) 1fr; gap: 1rem; }
	dt { color: var(--sage); } dd { margin: 0; }
	.agent { margin: 2.5rem 0; }
	.agent h2 { margin: 0 0 .75rem; }
	.agent p { max-width: 60ch; line-height: 1.6; margin: 0; }
	.figures { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem clamp(2rem, 4vw, 4rem); margin-top: 1.75rem; }
	.figures small { color: var(--sage); font: .8rem var(--mono); }
	.figures strong { display: block; margin: .5rem 0 .6rem; font: 600 clamp(1.6rem, 3vw, 2.5rem)/1.08 var(--display); letter-spacing: -.05em; text-wrap: balance; }
	@media (max-width: 700px) { .figures { grid-template-columns: 1fr; } }
	figure { margin: 0; }
	img { display: block; width: 100%; height: auto; border: 1px solid color-mix(in srgb, var(--cream) 24%, transparent); }
	figcaption { color: var(--sage); font-size: 0.75rem; margin-top: 0.5rem; }
	@media (max-width: 420px) { dl div { grid-template-columns: 1fr; gap: 0; } }
</style>
