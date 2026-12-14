<script lang="ts">
	type Case = { title: string; meta: string; summary: string; href: string; link: string };
	type Props = {
		role: string;
		lead: string;
		pdf: string;
		cases: Case[];
		skills: { label: string; items: string }[];
		other: { label: string; href: string };
	};

	let { role, lead, pdf, cases, skills, other }: Props = $props();
</script>

<p class="eyebrow">Luqmaan Sayed · CV</p>
<h1>{role}</h1>
<p class="lead">{lead}</p>
<p class="location">Durban, South Africa · UTC+2 · Open to remote roles across EMEA</p>
<div class="actions">
	<a class="primary" href={pdf} download>Download CV (PDF) ↓</a>
	<a href="mailto:hello@vedalken.dev">Email me</a>
	<a href="https://www.linkedin.com/in/ml-sayed">LinkedIn</a>
	<a href="https://github.com/vedalkenDev">GitHub</a>
</div>

<section aria-labelledby="work">
	<h2 id="work">Selected work</h2>
	{#each cases as item (item.title)}
		<article>
			<div><h3>{item.title}</h3><p class="meta">{item.meta}</p></div>
			<div><p>{item.summary}</p><a href={item.href}>{item.link} →</a></div>
		</article>
	{/each}
</section>

<section aria-labelledby="background">
	<h2 id="background">Experience and skills</h2>
	<dl>
		<div><dt>Cerebro Creative</dt><dd>Lead Web Designer &amp; Developer and Head of AI Systems, January 2025 to December 2026</dd></div>
		{#each skills as skill (skill.label)}
			<div><dt>{skill.label}</dt><dd>{skill.items}</dd></div>
		{/each}
	</dl>
</section>

<nav aria-label="More for recruiters"><a href={other.href}>{other.label} →</a><a href="/work/for-recruiters">Full recruiter page →</a></nav>

<style>
	h1 { font-size: clamp(2.6rem,6vw,4.6rem); margin: .5rem 0 1.25rem; }
	.eyebrow { margin: 0; }
	.lead { max-width: 46ch; margin: 0; font: 450 clamp(1.2rem,2.25vw,1.5rem) var(--display); letter-spacing: -.025em; }
	.location { margin: 1rem 0 0; color: var(--muted); font-size: .9rem; }
	a { display: inline-flex; align-items: center; min-height: 44px; }
	.actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1.5rem; margin-top: 1.5rem; }
	.actions .primary { padding: 0 1.1rem; background: var(--cream); color: var(--ground); font-weight: 600; text-decoration: none; }
	.actions .primary:hover { background: var(--ice); color: var(--ground); }
	section { margin-top: clamp(2.5rem,5vw,4rem); }
	h2 { margin: 0 0 1.25rem; }
	article, dl > div { display: grid; grid-template-columns: minmax(0,15rem) minmax(0,1fr); gap: .5rem 2rem; border-top: 1px solid var(--line); }
	article { padding: 1.25rem 0 .6rem; }
	h3 { margin: 0; line-height: 1.3; }
	article p { margin: 0; }
	article .meta { margin-top: .35rem; color: var(--muted); font: .8rem var(--mono); }
	dl { margin: 0; }
	dl > div { padding: 1rem 0; }
	dt { font-weight: 600; }
	dd { margin: 0; }
	nav { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 1.5rem; margin-top: 2rem; padding-top: 1.5rem; border-top: 1px solid var(--line); }
	@media (max-width: 600px) { article, dl > div { grid-template-columns: minmax(0,1fr); } }
</style>
