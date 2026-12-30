<p class="eyebrow">Durban, South Africa</p>
<h1>Applied AI</h1>
<p class="lead">I gave Claude Code a Figma file and asked it to build a catalogue. It came back with a custom WordPress plugin for the category tiles. Did we need it?</p>

<nav class="jump" aria-label="On this page"><a href="#catalogue">MIP Brands</a><a href="#built">Tools</a><a href="#review">Slide checks</a><a href="#teaching">Training</a></nav>

<section aria-labelledby="catalogue">
	<p class="eyebrow">MIP Brands · WordPress &amp; WooCommerce</p>
	<h2 id="catalogue">A catalogue the client could edit</h2>
	<p>MIP Brands needed 32 products online. They gave me the Figma file, photos and copy. Their team needed to be able to make changes in Divi after launch.</p>
	<figure>
		<img src="/work/mip/live-desktop.webp" srcset="/thumbs/live-desktop-768.webp 768w, /work/mip/live-desktop.webp 2560w" sizes="min(90vw, 832px)" width="1280" height="800" alt="MIP Brands homepage with the catalogue and enquiry links on a solid background beside a bottling line" />
		<figcaption>The homepage at launch. The photo has its own space so the links stay legible.</figcaption>
	</figure>
	<article>
		<h3>Building the pages</h3>
		<div><p>Claude Code wrote the production code. Editing pages in the browser meant stopping for permission over and over. I switched to scripts that generated layouts I could import into WordPress.</p></div>
	</article>
	<article>
		<h3>Checking the draft</h3>
		<div><p>Two layouts made the button hard to find once the product photos went in. I chose a full-width banner and checked how the images cropped on a phone.</p>
		<a href="/work/more/mip-brands#design-build">Compare the Figma design and the live site →</a></div>
	</article>
	<article>
		<h3>Handing it over</h3>
		<div><p>Divi already supported the tiles, so I had Claude Code remove the plugin. The client could edit those tiles with the rest of the page.</p>
		<p>We launched with <strong>32 products in four categories</strong>. The build took eight active working days between 29 September and 11 November 2026.</p>
		<a href="/work/more/mip-brands#decisions">Read the build and launch notes →</a></div>
	</article>
</section>

<section aria-labelledby="built">
	<h2 id="built">Tools I built</h2>
	<article>
		<div><h3>Neomedic packshots</h3><p class="meta">Claude Code and Codex</p></div>
		<div>
			<p>I set up agents to update a medical supplier’s product photos on its live site. One batch put <strong>38 packshots live in 49 minutes</strong>. They mixed up two syringe types, so I wrote a rule to read the whole label.</p>
			<a href="/work/more/neomedic#mix-up">See the mistake and try the rule →</a>
		</div>
	</article>
	<article>
		<div><h3>Catalogue updates</h3><p class="meta">3 studio agents</p></div>
		<div>
			<p>I built and maintained three agents for the design team. This one helped them keep supermarket product listings up to date.</p>
			<a href="/studio#workbench">Try a fictional catalogue job →</a>
		</div>
	</article>
	<article>
		<div><h3>Teaching an agent to design</h3><p class="meta">Typography and image compositing</p></div>
		<div>
			<p>The agent kept making type and layout choices that felt wrong to me. I realised I needed to explain how I made those decisions.</p>
			<p>I walked it through my design process, including how I choose type and work through an image composite using separate images.</p>
		</div>
	</article>
	<article>
		<div><h3>Document templates</h3><p class="meta">Design team</p></div>
		<div><p>Finding product photos and adjusting documents took each designer at least four hours a day. I built templates with controls for finding and editing the content. The same work took <strong>15 minutes a day per designer</strong>.</p></div>
	</article>
	<article>
		<div><h3>Content adaptation</h3><p class="meta">Design team</p></div>
		<div>
			<p>Two designers used my tool to adapt the same content for different formats.</p>
			<a href="/studio#handover">See how the team used it →</a>
		</div>
	</article>
	<article>
		<div><h3>PlanCheck</h3><p class="meta">Six private beta testers</p></div>
		<div>
			<p>I built it with Cursor’s cloud agents. It checks building plan PDFs against SANS 10400, South Africa’s national building rules.</p>
			<a href="/work/plancheck">Try the PlanCheck demo →</a>
		</div>
	</article>
	<article>
		<div><h3>Job folder starter kit</h3><p class="meta">Made for the design team</p></div>
		<div>
			<p>The instructions point the agent to the right brand files and tell it where to leave a draft for review.</p>
			<a href="/work/ai-training#job-folder">Open the starter kit →</a>
		</div>
	</article>
</section>

<section aria-labelledby="review">
	<h2 id="review">Checking the workshop slides</h2>
	<article>
		<div><h3>Slide checks</h3><p class="meta">Workshop slides</p></div>
		<div>
			<p>I set the layout rules. A script checked all 51 slides and saved a screenshot of each one so I could see what needed fixing.</p>
			<a href="/work/ai-training#build-heading">See how I made the slides →</a>
		</div>
	</article>
</section>

<section aria-labelledby="teaching">
	<h2 id="teaching">Training</h2>
	<article>
		<div><h3>Two workshops</h3><p class="meta">Design team</p></div>
		<div>
			<p>We wrote briefs together. Then the designers tried them on their own work and brought the results back for a second session.</p>
			<p>One designer built a system that produced a video in <strong>10 minutes</strong>. The estimate for doing it by hand was three working days.</p>
			<a href="/work/ai-training#sessions">See both sessions →</a>
		</div>
	</article>
	<article>
		<div><h3>Agent workbench</h3><p class="meta">Interactive demo</p></div>
		<div>
			<p>Give the agent a file and check the draft it sends back. You can ask for changes. The job is a simulation.</p>
			<a href="/studio#workbench">Try the workbench →</a>
		</div>
	</article>
</section>

<nav aria-label="Continue exploring"><a href="/about">My experience</a><a href="/work">All work →</a></nav>

<style>
	.eyebrow { margin: 0; }
	.lead { max-width: 46ch; margin: 0; font: 450 var(--text-intro) var(--display); letter-spacing: -.025em; }
	section { margin-top: clamp(2.5rem,5vw,4rem); }
	section > p:not(.eyebrow) { max-width: 60ch; }
	figure { margin: 1.5rem 0; }
	img { display: block; width: 100%; height: auto; }
	figcaption { color: var(--muted); font-size: var(--text-md); margin-top: .65rem; }
	article p + p { margin-top: .8rem; }
	h2 { margin: 0 0 1.25rem; }
	article { display: grid; grid-template-columns: minmax(0,15rem) minmax(0,1fr); gap: .5rem 2rem; padding: 1.25rem 0 .6rem; border-top: 1px solid var(--line); }
	h3 { margin: 0; line-height: 1.3; }
	article p { margin: 0; }
	article .meta { margin-top: .35rem; color: var(--muted); font: var(--text-sm) var(--mono); }
	a { display: inline-flex; align-items: center; min-height: 44px; }
	nav { display: flex; justify-content: space-between; gap: 1rem; margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--line); }
	.jump { margin: 1rem 0 0; border: 0; padding: 0; justify-content: flex-start; flex-wrap: wrap; gap: 0 1.25rem; font-size: var(--text-md); }
	h2 { scroll-margin-top: 1.5rem; }
	@media (max-width: 600px) { article { grid-template-columns: minmax(0,1fr); } }
</style>
