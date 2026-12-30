<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { trackLink } from '#lib/analytics.ts';
	import { accents } from '#lib/edition/accent.ts';
	import { metadataFor } from '#lib/metadata.ts';
	import { spring } from '#lib/spring.ts';
	import GameMenu from '#lib/components/GameMenu.svelte';
	import Stars from '#lib/components/Stars.svelte';
	import Swap from '#lib/components/Swap.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const edition = (path = '') => path.startsWith('/work/') ? path.slice(6) : '';
	// New work routes inherit the project layout unless they are collection pages.
	const collection = $derived(['/work', '/work/earlier', '/work/ai', '/work/for-recruiters'].includes(page.route.id ?? ''));
	const project = $derived(!collection && page.route.id?.startsWith('/work/'));
	const metadata = $derived(metadataFor(page.url.pathname));

	onNavigate((navigation) => {
		if (
			navigation.from?.url.pathname === navigation.to?.url.pathname ||
			!document.startViewTransition ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) return;

		return new Promise<void>((resolve) => {
			const transition = document.startViewTransition(async () => {
				resolve();
				// Choosing another link before this one lands abandons it. That's fine.
				await navigation.complete.catch(() => {});
			});
			// If the browser cannot start a transition, navigation must still continue.
			transition.ready.catch(() => resolve());
		});
	});
	function currentLink(href: string) {
		const { pathname, hash } = page.url;
		if (pathname === '/' && hash === '#contact' && href === '/#contact') return 'location';
		if (pathname === href) return 'page';
		if (href === '/work' && pathname.startsWith('/work/')) return 'location';
	}

	const links = [['Work','/work'], ['Studio','/studio'], ['About','/about'], ['Shelf','/shelf'], ['Contact','/#contact']];

	// One window slides over a single strip of film, so each page has its own colour.
	let menu: HTMLDivElement;
	let lit = $state({ ready: false, shown: false, clip: '', motion: 'none' });
	function light(link: Element | null | undefined, motion: 'none' | 'hover' | 'page') {
		if (!(link instanceof HTMLElement)) { lit.shown = false; return; }
		const { offsetLeft: left, offsetWidth: width } = link;
		// Coming from nowhere it fades in on the link. It does not slide over from an old one.
		lit = { ready: true, shown: true, clip: `inset(0 ${menu.offsetWidth - left - width}px 0 ${left}px)`, motion: lit.shown ? motion : 'none' };
	}
	const currentNode = () => menu.querySelector('[aria-current]');
	let keyboard = false;
	onMount(() => {
		const size = new ResizeObserver(() => light(currentNode(), 'none'));
		size.observe(menu);
		lit.ready = true;
		return () => size.disconnect();
	});
	$effect(() => {
		void page.url.href;
		untrack(() => light(currentNode(), keyboard ? 'none' : 'page'));
	});

	let sound = $state(false);
	let bars: SVGPathElement[] = $state([]);
	const levels = [0, 1, 2, 3, 4].map((i) => spring(.32, (value) => { if (bars[i]) bars[i].style.transform = `scaleY(${Math.max(.1, value)})`; }, .45, .3));
	/** Moves the bars from the middle out. */
	const raise = (level: number, kick = 0) => levels.forEach((bar, i) => {
		const off = Math.abs(i - 2);
		setTimeout(() => bar.set(sound ? level : .32, kick && sound ? kick + off * 2 : 0), sound ? off * 30 : 0);
	});
	let audio: AudioContext | undefined;
	function clickTone(event: MouseEvent) {
		if (!sound || !audio || !(event.target instanceof Element) || !event.target.closest('button, a, summary, select') || event.target.closest('.arcade-host')) return;
		const oscillator = audio.createOscillator();
		const volume = audio.createGain();
		const now = audio.currentTime;
		oscillator.frequency.setValueAtTime(850, now);
		oscillator.frequency.exponentialRampToValueAtTime(320, now + .06);
		volume.gain.setValueAtTime(.035, now);
		volume.gain.exponentialRampToValueAtTime(.0001, now + .09);
		oscillator.connect(volume).connect(audio.destination);
		oscillator.start();
		oscillator.stop(now + .1);
		if (!event.target.closest('.audio')) raise(1, -9);
	}
	function toggleSound() {
		audio ??= new AudioContext();
		if (audio.state === 'suspended') void audio.resume();
		sound = !sound;
		raise(1);
	}
	onDestroy(() => { void audio?.close(); });
</script>
<svelte:window onkeydown={() => keyboard = true} onpointerdown={() => keyboard = false} onclick={(event) => { clickTone(event); trackLink(event); }} />

