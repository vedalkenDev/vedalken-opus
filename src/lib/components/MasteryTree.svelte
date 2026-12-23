<script lang="ts">
	import { crests, ranks, type Blazon } from '#lib/knight/heraldry.ts';
	import type { Mastery } from '#lib/knight/physics.ts';
	import { paths, thresholds, toggleStar, type Campaign } from '#lib/knight/progress.ts';

	import SkillTracks from './SkillTracks.svelte';
	import { traits, branches, crown, keyOf, nodeText, skies, starCount, canLight } from '#lib/knight/stars.ts';

	let { mobile, detail = $bindable(false), save, ontoggle, rank, points, marks, ontrain }: {
		mobile: boolean;
		detail?: boolean;
		save: Campaign;
		ontoggle: (id: keyof Mastery, tier: number, node: number) => void;
		rank: number;
		points: number;
		marks: number;
		ontrain: (id: keyof Mastery, delta: 1 | -1) => void;
	} = $props();

	const mastery = $derived(save.mastery);
	let tier = $state(1);
	let node = $state(0);
	let selected = $state(0);
	const path = $derived(paths[selected]);
	const level = $derived(mastery[path.id]);
	const sky = $derived(skies[path.id][tier - 1]);
	const nodes = $derived(save.stars?.[keyOf(path.id, tier)] ?? []);
	const free = $derived(marks - starCount(save.stars ?? {}));
	const bonus = $derived(traits[keyOf(path.id, tier) as keyof typeof traits]);
	const learned = $derived(nodes.includes(node));
	const ready = $derived(toggleStar(save, path.id, tier, node) !== save);
	const action = $derived(ready ? learned ? 'Refund star' : 'Light star' :
		tier > level ? 'Train ' + path.name + ' ' + tier :
		learned ? 'Refund dependents first' :
		!canLight(nodes, node) ? node === crown ? 'Finish two branches' : 'Light previous star' :
		'Earn more marks');
</script>

