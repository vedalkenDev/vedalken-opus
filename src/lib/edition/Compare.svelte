<script lang="ts">
	let split = $state(48);
</script>

<figure>
	<div class="field">
		<img src="/work/ascii-image-generator/before-seahorse.webp" loading="lazy" alt="Seahorse of the Large Magellanic Cloud" />
		<img class="glyphs" style:--split="{split}%" src="/work/ascii-image-generator/after-seahorse.webp" loading="lazy" alt="The same nebula rendered with Visor glyphs" />
		<span style:left="{split}%" aria-hidden="true"></span>
		<input type="range" aria-label="Show original photo" aria-valuetext="{split}% original photo" bind:value={split} />
	</div>
	<figcaption>Drag or use the arrow keys to compare the photograph with the Visor rendering. Seahorse of the Large Magellanic Cloud, NASA Astronomy Picture of the Day, 30 November 2014.</figcaption>
</figure>

<style>
	figure { margin: 2rem 0; }
	.field { position: relative; aspect-ratio: 1.8; overflow: hidden; }
	img, input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; object-fit: cover; }
	.glyphs { clip-path: inset(0 0 0 var(--split)); }
	span { top: 0; bottom: 0; width: 2px; position: absolute; background: white; }
	span::after { content: '↔'; position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); display: grid; place-items: center; border: 2px solid; background: var(--ground); font-size: var(--text-h3); width: 44px; aspect-ratio: 1; border-radius: 50%; }
	.field input { cursor: ew-resize; opacity: 0; }
	.field:focus-within { outline: 2px solid var(--accent); outline-offset: 4px; }
	figcaption { font: var(--text-sm)/1.6 var(--mono); color: var(--muted); margin-top: .85rem; }
	@media(max-width: 620px) { .field { aspect-ratio: .9; } }
</style>
