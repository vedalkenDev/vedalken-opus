<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { metadataFor } from '#lib/metadata.ts';
	import { workGroups } from '#lib/projects.ts';

	type Item = { group: string; label: string; note: string; href: string; detail: string; image?: string; tint: string; glyph?: string; words?: string; copy?: string };

	const email = 'hello@vedalken.dev';
	// Matches the ground each project object was rendered on.
	const tints: Record<string, string> = { plancheck: '#191918', toolmac: '#ff6322', 'ai-training': '#b7a9ed', 'leaflet-to-feed': '#c4202e', 'ascii-image-generator': '#000', neomedic: '#86c5d5', 'ah-grocers': '#ffba52' };
	const view = (label: string, href: string, note: string, art: string, words = '') =>
		({ group: 'Pages', label, href, note, words, detail: metadataFor(href.split('#')[0] || '/').description, image: `/index/${art}.webp`, tint: '#050508' });

	const items: Item[] = [
		...workGroups.flatMap(({ title, items }) => items.map((item) => ({
			group: 'Work', label: item.title, note: item.discipline, href: item.href, detail: item.result ?? item.summary,
			image: `/work/objects/${item.slug}.webp`, tint: tints[item.slug], words: `${title} ${item.summary}`
		}))),
		view('Home', '/', 'Start here', 'home', 'helmet arcade'),
		view('All work', '/work', 'Full archive', 'work', 'projects portfolio'),
		view('Applied AI', '/ai', 'Tools and training', 'ai', 'agents claude mip brands'),
		view('Studio practice', '/studio', 'How I work', 'studio', 'design'),
		{ ...view('Agent workbench', '/studio#workbench', 'Try it', 'starter-kit', 'demo ai review'), detail: 'Give an agent a fictional studio job, check its draft and decide if it’s ready to send.' },
		view('About', '/about', 'Experience', 'about', 'bio history education'),
		view('Shelf', '/shelf', 'My books', 'shelf', 'library reading dune'),
		{ ...view('For recruiters', '/work/for-recruiters', 'CVs and Figma', 'recruiters', 'hire hiring job resume'), group: 'Hire me' },
		{ ...view('Engineering CV', '/cv/fde', 'Forward deployed', 'cv-fde', 'resume fde pdf'), group: 'Hire me' },
		{ ...view('Web CV', '/cv/web', 'Design and development', 'cv-web', 'resume pdf'), group: 'Hire me' },
		{ group: 'Hire me', label: 'Write to me', note: 'Contact form', href: '/#contact', detail: 'Fill in the blanks and send me a letter.', tint: '#050508', glyph: '@', words: 'contact message email' },
		{ group: 'Hire me', label: 'Copy my email', note: email, href: `mailto:${email}`, copy: email, detail: `Copies ${email} so you can paste it anywhere.`, tint: '#050508', glyph: '@', words: 'contact address' }
	];

	let menu: HTMLDialogElement | undefined = $state();
	let field: HTMLInputElement | undefined = $state();
	let list: HTMLDivElement | undefined = $state();
	let query = $state('');
	let selected = $state(0);
	let opened = $state(false);
	let warm = $state(false);
	let quick = $state(false);
	let copied = $state('');
	let shortcut = $state('Ctrl K');

	onMount(() => {
		if (/Mac/.test(navigator.platform) || /Mac OS X/.test(navigator.userAgent)) shortcut = '⌘K';
		// The tiles are tiny. Fetch them once the page is quiet, so the first open is complete.
		const later = setTimeout(() => warm = true, 2500);
		return () => clearTimeout(later);
	});

	/** Lower is better. Every word has to turn up somewhere. */
	function rank(item: Item, words: string[]) {
		const label = item.label.toLowerCase(), rest = `${item.note} ${item.group} ${item.words ?? ''}`.toLowerCase();
		let score = 0;
		for (const word of words) {
			if (label.startsWith(word)) continue;
			if (label.includes(` ${word}`)) score += 1;
			else if (label.includes(word)) score += 2;
			else if (rest.startsWith(word) || rest.includes(` ${word}`)) score += 4;
			else return Infinity;
		}
		return score;
	}
	// The best match comes first, and brings its group with it.
	const groups = $derived.by(() => {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		const found = items.map((item) => ({ item, score: rank(item, words) })).filter(({ score }) => score < Infinity).sort((a, b) => a.score - b.score);
		return [...new Set(found.map(({ item }) => item.group))].map((name) => ({ name, items: found.filter(({ item }) => item.group === name).map(({ item }) => item) }));
	});
	const results = $derived(groups.flatMap((group) => group.items));
	const current = $derived(results[selected]);

	function open(byKeyboard: boolean) {
		query = '';
		selected = 0;
		copied = '';
		quick = byKeyboard;
		opened = warm = true;
		menu?.showModal();
		list?.scrollTo(0, 0);
		// On a touch screen the keyboard would cover the list, so wait for a tap.
		if (!byKeyboard && matchMedia('(pointer: coarse)').matches) menu?.focus();
		else field?.focus();
	}
	const tile = (image = '') => '/index/tiles' + image.slice(image.lastIndexOf('/'));
	const close = () => menu?.close();
	// A page that finishes loading resets focus, even when the index opened in the meantime.
	afterNavigate(() => { if (menu?.open && quick) field?.focus(); });

	function onGlobalKey(event: KeyboardEvent) {
		if (event.repeat || !(event.ctrlKey || event.metaKey) || event.altKey || event.code !== 'KeyK') return;
		if (menu?.open) {
			event.preventDefault();
			close();
			return;
		}
		if (event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
		event.preventDefault();
		open(true);
	}

	async function move(to: number) {
		if (!results.length) return;
		selected = (to + results.length) % results.length;
		await tick();
		if (selected === 0) list?.scrollTo(0, 0);
		else list?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
	}
	function onMenuKey(event: KeyboardEvent) {
		if (event.isComposing) return;
		const target = event.target as HTMLElement;
		if (event.key === 'ArrowDown') move(selected + 1);
		else if (event.key === 'ArrowUp') move(selected - 1);
		else if (event.key === 'PageDown') move(Math.min(selected + 6, results.length - 1));
		else if (event.key === 'PageUp') move(Math.max(selected - 6, 0));
		else if (event.key === 'Enter' && !target.closest('button, a')) list?.querySelector<HTMLElement>('[aria-selected=true]')?.click();
		else {
			// Typing always searches, wherever focus is.
			if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) field?.focus();
			return;
		}
		event.preventDefault();
	}

	async function choose(event: MouseEvent, item: Item) {
		if (!item.copy) {
			if (!(event.ctrlKey || event.metaKey || event.shiftKey)) close();
			return;
		}
		event.preventDefault();
		try {
			await navigator.clipboard.writeText(item.copy);
			copied = 'Copied';
		} catch {
			location.href = item.href;
		}
	}
