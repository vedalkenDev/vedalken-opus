<script lang="ts">
	import Frontispiece from '#lib/edition/Frontispiece.svelte';
	import Inspector from '#lib/inspection/Inspector.svelte';
	import AgentWorkshop from '#lib/components/AgentWorkshop.svelte';
	import StarterKitInspector from '#lib/components/StarterKitInspector.svelte';
</script>

<Frontispiece slug="ai-training">
	<div class="opening" data-art="ai-training">
		<div>
			<div class="meta">From the second workshop</div>
			<strong>10 minutes</strong>
			<p>That’s how long one designer now takes to make a video using a system he built. The estimate for the same job was three working days by hand.</p>
		</div>
		<img src="/work/objects/ai-training.webp" width="880" height="880" alt="" />
	</div>
</Frontispiece>

<article>
	<p class="lead">Our designers already knew how to ask AI a question. I wanted to see what would happen if they gave it a job and checked the result themselves.</p>
	<p>I ran two workshops and put together a starter kit. Between sessions I asked everyone to try it on a job they actually needed to get done.</p>
	<nav class="chapters" aria-label="In this case study">
		<a href="#sessions">The workshops</a>
		<a href="#workshop-title">Try the training</a>
		<a href="#job-folder">Starter kit</a>
		<a href="#build-heading">Making the slides</a>
	</nav>

	<section class="chapter" aria-labelledby="sessions">
		<h2 id="sessions">What we did in the room</h2>
		<div class="wide sessions">
			<section aria-labelledby="session-one">
				<img loading="lazy" decoding="async" src="/work/ai-training/chatbot-to-coworker.webp" width="1920" height="1080" alt="Chatbot to Co-worker, the first workshop’s opening slide." />
				<div class="meta">Session 01　/　27 slides</div>
				<h3 id="session-one">Hand over a brief</h3>
				<p>We took a brief apart. Which files does the agent need? What should it give you back? We wrote down how a teammate could tell if the job was done.</p>
				<a href="#loop-title">Step through the agent loop ↓</a>
			</section>
			<section aria-labelledby="session-two">
				<img loading="lazy" decoding="async" src="/work/ai-training/show-and-tell.webp" width="1920" height="1080" alt="Show and Tell, the second workshop’s opening slide." />
				<div class="meta">Session 02　/　24 slides</div>
				<h3 id="session-two">Bring back what broke</h3>
				<p>One designer showed us his video setup. We went through that and the other projects to see which files the agent needed at each step.</p>
				<a href="#context-demo-title">Try the context demonstration ↓</a>
			</section>
		</div>
	</section>

	<div class="chapter wide"><AgentWorkshop /></div>

	<section class="chapter" aria-labelledby="job-folder">
		<h2 id="job-folder">A starter kit for the next brief</h2>
		<p>I made a folder the team can copy for each job. A short file at the top tells the agent where to look for instructions as the work moves along.</p>
		<p>Try the winter campaign. Check the offer worksheet against the brief, then see which files made it through review.</p>
		<div class="wide kit"><StarterKitInspector /></div>
		<small>The folder structure draws on Jake Van Clief’s Interpretable Context Methodology.</small>
	</section>

	<section class="chapter" aria-labelledby="build-heading">
		<h2 id="build-heading">How I made the 51 slides</h2>
		<p>I gave an agent the job of laying out and animating the slides. I wrote the brief and reviewed every pass, just as I’d asked the team to do.</p>
		<ol>
			<li><h3>Set the rules</h3><p>I adapted David JP Phillips’ presentation principles into a short rulebook. Each slide needed one message, large type and enough contrast to read across the room.</p></li>
			<li><h3>Build both decks</h3><p>I described who’d be in the room and what I wanted them to learn. Both decks use the same generator, so I could change type, colours and branding once. Only I could see the speaker notes.</p></li>
			<li><h3>Review each pass</h3><p>A script took a screenshot of every slide and flagged problems with the text and layout. I checked the screenshots, asked for changes and ran the script again.</p></li>
		</ol>
		<p>Open the kit or the first slide of either workshop. Pick a numbered note to see why I laid it out that way.</p>
		<div class="wide inspection"><Inspector slug="ai-training" opening={false} /></div>
	</section>

	<section class="chapter follow" aria-labelledby="studio-next">
		<h2 id="studio-next">Review a studio job</h2>
		<p>Our designers use agents to update catalogues and adapt content for different formats. Try a fictional job below. Would you sign off on the draft?</p>
		<a href="/studio#workbench">Open the agent workbench →</a>
		<a href="/studio">See the studio practice →</a>
	</section>
