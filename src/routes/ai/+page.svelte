<p class="eyebrow">Durban, South Africa</p>
<h1>Applied AI</h1>
<p class="lead">I built three agents for a design team. One helps update supermarket catalogues. I teach the team how to brief an agent, check its work and decide what needs changing.</p>

<nav class="jump" aria-label="On this page"><a href="#catalogue">MIP Brands</a><a href="#built">Tools</a><a href="#review">Slide checks</a><a href="#teaching">Training</a></nav>

<section aria-labelledby="catalogue">
	<p class="eyebrow">MIP Brands · WordPress &amp; WooCommerce</p>
	<h2 id="catalogue">A catalogue the client could edit</h2>
	<p>The client gave me a Figma file, product photos and copy. My job was to get 32 products online and leave the team able to update the site in Divi.</p>
	<figure>
		<img src="/work/mip/live-desktop.webp" srcset="/thumbs/live-desktop-768.webp 768w, /work/mip/live-desktop.webp 2560w" sizes="min(90vw, 832px)" width="1280" height="800" alt="MIP Brands homepage with the catalogue and enquiry links on a solid background beside a bottling line" />
		<figcaption>The homepage at launch. The photo has its own space so the links stay legible.</figcaption>
	</figure>
	<article>
		<h3>Building the pages</h3>
		<div><p>Claude Code wrote the production code. Permission prompts kept interrupting the agent as it edited pages in the browser, so I had it write scripts to generate layouts that I could import into WordPress.</p></div>
	</article>
	<article>
		<h3>Checking the draft</h3>
		<div><p>Once we put the real photos in, two banner layouts obscured the copy and button. I rejected both. I chose a full-width banner and checked the crops and spacing on mobile.</p>
		<a href="/work/more/mip-brands#design-build">Compare the Figma design and the live site →</a></div>
	</article>
	<article>
		<h3>Handing it over</h3>
		<div><p>The agent added a custom plugin for the category tiles. Divi could already do that, so I had the agent remove the plugin. The client could edit the tiles in the same place as the rest of the page.</p>
		<p>We launched with <strong>32 products in four categories</strong>. The build took eight active working days between 29 September and 11 November 2026.</p>
		<a href="/work/more/mip-brands#decisions">Read the build and launch notes →</a></div>
	</article>
</section>

<section aria-labelledby="built">
	<h2 id="built">Tools I built</h2>
	<article>
		<div><h3>Catalogue updates</h3><p class="meta">3 studio agents</p></div>
		<div>
			<p>I maintain the agent the team uses to update product listings across supermarket websites.</p>
			<a href="/studio#handover">See the studio tools →</a>
		</div>
	</article>
	<article>
		<div><h3>Document templates</h3><p class="meta">Design team</p></div>
		<div><p>Designers spent at least four hours a day gathering packshots and adjusting documents. I built reusable templates with controls that made it easier to find and edit content. That work now takes <strong>15 minutes a day per designer</strong>.</p></div>
	</article>
	<article>
		<div><h3>Content adaptation</h3><p class="meta">Design team</p></div>
		<div>
			<p>Two designers use my tool to adapt the same content for different formats.</p>
			<a href="/studio#handover">See how the team uses it →</a>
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
			<p>I wrote instructions that tell the agent which brand files to use and where to put drafts for review.</p>
			<a href="/work/ai-training#job-folder">Open the starter kit →</a>
		</div>
	</article>
</section>

<section aria-labelledby="review">
	<h2 id="review">Checking the workshop slides</h2>
	<article>
		<div><h3>Slide checks</h3><p class="meta">Workshop slides</p></div>
		<div>
			<p>I wrote the layout rules for 51 slides. A script checked each slide and saved a screenshot so I could review the result.</p>
			<a href="/work/ai-training#build-heading">See how I made the slides →</a>
		</div>
	</article>
</section>

<section aria-labelledby="teaching">
	<h2 id="teaching">Training</h2>
	<article>
		<div><h3>Two workshops</h3><p class="meta">Design team</p></div>
		<div>
			<p>We wrote briefs for AI agents. Designers tried them on their own work and brought the results back for review.</p>
			<p>One participant built his own system and now makes a video in <strong>10 minutes</strong>. The same video would have taken an estimated three working days by hand.</p>
			<a href="/work/ai-training#sessions">See both sessions →</a>
		</div>
	</article>
	<article>
		<div><h3>Agent workbench</h3><p class="meta">Interactive demo</p></div>
		<div>
			<p>Try a simulated design brief. Pick the files the agent can use, then check its draft and request changes.</p>
			<a href="/studio#workbench">Try the workbench →</a>
		</div>
	</article>
</section>

<nav aria-label="Continue exploring"><a href="/about">My experience</a><a href="/work">All work →</a></nav>

<style>
	.eyebrow { margin: 0; }
	.lead { max-width: 46ch; margin: 0; font: 450 clamp(1.2rem,2.25vw,1.5rem) var(--display); letter-spacing: -.025em; }
	section { margin-top: clamp(2.5rem,5vw,4rem); }
	section > p:not(.eyebrow) { max-width: 60ch; }
	figure { margin: 1.5rem 0; }
	img { display: block; width: 100%; height: auto; }
	figcaption { color: var(--muted); font-size: .88rem; margin-top: .65rem; }
	article p + p { margin-top: .8rem; }
	h2 { margin: 0 0 1.25rem; }
	article { display: grid; grid-template-columns: minmax(0,15rem) minmax(0,1fr); gap: .5rem 2rem; padding: 1.25rem 0 .6rem; border-top: 1px solid var(--line); }
	h3 { margin: 0; line-height: 1.3; }
	article p { margin: 0; }
	article .meta { margin-top: .35rem; color: var(--muted); font: .8rem var(--mono); }
	a { display: inline-flex; align-items: center; min-height: 44px; }
	nav { display: flex; justify-content: space-between; gap: 1rem; margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--line); }
	.jump { margin: 1rem 0 0; border: 0; padding: 0; justify-content: flex-start; flex-wrap: wrap; gap: 0 1.25rem; font-size: .9rem; }
	h2 { scroll-margin-top: 1.5rem; }
	@media (max-width: 600px) { article { grid-template-columns: minmax(0,1fr); } }
</style>