</script>

<svelte:window onkeydown={onGlobalKey} />

<button type="button" class="shortcut" aria-keyshortcuts="Control+K Meta+K" aria-haspopup="dialog" aria-controls="site-index" onpointerenter={() => warm = true} onclick={(event) => open(event.detail === 0)}>
	Index <kbd aria-hidden="true">{shortcut}</kbd>
</button>

<!-- The search field inside owns the keyboard. A click on the dialog itself is a click on the backdrop. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog bind:this={menu} id="site-index" class:quick tabindex="-1" aria-label="Site index" onkeydown={onMenuKey} onclose={() => opened = false} onclick={(event) => { if (event.target === menu) close(); }}>
	<div class="panel">
		<div class="search">
			<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.5 4.5" /></svg>
			<input bind:this={field} bind:value={query} oninput={() => { selected = 0; copied = ''; list?.scrollTo(0, 0); }}
				type="text" role="combobox" aria-label="Search the site" aria-expanded="true" aria-controls="index-results" aria-autocomplete="list"
				aria-activedescendant={current ? `index-${items.indexOf(current)}` : undefined}
				placeholder="Where to?" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" />
			<button type="button" class="esc" onclick={close} aria-label="Close index"><span>Esc</span><span>Close</span></button>
		</div>
		<div class="body">
			<div class="list" id="index-results" role="listbox" aria-label="Results" bind:this={list}>
				{#each groups as group (group.name)}
					<div role="group" aria-label={group.name}>
						<div class="group" aria-hidden="true">{group.name}</div>
						{#each group.items as item (item.label)}
							{@const on = item === current}
							{@const here = !item.href.includes('#') && item.href === page.url.pathname}
							<a id="index-{items.indexOf(item)}" role="option" aria-selected={on} tabindex="-1" href={item.href}
								onpointermove={() => { if (!on) { selected = results.indexOf(item); copied = ''; } }}
								onclick={(event) => choose(event, item)}>
								<span class="tile" style:background={item.tint}>
									{#if item.glyph}<i>{item.glyph}</i>{:else if warm}<img src={tile(item.image)} alt="" width="40" height="40" decoding="async" />{/if}
								</span>
								<span class="label">{item.label}</span>
								<small>{here ? 'You’re here' : item.copy && copied ? copied : item.note}</small>
							</a>
						{/each}
					</div>
				{/each}
			</div>
			{#if current}
				<div class="preview" aria-hidden="true" style:background={current.tint}>
					{#key current}
						<div class="art">{#if current.glyph}<i>{current.glyph}</i>{:else if opened}<img class="soft" src={tile(current.image)} alt="" /><img src={current.image} alt="" />{/if}</div>
						<div class="caption"><strong>{current.label}</strong><p>{current.detail}</p></div>
					{/key}
				</div>
			{:else}
				<div class="empty">
					<strong>Nothing for “{query}”</strong>
					<p>Try a project, a page or “CV”. Or <a href="mailto:{email}">ask me</a>.</p>
					<button type="button" onclick={() => { query = ''; field?.focus(); }}>Clear search</button>
				</div>
			{/if}
		</div>
		<div class="keys" class:idle={!current} aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> Move</span><span><kbd>↵</kbd> {current?.copy ? 'Copy' : 'Open'}</span></div>
		<p class="sr" role="status">{copied || (query ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : '')}</p>
	</div>
</dialog>

<style>
	dialog { width: min(56rem, calc(100vw - 2rem)); max-width: none; max-height: none; margin: min(14vh, 8rem) auto auto; padding: 0; border: 0; background: none; color: var(--cream); font: 1rem/1.4 Inter, Arial, sans-serif; overflow: visible; }
	dialog:focus { outline: none; }
	dialog::backdrop { background: #050508c7; backdrop-filter: blur(6px); }
	:global(html:has(#site-index[open])) { overflow: hidden; }
	/* Keeps the page still where the scrollbar takes up room. */
	@media (pointer: fine) { :global(html:has(#site-index[open])) { scrollbar-gutter: stable; } }
	.panel { position: relative; display: flex; flex-direction: column; height: min(34rem, 74dvh); overflow: hidden; background: #0d1017; border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 2rem 6rem #000c; }
	/* The visor, as a strip of light along the top edge. */
	.panel::before { content: ''; flex: none; height: 3px; background: linear-gradient(90deg, #8a5ce0, #4277a2, #3fb6af, #91b9ec, #c18d5d, #d96350); }

	.search { flex: none; display: flex; align-items: center; gap: .9rem; padding: 0 1.1rem; border-bottom: 1px solid var(--line); }
	.search svg { flex: none; width: 20px; fill: none; stroke: var(--muted); stroke-width: 1.8; stroke-linecap: round; }
	input { flex: 1; min-width: 0; height: 4rem; padding: 0; border: 0; outline: 0; background: none; color: inherit; caret-color: var(--teal); font: 500 1.35rem var(--display); letter-spacing: -.03em; }
	input::placeholder { color: var(--muted); opacity: .8; }

	.body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 19rem; }
	.list { overflow-y: auto; overscroll-behavior: contain; padding: .35rem .6rem .8rem; scroll-padding-block: 2.4rem .6rem; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
	.group { padding: .8rem .6rem .4rem; color: var(--muted); font: 600 .8rem var(--display); }
	[role=option] { display: flex; align-items: center; gap: .85rem; min-height: 54px; padding: 0 .75rem 0 .5rem; border-radius: 9px; color: inherit; text-decoration: none; }
	[role=option][aria-selected=true] { background: #202633; }
	.tile { flex: none; display: grid; place-items: center; width: 40px; height: 40px; overflow: hidden; border-radius: 7px; box-shadow: inset 0 0 0 1px #ffffff1f; }
	img { display: block; width: 100%; height: 100%; object-fit: cover; }
	i { font: 600 1.35rem/1 var(--display); background: linear-gradient(120deg, #8a5ce0, #3fb6af 50%, #d96350); background-clip: text; color: transparent; }
	.label { flex: none; font-weight: 550; }
	small { margin-left: auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: .84rem; }

	.preview { position: relative; overflow: hidden; display: flex; flex-direction: column; }
	.art { overflow: hidden; flex: 1; min-height: 0; display: grid; place-items: center; }
	.art img { grid-area: 1 / 1; min-height: 0; object-fit: contain; }
	.art .soft { filter: blur(6px); }
	/* The filter would otherwise paint it over the sharp picture. */
	.art img:last-child { position: relative; z-index: 1; }
	.art i { font-size: 11rem; padding-bottom: 2rem; }
	.caption { flex: none; min-height: 9.5rem; box-sizing: border-box; padding: 1rem 1.15rem; background: #0d1017; border-top: 1px solid var(--line); }
	.caption strong, .empty strong { font: 600 1.25rem/1.2 var(--display); letter-spacing: -.035em; }
	.caption p, .empty p { margin: .45rem 0 0; color: var(--muted); font-size: .89rem; line-height: 1.5; text-wrap: pretty; }
	.empty { grid-column: 1 / -1; grid-row: 1; align-self: center; justify-self: center; text-align: center; padding: 1rem; overflow-wrap: anywhere; }
	.empty button { min-height: 44px; margin-top: .6rem; padding: 0 1rem; border: 1px solid var(--line); border-radius: 8px; background: none; color: inherit; font: inherit; }

	.keys { flex: none; display: flex; gap: 1.4rem; padding: .6rem 1.1rem; border-top: 1px solid var(--line); color: var(--muted); font-size: .8rem; }
	.keys span { display: flex; align-items: center; gap: .3rem; }
	kbd, .esc { font: 11px/1 var(--mono); color: var(--muted); border: 1px solid var(--line); border-radius: 5px; padding: .3rem .4rem; background: none; }
	.keys.idle { visibility: hidden; }
	.esc { position: relative; }
	.esc span + span { display: none; }
	@media (pointer: coarse) { .esc span { display: none; } .esc span + span { display: inline; } }
	.esc::after { content: ''; position: absolute; inset: -12px -10px; }
	.esc:hover { color: var(--cream); }
	.sr { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); }

	.shortcut { display: flex; align-items: center; gap: .6rem; min-height: 44px; color: var(--muted); background: transparent; border: 0; padding: 0; font: 12px var(--mono); }
	.shortcut:hover, .shortcut:hover kbd { color: var(--ice); }
	@media (max-width: 940px) { .shortcut kbd { display: none; } }

	@media (max-width: 760px) {
		dialog { width: 100%; margin: auto 0 0; }
		.panel { height: 86dvh; border-radius: 16px 16px 0 0; border-width: 1px 0 0; }
		.body { grid-template-columns: minmax(0, 1fr); }
		.preview, .keys { display: none; }
		.list { padding-bottom: calc(1rem + env(safe-area-inset-bottom)); }
	}
	/* Opened with a key it's simply there. Opened with a pointer it arrives. */
	@media (prefers-reduced-motion: no-preference) {
		dialog[open]:not(.quick) .panel { animation: arrive 200ms cubic-bezier(.23, 1, .32, 1); }
		dialog[open]:not(.quick)::backdrop { animation: dim 160ms ease-out; }
		[role=option]:active { transform: scale(.985); }
	}
	@keyframes arrive { from { opacity: 0; transform: translateY(10px) scale(.985); } }
	@keyframes dim { from { opacity: 0; } }
</style>
