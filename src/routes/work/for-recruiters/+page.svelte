<script lang="ts">
	import WorkshopQuote from '#lib/components/WorkshopQuote.svelte';
	import { paint } from '#lib/edition/accent.ts';
	import { thumbnailSet } from '#lib/work-images.ts';
	import { additionalWork, projects } from '#lib/projects.ts';

	const wordpressSites = additionalWork.filter((item) => item.slug && item.slug !== 'bargain-xpress' && item.url && item.image && item.summary.includes('WordPress'));
	const featuredSites = wordpressSites.filter((item) => ['mip-brands', 'bargain-group'].includes(item.slug!)).sort((a, b) => Number(b.slug === 'mip-brands') - Number(a.slug === 'mip-brands'));
	const otherSites = wordpressSites.filter((item) => !['mip-brands', 'bargain-group'].includes(item.slug!));

	const designs = [
		{
			title: 'Marburg Import Prepackers', credit: 'The client supplied this design. I led the website build and launch.',
			thumbnail: '/work/figma/mip.webp',
			url: 'https://www.figma.com/design/O0OvaXt0R4xw5OAWDUt5wu/Marburg-Import-Prepackers?node-id=0-1&t=XzOCPKwpGFZA7Q5x-0',
			embed: 'https://embed.figma.com/design/O0OvaXt0R4xw5OAWDUt5wu?node-id=0-1&embed-host=vedalken.dev'
		},
		{
			title: 'MACUA', credit: 'Interface design.',
			thumbnail: '/work/figma/macua.webp',
			url: 'https://www.figma.com/design/Omed7bHInMhoZI0SJzLlKa/MACUA?node-id=0-1&t=Vp2K6oNfyLZrVnqx-0',
			embed: 'https://embed.figma.com/design/Omed7bHInMhoZI0SJzLlKa?node-id=0-1&embed-host=vedalken.dev'
		},
		{
			title: 'Fathima’s Studio', credit: 'Studio brand and interface design.',
			thumbnail: '/work/figma/fathima.webp',
			url: 'https://www.figma.com/design/3zHZCH3tOk91UwBA8G04TS/Fathima-s-Studio?node-id=3-3&t=8ykXYtN3HaJRwkw4-0',
			embed: 'https://embed.figma.com/design/3zHZCH3tOk91UwBA8G04TS?node-id=3-3&embed-host=vedalken.dev'
		},
	];
	let selected = $state<(typeof designs)[number]>();
	let viewer: HTMLDialogElement;
</script>

<section class="intro">
	<p class="back"><a href="/work">← All work</a></p>
	<h1>Luqmaan Sayed</h1>
	<p class="intro-copy">I built AI agents for the design team at Cerebro Creative in Durban and taught designers how to use them on client work. I also led web design and development.</p>
	<p class="availability">Durban · Open to remote roles across EMEA · <a href="mailto:hello@vedalken.dev">Email me</a></p>
	<div class="roles">
		<div>
			<h2>Forward Deployed Engineer</h2>
			<a href="/work/more/neomedic">Neomedic · AI agents on a live client site →</a>
			<div class="formats"><a href="/cv/fde">Read engineering CV</a><a href="/luqmaan-sayed-cv-fde.pdf" download aria-label="Download engineering CV PDF">PDF</a></div>
		</div>
		<div>
			<h2>Web Designer &amp; Developer</h2>
			<a href="/work/toolmac">Toolmac · From Figma to WooCommerce →</a>
			<div class="formats"><a href="/cv/web">Read web CV</a><a href="/luqmaan-sayed-cv.pdf" download aria-label="Download CV · Web design PDF">PDF</a></div>
		</div>
	</div>
	<nav class="jump-links" aria-label="On this page"><a href="#forward-deployed-engineering">AI agents</a><a href="#automation-heading">Design automation</a><a href="#creative-heading">Products & concepts</a><a href="#web-heading">Web design</a><a href="#figma-heading">Figma</a></nav>
