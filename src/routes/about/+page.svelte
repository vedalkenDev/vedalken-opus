<script lang="ts">
	const experiments = [
		{ href: '/', title: 'Helmet arcade', note: 'Tap the homepage helmet four times in quick succession.' },
		{ href: '/studio#workbench', title: 'Agent workbench', note: 'Choose the files, check the draft and send it back.' },
		{ href: '/work/plancheck#sample', title: 'Sample plan review', note: 'Work through five findings on a fictional house.' },
		{ href: '/work/ai-training#context-demo-title', title: 'Folder exercise', note: 'See what an agent reads when you narrow its folder.' },
		{ href: '/work/ascii-image-generator#examples', title: 'Photo to glyphs', note: 'Drag between a photograph and its ASCII version.' },
		{ href: '/shelf', title: 'ASCII book covers', note: 'Select a cover on my shelf to redraw it in characters.' }
	];
</script>

<p class="eyebrow">Durban, South Africa</p>
<h1>About me</h1>
<div class="introduction">
	<p>I’m Luqmaan. I live in Durban. I led <a href="/studio">web design and development</a> at Cerebro Creative. If we’re working on a site together, I’m the one who sits down with you to figure out what you need. I’ll build it too.</p>
	<p>I’m building <a href="/work/plancheck">PlanCheck</a>. It helps South African architects spot missing details before they send a drawing to council.</p>
	<p>Designers at Cerebro used to spend hours finding product photos and adjusting documents. I built <a href="/ai">templates</a> that cut that work to 15 minutes a day per designer.</p>
	<p>I'm open to remote roles across EMEA in web design and development or <a href="/work/for-recruiters#forward-deployed-engineering">forward deployed engineering</a>.</p>
	<p><a href="/luqmaan-sayed-cv.pdf">Web Designer &amp; Developer CV ↗</a> · <a href="/luqmaan-sayed-cv-fde.pdf">Forward Deployed Engineer CV ↗</a></p>
</div>

<section aria-labelledby="design-heading">
	<div class="section-heading"><h2 id="design-heading">How I design</h2></div>
	<p class="belief">I’ve caught myself following a rule that wasn’t in the brief. Toolmac’s homepage is a good example.</p>
	<dl class="principles">
		<div>
			<dt>The first layout</dt>
			<dd>I’d lined up all the banners on Toolmac’s homepage. That was my preference. When I went back to the brand guidelines, an uneven layout felt closer to Toolmac. <a href="/work/toolmac#decisions">What would you pick? →</a></dd>
		</div>
		<div>
			<dt>Put the client’s photos in</dt>
			<dd>I tried two banners for MIP Brands. With the client’s photos in place, you could barely see the button on either one. I gave the banner the full width of the page. <a href="/studio#review">See the banner →</a></dd>
		</div>
		<div>
			<dt>Can the client change it?</dt>
			<dd>MIP’s category tiles had their own plugin. Divi could do the same job, so I had the plugin removed. Now the client can edit the tiles with the rest of the page. <a href="/work/more/mip-brands#decisions">Read the build notes →</a></dd>
		</div>
	</dl>
</section>

<section aria-labelledby="progress-heading">
	<div class="section-heading"><h2 id="progress-heading">What changed along the way</h2></div>
	<ol class="progress">
		<li><span class="time">2021 to 2023</span><p>As a junior developer, I built the system testers used to send feedback on shipping software.</p></li>
		<li><span class="time">2024</span><p>I managed a team of four and wrote the procedures new interns worked from.</p></li>
		<li><span class="time">2025</span><p>I took Toolmac through design and launch. Next time I’d plan for the full catalogue and set up tracking before the store opens.</p></li>
		<li><span class="time">2026</span><p>I caught myself adding features to PlanCheck before I knew if an architect would use them. Now I ask the people testing it first.</p></li>
	</ol>
</section>

