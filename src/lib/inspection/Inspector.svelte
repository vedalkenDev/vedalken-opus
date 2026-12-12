<script lang="ts">
	import { tick } from 'svelte';
	import { views } from './views';

	let { slug }: { slug: string } = $props();
	let dialog = $state<HTMLDialogElement>();
	let viewport = $state<HTMLDivElement>();
	let view = $state(0);
	let selected = $state(0);
	let zoom = $state(1);
	let grid = $state(false);
	let notes = $state(true);

	const options = $derived(views[slug]);
	const shot = $derived(options?.[view] ?? options?.[0]);
	const note = $derived(shot?.notes[selected]);
	const cropX = $derived(note[0] < 22 ? 0 : note[0] >= 75 ? 100 : (note[0] - 20) / .6);
	const cropY = $derived(note[1] < 24 ? 0 : note[1] >= 78 ? 100 : (note[1] - 22) / .56);

	const typeNotes: Record<string, string> = {
		plancheck: 'Type hierarchy · Bright task names sit above quieter references. The longer instruction gets its own line.',
		toolmac: 'Type hierarchy · Oversized offers compete for attention, so the compact navigation stays on one dark band.',
		'ai-training': 'Type hierarchy · Compare the small file labels in the kit with the large titles designed to read across a room.',
		'ascii-image-generator': 'Type hierarchy · The active tab and the export button use amber. Smaller labels describe the proof, its dimensions and the controls.'
	};

	async function centre() {
		await tick();
		if (!dialog?.open || !viewport) return;
		viewport.scrollTo({
			left: viewport.scrollWidth * note[0] / 100 - viewport.clientWidth / 2,
			top: viewport.scrollHeight * note[1] / 100 - viewport.clientHeight / 2
		});
	}

	function choose(index: number) {
		selected = (index + shot.notes.length) % shot.notes.length;
		if (zoom > 1) centre();
	}
</script>