<svelte:head>
	<link rel="icon" type="image/svg+xml" sizes="any" href="/brand/rom.svg" />
	<link rel="icon" type="image/svg+xml" sizes="16x16" href="/brand/rom-16.svg" />
	<link rel="apple-touch-icon" href="/brand/touch.png" />
	<meta name="theme-color" content="#050508" />
	<title>{page.status >= 400 ? page.status + ' · Vedalken.Dev' : metadata.title}</title>
	<meta name="description" content={metadata.description} />
	<link rel="canonical" href={metadata.url} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Luqmaan Sayed · Vedalken.Dev" />
	<meta property="og:title" content={metadata.title} />
	<meta property="og:description" content={metadata.description} />
	<meta property="og:url" content={metadata.url} />
	<meta property="og:image" content={metadata.image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="{metadata.alt}" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={metadata.title} />
	<meta name="twitter:description" content={metadata.description} />
	<meta name="twitter:image" content={metadata.image} />
	<meta name="twitter:image:alt" content="{metadata.alt}" />
</svelte:head>

<Stars />

<a class="skip" href="#main">Skip to content</a>
<div class="site">
	<header>
		<a href="/" class="brand" aria-label="Vedalken.Dev home">
			<img src="/brand/rom.svg" width="36" height="36" alt="" />
			Vedalken.Dev
		</a>
		<nav aria-label="Primary" class:ready={lit.ready}>
			<div class="links" bind:this={menu}>
				{#each links as [label, href]}
					<a {href} aria-current={currentLink(href)}
						onpointerenter={(event) => { if (event.pointerType === 'mouse') light(event.currentTarget, 'hover'); }}
						onpointerleave={(event) => { if (event.pointerType === 'mouse' && !(event.relatedTarget instanceof Element && event.relatedTarget.closest('.links'))) light(currentNode(), 'hover'); }}
						onfocus={(event) => { if (event.currentTarget.matches(':focus-visible')) light(event.currentTarget, 'none'); }}
						onblur={() => { if (keyboard) light(currentNode(), 'none'); }}>{label}</a>
				{/each}
			</div>
			<div class="links lit {lit.motion}" class:shown={lit.shown} style:clip-path={lit.clip} aria-hidden="true">
				{#each links as [label]}<span>{label}</span>{/each}
			</div>
		</nav>
		<div class="tools">
			<button class="audio" aria-label="Interface sounds {sound ? 'on' : 'off'}" aria-pressed={sound} onclick={toggleSound} title={sound ? 'Mute interface sounds' : 'Enable interface sounds'}>
				<svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" aria-hidden="true">{#each [4,10,16,10,4] as height, i}
					<path bind:this={bars[i]} d="M{i*4+2} {10-height/2}v{height}" />
				{/each}</svg>
				<Swap text={sound ? 'On' : 'Off'} />
			</button>
			<GameMenu />
		</div>
	</header>
	<main
		style:--accent={accents[edition(page.url.pathname)] ?? 'var(--ice)'}
		id="main"
		tabindex="-1"
		class:collection
		class:project
		class:reading={!['/', '/work', '/studio', '/shelf', '/work/earlier', '/work/ai'].includes(page.url.pathname)}
	>
		{@render children()}
	</main>
	<footer>
		<span>© {new Date().getFullYear()} Luqmaan Sayed</span>
		<a href="/work/for-recruiters">For recruiters</a>
		<a href="/luqmaan-sayed-cv-fde.pdf">CV ↗</a>
		<a href="mailto:hello@vedalken.dev">hello@vedalken.dev</a>
	</footer>
</div>

<style>
	:global(::view-transition-old(root)) { animation: archive-leave 180ms ease-out both; }
	:global(::view-transition-new(root)) { animation: archive-enter 180ms ease-out both; }
	@keyframes archive-leave { to { opacity: 0; } }
	@keyframes archive-enter { from { opacity: 0; } to { opacity: 1; } }
	@media (prefers-reduced-motion: reduce) {
		:global(::view-transition-old(root)), :global(::view-transition-new(root)) { animation: none; }
	}

	:global(:root) {
		--display: "Space Grotesk", Arial, sans-serif;
		--mono: "Plex Mono", monospace;
		--line: #2d303a;
		--ice: #8ecaff;
		--muted: #abbcd3;
		--ground: #050508;
		--charcoal: #242a30;
		--cream: #e9f1ff;
		--violet: #592aa4;
		--blue: #4277a2;
		--teal: #3fb6af;
		--sage: #91b9ec;
		--amber: #c18d5d;
		--coral: #d96350;
		--visor: linear-gradient(
			90deg,
			#592aa4 0%,
			#4277a2 20%,
			#3fb6af 40%,
			#91b9ec 60%,
			#c18d5d 80%,
			#d96350 100%
		);
	}

	:global(html) {
		background: var(--ground);
		color: var(--cream);
		color-scheme: dark;
	}

	:global(body) {
		margin: 0;
		font-family: Inter, Arial, sans-serif;
		font-size: 16px;
		line-height: 1.6;
	}

	@media (hover: hover) and (pointer: fine) {
		@media (prefers-reduced-motion: no-preference) {
			:global(html) {
				cursor: url('/cursors/default.png') 10 10, auto;
			}

			:global(a[href]) {
				cursor: url('/cursors/pointer.png') 10 10, pointer;
			}

			:global(a[href]:active) {
				cursor: url('/cursors/click.png') 10 10, pointer;
			}

			:global(button),
			:global([type='submit']),
			:global([type='button']),
			:global([role='button']) {
				cursor: url('/cursors/hover.png') 10 10, pointer;
			}

			:global(button:active),
			:global([type='submit']:active),
			:global([type='button']:active),
			:global([role='button']:active) {
				cursor: url('/cursors/click.png') 10 10, pointer;
			}

			:global(input:not([type='submit']):not([type='button']):not([type='checkbox']):not([type='radio'])),
			:global(textarea),
			:global([contenteditable='true']),
			:global(main p) {
				cursor: url('/cursors/text.png') 6 10, text;
			}

			:global(img),
			:global(canvas) {
				cursor: url('/cursors/highlight.png') 15 15, crosshair;
			}

			:global(a.pak),
			:global(a.pak *) {
				cursor: url('/cursors/grab.png') 10 10, grab;
			}

			:global(a.pak:active),
			:global(a.pak:active *) {
				cursor: url('/cursors/grabbing.png') 10 10, grabbing;
			}

			:global(html :disabled),
			:global(html [aria-disabled='true']) {
				cursor: url('/cursors/disabled.png') 10 10, not-allowed;
			}

			:global([aria-busy='true']) {
				cursor: url('/cursors/wait.png') 10 10, wait;
			}
		}
	}

	:global(::selection) {
		background: var(--cream);
		color: var(--charcoal);
	}

	@font-face {font-family: "Space Grotesk"; src: url(/fonts/space-grotesk.woff2); font-weight: 300 700; font-display: swap}
	@font-face {font-family: Inter; src: url(/fonts/inter.woff2); font-weight: 100 900; font-display: swap}
	@font-face {font-family: "Plex Mono"; src: url(/fonts/ibm-plex-mono.woff2); font-display: swap}
	:global(body) { background: var(--ground); }
	main :global(img[src^="/work/"]), main :global(img[src^="/shelf/"]) {
		background: repeating-linear-gradient(0deg, #10151e 0 1px, #0b0f15 1px 4px);
	}
	:global(main p) { text-wrap: pretty; }
	:global(main figcaption) { overflow-wrap: anywhere; }
	:global(main :is(h2,h3)[id]) { scroll-margin-block-start: 1.5rem; }
	:global(a) { color: inherit; text-underline-offset: .23em; }
	:global(a:hover) { color: var(--ice); }
	:global(:focus-visible) { outline: 2px solid var(--ice); outline-offset: 4px; }
	.skip { position: fixed; top: -6rem; left: 1rem; padding: 1rem; z-index: 20; background: var(--ground); }
	.skip:focus { top: 1rem; }
	.site { position: relative; z-index: 1; width: min(1180px, 88%); margin-inline: auto; }
	header, nav, .tools, .brand, footer, .audio { display: flex; align-items: center; }
	header, footer { gap: clamp(1rem,3vw,2.6rem); min-height: 84px; }
	header { border-bottom: 1px solid var(--line); }
	header a, footer a { text-decoration: none; display: inline-flex; align-items: center; min-height: 44px; }
	.brand { gap: .7rem; margin-right: auto; font: 650 1.22rem var(--display); letter-spacing: -.045em; }
	nav { position: relative; font-size: .91rem; }
	.links { display: flex; flex: 1; align-items: center; gap: clamp(1rem,2vw,2rem); }
	nav a { position: relative; }
	nav a::after { content: ''; position: absolute; inset: auto 0 5px; height: 2px; background: var(--visor); transform: scaleX(0); transform-origin: left; }
	nav a[aria-current] { color: var(--ice); }
	nav:not(.ready) a:is([aria-current],:focus-visible,:hover)::after { transform: scaleX(1); }
	.lit { position: absolute; inset: 0; color: var(--ice); opacity: 0; pointer-events: none; user-select: none; }
	.lit.shown { opacity: 1; }
	.lit::after { content: ''; position: absolute; inset: auto 0 5px; height: 2px; background: linear-gradient(90deg, #8a5ce0, #4277a2, #3fb6af, #91b9ec, #c18d5d, #d96350); }
	.audio path { transform: scaleY(.32); transform-origin: center; }
	.audio :global(.swap) { min-width: 3ch; text-align: left; }
	@media (prefers-reduced-motion: no-preference) {
		.lit { transition: opacity 150ms ease; }
		.lit.hover { transition: opacity 150ms ease, clip-path 220ms cubic-bezier(.23, 1, .32, 1); }
		.lit.page { transition: opacity 150ms ease, clip-path 250ms cubic-bezier(.77, 0, .175, 1); }
		.audio { transition: color 150ms ease, transform 160ms cubic-bezier(.23, 1, .32, 1); }
		.audio:active { transform: scale(.97); }
		.brand img { transition: transform .22s ease-out; }
		.brand:is(:hover,:focus-visible) img { transform: rotate(-9deg); }
		.brand:active img { transform: scale(.9); }
	}
	.tools { gap: 1rem; color: var(--muted); }
	.audio { gap: .5rem; font: 12px var(--mono); background: none; color: inherit; border: 0; min-height: 44px; padding: 0; }
	.audio[aria-pressed=true], .audio:hover { color: var(--ice); }
	.audio[aria-pressed=false] svg { opacity: .65; }
	footer { margin-top: 6rem; border-top: 1px solid var(--line); font: 12px var(--mono); color: var(--muted); flex-wrap: wrap; }
	footer span { margin-right: auto; }
	main:focus { outline: none; }
	main.reading:not(.project):not(.collection) { max-width: 52rem; margin-inline: auto; }
	/* The site owns the gutters. Only running text gets a narrower measure. */
	main.project { --measure: 44rem; padding-top: clamp(1.5rem, 3vw, 3rem); }
	main.project :global(:where(p, article > ul, article > ol)) { max-inline-size: var(--measure); }
	main.project :global(h1) { font: 600 clamp(2rem, 5vw, 4rem)/1.08 var(--display); letter-spacing: -.055em; margin: 0; }
	main.project :global(.back) { margin: 0 0 .75rem; font: clamp(.74rem,1.2vw,.88rem) var(--mono); }
	main.project :global(.back a) { display: inline-flex; align-items: center; min-height: 44px; }
	main { min-width: 0; }
	 :global(:where(main) h1:where(:not(dialog *))),  :global(:where(main) h2:where(:not(dialog *))),  :global(:where(main) h3:where(:not(dialog *))) { font-family: var(--display); line-height: 1.1; letter-spacing: -.04em; text-wrap: balance; }
	 :global(:where(main) h1:where(:not(dialog *))) { font-size: clamp(2.8rem, 6.5vw, 5.8rem); margin: 0 0 1.5rem; }
	 :global(:where(main) h2:where(:not(dialog *))) { font-size: clamp(1.6rem, 3vw, 2.35rem); margin: 2.7rem 0 1rem; }
	 :global(:where(main) h3:where(:not(dialog *))) { font-size: 1.35rem; }
	main.reading:not(.project), main:has(> :global(.archive-page)) { padding-top: clamp(2rem, 5vw, 4.5rem); }
	main.reading :global(p), main.reading :global(li) { line-height: 1.75; }
	main.reading :global(a) { color: var(--accent); }
	main.reading :global(a:hover) { color: white; }
	main :global(.eyebrow) { font: 12px/1.5 var(--mono); text-transform: uppercase; letter-spacing: .11em; color: var(--ice); }
	@media(max-width: 840px) {
		.site { width: 90%; }
		header { flex-wrap: wrap; gap: 0; padding-top: .6rem; }
		nav { order: 3; width: 100%; margin-bottom: .25rem; }
		.links { justify-content: space-between; gap: .5rem; }
		footer { gap: 0 1.15rem; padding-block: 1.5rem; margin-top: 3.5rem; }
		footer span { width: 100%; }
		.brand { font-size: 1rem; gap: .45rem; }
		.brand img { width: 24px; height: 24px; }
		.tools { gap: .85rem; }
	}
	@media(max-width: 380px) { nav { font-size: .82rem; } }
	@media(max-width: 360px) { .tools { gap: .4rem; } .brand { font-size: .92rem; } }
</style>
