<script lang="ts">
	import Gallery from '#lib/components/Gallery.svelte';
	import { workGroups } from '#lib/projects.ts';
</script>

<div class="archive-page">
	<h1>AI work</h1>
	<Gallery groups={workGroups.filter(({ id }) => id === 'ai')} />
	<p><a href="/work">See my web work too →</a></p>
</div>

<style>
	h1 { margin: 0 0 clamp(1.5rem, 3vw, 2.5rem); }
	p { margin: clamp(3rem, 6vw, 5rem) 0 0; }
</style>
