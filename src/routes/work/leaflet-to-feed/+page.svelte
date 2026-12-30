<script lang="ts">
	import { paint } from '#lib/edition/accent.ts';
	import Frontispiece from '#lib/edition/Frontispiece.svelte';

	const art = '/work/leaflet-to-feed/';
	const posts = [
		{ name: 'jeyes', label: 'Jeyes Homeguard', width: 342, height: 350, alt: 'Purple and yellow Jeyes Homeguard post, R19.95', note: 'The yellow price area repeats the lightning bolt on the label. Drawn petals show the lavender scent.' },
		{ name: 'yum-yum', label: 'Yum Yum', width: 344, height: 378, alt: 'Yellow and navy Yum Yum peanut butter post, R36.95', note: 'The sunglasses come from the peanut on the label. The post sells one 400 g jar, so the six-jar prices stay out.' },
		{ name: 'gentle-magic', label: 'Gentle Magic', width: 346, height: 334, alt: 'Dark green Gentle Magic post, R10.50 each or R57.95 for six', note: 'There are two prices here. Each has its quantity directly above it, so nobody reads R57.95 as the price of one bottle.' },
		{ name: 'lotions', label: 'Dawn and Gentle Magic', width: 344, height: 343, alt: 'Dawn and Gentle Magic lotions on a shop counter, R25.95 and R10.50', note: 'Two lotions share one scene. “Sold separately” stops it reading as a combo deal.' }
	];
</script>

<Frontispiece slug="leaflet-to-feed">
	<div class="opening" style={paint('leaflet-to-feed')}>
		<figure class="listing">
			<img src="{art}koo-leaflet.webp" width="346" height="338" alt="Leaflet listing for KOO Baked Beans at 14.95" />
			<figcaption>In the leaflet</figcaption>
		</figure>
		<figure>
			<img src="{art}koo-post.webp" width="640" height="800" alt="Yellow social post with a large KOO tin, beans in a bean-shaped window and the price R14.95" />
			<figcaption>As a post</figcaption>
		</figure>
	</div>
</Frontispiece>

