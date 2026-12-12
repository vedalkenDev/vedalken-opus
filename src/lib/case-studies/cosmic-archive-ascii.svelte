<script lang="ts">
	import CaseMetric from '#lib/components/CaseMetric.svelte';
	import Compare from '#lib/edition/Compare.svelte';
</script>

<article>
	<h2 id="workflow">How much of the ring survives?</h2>
	<p>On the sample planet, the thin outer ring is the first thing I look at. In Stipple it breaks into dots. In Terminal you can trace it through rows of green characters. The old editor gave most of its space to settings, and comparing those two results meant remembering the first one.</p>
	<figure>
		<img loading="lazy" decoding="async" src="/work/ascii-image-generator/editor.webp" width="1440" height="960" alt="The planet fills the canvas. Eight styles sit along the bottom, with detail and comparison controls above." />
		<figcaption>The web editor opens with a sample you can edit immediately. On a phone the style strip scrolls under your thumb.</figcaption>
	</figure>
	<p>I moved the styles below the artwork and gave each one a memory. You can tune the grain in Newsprint, try Hatch and come back to the same grain. The column count stays the same across both, so you can judge the marks at the same scale.</p>
	<p>To compare two versions, pin the first with <strong>Pin A</strong>, make an edit and switch between them with <strong>A/B</strong>. Hold <strong>Original</strong> to check the source. If you’re unsure where to start, <strong>Suggest</strong> reads the light, colour and edges on your device. One undo takes you back.</p>

	<h2 id="print">From a contact sheet to a print</h2>
	<p>In Print Studio, Explore lays out eight proofs of the same image. Pick one, lock the detail or palette and generate six variations. I kept a single undo history across the editor and Studio so you can follow a promising accident back to the setting that made it.</p>
	<p>The five presses work directly from the source image. Here I used Riso for the grain in the shadow. Photocopy, Dot matrix, Thermal and Teletext give the same image a different surface. A soft mask lets part of the original photograph show through.</p>
	<p>Layout handles the crop, paper, caption, edition number and registration marks. The finished PNG is 2,400 pixels on its long edge.</p>

	<h2 id="motion">What happens when the light moves?</h2>
	<figure>
		<video controls muted loop playsinline preload="none" width="640" height="384" poster="/work/ascii-image-generator/exposure.webp" aria-label="Silent Riso loop of a ringed planet with changing exposure">
			<source src="/work/ascii-image-generator/exposure.mp4" type="video/mp4" />
		</video>
		<figcaption>Exposure wave on the Riso print. I exported this three-second loop as a GIF in Motion and converted it to MP4 for this page.</figcaption>
	</figure>
	<p>Motion takes a still, a local video or a camera feed you enable. On a phone, I tucked the source and export options away and kept Play beside the movement selector. That leaves enough room to watch the effect while you change it.</p>
	<p>Clips are silent. You can export a GIF, or record WebM or MP4 where the browser supports it. Video and camera feeds stay out of the archive.</p>

	<h2>What travels with the file?</h2>
	<p>Save an edition and it stays in that browser. To carry the print to another machine, a <code>.cosmic</code> project includes the working image, recipe and layout. To share the treatment with someone else, a <code>.cosmic-style</code> file leaves the photograph and captions behind.</p>
	<p>The original Rust app is also available as an <a href="https://github.com/vedalkenDev/ascii-image-generator/releases/tag/v0.1.0">earlier desktop release</a> for macOS and Windows. The Print Studio and Motion workflow shown here runs in the browser.</p>

	<h2 id="engineering">An earlier rendering benchmark</h2>
	<p>Moving the pointer over my original sidebar kept the app busy redrawing an unchanged image. I cached the rendered grid and measured the <a href="https://github.com/vedalkenDev/ascii-image-generator/pull/18">original Cells renderer before and after optimisation</a>. These timings cover that editor only.</p>
	<CaseMetric title="Cells · work per frame while hovering" before={19.4} after={2.0} unit="ms" context="12 MP photo, 400 columns, headless Chrome on an Apple M1 GPU." />
	<CaseMetric title="Cells · columns slider drag" before={1433} after={462} unit="ms" context="12 MP photo, 400 columns, headless Chrome on an Apple M1 GPU." />

	<h2 id="examples">Early experiments with Visor</h2>
	<Compare />
</article>

<style>
	figure { margin: 2rem 0; }
	img, video { display: block; width: 100%; height: auto; }
	figcaption { margin-top: .75rem; font: .85rem/1.55 var(--mono); color: var(--muted); }
</style>
