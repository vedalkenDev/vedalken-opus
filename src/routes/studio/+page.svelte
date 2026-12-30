<script lang="ts">
	import Workbench from '#lib/workbench/Workbench.svelte';
	let concept = $state(false);
</script>

<div class="archive-page">
	<p class="eyebrow">Durban, South Africa</p>
	<h1>Studio practice</h1>
	<p class="lead">I led web design and development at Cerebro Creative. Here’s a review I did for a client and an exercise you can try yourself.</p>
	<a class="jump" href="#workbench">Try the agent workbench ↓</a>

	<section aria-labelledby="review">
		<div class="notes">
			<p class="eyebrow">01 / Art direction</p>
			<h2 id="review">Where did the button go?</h2>
			<p>MIP Brands gave us the Figma design. With their photos and copy in place, I could barely read the message or find the button on two versions of the banner. I went with a full-width version.</p>
			<p>Claude Code wrote the production code. I checked the crops and spacing on mobile and took the site live.</p>
			<a href="/work/more/mip-brands#decisions">Read my review notes →</a>
		</div>
		<figure>
			<div class="options" role="group" aria-label="MIP Brands homepage">
				<button aria-pressed={concept} onclick={() => concept = true}>Supplied Figma</button>
				<button aria-pressed={!concept} onclick={() => concept = false}>Live site</button>
			</div>
			<div class="proof" class:concept>
				<img src="/work/mip/live-desktop.webp" srcset="/thumbs/live-desktop-768.webp 768w, /work/mip/live-desktop.webp 2560w" sizes="(max-width: 850px) 90vw, min(53vw, 700px)" alt="MIP homepage with a product photograph beside the catalogue and enquiry buttons" aria-hidden={concept} width="1280" height="800" />
				<img src="/work/mip/figma-hero.webp" srcset="/thumbs/figma-hero-768.webp 768w, /work/mip/figma-hero.webp 1440w" sizes="(max-width: 850px) 90vw, min(53vw, 700px)" alt="Client’s original homepage concept with packaged goods and placeholder copy" aria-hidden={!concept} width="1440" height="900" />
			</div>
			<figcaption aria-live="polite">{concept ? 'Client concept with placeholder copy and product imagery.' : 'MIP Brands at launch. The catalogue and enquiry links sit on a solid background.'}</figcaption>
		</figure>
	</section>

	<section aria-labelledby="teaching">
		<div class="notes">
			<p class="eyebrow">02 / Teaching designers</p>
			<h2 id="teaching">What broke when you tried it?</h2>
			<p>We wrote briefs for AI agents in the first workshop. For the second, I asked everyone to bring back a job they’d tried. Once we could see the mistakes, it was easier to work out which files the agent needed.</p>
			<p>I kept each slide to one idea and left the speaker notes on my screen. That gave the team room to follow the demo.</p>
			<a href="/work/ai-training#context-demo-title">Try the folder exercise →</a>
		</div>
		<figure>
			<img loading="lazy" src="/work/ai-training/show-and-tell.webp" width="1920" height="1080" alt="Show and Tell, your agents live" />
			<figcaption>Opening slide from the second workshop. I briefed and reviewed the deck. An agent produced the layouts and animation.</figcaption>
		</figure>
	</section>

	<section aria-labelledby="handover">
		<div class="notes">
			<p class="eyebrow">03 / Studio tools</p>
			<h2 id="handover">Who takes over tomorrow?</h2>
			<p>The first version of MIP used a custom plugin for the category tiles. Could the client edit those tiles in Divi anyway? Yes. We took the plugin out.</p>
			<p>I maintained the tools I built at Cerebro Creative. The designers needed to be able to use them on the next job without waiting for me.</p>
		</div>
		<dl>
			<dt>Supermarket catalogues</dt>
			<dd>I maintained three agents. One helped designers update supermarket product listings.</dd>
			<dt>Content adaptation</dt>
			<dd>Two designers used a tool I built to adapt the same material for different formats. I taught the team how to use the tools.</dd>
			<dt>Job folders</dt>
			<dd>I set up the job folder so anyone on the team can tell a draft from an approved file and find the notes that go with it. <a href="/work/ai-training#job-folder">Open the kit →</a></dd>
		</dl>
	</section>
	<Workbench />
	<nav aria-label="Continue exploring"><a href="/about">My experience</a><a href="/work">All work →</a></nav>
</div>

<style>
	.jump { display: inline-flex; align-items: center; min-height: 44px; }
	.lead { font: 450 clamp(1.2rem,2.25vw,1.85rem)/1.42 var(--display); max-width: 46ch; letter-spacing: -.025em; text-wrap: pretty; }
	section { border-top: 1px solid var(--line); margin-top: clamp(2rem,4vw,4rem); padding-top: clamp(1rem,2.6vw,2.75rem); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0,1.7fr); gap: 7%; align-items: center; }
	h2 { font-size: clamp(2rem,3.15vw,3rem); line-height: 1.04; margin: .8rem 0 1.25rem; }
	.notes p, dd { text-wrap: pretty; }
	.notes p:not(.eyebrow), dd, figcaption { color: var(--muted); }
	.eyebrow, figure, dl { margin: 0; }
	.options { display: flex; gap: 1.3rem; }
	button { min-height: 44px; padding: 0; background: none; border: none; color: var(--muted); font: var(--text-sm) var(--mono); }
	button[aria-pressed=true] { color: var(--cream); text-decoration: underline; text-underline-offset: .4rem; }
	button:hover, a { color: var(--ice); }
	.proof { display: grid; }
	img { width: 100%; height: auto; display: block; grid-area: 1 / 1; }
	.proof img:last-child { clip-path: inset(0 100% 0 0); }
	.concept img:last-child { clip-path: inset(0); }
	@media(prefers-reduced-motion:no-preference) { .proof img:last-child { transition: clip-path .34s ease-out; } }
	figcaption { font: var(--text-sm)/1.6 var(--mono); margin-top: .85rem; min-height: 3.2em; }
	dt { font: 550 1.4rem var(--display); letter-spacing: -.03em; }
	dd { margin: .45rem 0 1.4rem; max-width: 56ch; }
	nav { display: flex; justify-content: space-between; margin-top: 3rem; border-top: 1px solid var(--line); padding-top: 1.5rem; }
	@media(max-width: 850px) {
		section { grid-template-columns: 1fr; gap: 1.2rem; }
		section:first-of-type figure { grid-row: 1; }
		.notes { max-width: 62ch; }
		figcaption { min-height: 4.8em; }
	}
</style>
