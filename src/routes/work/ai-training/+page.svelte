<script lang="ts">
	import Frontispiece from '#lib/edition/Frontispiece.svelte';
	import AgentWorkshop from '#lib/components/AgentWorkshop.svelte';
	import StarterKitInspector from '#lib/components/StarterKitInspector.svelte';
</script>

<Frontispiece slug="ai-training" />
<p class="overview">Our designers were using AI to answer questions. I wanted to see what happened when they handed it a whole job. I ran two workshops and built a starter kit the team could use on their next brief.</p>
<dl class="credit">
	<div><dt>My role</dt><dd>Wrote the brief and slide rules, reviewed every pass and taught both sessions.</dd></div>
	<div><dt>Format</dt><dd>Two workshops, 51 slides and an interactive job folder.</dd></div>
</dl>
<nav class="chapters" aria-label="In this case study">
	<a href="#sessions">Two sessions</a>
	<a href="#build-heading">Making the slides</a>
	<a href="#job-folder">Job folder</a>
	<a href="#workshop-title">Try the training</a>
</nav>

<article>
	<h2 id="sessions">Brief it, then bring back what broke</h2>
	<p>The designers left the first session with a way to brief an agent. They came to the second with the work it had produced.</p>
	<div class="wide sessions">
		<section aria-labelledby="session-one">
			<img loading="lazy" decoding="async" src="/work/ai-training/chatbot-to-coworker.webp" width="1920" height="1080" alt="Opening slide of session one. Chatbot, a right arrow, then Co-worker in orange." />
			<div class="meta">Session one · 27 slides</div>
			<h3 id="session-one">What goes in a brief?</h3>
			<p>We started with what an agent does between reading a brief and returning a draft. I covered tools, memory and goals, then the boundaries to set before handing over a job.</p>
			<a href="#loop-title">Step through the agent loop ↓</a>
		</section>
		<section aria-labelledby="session-two">
			<img loading="lazy" decoding="async" src="/work/ai-training/show-and-tell.webp" width="1920" height="1080" alt="Opening slide of session two. Show and Tell, with Your agents, live beneath it." />
			<div class="meta">Session two · 24 slides</div>
			<h3 id="session-two">What broke on the first try?</h3>
			<p>The team demonstrated what they’d built and where it went wrong. I used those examples to show how a job folder keeps an agent on the files it needs.</p>
			<a href="#context-demo-title">Try the context demonstration ↓</a>
		</section>
	</div>

	<h3>What one designer built</h3>
	<p>One of the designers built his own video production system. He can now make a video in <strong>10 minutes</strong>. The same job would have taken an estimated three working days by hand.</p>

	<h2 id="build-heading">I used an agent to make the slides</h2>
	<p>I wrote the brief and the rules. An agent produced the layouts and animations, and I reviewed each pass before I taught from it.</p>
	<ol>
		<li><h3>Set the rules</h3><p>I turned David JP Phillips’ presentation principles into a written rulebook. Each slide gets one message, short text, large type and strong contrast.</p></li>
		<li><h3>Brief the agent</h3><p>The brief covered the audience, goal, story and tone, with the rulebook attached.</p></li>
		<li><h3>Build once, reuse</h3><p>A shared generator applies one design change to every slide. A settings file holds the programme’s name, tagline, URL and colours.</p></li>
		<li><h3>Check and revise</h3><p>An automated checker captured each slide and tested it against the rules. I reviewed the screenshots and gave notes. The agent revised and the checks ran again.</p></li>
	</ol>
	<p>I kept the speaker notes off the audience screen so the team could follow the demo without reading my script.</p>

	<h2 id="job-folder">Inside a job folder</h2>
	<p>Each job gets a folder with a short map and separate stages for inbox, research, drafts, review and final files. The agent opens brand context and shared skills when the task needs them. The approach is inspired by Jake Van Clief’s Interpretable Context Methodology.</p>
	<div class="wide kit"><StarterKitInspector /></div>

	<AgentWorkshop />

	<h2>Where this fits at the studio</h2>
	<p>I also teach the team to use the tools I’ve built for catalogue updates and content repurposing.</p>
	<p class="links">
		<a href="/studio">Studio practice</a>
		<a href="/studio#workbench">Review a fictional job in the agent workbench →</a>
	</p>
</article>

<nav class="continue" aria-label="Continue exploring">
	<a href="/work">← All work</a>
	<a href="/work/ascii-image-generator">Next · Cosmic Archive ASCII →</a>
</nav>

<style>
	.overview { font-size: clamp(1.15rem,2vw,1.5rem); line-height: 1.5; max-width: 50ch; }
	.credit { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin: 1.5rem 0; padding-top: 1rem; border-top: 1px solid var(--line); }
	dt { color: var(--accent); font: .78rem var(--mono); }
	dd { margin: .35rem 0 0; font-size: .94rem; line-height: 1.5; }
	.chapters { display: flex; flex-wrap: wrap; column-gap: 1.25rem; border-block: 1px solid var(--line); }
	.chapters a { display: inline-flex; align-items: center; font: .8rem var(--mono); min-height: 44px; }
	.chapters a::before { content: '↓'; margin-right: .4rem; }

	h2 { margin: clamp(4rem,8vw,6.5rem) 0 1rem; max-width: 24ch; }
	.chapters + article > h2:first-child { margin-top: clamp(3rem,6vw,4.5rem); }
	p { max-width: 62ch; }
	article p { color: #c7d3e5; }

	.wide { width: min(1180px,88vw); margin-inline: calc((100% - min(1180px,88vw)) / 2); }
	.sessions { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: clamp(2rem,4vw,4rem); margin-top: clamp(2rem,4vw,3rem); }
	.sessions img { display: block; width: 100%; height: auto; }
	.meta { margin-top: 1.25rem; font: .8rem/1.5 var(--mono); color: var(--accent); }
	.sessions h3 { margin: .6rem 0 .75rem; font-size: clamp(1.5rem,2.6vw,2.1rem); }
	.sessions p { margin: 0 0 .5rem; }
	.sessions a, .links a { display: inline-flex; align-items: center; min-height: 44px; }

	ol { list-style: none; margin: 2rem 0; padding: 0; border-bottom: 1px solid var(--line); counter-reset: step; }
	li { display: grid; grid-template-columns: minmax(0,13rem) minmax(0,1fr); gap: .5rem 1.5rem; padding: 1.35rem 0; border-top: 1px solid var(--line); counter-increment: step; }
	li h3 { display: flex; gap: .85rem; align-items: baseline; margin: 0; font-size: 1.2rem; line-height: 1.4; }
	li h3::before { content: counter(step); font: .8rem var(--mono); letter-spacing: 0; color: var(--accent); }
	li p { margin: 0; }
	.kit { margin-top: 2rem; }
	.links { display: flex; flex-wrap: wrap; gap: 0 1.5rem; margin: .7rem 0; }
	.continue { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1rem; border-top: 1px solid var(--line); padding-top: 1.5rem; margin-top: 4rem; }

	@media (max-width: 840px) { .wide { width: 100%; margin-inline: 0; } }
	@media (max-width: 700px) { .sessions { grid-template-columns: minmax(0,1fr); gap: 3rem; } }
	@media (max-width: 550px) {
		.credit { grid-template-columns: 1fr; gap: .65rem; }
		.credit div { display: grid; grid-template-columns: 6rem 1fr; align-items: baseline; }
		dd { margin: 0; }
		li { grid-template-columns: minmax(0,1fr); }
	}
</style>