{#snippet pixels({ w, h, inks }: Blazon)}
	<svg viewBox="0 0 {w} {h}" aria-hidden="true">
		{#each inks as { fill, d }}<path {fill} {d} />{/each}
	</svg>
{/snippet}

{#if mobile && detail}
	<div class="phone">
		<strong>{path.name} / {sky[0]}</strong> · {sky[1]}
		{#if tier > level}
			<button class="light" disabled={tier !== level + 1 || !points} onclick={() => ontrain(path.id,1)}>
				{tier > level + 1 ? 'Train ' + path.name + ' ' + (tier-1) + ' first' : !points ? 'Earn a rank point to train' : 'Train ' + path.name + ' ' + tier + ' · 1 point'}
			</button>
		{/if}
		<SkillTracks knight tracks={branches.map(b => b[0])} {nodes} available={free} unit="star" {bonus}
			effect={n => n === crown ? nodeText(n,path.id) : nodeText(n,path.id).split(' · ')[1]}
			allowed={n => toggleStar(save,path.id,tier,n) !== save}
			change={n => ontoggle(path.id,tier,n)} locked={tier > level} />
	</div>
{:else}
<div class="workshop">
	{#if !mobile}
	<div class="hearth">
		<strong>{sky[0]} · {nodes.length}/19</strong>
		<div>{sky[1]}</div>
		<div class="sky">
			{#each branches as branch, i}
				<div class="branch">
					<b>{branch[0]}</b>
					{#each [0,1,2,3,4,5] as step}
						{@const n = i * 6 + step}
						<button aria-label={nodeText(n, path.id)} title={nodeText(n, path.id)} aria-pressed={node === n}
							class:lit={nodes.includes(n)} class:open={tier <= level && canLight(nodes,n)}
							onclick={() => node = n}>{nodes.includes(n) ? '★' : step === 5 ? '✧' : '◆'}</button>
					{/each}
				</div>
			{/each}
		</div>
		<button class="crown" title="Finish two branches" class:lit={nodes.includes(crown)} aria-pressed={node === crown} onclick={() => node = crown}>✦ Eclipse ✦</button>
		<div class="detail" aria-live="polite">{nodeText(node, path.id)}</div>
		<button class="light" disabled={!ready} onclick={() => ontoggle(path.id, tier, node)}>{action} · {free} left</button>
	</div>
	{/if}
	<div class="ledger">
		<div class="paths" role="group" aria-label="Mastery path">
			{#each paths as craft, i}
				<button aria-pressed={selected === i} onclick={() => { selected = i; tier = 1; node = 0; }}>
					{@render pixels(crests[craft.id])}
					{craft.name} <span>{mastery[craft.id]}/4</span>
				</button>
			{/each}
		</div>
		{#if mobile}
			<p>{points} rank {points === 1 ? 'point' : 'points'} · {free} stars left</p>
			<div class="hint">Train ranks in order. Tap a rank to explore its skills.</div>
		{/if}
		<ol aria-label="{path.name} ranks">
			{#each path.perks as perk, i}
				{@const state = i < level ? 'learned' : i === level ? 'next' : 'locked'}
				<li><button class={state} aria-pressed={tier === i + 1} onclick={() => { tier = i + 1; node = 0; detail = mobile; }}>
					{@render pixels(ranks[state])}
					<div><b>{skies[path.id][i][0]}</b> · {perk}
						{#if mobile}<span class="preview">{traits[keyOf(path.id,i+1) as keyof typeof traits]}</span>{/if}
					</div>
					<small>{state === 'learned' ? 'Learned' : state === 'next' ? 'Next' : 'Rank ' + (i + 1)} {mobile ? '›' : ''}</small>
				</button></li>
			{/each}
		</ol>
		{#if !mobile}<p aria-live="polite">{points} {points === 1 ? 'point' : 'points'} available · {marks} lifetime marks</p>
		<p class="hint">{#if thresholds[rank]}Next point at {thresholds[rank]} ★. {/if}Each lifetime mark also grants one star. Select a rank to explore its branches. Refunding a rank returns all its stars.</p>
		<p class="hint">Level 3 bonus · {bonus}</p>
		{:else}
			<div class="hint">{#if thresholds[rank]}Next point at {thresholds[rank]} ★. {/if}Each mark earns a star. Refunds return all stars on that rank.</div>
		{/if}
		<div class="actions">
			<button disabled={!level} aria-label="Refund {path.name}" onclick={() => { tier = level; ontrain(path.id,-1); }}>Refund {level || ''}</button>
			<button disabled={!points || level === 4} onclick={() => { tier = level + 1; node = 0; ontrain(path.id,1); }}>
				{level === 4 ? 'Mastered' : 'Train'} {path.name}{mobile && level < 4 ? ' ' + (level + 1) : ''}
			</button>
		</div>
	</div>
</div>

{/if}
<style>
	.phone > button { margin-top:10px; min-height:48px; }
	.phone { padding: 12px 0; color:#ffda89; }
	.workshop { display: grid; grid-template-columns: 42% 1fr; --hue: #ffce67; --deep: #ca6938; }
	.hearth {
		background: linear-gradient(#100e1d88, #100e1df5), var(--sky) center / cover;
		text-align: center;
		padding: 12px;
		color: #ffe5ac;
	}
	.hearth strong { font: 700 20px var(--display); }
	.sky { display: grid; grid-template-columns: repeat(3,1fr); margin-top: 10px; }
	.branch { display: grid; justify-items: center; color: #9cecff; }
	.branch:first-child { color: #ffa491; }
	.branch:last-child { color: #d4afff; }
	.branch button {
		background: linear-gradient(#75647d,#75647d) center / 2px 100% no-repeat;
		width: 100%; min-height: 40px; font-size: 20px; color: #93869e; text-shadow: 0 2px 3px black;
	}
	.branch .open { color: inherit; }
	.hearth .lit { color: #ffda68; text-shadow: 0 0 10px #ff9626; }
	.hearth button[aria-pressed=true] { background: #513453; box-shadow: inset 0 0 0 2px #ffe5ac; }
	.crown { width: 100%; border-block: 1px solid #705779; }
	.detail { min-height: 48px; padding-top: 6px; }
	.light { width: 100%; background: #84213c; color: #fff2bd; }
	.light:disabled { background: #21182c; color: #d4c7dc; }
	svg { display: block; shape-rendering: crispEdges; }
	.ledger { padding: 26px 0 0 6%; }
	.paths, .actions { display: flex; gap: 8px; }
	button {
		flex: 1;
		font: 700 17px var(--display);
		background: transparent;
		color: #cec1ce;
		border: 0;
		min-height: 46px;
		cursor: pointer;
	}
	button:focus-visible { outline: 2px solid #fff; }
	button:enabled:hover, button[aria-pressed=true] { color: #ffdf94; }
	button[aria-pressed=true] { box-shadow: inset 0 -3px #ffce67; }
	.paths button { padding: 0 0 10px; }
	.paths svg { width: 42px; height: 42px; margin: 0 auto 6px; }
	span { font: 13px 'Plex Mono',monospace; }
	ol { list-style:none; padding: 0; margin: 14px 0; }
	li button {
		width: 100%; text-align: left; font-size: 15px;
		display: grid;
		grid-template-columns: 32px 1fr auto;
		gap: 10px;
		align-items: center;
		min-height: 62px;
		border-bottom: 1px solid #392d40;
	}
	li svg { width: 26px; }
	.locked, .hint { color: #b8adbf; }
	.next small, .learned, p { color: #ffda8b; }
	p { margin: 6px 0; }
	.hint { font-size: 13px; }
	.actions { margin-top: 14px; }
	.actions button { border: 1px solid #9a795d; }
	.actions button:last-child:enabled { background: #84213c; color: #fff2bd; }
	button:disabled { color: #a096a8; border-color: #45374a; cursor: default; }
	@media(max-width:760px) {
		.workshop { display: flex; flex-direction: column-reverse; }
		.branch button { min-height: 44px; }
		.ledger { padding: 8px 0 0; }
		.paths svg { display: none; }
		.paths button { min-height:48px; font-size: 15px; padding: 0; }
		.preview { display:block; color:#d0c1d9; font:12px/1.4 Inter,sans-serif; margin-top:4px; }
		li button { padding:9px 2px; min-height: 58px; grid-template-columns: 24px 1fr auto; }
		li svg { width: 22px; }
		ol { margin: 6px 0 12px; }
	}
</style>
