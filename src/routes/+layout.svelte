<script lang="ts">
	import { onDestroy } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { trackLink } from '#lib/analytics.ts';
	import { accents } from '#lib/edition/accent.ts';
	import { metadataFor } from '#lib/metadata.ts';
	import GameMenu from '#lib/components/GameMenu.svelte';
	import Stars from '#lib/components/Stars.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let turn = 0;
	const edition = (path = '') => path.startsWith('/work/') ? path.slice(6) : '';
	const metadata = $derived(metadataFor(page.url.pathname));

	onNavigate((navigation) => {
		if (
			navigation.from?.url.pathname === navigation.to?.url.pathname ||
			!document.startViewTransition ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) return;

		const current = ++turn;
		const from = navigation.from?.url.pathname;
		const to = navigation.to?.url.pathname;
		const slug = from === '/' ? edition(to) : to === '/' ? edition(from) : '';
		const art = Object.hasOwn(accents, slug) && document.querySelector<HTMLElement>(`[data-art="${slug}"]`);
		const bounds = art && art.getBoundingClientRect();
		const root = document.documentElement;
		if (bounds && bounds.top < innerHeight && bounds.bottom > 0) root.dataset.turn = slug;
		else delete root.dataset.turn;
		return new Promise<void>((resolve) => {
			const transition = document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
			transition.finished.finally(() => {
				if (turn === current) delete root.dataset.turn;
			}).catch(() => {});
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
	let sound = $state(false);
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
	}
	function toggleSound() {
		audio ??= new AudioContext();
		if (audio.state === 'suspended') void audio.resume();
		sound = !sound;
	}
	onDestroy(() => { void audio?.close(); });
</script>
<svelte:window onclick={(event) => { clickTone(event); trackLink(event); }} />

<svelte:head>
	<link rel="icon" type="image/svg+xml" sizes="any" href="/brand/rom.svg" />
	<link rel="icon" type="image/svg+xml" sizes="16x16" href="/brand/rom-16.svg" />
	<link rel="apple-touch-icon" href="/brand/touch.png" />
	<meta name="theme-color" content="#050508" />
	<title>{page.status >= 400 ? page.status + ' · Cosmic Archive' : metadata.title}</title>
	<meta name="description" content={metadata.description} />
	<link rel="canonical" href={metadata.url} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Luqmaan Sayed · Cosmic Archive" />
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
		<a href="/" class="brand" aria-label="Cosmic Archive home">
			<img src="/brand/rom.svg" width="36" height="36" alt="" />
			Cosmic Archive
		</a>
		<nav aria-label="Primary">
			{#each links as [label, href]}
				<a {href} aria-current={currentLink(href)}>{label}</a>
			{/each}
		</nav>
		<div class="tools">
			<button class="audio" aria-label="Interface sounds" aria-pressed={sound} onclick={toggleSound} title={sound ? 'Mute interface sounds' : 'Enable interface sounds'}>
				<svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" aria-hidden="true">{#each [4,10,16,10,4] as height, i}
					<path d="M{i*4+2} {10-height/2}v{height}" style:--beat="{i*42}ms" />
				{/each}</svg>
				{sound ? 'On' : 'Off'}
			</button>
			<GameMenu />
		</div>
	</header>
	<main style:--accent={accents[edition(page.url.pathname)] ?? 'var(--ice)'} id="main" tabindex="-1" class:reading={!['/', '/work', '/studio', '/shelf', '/work/earlier'].includes(page.url.pathname)}>
		{@render children()}
	</main>
	<footer>
		<span>© {new Date().getFullYear()} Luqmaan Sayed</span>
		<a href="/work/for-recruiters">For recruiters</a>
		<a href="/luqmaan-sayed-cv.pdf">CV ↗</a>
		<a href="mailto:hello@vedalken.dev">hello@vedalken.dev</a>
	</footer>
</div>

<style>
	:global(html[data-turn="plancheck"] [data-art="plancheck"]),
	:global(html[data-turn="toolmac"] [data-art="toolmac"]),
	:global(html[data-turn="ai-training"] [data-art="ai-training"]),
	:global(html[data-turn="ascii-image-generator"] [data-art="ascii-image-generator"]) {
		view-transition-name: project-art;
	}
	:global(::view-transition-group(project-art)) {
		animation-duration: 480ms;
		animation-timing-function: cubic-bezier(.22,.76,.15,1);
		z-index: 2;
	}
	:global(::view-transition-old(project-art)), :global(::view-transition-new(project-art)) {
		height: 100%;
		object-fit: cover;
		animation-duration: 360ms;
	}
	:global(html[data-turn]::view-transition-new(archive-page)) { animation-delay: 160ms; }
	:global(main) { view-transition-name: archive-page; }
	:global(::view-transition-old(root)),
	:global(::view-transition-new(root)) { animation: none; }
	:global(::view-transition-old(archive-page)) { animation: archive-leave 105ms ease-out both; }
	:global(::view-transition-new(archive-page)) { animation: archive-enter 205ms 65ms cubic-bezier(.22, 1, .36, 1) both; }
	@keyframes archive-leave { to { opacity: 0; } }
	@keyframes archive-enter { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } }
	@media (prefers-reduced-motion: reduce) {
		:global(::view-transition-old(archive-page)), :global(::view-transition-new(archive-page)) { animation: none; }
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
	nav { gap: clamp(1rem,2vw,2rem); font-size: .91rem; }
	nav a { position: relative; }
	nav a::after { content: ''; position: absolute; inset: auto 0 5px; height: 2px; background: var(--visor); transform: scaleX(0); transform-origin: left; }
	nav a[aria-current] { color: var(--ice); }
	nav a:is([aria-current],:focus-visible,:hover)::after { transform: scaleX(1); }
	.audio path { transform-origin: center; }
	.audio[aria-pressed=false] path { transform: scaleY(.32); }
	@media (prefers-reduced-motion: no-preference) {
		nav a::after { transition: transform 175ms ease-out; }
		.audio[aria-pressed=true] path { animation: beat 420ms var(--beat) ease-out backwards; }
		@keyframes beat { from { transform: scaleY(.32); } 45% { transform: scaleY(1.25); } }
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
	main.reading { max-width: 52rem; margin-inline: auto; }
	main { min-width: 0; }
	 :global(:where(main) h1:where(:not(dialog *))),  :global(:where(main) h2:where(:not(dialog *))),  :global(:where(main) h3:where(:not(dialog *))) { font-family: var(--display); line-height: 1.1; letter-spacing: -.04em; text-wrap: balance; }
	 :global(:where(main) h1:where(:not(dialog *))) { font-size: clamp(2.8rem, 6.5vw, 5.8rem); margin: 0 0 1.5rem; }
	 :global(:where(main) h2:where(:not(dialog *))) { font-size: clamp(1.6rem, 3vw, 2.35rem); margin: 2.7rem 0 1rem; }
	 :global(:where(main) h3:where(:not(dialog *))) { font-size: 1.35rem; }
	main.reading, main:has(> :global(.archive-page)) { padding-top: clamp(2rem, 5vw, 4.5rem); }
	main.reading :global(p), main.reading :global(li) { line-height: 1.75; }
	main.reading :global(a) { color: var(--accent); }
	main.reading :global(a:hover) { color: white; }
	main :global(.eyebrow) { font: 12px/1.5 var(--mono); text-transform: uppercase; letter-spacing: .11em; color: var(--ice); }
	@media(max-width: 840px) {
		.site { width: 90%; }
		header { flex-wrap: wrap; gap: 0; padding-top: .6rem; }
		nav { order: 3; width: 100%; justify-content: space-between; gap: .5rem; padding-bottom: .25rem; }
		footer { gap: 0 1.15rem; padding-block: 1.5rem; margin-top: 3.5rem; }
		footer span { width: 100%; }
		.brand { font-size: 1rem; gap: .45rem; }
		.brand img { width: 24px; height: 24px; }
		.tools { gap: .85rem; }
	}
	@media(max-width: 380px) { nav { font-size: .82rem; } }
	@media(max-width: 360px) { .tools { gap: .4rem; } .brand { font-size: .92rem; } }
</style>