<section aria-labelledby="experience-heading">
	<div class="section-heading">
		<h2 id="experience-heading">Experience</h2>

	</div>
	<div class="timeline">
		<details open>
			<summary>
				<span class="time">January 2025 to December 2026</span>
				<span class="role"><strong>Cerebro Creative</strong><span>Lead web designer &amp; developer · Head of AI systems</span></span>
				<span class="toggle" aria-hidden="true"></span>
			</summary>
			<div class="details-body">
				<p>I designed and built <a href="/work/toolmac">Toolmac’s entire WooCommerce store</a> from the ground up. I worked with the client in Figma on how shoppers would find more than 500 products, then launched the store in July 2025.</p>
				<ul>
					<li>Built three AI agents for the studio, including one that helped keep supermarket product catalogues current.</li>
					<li>Built a tool that let two FMCG designers reuse the same material in different formats.</li>
					<li>Configured caching that cut Toolmac’s reported homepage load time from 12 seconds to 0.5 seconds.</li>
					<li>Designed and built <a href="/work/more/bargain-xpress">Bargain Xpress</a> and <a href="/work/more/bargain-wholesalers">Bargain Wholesalers</a> with the senior director.</li>
					<li>Worked on every BagnoDesign page except the landing page and improved site speed and mobile usability.</li>
				</ul>
				<a class="detail-link" href="/#work">Explore my work <span aria-hidden="true">→</span></a>
			</div>
		</details>
		<details>
			<summary>
				<span class="time">Jun to Nov 2024</span>
				<span class="role"><strong>Clean Heat Academy</strong><span>Manager</span></span>
				<span class="toggle" aria-hidden="true"></span>
			</summary>
			<div class="details-body">
				<p>I led a four-person team that made presentations for training providers.</p>
			</div>
		</details>
		<details>
			<summary>
				<span class="time">2021 to 2023</span>
				<span class="role"><strong>Isibani Digital</strong><span>Junior developer</span></span>
				<span class="toggle" aria-hidden="true"></span>
			</summary>
			<div class="details-body">
				<p>I built a tester feedback system, mobile features and a documentation platform for the company’s shipping software.</p>
			</div>
		</details>
	</div>
</section>

<section aria-labelledby="education-heading">
	<div class="section-heading"><h2 id="education-heading">Education</h2></div>
	<p>Bachelor of Computer Application Development and Systems Management<br /><span class="muted">Varsity College, Durban</span></p>
</section>