</section>

<section aria-labelledby="forward-deployed-engineering">
	<div class="section-heading"><h2 id="forward-deployed-engineering">Forward deployed engineering</h2><p class="muted">AI agents, training and automation</p></div>
	<a class="featured-image boxes" href="/work/more/neomedic" style={paint('neomedic')}>
		<img src="/work/neomedic/luer-slip.webp" width="1100" height="991" alt="3ml Luer Slip syringe box" />
		<img src="/work/neomedic/luer-lock.webp" width="1100" height="991" alt="3ml Luer Lock syringe box" />
	</a>
	<div class="featured-copy">
		<h3>Neomedic</h3>
		<p>I set up Claude Code and Codex to update a medical supplier’s product photos on its live site. They mixed up Luer Slip and Luer Lock syringes, so I wrote a rule to read the whole label.</p>
		<p class="result">38 packshots live in 49 minutes · An estimated 12 hours a week saved</p>
		<div class="work-links"><a href="/work/more/neomedic">Read the case study →</a><a href="/work/more/neomedic#mix-up">Try the rule →</a></div>
	</div>
	<a class="featured-image next" href="/work/leaflet-to-feed"><img src="/work/leaflet-to-feed/posts.webp" width="1920" height="1080" alt="Three grocery social posts for Jeyes, Yum Yum and two lotions, made from leaflet offers" loading="lazy" /></a>
	<div class="featured-copy">
		<h3>Leaflet to feed</h3>
		<p>I set up an AI agent to turn grocery leaflet offers into social posts. Designers get an editable draft with the photo, price and pack size already in place. These are design studies from a real leaflet.</p>
		<p class="result">About 10 minutes a round · Four to seven editable layouts</p>
		<div class="work-links"><a href="/work/leaflet-to-feed">Read the case study →</a></div>
	</div>
	<h3>AI implementation and training</h3>
	<p>I built and maintained three agents for the studio. One helped designers update supermarket catalogues.</p>
	<p>I ran two workshops. We wrote briefs in the first and reviewed the designers’ own projects in the second. One designer built a system that produced a video in <strong>10 minutes</strong>. He’d have needed an estimated three working days to do it by hand.</p>
	<div class="work-links"><a href="/work/ai-training#sessions">See the workshops →</a><a href="/work/ai-training#job-folder">Inspect the starter kit →</a><a href="/studio#workbench">Try the agent workbench →</a></div>
	<WorkshopQuote />
	<h3 id="automation-heading">Design automation</h3>
	<p>I also set up an agent to update product photos for AH Grocers. That saved me <a href="/work/more/ah-grocers">an estimated 20 hours a week</a>.</p>
	<p>Each designer spent at least four hours a day finding product photos and adjusting documents. With the templates I built, that work took <strong>15 minutes a day per designer</strong>.</p>
	<h3>Reviewing an AI build</h3>
	<p>Claude Code wrote the production code for MIP Brands. I checked the pages against the client’s Figma file and cut a plugin the client didn’t need. They can edit the category tiles directly in Divi.</p>
	<div class="work-links"><a href="/ai#catalogue">See how I reviewed it →</a><a href="/luqmaan-sayed-cv-fde.pdf">Forward Deployed Engineer CV ↗</a></div>
</section>

