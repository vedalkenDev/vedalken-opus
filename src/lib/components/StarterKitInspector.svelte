<script lang="ts">
	const exhibit = '/work/ai-training/starter-kit/index.html';
</script>

<p><a href={exhibit} data-sveltekit-reload>Open the starter kit full screen →</a></p>
<iframe src={exhibit} title="AI agent starter kit, interactive file inspector" loading="lazy"></iframe>

<style>
	p { margin: .75rem 0; }
	iframe {
		display: block;
		width: 100%;
		height: min(42rem, 85svh);
		border: 0;
	}
</style>
