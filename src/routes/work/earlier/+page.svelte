<script lang="ts">
	import { thumbnailSet } from '#lib/work-images.ts';
	import { additionalWork } from '#lib/projects.ts';
</script>

<div class="archive-page">
	<a href="/work">← Selected work</a>
	<h1>Earlier websites</h1>
	<ul>
		{#each additionalWork as item}
			{#if item.slug && item.image}
				<li><a href="/work/more/{item.slug}">
					<img src={item.image} srcset={thumbnailSet(item.image, 2560)} sizes="(max-width: 640px) 90vw, min(32vw, 425px)" loading="lazy" alt="" />
					<div><h2>{item.title} ↗</h2><p>{item.summary}</p></div>
				</a></li>
			{/if}
		{/each}
	</ul>
</div>
<style>
	h1 { margin: 1.5rem 0 2.5rem; }
	ul { list-style: none; margin: 0; padding: 0; }
	li a { display: grid; grid-template-columns: 36% 1fr; align-items: center; gap: 5%; padding-block: 2rem; text-decoration: none; border-top: 1px solid var(--line); }
	img { width: 100%; aspect-ratio: 1.75; object-fit: cover; object-position: top; }
	h2 { margin: 0; }
	p { color: var(--muted); max-width: 50ch; }
	@media(max-width:640px) { li a { grid-template-columns: 1fr; gap: 1.25rem; } }
</style>
