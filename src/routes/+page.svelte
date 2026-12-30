<script lang="ts">
	import { onDestroy } from 'svelte';
	import Arcade from '#lib/components/Arcade.svelte';
	import Contact from '#lib/components/Contact.svelte';
	import Helmet from '#lib/components/Helmet.svelte';
	import Gallery from '#lib/components/Gallery.svelte';
	import { accents } from '#lib/edition/accent.ts';
	import Swap from '#lib/components/Swap.svelte';
	import { introWork } from '#lib/projects.ts';
	import { reducedMotion, spring } from '#lib/spring.ts';

	let project = $state('');
	let arcade: Arcade;
	let arcadeOpen = $state(false);
	let hits = $state(0);
	let resetSignal: ReturnType<typeof setTimeout>;
	let lastHit = 0;
	let pulse: HTMLDivElement | undefined;
	let arcadeMessage = $state('');

	const film = ['#8a5ce0', '#4d86b8', '#3fb6af', '#91b9ec', '#c18d5d', '#d96350'];
	function filmAt(i: number) {
		const x = i / 71 * (film.length - 1);
		const stop = Math.min(film.length - 2, Math.floor(x));
		return `color-mix(in oklab, ${film[stop + 1]} ${((x - stop) * 100).toFixed(1)}%, ${film[stop]})`;
	}
	// Each tick grows inward from the rim, so it can reach for the pointer.
	const marks: SVGPathElement[] = $state([]);
	const ticks = Array.from({ length: 72 }, (_, i) =>
		spring(1, (value) => marks[i]?.setAttribute('transform', `rotate(${i * 5} 200 200) translate(0 17) scale(1 ${Math.max(.1, value).toFixed(3)}) translate(0 -17)`)));
	const lengths = Array.from({ length: 72 }, (_, i) => i % 18 === 0 ? 13 : i % 3 === 0 ? 7 : 3);
	let kicks: ReturnType<typeof setTimeout>[] = [];
	function reach(event?: PointerEvent) {
		if (event && (event.pointerType !== 'mouse' || arcadeOpen || reducedMotion())) return;
		let angle = 0, near = 0;
		if (event) {
			const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
			const x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2;
			angle = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
			near = Math.min(1, Math.hypot(x, y) / (box.width / 2) / .75) ** 2;
		}
		ticks.forEach((tick, i) => {
			const gap = Math.abs(i * 5 - angle);
			const pull = near * Math.exp(-((Math.min(gap, 360 - gap) / 17) ** 2));
			tick.set(1 + (pull > .01 ? pull * 20 / lengths[i] : 0));
		});
	}
	/** Charges the quarter this tap added, or sends one wave round the whole ring. */
	function charge(tap: number) {
		if (reducedMotion()) return;
		kicks.forEach(clearTimeout);
		kicks = (tap < 4 ? ticks.slice((tap - 1) * 18, tap * 18) : ticks).map((tick, j) =>
			setTimeout(() => tick.set(tick.target, 170 / lengths[j]), tap < 4 ? j * 8 : Math.min(j, 72 - j) * 7));
	}

	onDestroy(() => { clearTimeout(resetSignal); kicks.forEach(clearTimeout); });

	function activateHelmet(canvas: HTMLCanvasElement) {
		if (arcadeOpen) return;
		const now = performance.now();
		hits = now - lastHit < 5000 ? hits + 1 : 1;
		lastHit = now;
		clearTimeout(resetSignal);
		charge(hits);
		if (pulse?.animate) {
			pulse.style.setProperty('--ring', `${3 + hits * 3}px`);
			const peak = Math.min(1, 0.3 + hits * 0.18);
			const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			pulse.animate(reduced ? [{ opacity: 0 }, { opacity: peak }, { opacity: 0 }] : [
				{ opacity: 0, filter: 'hue-rotate(0deg) blur(1px)' },
				{ opacity: peak, filter: 'hue-rotate(70deg) blur(2px)', offset: 0.25 },
				{ opacity: 0, filter: 'hue-rotate(160deg) blur(6px)' }
			], { duration: reduced ? 420 : 900, easing: 'ease-out' });
		}
		if (hits < 4) {
			arcadeMessage = `Signal ${hits} of 4.`;
			resetSignal = setTimeout(() => {
				hits = 0;
				arcadeMessage = '';
			}, 5000);
			return;
		}
		hits = 0;
		arcadeMessage = '';
		void arcade.launch(canvas);
	}
