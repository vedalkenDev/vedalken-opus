<script lang="ts">
	let { tracks, nodes, available, unit, bonus, effect, allowed, change, locked, knight = false }: {
		tracks: string[];
		nodes: number[];
		available: number;
		unit: string;
		bonus: string;
		effect: (n: number) => string;
		allowed: (n: number) => boolean;
		change: (n: number) => void;
		locked: boolean;
		knight?: boolean;
	} = $props();
	let branch = $state(0);
	const full = $derived([5,11,17].filter(n => nodes.includes(n)).length);
	const charged = $derived([2,8,14].some(n => nodes.includes(n)));
</script>

<section class:knight aria-label="Skill branches">
	<p class="trait"><strong>{charged ? 'Active' : 'Reach level 3 in any branch'}</strong> · {bonus}</p>
	<div class="tabs" role="group" aria-label="Choose branch">
		{#each tracks as name, i}
			<button aria-pressed={branch === i} onclick={() => branch = i}>
				{name} <small>{nodes.filter(n => Math.floor(n / 6) === i).length}/6</small>
			</button>
		{/each}
	</div>
	<div class="balance" aria-live="polite">
		<span>{available} {unit}{available === 1 ? '' : 's'} left</span>
		<span>{locked ? 'Preview' : '1 ' + unit + ' per level'}</span>
	</div>
	{#each [0,1,2,3,4,5,6] as i}
		{@const n = i === 6 ? 18 : branch * 6 + i}
		{@const lit = nodes.includes(n)}
		{@const enabled = !locked && allowed(n)}
		<div class="step" class:lit class:final={i === 6}>
			<b>{lit ? '✓' : i === 6 ? '✦' : i + 1}</b>
			<span>{effect(n)}
				{#if i === 6 && full < 2}<small>Finish two branches · {full}/2</small>
				{:else if lit && !enabled && !locked}<small>Refund {i === 5 ? 'the capstone' : 'later levels'} first</small>{/if}
			</span>
			{#if enabled}
				<button aria-label="{lit ? 'Refund' : 'Unlock'} {i === 6 ? 'capstone' : tracks[branch] + ' ' + (i+1)}" onclick={() => change(n)}>{lit ? 'Refund' : 'Unlock'}</button>
			{:else}
				<small>{lit ? 'Owned' : locked || (i === 6 ? full < 2 : i > 0 && !nodes.includes(n-1)) ? 'Locked' : 'Need 1'}</small>
			{/if}
		</div>
	{/each}
</section>

<style>
	section { --ink: #83f2dc; --plate: #123247; --line: #2d4964; font: 14px/1.35 Inter,sans-serif; color: #eef6ff; }
	.knight { --ink: #ffda89; --plate: #532139; --line: #634258; }
	.trait { margin: 8px 0 12px; padding: 10px 12px; background: var(--plate); border-left: 3px solid var(--ink); }
	.tabs { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; }
	button { color:inherit; font:inherit; font-weight:700; border:1px solid var(--line); background:#090e1fc9; min-height:48px; padding:4px; touch-action:manipulation; }
	button[aria-pressed=true] { background:var(--plate); box-shadow:inset 0 -3px var(--ink); color:var(--ink); }
	button:focus-visible { outline:2px solid white; }
	.balance { display:flex; justify-content:space-between; margin:12px 0 4px; font-weight:600; color:var(--ink); }
	.step { display:grid; grid-template-columns:20px 1fr 70px; align-items:center; gap:6px; min-height:52px; padding:2px 0; border-bottom:1px solid var(--line); }
	.step button { background:var(--ink); color:#101526; }
	.lit button { color:var(--ink); background:transparent; }
	.final { margin-top:8px; background:var(--plate); padding:6px; }
	strong,b,.lit { color:var(--ink); }
	b,.step > small { text-align:center; }
	small { display:block; color:#cad1df; font-size:12px; }
</style>
