<script lang="ts">
	import PackshotMotion from '#lib/components/PackshotMotion.svelte';
	import { paint } from '#lib/edition/accent.ts';
	import { additionalWork } from '#lib/projects.ts';
	import { thumbnailSet } from '#lib/work-images.ts';

	const project = additionalWork.find(({ slug }) => slug === 'neomedic')!;
	const agent = project.agent!;
	let ruled = $state(false);
</script>

<div class="study" style={paint('neomedic')}>
	<header>
		<div class="folio"><a href="/work">← Work</a><span>Live packshot agent</span></div>
		<h1>Neomedic</h1>
		<p class="line">I set up AI agents to update a medical supplier’s product photos. They had to learn that slip and lock are different products.</p>
		<div class="pair">
			<figure><img src="/work/neomedic/luer-slip.webp" width="1100" height="991" alt="Navy and green Healthease box labelled 3ml, Luer Slip, 100 single use syringes" fetchpriority="high" /><figcaption>Luer <strong>Slip</strong></figcaption></figure>
			<figure><img src="/work/neomedic/luer-lock.webp" width="1100" height="991" alt="Navy and green Healthease Plus box labelled 3ml, Luer Lock, 100 single use syringes" fetchpriority="high" /><figcaption>Luer <strong>Lock</strong></figcaption></figure>
		</div>
		<p class="credit">Product photos from neomedic.net.</p>
	</header>

	<p class="lead">Both boxes hold 100 syringes. Both say 3ml, in the same green. On one, the needle pushes on. On the other, it twists and locks.</p>
	<p>I designed the look and feel of the Neomedic site. Keeping its product photos up to date was my job too, and I did it by hand until I handed the work to agents.</p>
	<nav class="chapters" aria-label="In this case study">
		<a href="#mix-up">The mix-up</a>
		<a href="#built">What I built</a>
		<a href="#batch">One batch</a>
		<a href="#unsure">When it was unsure</a>
		<a href="#time">Time saved</a>
	</nav>

	<section aria-labelledby="mix-up">
		<h2 id="mix-up">It read “Luer” and stopped reading</h2>
		<p>The worst mistake was putting a photo on the wrong product. The agent saw “Luer” on the box and took the first Luer listing it found. Sometimes a slip went to a lock, and sometimes a lock went to a slip.</p>
		<div class="demo" class:ruled>
			<div class="switch" role="group" aria-label="Show the match">
				<button type="button" aria-pressed={!ruled} onclick={() => (ruled = false)}>Before my rule</button>
				<button type="button" aria-pressed={ruled} onclick={() => (ruled = true)}>After my rule</button>
			</div>
			<div class="listings">
				<div class="listing">
					<div class="slot"><img class="slip" src="/work/neomedic/luer-slip.webp" width="1100" height="991" alt="" /></div>
					<h3>Luer Slip Syringe</h3>
					<p class:wrong={!ruled}>{ruled ? 'Slip photo' : 'Slip photo and a lock photo'}</p>
				</div>
				<div class="listing">
					<div class="slot"><img class="lock" src="/work/neomedic/luer-lock.webp" width="1100" height="991" alt="" /></div>
					<h3>Luer Lock Syringe</h3>
					<p class:wrong={!ruled}>{ruled ? 'Lock photo' : 'No photo'}</p>
				</div>
			</div>
			<p class="credit">A simple version of the mistake, not a recording of it.</p>
		</div>
		<p>I wrote in a rule. Read the whole label, and treat slip and lock as separate categories.</p>
		<p>I caught some of these mix-ups before upload. The agent caught others when it checked the live pages. That’s why checking the live site was its own step.</p>
	</section>

	<section aria-labelledby="built">
		<h2 id="built">What I built</h2>
		<p>I ran Claude Code and Codex side by side and directed both. I decided how the job should work and wrote the rules. The agents wrote the code.</p>
		<ol>
			<li><h3>Reading the box</h3><p>A text reader picked up the words on the pack. It took some work to get right, and everything after it depended on it.</p></li>
			<li><h3>Swapping the photo</h3><p>A WordPress plugin matched that text to a product, took the old photo off and put the new one on. It ran as a script, so nobody clicked through the admin.</p></li>
			<li><h3>Cropping by the rules</h3><p>PhotoCraft worked from an instruction file. It said what to crop, what to leave alone and how to save.</p></li>
			<li><h3>Checking the live page</h3><p>The agent opened the product pages after the upload and checked what was there.</p></li>
		</ol>
		<h3 class="sub">Why I wrote cropping rules</h3>
		<p>I’d tried running the photos through Magnific and ChatGPT. They cut off parts of the product. I needed the pack left as it was, on a clean background.</p>
	</section>

	<section aria-labelledby="batch">
		<h2 id="batch">One batch, {agent.batch.minutes} minutes</h2>
		<p>This is the batch from {agent.batch.date}. Each card stands for one photo.</p>
		<div class="motion"><PackshotMotion batch={agent.batch} /></div>
		<p>It started with 133 photos and 38 went live. Most of the rest were products that weren’t on the site yet. Others were extra angles or duplicates.</p>
		<div class="figures">
			{#each agent.figures as { value, detail }}
				<p><strong>{value}</strong>{detail}</p>
			{/each}
		</div>
	</section>

	<section aria-labelledby="unsure">
		<h2 id="unsure">When it was unsure, it didn’t guess</h2>
		<p>In that batch it held one photo back because the pack size wasn’t visible. Size was the usual reason a photo got held.</p>
		<ol>
			<li><h3>Photo, no clear home</h3><p>It was cropped anyway and saved in a separate folder.</p></li>
			<li><h3>Product, no photo</h3><p>It went into an Excel file, so our photographer knew what to shoot.</p></li>
		</ol>
	</section>

	<section aria-labelledby="time">
		<h2 id="time">An estimated 12 hours a week</h2>
		<p>That’s what I worked out the job would take me by hand. I didn’t time it. This is what it covered.</p>
		<ol class="steps">
			<li>Match each product to the client’s Excel file.</li>
			<li>Remove the background.</li>
			<li>Place the product in the right frame.</li>
			<li>Mark it off in a second Excel file, so we knew what was on the site and what wasn’t.</li>
			<li>Upload it.</li>
		</ol>
		<figure class="site">
			<img src={project.image} srcset={thumbnailSet(project.image, 2560)} sizes="(max-width: 840px) 90vw, min(88vw, 1180px)" alt="Neomedic website homepage" width="1280" height="800" loading="lazy" />
			<figcaption>The live homepage, captured November 2026. I worked on this site until December 2026. It may have changed since. <a href={project.url}>Visit the site ↗</a></figcaption>
		</figure>
	</section>

	<nav class="continue" aria-label="Continue exploring">
		<a href="/work/ai">← AI work</a>
		<a href="/work/ai-training">Next · AI agents for designers →</a>
	</nav>
</div>

<style>
	.folio { display: flex; justify-content: space-between; align-items: center; gap: .5rem; color: var(--accent); font: var(--text-sm) var(--mono); }
	.folio a { display: inline-flex; min-height: var(--tap); align-items: center; }
	h1 { margin: .75rem 0 0; }
	.line { max-width: 44rem; margin: .65rem 0 clamp(1rem, 2vw, 1.65rem); font-size: var(--text-lead); line-height: 1.5; color: var(--muted); }
	p { margin: .7rem 0; color: var(--prose); }
	figure { margin: 0; }
	img { display: block; width: 100%; height: auto; }
	.pair { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(.75rem, 4vw, 4rem); padding: clamp(1rem, 4.3vw, 4rem); background: var(--plate); color: var(--ink); }
	.pair figure { display: flex; flex-direction: column-reverse; justify-content: flex-end; }
	.pair figcaption { margin-bottom: clamp(.75rem, 2.5vw, 2rem); font: 500 var(--text-title)/1 var(--display); letter-spacing: -.05em; }
	/* Cut-outs, so drop the striped placeholder. [src] outranks the rule in the root layout. */
	.pair img[src], .slot img[src] { background: none; }
	.pair strong { font-weight: 700; }
	.credit, .site figcaption { margin: .75rem 0 0; color: var(--muted); font: var(--text-sm)/1.5 var(--mono); }
	.lead { margin: clamp(2rem, 4vw, 3rem) 0 .8rem; color: var(--cream); font-size: var(--text-intro); line-height: 1.45; letter-spacing: -.025em; }

	.chapters, .continue { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 1rem; margin-top: 2rem; border-top: 1px solid var(--line); font: var(--text-sm) var(--mono); }
	.chapters { border-bottom: 1px solid var(--line); }
	.continue { margin-top: 3rem; padding-top: 1rem; }
	nav a { display: inline-flex; align-items: center; min-height: var(--tap); }
	.chapters a::before { content: '↓'; margin-right: .45rem; }

	section { margin-top: clamp(3.5rem, 7vw, 6rem); }
	h2 { margin: 0 0 1rem; }
	.sub { margin: 2rem 0 0; font-size: var(--text-h4); }
	ol { margin: 1.75rem 0; padding: 0; border-bottom: 1px solid var(--line); list-style: none; }
	li { display: grid; grid-template-columns: 14rem 1fr; gap: .5rem 1.5rem; padding: 1.3rem 0; border-top: 1px solid var(--line); }
	li h3 { margin: 0; color: var(--accent); font-size: var(--text-h4); line-height: 1.5; }
	li p { margin: 0; }
	.steps { counter-reset: step; }
	.steps li { grid-template-columns: 1.5rem 1fr; padding: .85rem 0; color: var(--prose); counter-increment: step; }
	.steps li::before { content: counter(step); color: var(--accent); font: var(--text-sm)/1.9 var(--mono); }

	.demo { --gap: clamp(.75rem, 3vw, 2rem); margin: 2rem 0; }
	.switch { display: grid; grid-template-columns: 1fr 1fr; max-width: 24rem; margin-bottom: 1rem; border: 1px solid var(--line); }
	.switch button { min-height: var(--tap); padding: 0 .75rem; border: 0; background: none; color: var(--muted); font: 600 var(--text-md) var(--body); cursor: pointer; transition: transform var(--fast) var(--ease-out); }
	.switch button:active { transform: scale(.97); }
	.switch button[aria-pressed='true'] { background: var(--plate); color: var(--ink); }
	.switch button:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }
	.listings { display: grid; grid-template-columns: 1fr 1fr; gap: var(--gap); }
	.slot { padding: 9%; background: var(--panel); border: 1px solid var(--line); }
	.listing h3 { margin: .9rem 0 0; font-size: var(--text-h4); }
	.listing p { margin: .25rem 0 0; color: var(--done); font-size: var(--text-md); }
	.listing .wrong { color: var(--alert); }
	.slot img { position: relative; transition: transform 600ms var(--ease-in-out); }
	.slip { transform: translate(-15%, -15%) scale(.66); }
	/* One listing over: the photo's own width, plus the slot padding (9% of 100 against 82) and the gap. */
	.lock { z-index: 1; transform: translate(calc(-107% - var(--gap)), 15%) scale(.66); }
	.ruled .slot img { transform: none; }

	.motion { margin: 1.75rem 0; }
	.figures { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.75rem 2rem; margin-top: 2.25rem; }
	.figures p { margin: 0; line-height: 1.5; }
	.figures strong { display: block; margin-bottom: .4rem; color: var(--cream); font: 600 var(--text-h3)/1.1 var(--display); letter-spacing: -.04em; }
	.site { margin-top: 2.5rem; }
	.site img { border: 1px solid var(--line); }

	@media (max-width: 760px) {
		li { grid-template-columns: 1fr; }
		.figures { grid-template-columns: 1fr 1fr; }
		.chapters { display: grid; grid-template-columns: 1fr 1fr; }
	}
	@media (prefers-reduced-motion: reduce) { .slot img, .switch button { transition: none; } }
</style>
