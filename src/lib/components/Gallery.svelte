<script lang="ts">
	import { workGroups } from '#lib/projects.ts';
	import PackshotMotion from '#lib/components/PackshotMotion.svelte';
	import Cover from '#lib/edition/Cover.svelte';
	import { accents, paint } from '#lib/edition/accent.ts';

	let { groups = workGroups, onproject = () => {} }: { groups?: typeof workGroups; onproject?: (slug: string) => void } = $props();
	// A page about one group already names it in the h1.
	const single = $derived(groups.length === 1);
	let active = $state<Record<string, string>>({});
	let unavailable = $state<Record<string, boolean>>({});
	let demo = $state<HTMLVideoElement>();

	function follow(element: HTMLElement, slug: string) {
		const watch = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) onproject(slug);
		}, { rootMargin: '-25% 0px -40% 0px' });
		watch.observe(element);
		const enter = () => onproject(slug);
		element.addEventListener('pointerenter', enter);
		element.addEventListener('focusin', enter);
		return { destroy() {
			watch.disconnect();
			element.removeEventListener('pointerenter', enter);
			element.removeEventListener('focusin', enter);
		} };
	}

	function play(event: MouseEvent) {
		if (!demo || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		active.plancheck = 'demo';
		unavailable.demo = false;
		if (demo.error) demo.load();
		demo.play().catch(() => unavailable.demo = true);
	}
</script>

{#each groups as group}
	<section class="group" id={group.id} aria-label={group.title}>
		{#if !single}<h3>{group.title}</h3>{/if}
		<div class="collection">
			{#each group.items as item, i}
				{@const chosen = active[item.slug] || 'Cover'}
				<article use:follow={item.slug} class="entry {item.slug}" class:wide={['neomedic', 'leaflet-to-feed', 'toolmac'].includes(item.slug)} id="feature-{item.slug}" style:--accent={accents[item.slug]}>
					<figure>
						{#if item.slug === 'neomedic' && 'batch' in item}
							<div class="lead">
								<a class="mixup" href="{item.href}#mix-up" style={paint(item.slug)}>
									<span class="pack"><img src="/work/neomedic/luer-slip.webp" width="1100" height="991" alt="3ml Luer Slip box" loading="lazy" /><span>Luer <b>Slip</b></span></span>
									<span class="pack"><img src="/work/neomedic/luer-lock.webp" width="1100" height="991" alt="3ml Luer Lock box" loading="lazy" /><span>Luer <b>Lock</b></span></span>
									<span class="ask">They mixed these up. See the fix →</span>
								</a>
								<PackshotMotion batch={item.batch} />
							</div>
						{:else}
						<div class="frame">
							<a class="art" href={item.href} tabindex="-1">
								<Cover slug={item.slug} />
								{#if item.alternate && chosen !== 'Cover'}
									{@const src = chosen === item.plate ? item.preview : item.alternate.src}
									{#key src}
										{#if src && unavailable[src]}
											<span class="offline">Preview unavailable · Read {item.title} →</span>
										{:else}
											<img class="second" {src} alt="{item.title} · {chosen}" onerror={() => { if (src) unavailable[src] = true; }} />
										{/if}
									{/key}
								{/if}
							</a>
							{#if item.slug === 'plancheck'}
								<video hidden={chosen !== 'demo'} bind:this={demo} controls playsinline muted preload="none"
									src="/work/plancheck/details.mp4" aria-label="PlanCheck architectural film" onerror={() => unavailable.demo = true}></video>
								{#if chosen === 'demo' && unavailable.demo}
									<div class="offline">The film couldn’t play. <a href="/work/plancheck/details.mp4" onclick={play}>Try again</a></div>
								{/if}
							{/if}
						</div>
						{/if}
						<figcaption>
							<span>0{i+1} / 0{group.items.length}</span>
							{#if item.slug === 'neomedic' && 'batch' in item}
								<small>{item.batch.minutes} minutes, start to finish · {item.batch.date}</small>
							{:else if item.alternate}
								{#each ['Cover', item.plate, item.alternate.label] as label}
									<button aria-pressed={chosen === label} onclick={() => active[item.slug] = label}>{label}</button>
								{/each}
							{:else if chosen === 'demo'}
								<button onclick={() => { demo?.pause(); active.plancheck = 'Cover'; }}>Close film ×</button>
							{:else if item.slug === 'plancheck'}
								<a href="/work/plancheck/details.mp4" onclick={play} aria-label="Play film · 0:18 for PlanCheck"><span aria-hidden="true">▶</span> Play film · 0:18</a>
							{/if}
						</figcaption>
					</figure>
					<a class="description" href={item.href}>
						<svelte:element this={single ? 'h2' : 'h4'} class="title">{item.title}</svelte:element>
						<div class="discipline">{item.discipline}</div>
						<p>
							{item.summary}
							{#if item.result}<strong>{item.result}</strong>{/if}
						</p>
						{#if 'quote' in item && item.quote}<p class="quote">“{item.quote.text}”<small>{item.quote.name}</small></p>{/if}
						<span>{item.slug === 'ah-grocers' ? 'See the numbers' : 'Read case study'} <b aria-hidden="true">→</b></span>
					</a>
				</article>
			{/each}
		</div>
	</section>
{/each}

<style>
	.group { scroll-margin-top: 1rem; }
	.group + .group { margin-top: clamp(4rem,8vw,8rem); border-top: 1px solid var(--line); }
	.group > h3 { margin: 0; padding: 1.5rem 0; font: 550 var(--text-h2)/1.1 var(--display); letter-spacing: -.045em; color: var(--ice); }
	.collection { display: grid; grid-template-columns: minmax(0,1.14fr) minmax(0,1fr); gap: clamp(3rem,6vw,6rem) 6%; }
	.wide { grid-column: 1/-1; }
	figure { margin: 0; }
	.lead { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,2.6fr); gap: 1rem; }
	.mixup { display: grid; grid-template-rows: 1fr 1fr auto; gap: .75rem; padding: 1.25rem; background: var(--plate); color: var(--ink); text-decoration: none; }
	.pack { display: flex; flex-direction: column; min-height: 0; font: 500 var(--text-h3)/1 var(--display); letter-spacing: -.04em; }
	/* Cut-outs, so drop the striped placeholder. [src] outranks the rule in the root layout. */
	.pack img[src] { flex: 1 1 0; width: 100%; min-height: 0; margin-bottom: .6rem; object-fit: contain; object-position: left; background: none; }
	.pack b { margin: 0; font-weight: 700; }
	.ask { font: 600 var(--text-md)/1.4 var(--body); text-decoration: underline; text-underline-offset: .25em; }
	.frame, .art { position: relative; display: block; }
	.art { overflow: hidden; }
	.offline, .second, video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: var(--panel); }
	.offline { display: grid; place-content: center; text-align: center; color: var(--ice); }
	figcaption { min-height: 48px; display: flex; align-items: center; gap: clamp(.55rem,1.45vw,1.5rem); font: var(--text-sm) var(--mono); border-bottom: 1px solid var(--line); }
	figcaption span { color: var(--accent); margin-right: auto; white-space: nowrap; }
	figcaption a, button { color: var(--muted); padding: 0; font: inherit; min-height: 48px; display: inline-flex; align-items: center; background: none; border: none; }
	button[aria-pressed=true], button:hover { color: var(--cream); text-decoration: underline; text-underline-offset: .4rem; }
	.description { display: block; margin-top: 1.25rem; text-decoration: none; }
	.title { color: inherit; font: 550 var(--text-title)/1.02 var(--display); letter-spacing: -.063em; margin: 0; }
	.discipline { font: var(--text-sm)/1.5 var(--mono); color: var(--accent); margin-top: .65rem; }
	p { max-width: 46ch; color: var(--muted); margin: 1.15rem 0; font-size: var(--text-base); }
	strong { display: block; margin-top: .75rem; color: var(--cream); font-weight: 550; line-height: 1.45; text-wrap: pretty; }
	.description span { text-decoration: underline; text-underline-offset: .32em; font-size: var(--text-md); }
	figcaption small { color: var(--muted); font: inherit; }
	.quote { color: var(--cream); padding-left: 1rem; border-left: 2px solid var(--accent); }
	.quote small { display: block; margin-top: .35rem; color: var(--muted); font: var(--text-sm)/1.5 var(--mono); }
	b { display: inline-block; margin-left: .4rem; }
	.description:hover { color: var(--accent); }
	@media(min-width: 761px) {
		.wide .description { display: grid; grid-template: auto 1fr auto / 48% 46%; gap: .6rem 6%; align-items: start; }
		.wide p { grid-area: 1 / 2 / 3; margin: 0; }
		.wide .description > span { grid-area: 3 / 2; }
		.wide .discipline { margin: 0; }
	}
	@media(prefers-reduced-motion:no-preference) {
		b { transition: transform .2s ease; }
		.description:is(:hover,:focus-visible) b { transform: translateX(.5rem); }
		.second { animation: expose .32s var(--ease-out); }
		@keyframes expose { from { clip-path: inset(0 100% 0 0); } }
	}
	@media(max-width: 760px) {
		.collection, .lead { grid-template-columns: minmax(0,1fr); }
		.mixup { grid-template: auto auto / 1fr 1fr; gap: 1rem; }
		.pack img[src] { flex: none; height: auto; }
		.ask { grid-column: 1/-1; }
		.frame { margin-inline: -5vw; }
		figcaption { font-size: var(--text-xs); letter-spacing: -.02em; }
	}
</style>