<section aria-labelledby="creative-heading">
	<div class="section-heading"><h2 id="creative-heading">Product design & experiments</h2><p class="muted">Personal projects and design concepts</p></div>
	<div class="creative-list">
		{#each projects.filter((project) => project.slug !== 'toolmac') as project}
			<article class="creative-item">
				<a class="creative-image" href="/work/{project.slug}"><img src={project.preview} alt="{project.title} project preview" loading="lazy" /></a>
				<div><h3>{project.title}</h3><p>{project.summary}</p>{#if project.role}<p class="creative-role">{project.role}</p>{/if}{#if project.result}<p class="creative-result">{project.result}</p>{/if}<a href="/work/{project.slug}">View case study →</a></div>
			</article>
		{/each}
		<article class="creative-item">
			<a class="creative-image" href="/work/more/mrbuild-landing"><img src="/work/additional/mrbuild-landing.webp" srcset={thumbnailSet('/work/additional/mrbuild-landing.webp', 2560)} sizes="(max-width: 700px) 90vw, min(43vw, 560px)" alt="Mr Build landing page design concept" loading="lazy" /></a>
			<div><h3>Mr Build</h3><p>A landing page design concept for a construction and hardware supplier.</p><p class="creative-role">Design concept</p><a href="/work/more/mrbuild-landing">View project →</a></div>
		</article>
	</div>
</section>

<section aria-labelledby="web-heading">
	<div class="section-heading"><h2 id="web-heading">Web design and development</h2><p class="muted">Online stores and WordPress sites</p></div>
	{#snippet siteCard(item: (typeof wordpressSites)[number])}
		<article class="site-item">
			<a href="/work/more/{item.slug}" class="site-image"><img src={item.image} srcset={thumbnailSet(item.image, 2560)} sizes="(max-width: 700px) 90vw, min(43vw, 560px)" alt="{item.title} website homepage" loading="lazy" width="1280" height="800" /></a>
			<h3>{item.title}</h3><p>{item.summary}</p>
			<div class="work-links"><a href="/work/more/{item.slug}">Project details →</a><a href={item.url} target="_blank" rel="noopener">Live site ↗</a></div>
		</article>
	{/snippet}
	<article class="creative-item">
		<a class="creative-image" href="/work/toolmac"><img src="/work/toolmac/storefront.webp" srcset={thumbnailSet('/work/toolmac/storefront.webp', 1440)} sizes="(max-width: 450px) 90vw, min(43vw, 560px)" width="1440" height="980" alt="Toolmac online store homepage" loading="lazy" /></a>
		<div><h3>Toolmac</h3><p>I designed and built the entire WooCommerce store from the ground up. I worked through the navigation with the client in Figma so shoppers could browse more than 500 products by brand or tool. It drew about 10,000 visits a month while we managed it.</p><p class="creative-role">Design through launch · July 2025</p><p class="creative-result">Reported homepage load: 12s → 0.5s</p><div class="work-links"><a href="/work/toolmac">Read the case study →</a><a href="https://toolmac.co.za/" target="_blank" rel="noopener">Visit live site ↗</a></div></div>
	</article>
	<div class="site-grid">{#each featuredSites as item (item.title)}{@render siteCard(item)}{/each}</div>
	{#if otherSites.length}
		<details class="more-sites"><summary>More WordPress sites <span aria-hidden="true">↓</span></summary><div class="site-grid">{#each otherSites as item (item.title)}{@render siteCard(item)}{/each}</div></details>
	{/if}
</section>

<section aria-labelledby="figma-heading">
	<div class="section-heading"><h2 id="figma-heading">Figma files</h2><p class="muted">UI and brand design files</p></div>
	<ul class="figma-list">
		{#each designs as design}
			<li>
				<button class="preview" onclick={() => { selected = design; viewer.showModal(); }}>
					<img loading="lazy" src={design.thumbnail} alt="" width="544" height="340" />
					<span>Preview<span class="sr-only"> {design.title}</span> <span aria-hidden="true">⤢</span></span>
				</button>
				<h3>{design.title}</h3>
				<p>{design.credit}</p>
				<a href={design.url} target="_blank" rel="noopener">Open in Figma<span class="sr-only"> · {design.title}</span> ↗</a>
			</li>
		{/each}
	</ul>
</section>

<dialog class="design-viewer" bind:this={viewer} aria-labelledby="design-title" onclose={() => selected = undefined}>
	<div class="viewer-bar">
		<strong id="design-title">{selected?.title}</strong>
		{#if selected}
			<a href={selected.url} target="_blank" rel="noopener">Open in Figma ↗</a>
		{/if}
		<button onclick={() => viewer.close()}>Close ×</button>
	</div>
	{#if selected}
		<iframe title="{selected.title} design" src={selected.embed} allowfullscreen></iframe>
	{/if}
</dialog>

<section>
	<h2>Get in touch</h2>
	<p>Email me at <a href="mailto:hello@vedalken.dev">hello@vedalken.dev</a> or find me on <a href="https://www.linkedin.com/in/ml-sayed" target="_blank" rel="noopener">LinkedIn</a>.</p>
	<div class="work-links"><a href="/luqmaan-sayed-cv-fde.pdf">Forward Deployed Engineer CV ↗</a><a href="/luqmaan-sayed-cv.pdf">Web Designer &amp; Developer CV ↗</a></div>
</section>

<style>
	a:focus-visible { outline: 2px solid var(--teal); outline-offset: 4px; }
	section { margin-top: 3.5rem; scroll-margin-top: 1.5rem; }
	h3[id] { scroll-margin-top: 1.5rem; }
	.featured-copy ~ h3 { margin-top: 2.5rem; }
	.intro { margin-top: .5rem; padding-bottom: 1.5rem; border-bottom: 1px solid color-mix(in srgb, var(--cream) 28%, transparent); }
	.intro .back { margin: 0 0 2.25rem; font-size: var(--text-sm); }
	.intro h1 { max-width: 16ch; margin: 0 0 1rem; font-size: var(--text-title); line-height: 1.15; letter-spacing: -.025em; text-transform: none; }
	.intro-copy { max-width: 56ch; font-size: var(--text-base); line-height: 1.7; }
	.availability { color: var(--sage); font-size: var(--text-sm); }
	.roles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 1rem 2rem; margin-top: 1.25rem; }
	.roles > div, .jump-links { padding-top: 1rem; border-top: 1px solid var(--line); }
	.roles h2 { margin: 0; font-size: var(--text-h4); letter-spacing: -.02em; }
	.roles a, .jump-links a { display: inline-flex; align-items: center; min-height: 44px; text-underline-offset: .25em; }
	.roles > div > a { color: var(--muted); font-size: var(--text-md); }
	.roles a:hover { color: var(--ice); }
	.formats, .jump-links { display: flex; flex-wrap: wrap; gap: 0 1.4rem; font-size: var(--text-md); }
	.jump-links { margin-top: 1rem; padding-top: .5rem; font-size: var(--text-sm); }

	h1 { margin: 0 0 0.5rem; font-size: var(--text-base); font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; }
	.muted { color: var(--muted); font-size: var(--text-xs); margin: 0 0 1rem; }

	.featured-image { display: block; overflow: hidden; background: var(--charcoal); border: 1px solid color-mix(in srgb, var(--cream) 25%, transparent); }
	.featured-image img { display: block; width: 100%; height: auto; }
	.boxes { display: grid; grid-template-columns: 1fr 1fr; gap: 6%; padding: clamp(1rem, 4vw, 3rem); background: var(--plate); border: 0; }
	/* Cut-outs, so drop the striped placeholder. [src] outranks the rule in the root layout. */
	.boxes img[src] { background: none; }
	.next { margin-top: 3rem; }
	.featured-copy { padding-top: 1rem; max-width: 58ch; }
	.featured-copy h3 { margin: 0 0 .5rem; }
	.featured-copy p { margin: 0 0 .7rem; }
	.featured-copy .result { color: var(--ice); font-size: var(--text-sm); }
	.work-links { display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; font-size: var(--text-sm); }
	.section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; padding-bottom: 0.65rem; border-bottom: 1px solid color-mix(in srgb, var(--cream) 28%, transparent); margin-bottom: 1.5rem; }
	.section-heading h2 { margin: 0; font-size: var(--text-h3); }
	.section-heading > p { margin: 0; }

	.creative-list { display: grid; gap: 1.5rem; }
	.creative-item { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.2rem; align-items: start; padding-bottom: 1.5rem; border-bottom: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	.creative-image { display: block; border: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); background: var(--charcoal); }
	.creative-image img { display: block; width: 100%; height: auto; }
	.creative-item h3 { margin: 0 0 .5rem; font-size: var(--text-base); }
	.creative-item p { color: var(--muted); margin: 0 0 .6rem; font-size: var(--text-sm); line-height: 1.6; }
	.creative-item .creative-role { color: var(--sage); }
	.creative-item .creative-result { color: var(--ice); }
	.creative-item a { font-size: var(--text-sm); }
	@media (max-width: 450px) { .creative-item { grid-template-columns: 1fr; } .section-heading { display: block !important; } .section-heading .muted { margin-top: .4rem; } }

	.more-sites { margin-top: 1.5rem; border-top: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	.more-sites summary { cursor: pointer; padding: 1rem 0; text-decoration: underline; text-underline-offset: .2em; }
	.more-sites[open] .site-grid { margin: .5rem 0 1rem; }
	.more-sites summary:focus-visible { outline: 2px solid var(--teal); outline-offset: 4px; }
	.creative-item + .site-grid { margin-top: 1.5rem; }
	.site-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2rem 1.2rem; }
	.site-item { min-width: 0; }
	.site-image { display: block; border: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); background: var(--charcoal); }
	.site-image img { display: block; width: 100%; height: auto; aspect-ratio: 8 / 5; object-fit: contain; object-position: top; }
	.site-item h3 { margin: .75rem 0 .3rem; font-size: var(--text-md); }
	.site-item p { margin: 0 0 .7rem; color: var(--muted); font-size: var(--text-sm); line-height: 1.6; }
	.site-item .work-links { font-size: var(--text-xs); }
	@media (max-width: 450px) { .site-grid { grid-template-columns: 1fr; } }
	.figma-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; }
	.figma-list li { display: flex; flex-direction: column; align-items: start; }
	.figma-list h3 { margin: .85rem 0 .35rem; font-size: var(--text-base); }
	.figma-list p { margin: 0 0 .4rem; color: var(--muted); font-size: var(--text-sm); }
	.figma-list a, .viewer-bar a { display: inline-flex; align-items: center; min-height: 44px; font-size: var(--text-sm); }
	.figma-list a { margin-top: auto; }
	.preview { position: relative; width: 100%; border: 1px solid var(--line); padding: 0; background: var(--charcoal); }
	.preview img { display: block; width: 100%; height: auto; aspect-ratio: 8 / 5; object-fit: cover; }
	.preview > span { position: absolute; bottom: .5rem; right: .5rem; background: var(--ground); color: var(--cream); padding: .4rem .65rem; font: var(--text-sm) var(--mono); }
	.preview:is(:hover, :focus-visible) > span, .viewer-bar button:hover { color: var(--ground); background: var(--ice); }
	.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	:global(html:has(dialog.design-viewer[open])) { overflow: hidden; }
	dialog { inset: 0; width: 100%; height: 100dvh; max-width: none; max-height: none; padding: 0; margin: 0; border: 0; background: var(--ground); color: var(--cream); }
	dialog[open] { display: flex; flex-direction: column; }
	.viewer-bar { display: flex; align-items: center; gap: 1rem; padding: .5rem 1rem; }
	.viewer-bar strong { margin-right: auto; }
	.viewer-bar button { min-height: 44px; padding-inline: .8rem; border: 1px solid var(--line); color: inherit; background: transparent; }
	iframe { width: 100%; flex: 1; min-height: 0; border: 0; }
	@media (max-width: 680px) {
		.figma-list { grid-template-columns: 1fr; }
		.viewer-bar { flex-wrap: wrap; gap: 0 .5rem; }
		.viewer-bar strong { width: 100%; }
		.viewer-bar button { margin-left: auto; }
	}
</style>
