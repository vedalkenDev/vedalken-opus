<p class="eyebrow">Durban, South Africa</p>
<h1>Applied AI</h1>
<p class="lead">I maintain three AI agents for a design studio, build tools with coding agents and teach designers to brief them. I review the work before it ships.</p>

<section aria-labelledby="built">
	<h2 id="built">What I built and who uses it</h2>
	<article>
		<div><h3>Studio agents</h3><p class="meta">Used by the studio</p></div>
		<div>
			<p>I maintain three. One helps keep product listings current across supermarket websites.</p>
			<a href="/studio#handover">See the studio tools →</a>
		</div>
	</article>
	<article>
		<div><h3>Content adaptation tool</h3><p class="meta">Used by two designers</p></div>
		<div>
			<p>They use it to adapt the same material for different formats.</p>
			<a href="/studio#handover">See where it fits →</a>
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
			<p>A short map sends the agent to the files each task needs. Drafts go through a review folder before final.</p>
			<a href="/work/ai-training#job-folder">Open the starter kit →</a>
		</div>
	</article>
</section>

<section aria-labelledby="review">
	<h2 id="review">How I review agent work</h2>
	<article>
		<div><h3>Reject weak layouts</h3><p class="meta">MIP Brands website</p></div>
		<div>
			<p>Claude Code wrote the production code. I rejected two banner layouts that obscured the copy and button, then chose a full-width one.</p>
			<a href="/work/more/mip-brands#design-build">Compare the design and live site →</a>
		</div>
	</article>
	<article>
		<div><h3>Remove code we don’t need</h3><p class="meta">MIP Brands website</p></div>
		<div>
			<p>The agent added a custom plugin for category tiles. I asked whether Divi could do the job natively. It could, so we removed the plugin.</p>
			<a href="/work/more/mip-brands#decisions">Read my review decisions →</a>
		</div>
	</article>
	<article>
		<div><h3>Test against written rules</h3><p class="meta">Workshop slides</p></div>
		<div>
			<p>An automated checker captured each slide and tested it against my rulebook. I reviewed the screenshots, the agent revised and the checks ran again.</p>
			<a href="/work/ai-training#build-heading">See how I made the slides →</a>
		</div>
	</article>
</section>

<section aria-labelledby="teaching">
	<h2 id="teaching">How I teach it</h2>
	<article>
		<div><h3>Two agent workshops</h3><p class="meta">Taught to studio designers</p></div>
		<div>
			<p>In the first, we wrote briefs. In the second, the designers brought back what they’d built and we looked at what broke.</p>
			<a href="/work/ai-training#sessions">See both sessions →</a>
		</div>
	</article>
	<article>
		<div><h3>Agent workbench</h3><p class="meta">Open to try</p></div>
		<div>
			<p>Choose a source file, review a draft and direct the corrections. The jobs are fictional and run as simulations in your browser.</p>
			<a href="/studio#workbench">Try the workbench →</a>
		</div>
	</article>
</section>

<nav aria-label="Continue exploring"><a href="/about">My experience</a><a href="/work">All work →</a></nav>

<style>
	.eyebrow { margin: 0; }
	.lead { max-width: 46ch; margin: 0; font: 450 clamp(1.2rem,2.25vw,1.5rem) var(--display); letter-spacing: -.025em; }
	section { margin-top: clamp(2.5rem,5vw,4rem); }
	h2 { margin: 0 0 1.25rem; }
	article { display: grid; grid-template-columns: minmax(0,15rem) minmax(0,1fr); gap: .5rem 2rem; padding: 1.25rem 0 .6rem; border-top: 1px solid var(--line); }
	h3 { margin: 0; line-height: 1.3; }
	article p { margin: 0; }
	article .meta { margin-top: .35rem; color: var(--muted); font: .8rem var(--mono); }
	a { display: inline-flex; align-items: center; min-height: 44px; }
	nav { display: flex; justify-content: space-between; gap: 1rem; margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--line); }
	@media (max-width: 600px) { article { grid-template-columns: minmax(0,1fr); } }
</style>
