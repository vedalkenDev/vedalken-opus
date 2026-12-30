<script lang="ts">
	import { tick } from 'svelte';
	import { paint } from '#lib/edition/accent.ts';
	import Blueprint from '#lib/edition/Blueprint.svelte';

	type FindingId = 'occupancy' | 'address' | 'glazing' | 'stairs' | 'stormwater';
	type Finding = {
		id: FindingId;
		title: string;
		reference: string;
		issue: string;
		change: string;
		/** Percentage position on the drawing. Title block findings sit beside their own line instead. */
		pin?: [x: number, y: number];
	};

	const findings: Finding[] = [
		{
			id: 'occupancy',
			title: 'Occupancy',
			reference: 'SANS 10400 Part A',
			issue: 'The sheet doesn’t say how the building will be used. The other checks depend on it.',
			change: 'State the occupancy in the title block.'
		},
		{
			id: 'address',
			title: 'Site address',
			reference: 'Title block',
			issue: 'The title block says 12 Sample Road. The application form says 21.',
			change: 'Use one address on the title block, application and drawings.'
		},
		{
			id: 'glazing',
			title: 'Window glass',
			reference: 'SANS 10400 Part N',
			issue: 'The bedroom window has no glass size.',
			change: 'Write the glass dimensions next to the window.',
			pin: [18, 27]
		},
		{
			id: 'stairs',
			title: 'Stair dimensions',
			reference: 'SANS 10400 Part M',
			issue: 'The stair is drawn without a tread or riser size.',
			change: 'Write the tread (T) and riser (R) beside the stair.',
			pin: [41, 52]
		},
		{
			id: 'stormwater',
			title: 'Stormwater',
			reference: 'SANS 10400 Part R',
			issue: 'Nothing shows where stormwater goes once it leaves the roof.',
			change: 'Draw the route and label the direction of flow.',
			pin: [94, 64]
		}
	];

	let selected = $state<FindingId | undefined>('occupancy');
	let resolved = $state<FindingId[]>([]);
	let list: HTMLOListElement;
	const left = $derived(findings.length - resolved.length);

	function toggle(id: FindingId) {
		resolved = resolved.includes(id) ? resolved.filter((item) => item !== id) : [...resolved, id];
	}

	async function locate(id: FindingId) {
		selected = id;
		await tick();
		list.children[findings.findIndex((item) => item.id === id)].scrollIntoView({ block: 'nearest' });
	}

	function reset() {
		resolved = [];
		selected = 'occupancy';
	}
</script>