<article>
	<p class="lead">A grocery leaflet already has the product, the price and the pack photo. I set up an AI agent to turn those offers into social posts a designer can open and edit.</p>
	<p>I made these from a real leaflet and left the retailer’s name out. They’re design studies, and the offers have ended.</p>
	<nav class="chapters" aria-label="In this case study">
		<a href="#time">Time saved</a>
		<a href="#posts">The posts</a>
		<a href="#sizes">Three sizes</a>
		<a href="#process">How it works</a>
	</nav>

	<section class="chapter" aria-labelledby="time">
		<h2 id="time">What the designer no longer has to do</h2>
		<p>A lot of the work on a leaflet post happens before any designing starts. The agent does that part, so the designer opens a finished draft and spends their time improving it.</p>
		<ol>
			<li><h3>Finding the photo</h3><p>The agent takes the pack from the leaflet. If that photo is too soft, it looks for a sharper one and records where it came from.</p></li>
			<li><h3>Typing up the offer</h3><p>Price, pack size and conditions go from the leaflet into the layout. The designer checks them instead of copying them out.</p></li>
			<li><h3>Making each size</h3><p>The agent lays the offer out again for each size. The designer adjusts a draft instead of starting another file.</p></li>
			<li><h3>Catching mistakes</h3><p>Every price is compared with the leaflet, and every post is viewed at phone size before the designer sees it.</p></li>
		</ol>
		<div class="times">
			<div>
				<div class="meta">This workflow</div>
				<strong>About 10 minutes</strong>
				<p>That’s how long the agent took for each of the last five rounds. A round left four to seven editable layouts. Some reworked an earlier design.</p>
			</div>
			<div>
				<div class="meta">My templates at Cerebro</div>
				<strong>4+ hours to 15 minutes</strong>
				<p>Designers there spent at least four hours a day finding product photos and adjusting documents. <a href="/ai">Templates I built</a> cut that to 15 minutes each.</p>
			</div>
		</div>
		<p>The leaflet workflow takes on the same kind of work as those templates. I haven’t timed a designer making these posts by hand, so I don’t have a measured saving for it yet.</p>
	</section>

	<section class="chapter" aria-labelledby="posts">
		<h2 id="posts">Each product gets its own look</h2>
		<p>The colours and shapes start with the pack. The prices and sizes come from the leaflet.</p>
		<div class="posts">
			{#each posts as post}
				<section aria-label={post.label}>
					<img loading="lazy" decoding="async" src="{art}{post.name}-post.webp" width="864" height="1080" alt={post.alt} />
					<div class="source">
						<img loading="lazy" decoding="async" src="{art}{post.name}-leaflet.webp" width={post.width} height={post.height} alt="{post.label} in the leaflet" />
						<p>{post.note}</p>
					</div>
				</section>
			{/each}
		</div>
	</section>

	<section class="chapter" aria-labelledby="sizes">
		<h2 id="sizes">One offer in three sizes</h2>
		<p>A straight crop would lose the price or shrink the tin, so each size has its own layout.</p>
		<div class="sizes">
			<figure><img loading="lazy" decoding="async" src="{art}koo-post.webp" width="640" height="800" alt="KOO portrait post" /><figcaption>Feed post<br />1080 × 1350 px</figcaption></figure>
			<figure><img loading="lazy" decoding="async" src="{art}koo-square.webp" width="864" height="864" alt="KOO square post with the price beside the tin" /><figcaption>Square<br />1080 × 1080 px</figcaption></figure>
			<figure><img loading="lazy" decoding="async" src="{art}koo-strip.webp" width="360" height="720" alt="Tall KOO print strip with the tin above the price" /><figcaption>Print strip proof<br />75 × 150 mm</figcaption></figure>
		</div>
	</section>

	<section class="chapter" aria-labelledby="pancake">
		<h2 id="pancake">The pancake had to go</h2>
		<p>The first version put a smiling pancake next to the jar. It pulled attention away from the pack and needed a line saying the food wasn’t included. The revision takes it out and makes the product name larger. The reason is saved with the file so the agent can avoid it next time.</p>
		<div class="fix">
			<figure><img loading="lazy" decoding="async" src="{art}yum-yum-before.webp" width="640" height="800" alt="Earlier Yum Yum post with a smiling pancake in a circle" /><figcaption>Before</figcaption></figure>
			<figure><img loading="lazy" decoding="async" src="{art}yum-yum-post.webp" width="864" height="1080" alt="Revised Yum Yum post without the pancake" /><figcaption>After</figcaption></figure>
		</div>
	</section>

	<section class="chapter" aria-labelledby="process">
		<h2 id="process">How a post gets made</h2>
		<ol>
			<li><h3>Read the leaflet</h3><p>Pull out the pack photo, price, size, dates and conditions.</p></li>
			<li><h3>Study real adverts</h3><p>Look at how brands and shops sell similar products, then sketch around this pack and this offer.</p></li>
			<li><h3>Build and shrink</h3><p>Lay it out with editable type and shapes. View it at 320 pixels wide to see what gets lost on a phone.</p></li>
			<li><h3>Correct and keep</h3><p>Fix what fails and save the file with a note on what changed. The library now has 776 editable files from 32 rounds, including drafts and variations.</p></li>
		</ol>
		<h3>What a person still decides</h3>
		<p>Someone has to say whether the design is good enough to publish and whether the pack, price and stock are right for the shop. They also clear the photos and logos for use and do the final print check.</p>
	</section>
	<small>Product names, packaging and logos belong to their owners. Bean relish photo from KOO. Pancake photo from RCL Foods. Layouts made in VectorCraft.</small>
</article>

<nav class="continue" aria-label="Continue exploring">
	<a href="/work/ai">← AI work</a>
	<a href="/work/more/neomedic">Next · Neomedic →</a>
</nav>

<style>
	.opening { display: grid; grid-template-columns: 1fr 1.25fr; align-items: center; justify-items: center; gap: clamp(1rem,4vw,4rem); padding: clamp(1.25rem,4.3vw,4rem); background: var(--plate); }
	.opening figure { width: 100%; max-width: 30rem; }
	.opening .listing { max-width: 21.6rem; }
	.opening figcaption { color: var(--ink); }
	figure { margin: 0; }
	figcaption { color: var(--muted); font: var(--text-sm)/1.5 var(--mono); margin-top: .75rem; }
	img { display: block; width: 100%; height: auto; }
	.lead { font-size: var(--text-intro); line-height: 1.45; letter-spacing: -.025em; margin: clamp(2rem,4vw,3rem) 0 .8rem; color: var(--cream); }
	p { margin: .7rem 0; color: var(--prose); }
	.chapters, .continue { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0 1rem; border-top: 1px solid var(--line); margin-top: 2rem; font: var(--text-sm) var(--mono); }
	.chapters { border-bottom: 1px solid var(--line); }
	nav a { display: inline-flex; align-items: center; min-height: 46px; }
	.chapters a::before { content: '↓'; margin-right: .45rem; }
	.chapter { margin-block-start: clamp(3.5rem,7vw,6rem); }
	h2 { margin: 0 0 1rem; }
	ol { list-style: none; padding: 0; margin: 1.75rem 0; border-bottom: 1px solid var(--line); }
	li { display: grid; grid-template-columns: 12rem 1fr; gap: .5rem 1.5rem; padding: 1.3rem 0; border-top: 1px solid var(--line); }
	li h3 { color: var(--accent); font-size: var(--text-h4); margin: 0; line-height: 1.5; }
	li p { margin: 0; }
	.times { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem clamp(2rem,4vw,4rem); margin-block: 2.5rem 1.5rem; }
	.times strong { display: block; margin-top: .6rem; font: 600 var(--text-h2)/1.08 var(--display); letter-spacing: -.055em; color: var(--cream); text-wrap: balance; }
	.meta { color: var(--accent); font: var(--text-sm) var(--mono); }
	.posts { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: clamp(2.5rem,5vw,4.5rem) clamp(1.5rem,4vw,4rem); margin-top: 1.8rem; }
	.source { display: grid; grid-template-columns: 30% 1fr; gap: 1.1rem; align-items: start; margin-top: 1.1rem; }
	.source p { margin: 0; }
	.sizes { display: grid; grid-template-columns: 4fr 5fr 2.5fr; gap: clamp(1rem,3vw,2.5rem); align-items: end; margin-top: 1.8rem; }
	.fix { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(1rem,4vw,4rem); margin-top: 1.8rem; }
	small { display: block; color: var(--muted); margin-top: 3rem; }
	.continue { padding-top: 1rem; margin-top: 3rem; }
	@media(max-width: 840px) {
		.chapters { display: grid; grid-template-columns: 1fr 1fr; }
	}
	@media(max-width: 700px) {
		li, .times, .posts { grid-template-columns: 1fr; }
		.chapters { font-size: var(--text-xs); column-gap: .4rem; }
		.sizes { grid-template-columns: 2fr 1fr; }
		.sizes figure:first-child { grid-column: 1 / -1; }
	}
</style>
