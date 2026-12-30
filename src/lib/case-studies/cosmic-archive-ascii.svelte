<script lang="ts">
	import CaseMetric from '#lib/components/CaseMetric.svelte';
	import Compare from '#lib/edition/Compare.svelte';
</script>

<article>
	<h2 id="workflow">How much of the ring survives?</h2>
	<p>Watch the thin ring around the planet. Stipple breaks it into dots. In Terminal you can follow it through the green letters. In my old editor, by the time you’d switched styles you had to remember what the first one looked like.</p>
	<figure>
		<img loading="lazy" decoding="async" src="/work/ascii-image-generator/editor.webp" width="1440" height="960" alt="The planet fills the canvas. Eight styles sit along the bottom, with detail and comparison controls above." />
		<figcaption>The web editor opens with a sample you can edit immediately. On a phone the style strip scrolls under your thumb.</figcaption>
	</figure>
	<p>I moved the settings below the image. Each style remembers where you left it. Set the grain in Newsprint, try Hatch, then go back. Your grain setting is still there. The column count stays put so you can compare both at the same scale.</p>
	<p>Use <strong>Pin A</strong> to keep a version you like. Change something and tap <strong>A/B</strong> to compare. Hold <strong>Original</strong> to see the photo. If you’re stuck, <strong>Suggest</strong> looks at the light, colour and edges on your device. You can undo it in one step.</p>

	<h2 id="print">Choosing a print</h2>
	<p>Open Explore in Print Studio to see eight proofs of the same photo. Pick one and lock the detail or palette. You’ll get six variations. I kept a single undo history so you can get back to a version you liked, even if you made it by accident.</p>
	<p>For this print I wanted grain in the shadow, so I used Riso. Try Photocopy, Dot matrix, Thermal or Teletext on the same source. A soft mask lets some of the original photo show through.</p>
	<p>In Layout you can crop the print, choose the paper and add a caption, edition number or registration marks. The PNG is 2,400 pixels on its long edge.</p>

	<h2 id="motion">What happens when the light moves?</h2>
	<figure>
		<video controls muted loop playsinline preload="none" width="640" height="384" poster="/work/ascii-image-generator/exposure.webp" aria-label="Silent Riso loop of a ringed planet with changing exposure">
			<source src="/work/ascii-image-generator/exposure.mp4" type="video/mp4" />
		</video>
		<figcaption>Exposure wave on the Riso print. I exported this three-second loop as a GIF in Motion and converted it to MP4 for this page.</figcaption>
	</figure>
	<p>Start with a still, a video on your device or your camera if you enable it. On a phone, I kept Play next to the motion controls and tucked the file options away. You can see what you’re changing while it plays.</p>
	<p>Clips are silent. You can export a GIF, or record WebM or MP4 where the browser supports it. Video and camera feeds stay out of the archive.</p>

	<h2>What travels with the file?</h2>
	<p>An edition stays in the browser you saved it in. Moving to another computer? Take the <code>.cosmic</code> file. It includes the image, recipe and layout. To share just the settings, send a <code>.cosmic-style</code> file. Your photo and captions stay with you.</p>
	<p>The original Rust app is also available as an <a href="https://github.com/vedalkenDev/ascii-image-generator/releases/tag/v0.1.0">earlier desktop release</a> for macOS and Windows. Print Studio and Motion run in your browser.</p>

	<h2 id="engineering">An earlier rendering benchmark</h2>
	<p>I could make the old editor redraw the whole image just by moving the mouse over the sidebar. I cached the rendered grid and measured the <a href="https://github.com/vedalkenDev/ascii-image-generator/pull/18">original Cells renderer before and after optimisation</a>. These timings cover that editor only.</p>
	<CaseMetric title="Cells · work per frame while hovering" before={19.4} after={2.0} unit="ms" context="12 MP photo, 400 columns, headless Chrome on an Apple M1 GPU." />
	<CaseMetric title="Cells · columns slider drag" before={1433} after={462} unit="ms" context="12 MP photo, 400 columns, headless Chrome on an Apple M1 GPU." />

	<h2 id="examples">Early experiments with Visor</h2>
	<Compare />
</article>

<style>
	figure { margin: 2rem 0; }
	img, video { display: block; width: 100%; height: auto; }
	figcaption { margin-top: .75rem; font: var(--text-sm)/1.55 var(--mono); color: var(--muted); }
</style>
