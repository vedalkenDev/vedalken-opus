<p class="back"><a href="/work">← Work</a></p>
<header>
	<h1>MIP Brands</h1>
	<p class="intro">MIP Brands had the Figma design and 32 products ready to go. My job was to get the catalogue online and make sure their team could change it afterwards.</p>
	<p class="meta">Creative direction, review and launch</p>
	<p class="at-glance">32 products <span>·</span> 8 working days <span>·</span> WordPress + WooCommerce</p>
	<p><a href="https://mipbrands.co.za/" target="_blank" rel="noopener noreferrer">Visit the live site ↗</a></p>
</header>

<figure class="hero">
	<img src="/work/mip/live-desktop.webp" srcset="/thumbs/live-desktop-768.webp 768w, /work/mip/live-desktop.webp 2560w" sizes="min(90vw, 832px)" alt="MIP Brands live homepage on desktop" width="1280" height="800" fetchpriority="high" />
	<figcaption>The live homepage, captured November 2026.</figcaption>
</figure>

<section aria-labelledby="overview">
	<h2 id="overview">The brief</h2>
	<p>Marburg Importers &amp; Prepackers needed to manage five brands and six sub-brands in one catalogue.</p>
	<p>The client supplied the design, logos, photos, banners and copy. Claude Code wrote the production code. I checked the build against the Figma file and handled the launch.</p>
	<dl class="facts">
		<div><dt>8</dt><dd>working days of active sessions</dd></div>
		<div><dt>32</dt><dd>products in the launch catalogue</dd></div>
		<div><dt>5 + 6</dt><dd>brands and sub-brands</dd></div>
		<div><dt>4</dt><dd>product categories</dd></div>
	</dl>
	<p class="caption">I worked on the build for eight days between 29 September and 11 November 2026. The product counts here are from launch.</p>
</section>

<section aria-labelledby="workflow">
	<h2 id="workflow">Building the catalogue</h2>
	<p>I started with a local WordPress site. For each page, I gave Claude Code the design and the client’s files, then checked the result myself.</p>
	<ol class="flow" aria-label="Website production workflow">
		<li><strong>Figma &amp; assets</strong><span>Design, logos, product images and approved copy</span></li>
		<li><strong>Claude Code</strong><span>Builds layouts, catalogue and supporting scripts</span></li>
		<li><strong>WordPress</strong><span>Divi 5 and WooCommerce, built locally first</span></li>
		<li><strong>Review &amp; launch</strong><span>Responsive checks, SEO, backup and deployment</span></li>
	</ol>
	<p>I kept the pages editable in Divi, with a little CSS for styles that apply across the site.</p>
</section>

<section aria-labelledby="design-build">
	<h2 id="design-build">From design to site</h2>
	<p>Compare the Figma file with the live page. Look at the banner once the client’s photos replace the placeholders.</p>
	<div class="comparison">
		<figure><img src="/work/mip/figma-hero.webp" srcset="/thumbs/figma-hero-768.webp 768w, /work/mip/figma-hero.webp 1440w" sizes="min(90vw, 832px)" alt="Supplied Figma homepage concept with placeholder content" width="1440" height="900" loading="lazy" /><figcaption>Supplied Figma concept · placeholder content</figcaption></figure>
		<figure><img src="/work/mip/live-desktop.webp" srcset="/thumbs/live-desktop-768.webp 768w, /work/mip/live-desktop.webp 2560w" sizes="min(90vw, 832px)" alt="Live MIP Brands homepage on desktop" width="1280" height="800" loading="lazy" /><figcaption>Live website · desktop</figcaption></figure>
	</div>
	<figure class="phone"><img src="/work/mip/live-mobile.webp" alt="Live MIP Brands homepage on a mobile viewport" width="780" height="1688" loading="lazy" /><figcaption>Live website · mobile</figcaption></figure>
</section>

<section aria-labelledby="decisions">
	<h2 id="decisions">Where I stepped in</h2>
	<div class="decisions">
		<article><h3>Importing the layouts</h3><p>Editing in the browser kept stopping for permission. I had the agent write scripts to generate the layouts, then imported them into WordPress.</p></article>
		<article><h3>One less plugin</h3><p>The category tiles came back with a custom plugin. Divi already had what we needed, so I asked the agent to remove it.</p></article>
		<article><h3>The mobile banner</h3><p>I checked the copy, spacing and photo crops on mobile. Two versions made the button hard to see. I chose a full-width banner.</p></article>
		<article><h3>Checking the facts</h3><p>If the agent made a claim about a brand, I wanted to know where it came from. It had to point to the client’s material or a public source.</p></article>
	</div>
