<script lang="ts">
	const exhibit = '/work/ai-training/starter-kit/index.html';
</script>

<iframe src={exhibit} title="AI agent starter kit, interactive file inspector" loading="lazy"></iframe>
<p><a href={exhibit} data-sveltekit-reload>Open the starter kit full screen →</a></p>

<style>
	iframe {
		display: block;
		box-sizing: border-box;
		width: 100%;
		height: min(44rem, 80svh);
		border: 1px solid var(--line);
	}
	p { margin: .5rem 0 0; }
	a { display: inline-flex; align-items: center; min-height: 44px; }
</style>