{#snippet switcher()}
	{#if options.length > 1}
		<div class="switcher" role="group" aria-label="Screenshot">
			{#each options as item, index}
				<button type="button" aria-pressed={index === view} onclick={() => {
					view = index;
					selected = 0;
					zoom = 1;
					centre();
				}}>{item.label}</button>
			{/each}
		</div>
	{:else}
		<span>{shot.label}</span>
	{/if}
{/snippet}

{#snippet picture(expanded: boolean)}
	<div class="picture" style:aspect-ratio={shot.width + ' / ' + shot.height}
		style:width={expanded ? `min(${zoom * 100}%, ${zoom * 58 * shot.width / shot.height}dvh)` : undefined}
		class:portrait={shot.height > shot.width && !expanded}
		style:--x="{cropX}%" style:--y="{cropY}%">
		<img src="/work/{slug}/{shot.file}" alt={shot.alt} width={shot.width} height={shot.height} loading="lazy" />
		{#if expanded && grid}
			{#each shot.columns as x}
				<i class="column" style:left="{x}%"></i>
			{/each}
			{#each shot.rows as y}
				<i class="row" style:top="{y}%"></i>
			{/each}
		{/if}
		{#if !expanded || notes}
			{#each shot.notes as [x, y, title], index}
				<button type="button" class="pin" style:--point="{x}cqw" style:--position="{x}%" style:top="clamp(22px, {y}%, 100% - 22px)" class:right={x > 55}
					aria-label="Note {index + 1} · {title}" aria-pressed={selected === index}
					onclick={() => choose(index)}>
					<span>{index + 1}</span>
				</button>
			{/each}
		{/if}
	</div>
{/snippet}

{#snippet caption()}
	<div class="caption">
		<div aria-live="polite" aria-atomic="true">
			<div class="title"><span>0{selected + 1} / 0{shot.notes.length}</span> {note[2]}</div>
			<div class="copy">{note[3]}</div>
		</div>
		<div class="arrows">
			<button type="button" aria-label="Previous note" onclick={() => choose(selected - 1)}>←</button>
			<button type="button" aria-label="Next note" onclick={() => choose(selected + 1)}>→</button>
		</div>
	</div>
{/snippet}

{#if shot}
	<section class="inspector {slug}" aria-label="Design inspection">
		<div class="bar">
			<strong>Design notes</strong>
			{@render switcher()}
			<button class="action" type="button" aria-haspopup="dialog" onclick={() => {
				zoom = 1;
				notes = true;
				dialog?.showModal();
				centre();
			}}>
				<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
					<path d="M1 6V1H6 M10 1H15V6 M15 10V15H10 M6 15H1V10"/>
				</svg>
				Expand
			</button>
		</div>
		<div class="stage board" data-art={slug}>
			{@render picture(false)}
		</div>
		{#if slug === 'plancheck'}
			<div class="source">{view === 0 ? 'Product demo · 00:15 · Checklist detail' : 'Product demo · Drawing blurred for privacy'}</div>
		{/if}
		{@render caption()}

		<dialog bind:this={dialog} aria-label="Design inspection">
			<div class="bar">
				{@render switcher()}
				<button class="action" type="button" onclick={() => dialog?.close()}>Close ×</button>
			</div>
			<div class="controls">
				<button type="button" aria-pressed={notes} onclick={() => notes = !notes}>Notes</button>
				<button type="button" aria-pressed={grid} onclick={() => grid = !grid}>Grid</button>
				<div class="zoom">
					<button type="button" aria-label="Zoom out" disabled={zoom === 1}
						onclick={() => { zoom /= 2; centre(); }}>−</button>
					<span aria-live="polite">{zoom}×</span>
					<button type="button" aria-label="Zoom in" disabled={zoom === 4}
						onclick={() => { zoom *= 2; centre(); }}>+</button>
				</div>
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need a scroll target when the screenshot is zoomed.) -->
			<div class="stage viewport" bind:this={viewport} role="region" aria-label="Scrollable screenshot" tabindex="0">
				{@render picture(true)}
			</div>
			<div class="source">{shot.width} × {shot.height} px · Pins and grid added for analysis</div>
			{#if notes}
				{@render caption()}
				<div class="source">{typeNotes[slug]}</div>
			{/if}
		</dialog>
	</section>
{/if}

<style>
	.inspector {
		margin: 0 0 2.25rem;
		border-block: 1px solid var(--line);
		--ink: #050508;
		--highlight: var(--accent, var(--ice));
	}
	.bar, .controls, .switcher, .zoom, .arrows, .action {
		display: flex;
		align-items: center;
	}
	.bar, .controls, .source {
		font: .78rem/1.5 var(--mono);
		color: var(--muted);
	}
	.bar, .controls {
		flex-wrap: wrap;
		gap: 0 .5rem;
		padding-block: .35rem;
	}
	.bar strong {
		font: 600 1.1rem var(--display);
		margin-right: .65rem;
		color: var(--cream);
	}
	button {
		background: none;
		border: none;
		font: inherit;
		color: inherit;
		min-height: 44px;
		min-width: 44px;
		padding: 0 .6rem;
		cursor: pointer;
	}
	button:disabled { opacity: .4; cursor: default; }
	button:enabled:hover, .action { color: var(--cream); }
	button[aria-pressed=true]:not(.pin) {
		color: var(--highlight);
		box-shadow: inset 0 -2px var(--highlight);
	}
	.action, .zoom { margin-left: auto; gap: .5rem; }
	.action { padding-right: .25rem; }
	.board { padding: clamp(1.2rem,3.2vw,3rem) 11%; }
	.board .picture { box-shadow: 0 12px 40px #0006; }
	.plancheck .board { background: linear-gradient(#91c6ff36 1px,transparent 1px),linear-gradient(90deg,#91c6ff36 1px,transparent 1px),#163b9a; background-size: 28px 28px; }
	.toolmac .board { background: #ff6425; }
	.ai-training .board { background: #b7a9ed; }
	.ascii-image-generator .board { background: repeating-linear-gradient(45deg,#16282d 0 1px,#0c1616 1px 5px); }
	.stage { background: #101116; overflow: hidden; }
	.picture { position: relative; margin-inline: auto; }
	.portrait { max-width: 180px; }
	img { display: block; width: 100%; height: 100%; }
	.pin {
		position: absolute;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		padding: 0;
	}
	.pin span {
		display: grid;
		place-items: center;
		width: 29px;
		height: 29px;
		border-radius: 50%;
		color: white;
		background: var(--ink);
		border: 1.5px solid white;
		box-shadow: 0 0 0 2px #050508ad, 0 2px 10px #05050870;
		font: 600 .85rem var(--mono);
	}
	.pin[aria-pressed=true] span, .pin:hover span {
		background: var(--highlight);
		color: var(--ink);
		border-color: var(--ink);
		box-shadow: 0 0 0 2px white, 0 0 0 5px #05050880;
	}
	.pin { border: 1px dashed #fff; border-radius: 50%; box-shadow: 0 0 0 1px #0008; }
	.pin span { position: absolute; left: -26px; top: 6px; }
	.pin.right span { left: auto; right: -26px; }
	dialog .pin { left: clamp(22px, var(--position), 100% - 22px); }
	.board .picture { container-type: inline-size; }
	.board .pin { left: -32px; border: none; box-shadow: none; }
	.board .pin.right { left: calc(100% + 32px); }
	.board .pin span, .board .pin.right span { position: static; }
	.board .pin::before {
		content: '';
		position: absolute;
		left: calc(54px + var(--point));
		transform: translateX(-50%);
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 2px solid var(--highlight);
		box-shadow: 0 0 0 1px #0006;
		opacity: 0;
		pointer-events: none;
	}
	.board .pin.right::before { left: calc(var(--point) - 100cqw - 10px); }
	.board .pin:is([aria-pressed=true],:hover,:focus-visible)::before { opacity: 1; }
	.board .pin:focus-visible { outline: 2px solid white; }
	dialog .pin[aria-pressed=true] { border: 2px solid var(--highlight); }
	.pin:focus-visible { outline-offset: -3px; }
	.caption {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: .8rem;
		padding: 1.2rem 0;
	}
	.title { font: 600 1.15rem/1.4 var(--display); }
	.title span { color: var(--highlight); font: .78rem var(--mono); margin-right: .55rem; white-space: nowrap; }
	.copy { margin-top: .4rem; color: var(--muted); font-size: .96rem; line-height: 1.6; max-width: 68ch; }
	.arrows { align-self: start; font-size: 1.2rem; }
	.arrows button { border: 1px solid var(--line); }
	.arrows button + button { border-left: none; }
	.arrows button:hover { background: var(--line); }
	dialog {
		margin: auto;
		padding: 0 clamp(.65rem, 2vw, 1.5rem);
		background: var(--ink);
		color: var(--cream);
		border: 1px solid var(--line);
		width: min(96vw, 80rem);
		max-width: 100vw;
		max-height: 96dvh;
		box-sizing: border-box;
		overscroll-behavior: contain;
	}
	dialog::backdrop { background: #050508e8; }
	:global(html:has(dialog[open])) { overflow: hidden; }
	.controls { border-top: 1px solid var(--line); }
	.zoom button { font-size: 1.25rem; }
	.viewport { overflow: auto; max-height: 58dvh; }
	.viewport:focus-visible { outline-offset: -2px; }
	.source { padding-block: .6rem; font-size: .72rem; }
	dialog .caption { border-top: 1px solid var(--line); }
	i { position: absolute; background: var(--highlight); pointer-events: none; box-shadow: 0 0 1px 1px #05050880; }
	.column { top: 0; height: 100%; width: 1px; }
	.row { left: 0; width: 100%; height: 1px; }
	@media (max-width: 700px) {
		.board { padding: .7rem; }
		.board .picture:not(.portrait) { height: clamp(215px,60vw,310px); overflow: hidden; aspect-ratio: auto !important; }
		.board .picture:not(.portrait) img { width: min(268%, 960px); height: auto; max-width: none; position: absolute; top: var(--y); left: var(--x); transform: translate(calc(-1 * var(--x)), calc(-1 * var(--y))); }
		.board .picture:not(.portrait) .pin { display: none; }
		.plancheck .board .picture:not(.portrait) img { width: min(230%, 900px); }
		@media (prefers-reduced-motion: no-preference) {
			.board .picture img { transition: transform .28s ease-out, left .28s ease-out, top .28s ease-out; }
		}
		.controls button, .switcher button { padding-inline: .45rem; }
		dialog .bar { gap: 0; }
		dialog .bar .action { padding-inline: .2rem; }
		.bar, .controls { font-size: .72rem; }
	}
	@media (max-width: 540px) {
		.bar:has(strong) .switcher { order: 3; width: 100%; }
		.caption { grid-template-columns: 1fr; gap: .5rem; }
		.arrows { justify-self: end; }
		.pin span { width: 23px; height: 23px; top: 0; left: 0; font-size: .75rem; }
		.zoom { gap: 0; }
		.controls { gap: 0; }
	}
</style>
