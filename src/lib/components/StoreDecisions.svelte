<script lang="ts">
	type DecisionId = 'opening' | 'finding' | 'trade' | 'search';
	type Decision = {
		id: DecisionId;
		label: string;
		question: string;
		options: string[];
		launched: string;
		reason: string;
		shot: { file: string; width: number; height: number; alt: string };
		/** Region of the screenshot to show, in source pixels. Every crop shares one aspect ratio. */
		crop: { x: number; y: number; width: number };
	};

	const storefront = { file: 'storefront.webp', width: 1440, height: 980 };
	const mobile = { file: 'mobile.webp', width: 780, height: 2600 };

	const decisions: Decision[] = [
		{
			id: 'opening',
			label: 'Opening layout',
			question: 'Should the opening section be symmetrical?',
			options: ['Symmetrical', 'Asymmetrical'],
			launched: 'Asymmetrical',
			reason: 'I started with a symmetrical section. When I went back to Toolmac’s brand principles, I realised symmetry was my assumption. The uneven grid felt more like them.',
			shot: { ...storefront, alt: 'Toolmac homepage with a wide centre banner that ends lower than the banners on either side.' },
			crop: { x: 0, y: 112, width: 1440 }
		},
		{
			id: 'finding',
			label: 'Finding a tool',
			question: 'How should shoppers start looking for a tool?',
			options: ['By category', 'By brand', 'Either one'],
			launched: 'Either one',
			reason: 'Some customers knew the manufacturer. Others knew which tool they needed. I put the two menus side by side and gave each brand its own page.',
			shot: { ...storefront, alt: 'Categories and Brands menus side by side under the Toolmac logo and search.' },
			crop: { x: 0, y: 0, width: 760 }
		},
		{
			id: 'trade',
			label: 'Trade buyers',
			question: 'Where should a bulk buyer go?',
			options: ['Through the retail checkout', 'Straight to a person'],
			launched: 'Straight to a person',
			reason: 'Bulk buyers still needed to talk to someone. The homepage has a callout with the sales address, and the footer links to a credit application.',
			shot: { ...mobile, alt: 'Mobile callout for B2B customers looking for bulk pricing, with the Toolmac sales address.' },
			crop: { x: 0, y: 808, width: 780 }
		},
		{
			id: 'search',
			label: 'Phone search',
			question: 'Where should search go on a phone?',
			options: ['Inside the menu', 'On its own row'],
			launched: 'On its own row',
			reason: 'Product names are long. A full-width row under the logo leaves room to type one, and the menu folds into the corner.',
			shot: { ...mobile, alt: 'Mobile header with the menu, logo and basket above a full-width search field.' },
			crop: { x: 0, y: 0, width: 780 }
		}
	];

	let selected = $state<DecisionId>('opening');
	let answers = $state<Partial<Record<DecisionId, string>>>({});
	const decision = $derived(decisions.find((item) => item.id === selected)!);
	const answer = $derived(answers[selected]);
</script>

<section class="decisions" aria-label="Store decisions">
	<div class="tabs" role="group" aria-label="Decision">
		{#each decisions as item (item.id)}
			<button type="button" aria-pressed={selected === item.id} onclick={() => selected = item.id}>{item.label}</button>
		{/each}
	</div>
	<div class="body">
		<div class="call">
			<h3>{decision.question}</h3>
			<div class="options" role="group" aria-label={decision.question}>
				{#each decision.options as option (option)}
					<button type="button" aria-pressed={answer === option} onclick={() => answers[selected] = option}>{option}</button>
				{/each}
			</div>
		</div>
		<div class="result" aria-live="polite">
			{#if answer}
				<strong>{answer === decision.launched ? 'I made the same call.' : `I went with “${decision.launched}”.`}</strong>
				<p>{decision.reason}</p>
			{:else}
				<p>Pick one to see what I launched and why.</p>
			{/if}
		</div>
		{#if answer}
			{@const { shot, crop } = decision}
			{#key selected}
				<div class="shot">
					<img src="/work/toolmac/{shot.file}" alt={shot.alt} width={shot.width} height={shot.height}
						style:width="{shot.width / crop.width * 100}%"
						style:margin-left="{-crop.x / crop.width * 100}%"
						style:margin-top="{-crop.y / crop.width * 100}%" />
				</div>
			{/key}
		{/if}
	</div>
</section>

<style>
	.decisions { margin: 1.5rem 0 2.5rem; border-block: 1px solid var(--line); }
	button { min-height: 44px; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
	.tabs { display: flex; flex-wrap: wrap; gap: 0 1.5rem; border-bottom: 1px solid var(--line); font: .8rem var(--mono); }
	.tabs button { padding: 0; }
	.tabs button:hover { color: var(--cream); }
	.tabs button[aria-pressed=true] { color: var(--accent); box-shadow: inset 0 -2px var(--accent); }
	.body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); grid-template-rows: auto 1fr; gap: 1rem 2rem; padding-block: 1.5rem; }
	.call { grid-column: 1; }
	.result { grid-column: 1; min-height: 9rem; }
	.shot { grid-area: 1 / 2 / 3; align-self: start; overflow: hidden; aspect-ratio: 5 / 3; }
	.shot img { display: block; max-width: none; height: auto; }
	h3 { margin: 0 0 1rem; font-size: 1.35rem; }
	.options { display: flex; flex-wrap: wrap; gap: .5rem; }
	.options button { padding: .4rem 1rem; border: 1px solid var(--line); color: var(--cream); font-size: .94rem; }
	.options button:hover { border-color: var(--accent); }
	.options button[aria-pressed=true] { border-color: var(--accent); background: var(--accent); color: var(--ground); }
	strong { color: var(--cream); font-weight: 600; }
	.result p { margin: .35rem 0 0; color: var(--muted); line-height: 1.6; }
	@media (prefers-reduced-motion: no-preference) {
		.shot { animation: expose .32s cubic-bezier(.2, .7, .2, 1); }
		@keyframes expose { from { clip-path: inset(0 100% 0 0); } }
	}
	@media (max-width: 700px) {
		.tabs { display: grid; grid-template-columns: 1fr 1fr; }
		.tabs button { text-align: left; }
		.body { display: flex; flex-direction: column; }
		.result { min-height: 0; }
	}
</style>
