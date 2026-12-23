<script lang="ts">
	import { costs, describe, relicIds, relics, unspent, type Collection, type Relic } from '#lib/arcade/relics.ts';

	let { book, clears, save }: { book: Collection; clears: number; save: (c: Collection) => void } = $props();
	let selected = $state<Relic>('phase');
	const item = $derived(relics[selected]);
	const equipped = $derived(book.slots.includes(selected));
	const rank = $derived(book.ranks[selected]);
	const form = $derived(book.mutations.includes(selected) ? 1 : 0);
	const price = $derived(costs[rank+1] - costs[rank]);
	const balance = $derived(unspent(book, clears));
	const icons = {
		phase: 'M5 1H12V3H6V5H4V11H6V13H12V15H5V13H3V11H1V5H3V3H5ZM10 4H12V6H14V10H12V12H10V10H8V6H10Z',
		fire: 'M7 0H9V2H11V5H13V8H15V13H13V15H3V13H1V7H3V4H5V8H7ZM7 9V11H5V14H11V11H9V9Z',
		prism: 'M6 1H10V3H12V5H14V7H16V9H14V11H12V13H10V15H6V13H4V11H2V9H0V7H2V5H4V3H6ZM7 4V6H5V10H7V12H9V10H11V6H9V4Z',
		storm: 'M8 0H14V2H12V4H10V6H15V8H13V10H11V12H9V14H7V16H4V13H6V10H1V8H3V6H5V4H7V2H8Z'
	};
	function choose(mutate: boolean) {
		const others = book.mutations.filter(id => id !== selected);
		save({ ...book, mutations: mutate ? [...others, selected] : others });
	}
	function level(by: number) {
		save({ ...book, ranks: { ...book.ranks, [selected]: rank + by } });
	}
	function replace(old?: Relic) {
		const slots = book.slots.filter(id => id !== (old ?? selected));
		save({ ...book, slots: equipped ? slots : [...slots,selected] });
	}
</script>

<section style:--tint={item.tint} aria-label="Fleet relics">
	<div class="line"><h3>Relics</h3><b aria-live="polite">✦ {balance} essence</b></div>
	<p>Equip two for every ship. Each wave clear earns 1 essence. Daily runs use a fixed kit.</p>
	<div class="shelf">
		{#each relicIds as id}
			{@const relic = relics[id]}
			<button style:--gem={relic.tint} aria-pressed={selected === id} onclick={() => selected = id}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d={icons[id]}/></svg>
				{relic.name}
				<small>{clears < relic.at ? relic.at + ' clears' : book.slots.includes(id) ? '✓ Equipped' : 'Lv ' + (book.ranks[id]+1)}</small>
			</button>
		{/each}
	</div>
	<div class="line"><strong>{item.name}</strong><span>{clears < item.at ? 'Locked' : 'Level ' + (rank+1) + ' / 4'}</span></div>
	<p>{item.base}</p>
	{#each [0,1] as branch}
		<button class="form" aria-pressed={branch === form} disabled={clears < item.at} onclick={() => choose(branch === 1)}>
			<span>{item.forms[branch]} <small>{branch ? 'Mutation' : 'Evolution'}</small></span>
			{describe(selected,branch === 1 ? 1 : 0,rank)}
		</button>
	{/each}
	{#if clears < item.at}
		<p>Collect at {item.at} fleet clears · {clears} so far</p>
	{:else}
		{#if rank < 3}<p><b>Next level</b> · {describe(selected,form,rank+1)}</p>{/if}
		<div class="line">
			<button disabled={!rank} onclick={() => level(-1)}>Refund {rank ? costs[rank] - costs[rank-1] : ''}</button>
			<button disabled={rank === 3 || balance < price} onclick={() => level(1)}>{rank === 3 ? 'Max level' : 'Upgrade · ' + price + ' essence'}</button>
		</div>
		{#if !equipped && book.slots.length === 2}
			<p>Replace one equipped relic</p>
			<div class="line">{#each book.slots as id}<button onclick={() => replace(id)}>{relics[id].name}</button>{/each}</div>
		{:else}
			<button class:primary={!equipped} onclick={() => replace()}>{equipped ? 'Unequip' : 'Equip'} {item.name} · {book.slots.length}/2</button>
		{/if}
	{/if}
</section>

<style>
	section { display:grid; gap:10px; font:14px/1.4 Inter,sans-serif; max-width:560px; width:100%; margin:auto; padding:10px 4px 20px; box-sizing:border-box; }
	.line { display:flex; align-items:center; justify-content:space-between; gap:8px; }
	.line button { flex:1; }
	h3 { margin:0; font:16px/1.5 'Press Start 2P',monospace; color:#ffdc86; }
	p { margin:0; color:#c2d3e9; }
	b { color:#ffdc86; }
	strong { font-size:20px; color:var(--tint); }
	.shelf { display:grid; grid-template-columns:repeat(4,1fr); gap:5px; }
	button { min-height:48px; padding:8px; background:#0d1b31; border:1px solid #354861; color:white; font:600 14px/1.4 Inter,sans-serif; cursor:pointer; touch-action:manipulation; }
	button:focus-visible { outline:2px solid white; }
	button:disabled { color:#99a9c2; cursor:default; }
	.shelf button { font-size:12px; padding:9px 1px; display:grid; justify-items:center; gap:5px; align-content:space-between; }
	svg { fill:var(--gem); width:32px; filter:drop-shadow(0 0 6px color-mix(in srgb,var(--gem) 40%,transparent)); }
	button[aria-pressed=true] { border-color:var(--tint); background:color-mix(in srgb,var(--tint) 13%,#060c19); box-shadow:inset 0 -2px var(--tint); }
	.form { text-align:left; font-weight:400; padding:10px 12px; }
	.form span { display:flex; align-items:center; justify-content:space-between; color:var(--tint); font-weight:700; }
	.form[aria-pressed=true] span small::before { content:'✓ '; }
	small { font-size:11px; color:#cee0fb; }
	.primary { color:#071526; background:var(--tint); }
</style>
