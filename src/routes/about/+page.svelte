<p class="eyebrow">Durban, South Africa</p>
<h1>About me</h1>
<div class="introduction">
	<p>I’m Luqmaan Sayed. I <a href="/studio">lead web design and development</a> at Cerebro Creative in Durban. I sit down with clients, work out what their site needs to do, then design and build it.</p>
	<p>I’m learning product design by building <a href="/work/plancheck">PlanCheck</a> with feedback from architects. My first version started with CAD files. Once I understood that everyone submits a PDF, I changed the starting point. That’s the part of product design I want to do more of.</p>
	<p>I also build internal tools and <a href="/work/ai-training">teach designers how to use AI agents</a>. In our second session, the team brought back their own work and we looked at what broke.</p>
	<p>I’m open to remote roles across EMEA. <a href="/luqmaan-sayed-cv.pdf">View my CV ↗</a></p>
</div>

<section aria-labelledby="experience-heading">
	<div class="section-heading">
		<h2 id="experience-heading">Experience</h2>

	</div>
	<div class="timeline">
		<details open>
			<summary>
				<span class="time">2025 — PRESENT</span>
				<span class="role"><strong>Cerebro Creative</strong><span>Lead web designer &amp; developer · Head of AI systems</span></span>
				<span class="toggle" aria-hidden="true"></span>
			</summary>
			<div class="details-body">
				<p>I design and build websites, and lead AI systems for the studio.</p>
				<ul>
					<li>Built three AI agents for the studio, including an agent that helps keep supermarket product catalogues current.</li>
					<li>Built a content repurposing system for two FMCG designers.</li>
					<li>Researched, designed and built <a href="/work/toolmac">Toolmac</a> from end to end, reducing reported homepage load time from 12 seconds to 0.5 seconds through caching.</li>
					<li>Designed and built <a href="/work/more/bargain-xpress">Bargain Xpress</a> and <a href="/work/more/bargain-wholesalers">Bargain Wholesalers</a> with the senior director.</li>
				</ul>
				<a class="detail-link" href="/#work">Explore my work <span aria-hidden="true">→</span></a>
			</div>
		</details>
		<details>
			<summary>
				<span class="time">JUN — NOV 2024</span>
				<span class="role"><strong>Clean Heat Academy</strong><span>Manager</span></span>
				<span class="toggle" aria-hidden="true"></span>
			</summary>
			<div class="details-body">
				<p>I led a team of four producing client and prospect presentations in the SETA sector, and wrote onboarding materials and working procedures for new interns.</p>
			</div>
		</details>
		<details>
			<summary>
				<span class="time">2021 — 2023</span>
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
	.section-heading h2 { margin: 0; font-size: 1.7rem; }
	.timeline details { border-bottom: 1px solid color-mix(in srgb, var(--cream) 18%, transparent); }
	summary { display: grid; grid-template-columns: 9.3rem minmax(0, 1fr) 1rem; align-items: start; gap: 0.8rem; padding: 1.15rem 0; list-style: none; cursor: pointer; }
	summary::-webkit-details-marker { display: none; }
	.time { color: var(--muted); font-size: 0.7rem; letter-spacing: 0.03em; padding-top: 0.2rem; }
	.role { display: grid; gap: 0.15rem; }
	.role strong { font-size: 0.95rem; }
	.role > span { font-size: 0.78rem; color: var(--muted); }
	.toggle { width: 0.75rem; height: 0.75rem; position: relative; margin-top: 0.35rem; }
	.toggle::before, .toggle::after { content: ''; position: absolute; background: var(--amber); }
	.toggle::before { width: 100%; height: 1px; top: 50%; left: 0; }
	.toggle::after { width: 1px; height: 100%; top: 0; left: 50%; transition: transform 180ms ease; }
	details[open] .toggle::after { transform: rotate(90deg); }
	.details-body { padding: 0 1.8rem 1.4rem 10.1rem; font-size: 0.85rem; color: var(--cream); }
	.details-body ul { padding-left: 1.1rem; margin: 0.9rem 0; }
	.details-body li + li { margin-top: 0.65rem; }
	.detail-link { display: inline-block; margin-top: 0.35rem; color: var(--ice); }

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

	}
	@media (prefers-reduced-motion: reduce) { .toggle::after { transition: none; } }
</style>