</script>

<svelte:head>
	<link rel="preload" as="image" href="/helmet-still.webp" fetchpriority="high" />
	<link rel="me" href="https://portfolios.here/luqmaan-sayed" />
	<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "Person",
			"name": "Luqmaan Sayed",
			"url": "https://vedalken.dev/",
			"jobTitle": "Forward Deployed Engineer",
			"description": "Luqmaan Sayed builds AI agents and tools for designers, and online stores, in Durban, South Africa.",
			"sameAs": [
				"https://www.linkedin.com/in/ml-sayed",
				"https://github.com/vedalkenDev"
			]
		}
	</script>
</svelte:head>

<section class="hero" id="about" aria-labelledby="identity">
	<div class="intro">
		<h1 id="identity">Luqmaan<br />Sayed</h1>
		<p class="role">Forward Deployed Engineer</p>
		<p class="bio">Updating product photos by hand used to take me hours every week. I set up <a href="/work/more/neomedic">an AI agent</a> to do it, and taught designers at Cerebro Creative to <a href="/ai">work with agents</a> too. I also led <a href="/studio">web design and development</a>.</p>
		<nav class="featured" aria-label="Featured work">
			{#each introWork as item}
				<a href={item.href} style:--accent={accents[item.slug]}>{item.title}<span>{item.discipline}</span></a>
			{/each}
		</nav>
		<div class="actions"><a href="mailto:hello@vedalken.dev">Email me</a><a href="/luqmaan-sayed-cv-fde.pdf">FDE CV</a><a href="/luqmaan-sayed-cv.pdf">Web CV</a><a href="/work/for-recruiters">For recruiters</a></div>
		<p class="location">Durban, ZA · Open to remote work in EMEA</p>
	</div>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="instrument" onpointermove={reach} onpointerleave={() => reach()}>
		<img class="rom" src="/brand/rom.svg" alt="" aria-hidden="true" />
		<Helmet {project} onactivate={activateHelmet} asleep={arcadeOpen} />
		<svg class="dial" viewBox="0 0 400 400" aria-hidden="true">
			{#each Array(72) as _, i}
				<path bind:this={marks[i]} transform="rotate({i * 5} 200 200)" d={i % 18 === 0 ? 'M200 17v13' : i % 3 === 0 ? 'M200 17v7' : 'M200 17v3'} style:--tick="{i * 8}ms" style:--fill="{i % 18 * 8}ms" style:--film={filmAt(i)} class:lit={i < hits * 18} />
			{/each}
		</svg>
		<div class="legend"><Swap align="center" text={arcadeMessage || 'Arcade · Tap 4 times'} /></div>
	</div>
</section>
<section id="work">
	<div class="heading"><h2>Selected work</h2><nav aria-label="Selected work"><a href="#ai">AI</a><a href="#web">Web</a><a href="/work">Full archive</a></nav></div>
	<Gallery onproject={(slug) => project = slug} />
</section>
<Contact {project} />

<div class="arcade-pulse" bind:this={pulse} aria-hidden="true"></div>
<p class="arcade-status" aria-live="polite">{arcadeMessage}</p>
<Arcade bind:this={arcade} bind:open={arcadeOpen} />

<style>
	.arcade-pulse {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		opacity: 0;
		padding: var(--ring, 6px);
		background: conic-gradient(from 120deg, var(--violet), var(--blue), var(--teal), var(--sage), var(--amber), var(--coral), var(--violet));
		-webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
		-webkit-mask-composite: xor;
		mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
		mask-composite: exclude;
	}
	.arcade-status {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.hero { display: grid; grid-template-columns: 1.05fr 1fr; align-items: center; padding-block: clamp(2rem, 3.5vw, 3.5rem); }
	.intro h1 { margin: 0 0 1.4rem; font: 600 clamp(5rem, 8.6vw, 8rem)/.88 var(--display); letter-spacing: -.058em; }
	.location { text-wrap: balance; font: clamp(.72rem, 3.3vw, .82rem)/1.6 var(--mono); color: var(--muted); margin: 0; }
	.role { font: 500 clamp(1.4rem, 2.3vw, 2rem)/1.2 var(--display); letter-spacing: -.045em; margin: 0; color: var(--cream); }
	.bio { font-size: clamp(1rem, 1.25vw, 1.125rem); max-width: 43ch; color: var(--muted); margin: .9rem 0 1.4rem; text-wrap: pretty; }
	.featured { display: grid; grid-template-columns: 1fr 1fr; column-gap: 1.25rem; max-width: 34rem; border-bottom: 1px solid var(--line); }
	.featured a { display: flex; flex-direction: column; justify-content: center; min-height: 44px; padding-block: .55rem; border-top: 1px solid var(--line); font: 550 clamp(.92rem, 1.25vw, 1.05rem)/1.3 var(--display); letter-spacing: -.02em; text-decoration: none; }
	.featured span { font: var(--text-xs)/1.5 var(--mono); letter-spacing: 0; color: var(--accent); }
	.featured a:is(:hover, :focus-visible) { color: var(--accent); border-color: var(--accent); }
	.actions, .actions a, .heading { display: flex; align-items: center; }
	.actions { gap: 0 clamp(.9rem, 2vw, 1.75rem); flex-wrap: wrap; }
	.actions a, .heading a { font: 500 clamp(.82rem, 1.16vw, .94rem) Inter, sans-serif; text-underline-offset: .3em; min-height: 46px; }
	.instrument { position: relative; display: grid; place-items: center; aspect-ratio: 1; width: min(100%, 480px); justify-self: end; }
	.instrument :global(.home) { width: 95%; margin: 0; }
	.rom { display: none; position: absolute; width: 66%; pointer-events: none; }
	@media (prefers-reduced-motion: no-preference) {
		:global(html[data-boot]) .instrument:not(:focus-within) .rom {
			display: block;
			animation: decode 760ms steps(16) both;
		}
		:global(html[data-boot]) .instrument:not(:focus-within) :global(.helmet),
		:global(html[data-boot]) .instrument:not(:focus-within) :global(.helmet-still) {
			animation: resolve-helmet 760ms steps(16) both;
		}
		:global(html[data-boot]) .dial path { animation: tick-on 360ms var(--tick) backwards; }
		@keyframes decode {
			0% { transform: scale(.2); }
			28% { transform: scale(1); clip-path: inset(0); }
			100% { clip-path: inset(100% 0 0); visibility: hidden; }
		}
		@keyframes resolve-helmet {
			0%, 28% { clip-path: inset(0 0 100%); }
			100% { clip-path: inset(0); }
		}
		@keyframes tick-on {
			0% { opacity: .05; }
			35% { stroke: var(--teal); stroke-opacity: 1; }
		}
	}
	.dial { position: absolute; inset: 0; width: 100%; pointer-events: none; stroke: var(--muted); stroke-opacity: .38; }
	.dial path:nth-child(18n+1) { stroke: var(--ice); stroke-opacity: 1; }
	.dial path { transition: stroke 200ms ease, stroke-opacity 200ms ease; }
	.dial path.lit { stroke: var(--film); stroke-opacity: 1; stroke-width: 2.5; transition-delay: var(--fill); }
	.legend { position: absolute; text-align: center; width: 100%; bottom: -1rem; color: var(--muted); font: 11px var(--mono); text-transform: uppercase; letter-spacing: .13em; }
	#work { scroll-margin-top: 1rem; border-top: 1px solid var(--line); }
	.heading { justify-content: space-between; padding: 1.75rem 0; }
	.heading nav { display: flex; gap: clamp(1rem, 2vw, 1.75rem); }
	.heading h2 { margin: 0; font-size: clamp(1.7rem, 2.75vw, 2.5rem); font-weight: 550; letter-spacing: -.055em; }
	.heading a { display: inline-flex; align-items: center; color: var(--ice); }
	@media(max-width: 760px) {
		.hero { grid-template-columns: 1fr; padding: 1.5rem 0 2.5rem; }
		.intro h1 { font-size: clamp(3.4rem, 16vw, 5.5rem); margin: 0 0 .9rem; }
		.bio { margin: .6rem 0 1rem; }
		.instrument { justify-self: center; width: min(58%, 260px); margin-top: 1.25rem; }
		.legend { bottom: -1rem; font-size: 10px; }
		.heading { padding-block: 1.4rem; }
	}
</style>