<details class="experiments" id="experiments">
	<summary>
		<span class="role"><strong>Hidden experiments</strong><span>A few things to try while you’re here</span></span>
		<span class="toggle" aria-hidden="true"></span>
	</summary>
	<ul>
		{#each experiments as { href, title, note }}
			<li><a {href}>{title}</a><span>{note}</span></li>
		{/each}
	</ul>
</details>

<section class="contact" aria-labelledby="contact-heading">
	<div class="section-heading"><h2 id="contact-heading">Contact</h2></div>
	<div class="links">
		<a href="mailto:hello@vedalken.dev">hello@vedalken.dev</a>
		<a href="https://www.linkedin.com/in/ml-sayed">LinkedIn</a>
		<a href="https://github.com/vedalkenDev">GitHub</a>
	</div>
</section>

<style>
	h1 { margin: 0 0 1.5rem; }
	.introduction { max-width: 63ch; }
	p { margin: 0; line-height: 1.7; }
	.introduction p + p { margin-top: 1rem; }
	.introduction p:last-child, .muted { color: var(--muted); }
	a { color: inherit; text-underline-offset: 0.22em; }
	a:focus-visible, summary:focus-visible { outline: 2px solid var(--cream); outline-offset: 4px; }
	section { margin-top: 3.5rem; }
	.section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; padding-bottom: 0.65rem; border-bottom: 1px solid color-mix(in srgb, var(--cream) 28%, transparent); margin-bottom: 1rem; }
	.section-heading h2 { margin: 0; font-size: var(--text-h2); }
	.timeline details { border-bottom: 1px solid color-mix(in srgb, var(--cream) 18%, transparent); }
	summary { display: grid; grid-template-columns: 9.3rem minmax(0, 1fr) 1rem; align-items: start; gap: 0.8rem; padding: 1.15rem 0; list-style: none; cursor: pointer; }
	summary::-webkit-details-marker { display: none; }
	.time { color: var(--muted); font-size: var(--text-xs); letter-spacing: 0.03em; padding-top: 0.2rem; }
	.role { display: grid; gap: 0.15rem; }
	.role strong { font-size: var(--text-md); }
	.role > span { font-size: var(--text-xs); color: var(--muted); }
	.toggle { width: 0.75rem; height: 0.75rem; position: relative; margin-top: 0.35rem; }
	.toggle::before, .toggle::after { content: ''; position: absolute; background: var(--amber); }
	.toggle::before { width: 100%; height: 1px; top: 50%; left: 0; }
	.toggle::after { width: 1px; height: 100%; top: 0; left: 50%; transition: transform 180ms ease; }
	details[open] .toggle::after { transform: rotate(90deg); }
	.details-body { padding: 0 1.8rem 1.4rem 10.1rem; font-size: var(--text-sm); color: var(--cream); }
	.details-body ul { padding-left: 1.1rem; margin: 0.9rem 0; }
	.details-body li + li { margin-top: 0.65rem; }
	.detail-link { display: inline-block; margin-top: 0.35rem; color: var(--ice); }

	.belief { max-width: 40ch; font: 450 var(--text-intro)/1.5 var(--display); letter-spacing: -.02em; }
	.principles { margin: 1.5rem 0 0; }
	.principles > div, .progress li { display: grid; grid-template-columns: 12rem minmax(0, 1fr); gap: .35rem 1.5rem; padding-block: 1rem; border-top: 1px solid var(--line); }
	.principles dt { font: 600 var(--text-base)/1.4 var(--display); letter-spacing: -.02em; }
	.principles dd { margin: 0; line-height: 1.7; color: var(--muted); }
	.principles a, .experiments a { display: inline-flex; align-items: center; min-height: 44px; }
	.principles a { display: flex; width: fit-content; }
	.progress, .experiments ul { list-style: none; margin: 0; padding: 0; }
	.progress li { grid-template-columns: 9.3rem minmax(0, 1fr); gap: .25rem .8rem; }
	.progress li:first-child { border-top: 0; padding-top: 0; }
	.experiments { margin-top: 3.5rem; border-block: 1px solid var(--line); scroll-margin-top: 1.5rem; }
	.experiments summary { grid-template-columns: minmax(0, 1fr) 1rem; }
	.experiments .toggle { grid-area: 1 / 2; }
	.experiments ul { padding-bottom: 1rem; }
	.experiments li { display: grid; grid-template-columns: 12rem minmax(0, 1fr); align-items: center; gap: 0 1.5rem; border-top: 1px solid var(--line); }
	.experiments li span { color: var(--muted); font-size: var(--text-md); }

	.links { display: flex; flex-wrap: wrap; gap: 1.4rem; margin-top: 1rem; }
	@media (hover: hover) {
		summary:hover .role strong { color: var(--ice); }
	}
	@media (max-width: 520px) {
		summary { grid-template-columns: minmax(0, 1fr) 1rem; gap: 0.25rem 0.75rem; }
		.time { grid-column: 1; }
		.role { grid-column: 1; }
		.toggle { grid-column: 2; grid-row: 1 / 3; align-self: center; }
		.details-body { padding: 0 1rem 1.3rem 0; }
		.principles > div, .progress li, .experiments li { grid-template-columns: minmax(0, 1fr); }
		.experiments li { padding-bottom: .75rem; }

	}
	@media (prefers-reduced-motion: reduce) { .toggle::after { transition: none; } }
</style>