</article>

<nav class="continue" aria-label="Continue exploring">
	<a href="/work">← All work</a>
	<a href="/work/ascii-image-generator">Next · Cosmic Archive ASCII →</a>
</nav>

<style>
	.opening { display: grid; grid-template-columns: 1.55fr 1fr; align-items: center; background: #b7a9ed; color: #211c39; overflow: hidden; }
	.opening > div { padding: clamp(1.5rem,4.3vw,4rem) 0 clamp(1.5rem,4.3vw,4rem) clamp(1.5rem,4.3vw,4rem); }
	.opening .meta { color: inherit; margin: 0; }
	.opening strong { display: block; font: 600 clamp(3rem,7.8vw,6.75rem)/1.05 var(--display); letter-spacing: -.08em; margin-block: .8rem; }
	.opening p { color: inherit; max-width: 43ch; font-size: clamp(1rem,1.5vw,1.24rem); line-height: 1.5; margin: 0; }
	img { display: block; width: 100%; height: auto; }
	.lead { font-size: clamp(1.25rem,2.1vw,1.65rem); line-height: 1.45; letter-spacing: -.025em; margin: clamp(2rem,4vw,3rem) 0 .8rem; color: var(--cream); }
	p { margin: .7rem 0; color: #c7d3e5; max-width: 66ch; }
	.chapters, .continue { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0 1rem; border-top: 1px solid var(--line); margin-top: 2rem; font: .8rem var(--mono); }
	.chapters { border-bottom: 1px solid var(--line); }
	a { display: inline-flex; align-items: center; min-height: 46px; }
	.chapters a::before { content: '↓'; margin-right: .45rem; }
	.chapter { margin-block-start: clamp(3.5rem,7vw,6rem); }
	h2 { margin: 0 0 1rem; }
	.wide { width: min(1180px,88vw); margin-inline: calc((100% - min(1180px,88vw)) / 2); }
	.sessions { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: clamp(2rem,4vw,4rem); margin-top: 1.8rem; }
	.sessions section { display: flex; flex-direction: column; align-items: flex-start; }
	.sessions a { margin-top: auto; }
	.meta { margin-top: 1.3rem; color: var(--accent); font: .8rem var(--mono); }
	.sessions h3 { margin: .6rem 0 0; font-size: clamp(1.5rem,2.6vw,2.1rem); }
	.kit, .inspection { margin-top: 1.8rem; }
	small { display: block; color: var(--muted); margin-top: .75rem; }
	ol { list-style: none; padding: 0; margin: 1.75rem 0; border-bottom: 1px solid var(--line); }
	li { display: grid; grid-template-columns: 12rem 1fr; gap: .5rem 1.5rem; padding: 1.3rem 0; border-top: 1px solid var(--line); }
	li h3 { color: var(--accent); font-size: 1.15rem; margin: 0; line-height: 1.5; }
	li p { margin: 0; }
	.follow a { margin-right: 1.5rem; }
	.continue { padding-top: 1rem; margin-top: 3rem; }
	@media(max-width: 840px) {
		.wide { width: 100%; margin-inline: 0; }
		.chapters { display: grid; grid-template-columns: 1fr 1fr; }
	}
	@media(max-width: 700px) {
		.sessions, li { grid-template-columns: 1fr; }
		.opening { grid-template-columns: 1fr; }
		.opening > div { padding: 1.5rem 1.25rem 0; }
		.opening strong { font-size: clamp(2.6rem,13vw,4rem); }
		.opening img { width: min(57%, 14rem); justify-self: center; }
		.chapters { font-size: .74rem; column-gap: .4rem; }
	}
</style>