</section>

<section aria-labelledby="launch">
	<h2 id="launch">Preparing for launch</h2>
	<p>I had the site checked on phones, tablets, desktops and wider screens. There are 158 screenshots in the project history from that review.</p>
	<p>I had the agent check page titles, descriptions, structured data and sitemaps. It also prepared a privacy policy and backed up the site. I had the backups copied to an external drive and the checksums verified.</p>
	<details class="launch-notes"><summary>Launch notes and open items</summary>
		<p>Facebook previews came up blank after launch. Claude Code tested how the host responded to different crawlers. The host was blocking Meta’s requests. The agent drafted a support ticket. I can’t confirm whether the host fixed it.</p>
		<p>We launched with placeholders for a few product photos. We hid unfinished sections and removed the download button until the catalogue PDF was ready. Analytics and Search Console weren’t set up at launch.</p>
	</details>
</section>

<section class="next">
	<h2>Teaching the team</h2>
	<p>I used two workshops to teach our designers how to brief an agent and check what comes back.</p>
	<p><a href="/work/ai-training">Try the workshop exercises →</a></p>
	<p><a href="/about">About my work →</a></p>
</section>

<style>
	.back { margin: 0 0 1.5rem; }
	header h1 { max-width: 19ch; font-size: clamp(1.65rem, 4.5vw, 2.4rem); line-height: 1.2; letter-spacing: -.025em; text-transform: none; }
	.intro { max-width: 54ch; font-size: 1.1rem; line-height: 1.6; }
	.meta, figcaption, .caption { color: #c3c6b9; font-size: .75rem; }
	.at-glance { color: var(--sage); font-size: .78rem; line-height: 1.7; }
	.at-glance span { color: var(--ice); }
	a { color: inherit; text-underline-offset: .22em; }
	a:focus-visible { outline: 2px solid var(--teal); outline-offset: 4px; }
	section { margin-top: 3.5rem; }
	h2 { font-size: 1.1rem; line-height: 1.35; }
	p { max-width: 65ch; line-height: 1.7; }
	figure { margin: 0; }
	figure img { display: block; width: 100%; height: auto; border: 1px solid color-mix(in srgb, var(--cream) 23%, transparent); }
	figcaption { margin-top: .5rem; line-height: 1.5; }
	.hero { margin-top: 2rem; }
	.facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin: 1.5rem 0 .5rem; padding: 1rem 0; border-block: 1px solid color-mix(in srgb, var(--cream) 25%, transparent); }
	dt { color: var(--ice); font-size: 1.35rem; font-weight: 700; }
	dd { margin: .25rem 0 0; color: #d0d1c8; font-size: .75rem; line-height: 1.4; }
	.flow { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: .5rem; }
	.flow li { padding: .8rem; border: 1px solid color-mix(in srgb, var(--cream) 25%, transparent); }
	.flow strong, .flow span { display: block; }
	.flow strong { color: var(--sage); font-size: .78rem; }
	.flow span { margin-top: .5rem; font-size: .72rem; line-height: 1.5; }
	.comparison { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1.5rem; }
	.comparison img { aspect-ratio: 8 / 5; object-fit: contain; object-position: top; background: var(--charcoal); }
	.phone { max-width: 15rem; margin-top: 1.5rem; }
	.decisions { border-top: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	.decisions article { display: grid; grid-template-columns: minmax(9rem, 13rem) 1fr; gap: 1rem; border-bottom: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); padding: 1rem 0; }
	.decisions h3 { font-size: .9rem; margin: 0; color: var(--sage); }
	.decisions p { margin: 0; font-size: .85rem; }
	.launch-notes { margin-top: 1rem; border-block: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	.launch-notes summary { padding: .9rem 0; cursor: pointer; text-decoration: underline; text-underline-offset: .2em; }
	.launch-notes summary:focus-visible { outline: 2px solid var(--teal); outline-offset: 4px; }
	.next { padding-top: 1rem; border-top: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	@media (max-width: 520px) { .facts, .flow { grid-template-columns: repeat(2, 1fr); } .comparison { grid-template-columns: 1fr; } .decisions article { grid-template-columns: 1fr; gap: .5rem; } }
</style>
