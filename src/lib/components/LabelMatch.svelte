<script lang="ts">
	import { firstLuer, listings, wholeLabel } from '#lib/label-match.ts';

	const boxes = [
		{ src: 'luer-lock', size: '3ml', type: 'Luer Lock' },
		{ src: 'luer-slip', size: '3ml', type: 'Luer Slip' },
		{ src: 'slip-5ml', size: '5ml', type: 'Luer Slip' },
		{ src: 'slip-10ml', size: '10ml', type: 'Luer Slip' },
		{ src: 'lock-20ml', size: '20ml', type: 'Luer Lock' },
		{ src: 'lock-60ml', size: '60ml', type: 'Luer Lock' }
	];
	const small = ['Single Use', 'Sterilized by E.O. Gas', 'Non Pyrogenic'];

	let chosen = $state(0);
	let ruled = $state(false);
	let hidden = $state(false);

	const box = $derived(boxes[chosen]);
	const label = $derived([...(hidden ? [] : [box.size]), box.type, ...small].join(' '));
	const match = $derived((ruled ? wholeLabel : firstLuer)(label));
	const right = $derived(match.index !== null && listings[match.index].startsWith(`${box.size} Syringe ${box.type}`));
	const row = $derived(match.index ?? listings.length);
	/** The words this version of the agent actually used. */
	const read = $derived(ruled ? [box.size, box.type] : ['Luer']);
</script>

<div class="match">
	<div class="boxes" role="group" aria-label="Pick a box">
		{#each boxes as { src, size, type }, i}
			<button type="button" aria-pressed={i === chosen} onclick={() => (chosen = i)}>
				<img src="/work/neomedic/{src}.webp" width="800" height="800" alt="" loading="lazy" />
				<span>{size}<br />{type}</span>
			</button>
		{/each}
	</div>

	<div class="options">
		<div class="switch" role="group" aria-label="My rule">
			<button type="button" aria-pressed={!ruled} onclick={() => (ruled = false)}>Before my rule</button>
			<button type="button" aria-pressed={ruled} onclick={() => (ruled = true)}>After my rule</button>
		</div>
		<label><input type="checkbox" bind:checked={hidden} /> Hide the size</label>
	</div>

	<div class="bench">
		<div class="label">
			<h3>On the label</h3>
			<p class="big">
				<span class:read={!hidden && read.includes(box.size)} class:gone={hidden}>{hidden ? 'Size hidden' : box.size}</span>
				<span><mark class="read">Luer</mark> <mark class:read={ruled}>{box.type.slice(5)}</mark></span>
			</p>
			<p class="small">{small.join(' · ')}</p>
			<p class="why" class:good={right} class:held={match.index === null} aria-live="polite">{match.why}</p>
		</div>
		<div class="shop">
			<h3>Where the photo goes</h3>
			<ol>
				{#each listings as name, i}<li class:picked={row === i} class:good={right}>{name}</li>{/each}
				<li class="tray" class:picked={match.index === null}>Held for me</li>
				<img class="photo" src="/work/neomedic/{box.src}.webp" width="800" height="800" alt="" style:transform="translateY({row * 100}%)" />
			</ol>
		</div>
	</div>
</div>

<style>
	.match { --row: 3.5rem; margin: 2rem 0; }
	button { border: 0; background: none; color: var(--muted); font: 600 var(--text-md) var(--body); cursor: pointer; }
	button:focus-visible, input:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }
	/* Cut-outs, so drop the striped placeholder. [src] outranks the rule in the root layout. */
	.match img[src] { display: block; background: none; object-fit: contain; }

	.boxes { display: grid; grid-template-columns: repeat(6, 1fr); gap: .75rem; }
	.boxes button { padding: .75rem .5rem; border: 1px solid var(--line); background: var(--panel); transition: transform var(--fast) var(--ease-out); }
	.boxes button:active, .switch button:active { transform: scale(.97); }
	.boxes button[aria-pressed='true'] { border-color: var(--plate); background: var(--plate); color: var(--ink); }
	.boxes img { width: 100%; height: auto; aspect-ratio: 1; }
	.boxes span { display: block; margin-top: .5rem; font: var(--text-sm)/1.4 var(--mono); }

	.options { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem 1.5rem; margin: 1rem 0; }
	.switch { display: grid; grid-template-columns: 1fr 1fr; flex: 0 1 24rem; border: 1px solid var(--line); }
	.switch button { min-height: var(--tap); padding: 0 .75rem; transition: transform var(--fast) var(--ease-out); }
	.switch button[aria-pressed='true'] { background: var(--plate); color: var(--ink); }
	.options label { display: inline-flex; align-items: center; gap: .6rem; min-height: var(--tap); color: var(--prose); font-size: var(--text-md); cursor: pointer; }
	input { width: 1.2rem; height: 1.2rem; margin: 0; accent-color: var(--accent); }

	.bench { display: grid; grid-template-columns: 1fr 1.35fr; border: 1px solid var(--line); }
	.label, .shop { padding: clamp(1rem, 2.5vw, 2rem); }
	.label { display: flex; flex-direction: column; border-right: 1px solid var(--line); }
	h3 { margin: 0 0 1rem; color: var(--muted); font: var(--text-sm) var(--mono); letter-spacing: 0; }
	p { margin: 0; }
	.big { color: var(--muted); font: 600 var(--text-title)/1.15 var(--display); letter-spacing: -.05em; }
	.big > span { display: block; width: fit-content; line-height: 1.1; }
	mark { background: none; color: inherit; }
	.read { color: var(--accent); }
	.gone { color: var(--muted); }
	.small { margin-top: 1rem; color: var(--muted); font-size: var(--text-sm); }
	.why { min-height: 3em; margin-top: auto; padding-top: 1.5rem; color: var(--alert); font-size: var(--text-base); line-height: 1.5; }
	.why.held { color: var(--cream); }
	.why.good, .picked.good { color: var(--done); }

	ol { position: relative; margin: 0; padding: 0; list-style: none; }
	li { display: flex; align-items: center; height: var(--row); margin: 0; padding: 0 4.25rem 0 0; border-top: 1px solid var(--line); box-sizing: border-box; color: var(--muted); font-size: var(--text-md); line-height: 1.3; }
	li.picked { color: var(--alert); font-weight: 600; }
	li.picked.good { color: var(--done); }
	li.tray.picked { color: var(--cream); }
	.tray { border-top-style: dashed; border-top-color: var(--muted); }
	.photo { position: absolute; top: 0; right: 0; width: var(--row); height: var(--row); padding: .3rem; box-sizing: border-box; transition: transform 300ms var(--ease-in-out); }

	@media (max-width: 760px) {
		.boxes { grid-template-columns: repeat(3, 1fr); gap: .5rem; }
		.bench { grid-template-columns: 1fr; }
		.label { border-right: 0; border-bottom: 1px solid var(--line); }
		.why { margin-top: 0; }
	}
	@media (prefers-reduced-motion: reduce) { .photo, button { transition: none !important; } }
</style>
