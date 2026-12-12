<script lang="ts">
	import Frontispiece from '#lib/edition/Frontispiece.svelte';
	import AgentWorkshop from '#lib/components/AgentWorkshop.svelte';
	import StarterKitInspector from '#lib/components/StarterKitInspector.svelte';
</script>

<Frontispiece slug="ai-training" />
<p class="intro">Our designers were using AI to answer questions. I wanted to see what happened when they handed it a whole job. I ran two workshops and built a starter kit the team could use on their next brief.</p>
<p>At Cerebro I also teach the team to use the tools I’ve built for catalogue updates and content repurposing.</p>
<p><a href="#workshop-title">Try the interactive training ↓</a> · <a href="/studio">Studio practice</a></p>


<h2>What goes in a brief?</h2>
<p>The first session introduces the agent loop, tools, memory and goals. It gives the team a practical way to brief work and set boundaries.</p>
<p class="deck">Session one · 27 slides · briefing agents</p>

<h2>What broke on the first try?</h2>
<p>The second session covers what the team built, what broke, and how to use job folders to keep agent context focused.</p>
<p><a href="#context-demo-title">Try the context demonstration ↓</a></p>
<p class="deck">Session two · 24 slides · demos and context</p>

<section class="build-story" aria-labelledby="build-heading">
	<h2 id="build-heading">How I built the programme</h2>
	<p>I wrote the brief and the rules for the slides. An agent produced the layouts and animations. I reviewed each pass before I taught the sessions.</p>
	<ol class="build-steps">
		<li><strong>Set the rules</strong><span>I turned David JP Phillips’ presentation principles into a written rulebook: one message per slide, short text, large type and strong contrast.</span></li>
		<li><strong>Brief the agent</strong><span>I gave it the audience, goal, story, tone and rules. It produced the layouts, animation and formatting; I directed the work.</span></li>
		<li><strong>Build once, reuse</strong><span>The agent built a shared generator so a design change could update every slide. A settings file changes the programme’s name, tagline, URL and colours.</span></li>
		<li><strong>Check and revise</strong><span>An automated checker captured and tested the slides against the rules. I reviewed the screenshots, gave notes, and the agent revised before the checks ran again.</span></li>
	</ol>
	<p class="build-result">I kept the speaker notes separate from the audience screen so the team could follow the demo without reading my script.</p>
</section>

<p><a href="/studio#workbench">Review a fictional job in the agent workbench →</a></p>
<h2 id="job-folder">Inside a job folder</h2>
<p>Each job gets a folder with a short map and separate stages for inbox, research, drafts, review and final files. Brand context and shared skills are available when needed. The approach is inspired by Jake Van Clief’s Interpretable Context Methodology.</p>
<StarterKitInspector />
<AgentWorkshop />

<p><a href="/work/ascii-image-generator">Next project · Cosmic Archive ASCII →</a></p>

<style>
	.deck { font: .8rem var(--mono); color: var(--accent); }
	.intro { font-size: clamp(1.15rem,2vw,1.5rem); line-height: 1.5; max-width: 50ch; }
	h2 { margin: 2.4rem 0 .5rem; font-size: clamp(1.6rem, 3vw, 2.3rem); }
	p { max-width: 62ch; line-height: 1.7; }
	.build-story { margin-top: 3rem; }
	.build-story h2 { margin-bottom: .7rem; }
	.build-steps { list-style: none; margin: 1.4rem 0; padding: 0; border-top: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	.build-steps li { display: grid; grid-template-columns: minmax(8rem, 11rem) 1fr; gap: 1rem; padding: 1rem 0; border-bottom: 1px solid color-mix(in srgb, var(--cream) 22%, transparent); }
	.build-steps strong { color: var(--sage); }
	.build-steps span { line-height: 1.6; }
	.build-result { color: var(--muted); }


	@media (max-width: 540px) { .build-steps li { grid-template-columns: 1fr; gap: .4rem; } }
</style>