{#snippet pin(id: FindingId)}
	{@const index = findings.findIndex((item) => item.id === id)}
	{@const { title, pin: at } = findings[index]}
	<!-- A pointer shortcut to the list below, which holds the same controls for the keyboard. -->
	<button type="button" class="pin" class:placed={at} class:current={selected === id} class:fixed={resolved.includes(id)}
		style:left={at && `${at[0]}%`} style:top={at && `${at[1]}%`}
		tabindex="-1" aria-label="Show finding {index + 1}, {title}" onclick={() => locate(id)}>
		<span>{resolved.includes(id) ? '✓' : index + 1}</span>
	</button>
{/snippet}

<section class="review" style={paint('plancheck')} aria-label="Simulated plan review">
	<div class="bar">
		<strong>Sample house</strong>
		<span>Simulation · Fictional plan</span>
		<button type="button" disabled={!resolved.length} onclick={reset}>Reset sample</button>
	</div>
	<div class="layout">
		<div class="sheet">
			<div class="plan">
				<Blueprint />
				<svg class="fixes" viewBox="0 0 640 520" aria-hidden="true">
					{#if resolved.includes('glazing')}<text x="134" y="226">2100 × 1200</text>{/if}
					{#if resolved.includes('stairs')}<text x="132" y="274">T 280<tspan x="132" dy="1.3em">R 170</tspan></text>{/if}
					{#if resolved.includes('stormwater')}
						<path d="M606 150V470M597 456L606 472L615 456" />
						<text transform="translate(622 170) rotate(90)">Stormwater</text>
					{/if}
				</svg>
				{#each findings as finding (finding.id)}{#if finding.pin}{@render pin(finding.id)}{/if}{/each}
			</div>
			<dl>
				<div><dt>Occupancy</dt><dd class:corrected={resolved.includes('occupancy')}>{resolved.includes('occupancy') ? 'House' : 'Not stated'}</dd><dd>{@render pin('occupancy')}</dd></div>
				<div><dt>Application</dt><dd class:corrected={resolved.includes('address')}>{resolved.includes('address') ? '12' : '21'} Sample Road</dd><dd>{@render pin('address')}</dd></div>
			</dl>
		</div>
		<div class="report">
			<div class="count">
				<span role="status">{left ? `${left} of ${findings.length} left to fix` : 'All five fixed'}</span>
				<progress max={findings.length} value={resolved.length} aria-label="Findings fixed"></progress>
			</div>
			<ol bind:this={list}>
				{#each findings as finding, index (finding.id)}
					{@const open = selected === finding.id}
					{@const done = resolved.includes(finding.id)}
					<li class:done>
						<button type="button" class="row" aria-expanded={open} aria-controls="finding-{finding.id}"
							onclick={() => selected = open ? undefined : finding.id}>
							<span aria-hidden="true">{done ? '✓' : index + 1}</span>
							{finding.title}
							<small>{done ? 'Fixed' : 'To fix'}</small>
						</button>
						<div id="finding-{finding.id}" class="detail" hidden={!open}>
							<div class="reference">{finding.reference}</div>
							<p>{finding.issue}</p>
							<p><b>Change</b> {finding.change}</p>
							<button type="button" class="resolve" onclick={() => toggle(finding.id)}>{done ? 'Reopen finding' : 'Mark as fixed'}</button>
						</div>
					</li>
				{/each}
			</ol>
		</div>
	</div>
	<div class="note">{left ? 'Use these notes to review the drawing. Fixing them doesn’t mean the plan is approved.' : 'On a real plan, the competent person and owner would still review and sign the submission.'}</div>
</section>

<style>
	.review { --ground: var(--plate); --cream: var(--ink); --sheet: color-mix(in srgb, var(--plate) 97%, white); background: var(--ground); padding: 0 1rem; margin: 1.5rem 0 2.5rem; border-block: 1px solid var(--line); }
	.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1rem; font: var(--text-xs)/1.5 var(--mono); color: var(--muted); }
	.bar strong { font: 600 var(--text-h4) var(--display); color: var(--cream); }
	.bar button { margin-left: auto; }
	button { min-height: 44px; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
	button:disabled { opacity: .45; cursor: default; }
	.bar button:enabled { color: var(--cream); text-decoration: underline; text-underline-offset: .3em; }
	.layout { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 1.5rem; align-items: start; }
	.sheet { background: linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--ink) 5%, transparent) 1px, transparent 1px), var(--sheet); background-size: 28px 28px; color: var(--ink); }
	.plan { position: relative; margin: 1rem .75rem .5rem; }
	.plan :global(svg) { display: block; width: 100%; height: auto; }
	.plan :global(svg > g:last-child) { display: none; }
	.plan .fixes { position: absolute; inset: 0; fill: var(--accent); stroke: none; font: 600 17px var(--mono); }
	.fixes path { fill: none; stroke: var(--accent); stroke-width: 3; }
	.fixes text { paint-order: stroke; stroke: var(--sheet); stroke-width: 6px; stroke-linejoin: round; }
	.sheet dl { margin: 0; border-top: 1px solid color-mix(in srgb, var(--ink) 50%, transparent); background: var(--sheet); font: var(--text-xs)/1.4 var(--mono); }
	.sheet dl div { display: grid; grid-template-columns: 6.5rem 1fr 44px; align-items: center; padding-left: .75rem; }
	.sheet dl div + div { border-top: 1px solid color-mix(in srgb, var(--ink) 25%, transparent); }
	.sheet dd { margin: 0; color: #fff; }
	.sheet dd.corrected { color: var(--accent); }
	.pin { display: grid; place-items: center; width: 44px; }
	.pin.placed { position: absolute; transform: translate(-50%, -50%); }
	.pin span { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid #fff; background: var(--ground); color: #fff; font: 600 var(--text-sm) var(--mono); }
	.pin.fixed span { background: var(--accent); border-color: var(--ground); color: var(--ground); }
	.pin.current span { box-shadow: 0 0 0 2px var(--ground), 0 0 0 4px var(--accent); }
	.count { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 44px; font: var(--text-sm) var(--mono); color: var(--cream); }
	progress { appearance: none; width: 6rem; height: 4px; border: 0; background: var(--line); }
	progress::-webkit-progress-bar { background: var(--line); }
	progress::-webkit-progress-value { background: var(--accent); }
	progress::-moz-progress-bar { background: var(--accent); }
	ol { list-style: none; margin: 0; padding: 0; }
	li { border-top: 1px solid var(--line); scroll-margin-block: 1rem; }
	.row { display: grid; grid-template-columns: 1.5rem 1fr auto; align-items: center; width: 100%; text-align: left; font: 550 var(--text-base) var(--display); color: var(--cream); }
	.row > span { font: var(--text-sm) var(--mono); color: var(--accent); }
	.row small { font: var(--text-xs) var(--mono); color: var(--muted); }
	.row:hover, .row[aria-expanded=true] { color: var(--accent); }
	.done small { color: var(--accent); }
	.detail { padding: 0 0 .5rem 1.5rem; font-size: var(--text-md); color: var(--muted); }
	.detail p { margin: .4rem 0; line-height: 1.55; }
	.reference { font: var(--text-xs) var(--mono); }
	b { display: block; font: var(--text-xs) var(--mono); color: var(--cream); }
	.resolve { margin-top: .25rem; padding-inline: 1rem; border: 1px solid var(--accent); color: var(--accent); font-size: var(--text-md); }
	.resolve:hover { background: var(--accent); color: var(--ground); }
	.note { margin-top: 1rem; padding-block: .75rem; border-top: 1px solid var(--line); font: var(--text-xs)/1.5 var(--mono); color: var(--muted); }
	@media (max-width: 700px) {
		.layout { grid-template-columns: minmax(0, 1fr); gap: .75rem; }
		.bar span { order: 3; width: 100%; padding-bottom: .6rem; }
		.plan .fixes { font-size: 20px; }
	}
</style>
