<script lang="ts">
	import { crests, knight, ranks, type Blazon } from '#lib/knight/heraldry.ts';
	import type { Mastery } from '#lib/knight/physics.ts';
	import { paths, thresholds } from '#lib/knight/progress.ts';

	let { mastery, rank, points, ontrain }: {
		mastery: Mastery;
		/** Points earned so far, spent or not. */
		rank: number;
		points: number;
		ontrain: (id: keyof Mastery, delta: 1 | -1) => void;
	} = $props();

	/** Where each rank sits across its 72px rail, so every path traces its own constellation. */
	const courses: Record<keyof Mastery, number[]> = { edge: [22, 50, 24, 36], aegis: [50, 22, 50, 36], flux: [24, 52, 20, 36] };
	const crafts: Record<keyof Mastery, string> = {
		edge: 'Sword reach and third cuts',
		aegis: 'Hearts, dash and recovery',
		flux: 'Cells and bolt power'
	};
	const CREST = 36;
	/** The eight training points spread from the helm like wings, in percent of the band. */
	const wings = [[4, 16], [12.5, 35], [21, 50], [29.5, 60], [70.5, 60], [79, 50], [87.5, 35], [96, 16]];
	const row = (i: number) => `${(i + .5) * 25}%`;
	const stateOf = (i: number, level: number) => (i < level ? 'learned' : i === level ? 'next' : 'locked');
	const pointState = (i: number) => (i < rank - points ? 'spent' : i < rank ? 'ready' : 'locked');
	const spoken = { spent: 'spent', ready: 'ready to spend', locked: 'not earned yet' };
</script>

{#snippet pixels({ w, h, inks }: Blazon)}
	<svg class="pixels" viewBox="0 0 {w} {h}" style:--w={w} aria-hidden="true">
		{#each inks as { fill, d }}<path {fill} {d} />{/each}
	</svg>
{/snippet}

<div class="tree">
	<div class="crown">
		<svg class="sky" aria-hidden="true">
			{#each wings.slice(1) as [x, y], i}
				<line class:lit={i + 1 < rank} x1="{wings[i][0]}%" y1="{wings[i][1]}%" x2="{x}%" y2="{y}%" />
			{/each}
		</svg>
		<div class="knight">{@render pixels(knight)}</div>
		<ol aria-label="Training points, by lifetime marks">
			{#each thresholds as threshold, i}
				<li class={pointState(i)} style:left="{wings[i][0]}%" style:top="{wings[i][1]}%">
					{@render pixels(ranks.learned)}
					<span>{threshold}★ <span class="spoken">{spoken[pointState(i)]}</span></span>
				</li>
			{/each}
		</ol>
	</div>
	<div class="limbs">
		{#each paths as path}
			{@const level = mastery[path.id]}
			{@const course = courses[path.id]}
			<section class={path.id} aria-labelledby="mastery-{path.id}">
				<svg class="arm" class:lit={level > 0} aria-hidden="true">
					{#if path.id === 'edge'}
						<line x1="122%" y1="0" x2="58%" y2="46%" /><line x1="58%" y1="46%" x2={CREST} y2="100%" />
						<rect class="joint" x="58%" y="46%" width="4" height="4" />
					{:else if path.id === 'aegis'}
						<line x1="50%" y1="0" x2="30%" y2="40%" /><line x1="30%" y1="40%" x2={CREST} y2="100%" />
						<rect class="joint" x="30%" y="40%" width="4" height="4" />
					{:else}
						<line x1="-22%" y1="0" x2="4%" y2="52%" /><line x1="4%" y1="52%" x2={CREST} y2="100%" />
						<rect class="joint" x="4%" y="52%" width="4" height="4" />
					{/if}
				</svg>
				<header>
					<div class="crest">{@render pixels(crests[path.id])}</div>
					<div>
						<h3 id="mastery-{path.id}">{path.name} <span>{level}/4</span></h3>
						<p>{crafts[path.id]}</p>
					</div>
				</header>
				<div class="course">
					<svg class="sky" aria-hidden="true">
						{#each course as x, i}
							<line class={stateOf(i, level)} x1={i ? course[i - 1] : CREST} y1={i ? row(i - 1) : 0} x2={x} y2={row(i)} />
						{/each}
					</svg>
					<ol>
						{#each path.perks as perk, i}
							{@const state = stateOf(i, level)}
							<li class={state} class:ready={state === 'next' && points > 0} style:--x="{course[i]}px" style:--i={i}>
								{#key state}<div class="gem">{@render pixels(ranks[state])}</div>{/key}
								{#if state === 'next' && points}
									<button class="perk" onclick={() => ontrain(path.id, 1)}>
										<strong>{perk}</strong>
										<small>Rank {i + 1} · Learn for 1 point</small>
									</button>
								{:else}
									<div class="perk">
										<strong>{perk}</strong>
										<small>Rank {i + 1} · {state === 'learned' ? 'Learned' : state === 'locked' ? 'Locked' : 'Next, needs a point'}</small>
									</div>
								{/if}
							</li>
						{/each}
					</ol>
				</div>
				<div class="actions">
					<button aria-label="Refund {path.name}" disabled={!level} onclick={() => ontrain(path.id, -1)}>Refund</button>
					<button class="train" aria-label={level === 4 ? `Mastered ${path.name}` : `Train ${path.name}`} disabled={!points || level === 4}
						onclick={() => ontrain(path.id, 1)}>{level === 4 ? 'Mastered' : 'Train'}</button>
				</div>
			</section>
		{/each}
	</div>
</div>

<style>
	.tree {
		--dim: #35445f;
		container-type: inline-size;
		margin: 18px 0 36px;
		padding: 16px 12px 18px;
		overflow: hidden;
		border: 1px solid #344356;
		background:
			radial-gradient(circle, #b9d3ff 0 .8px, transparent 1.2px) 11px 17px / 89px 97px,
			radial-gradient(circle, #8a7fd8 0 .8px, transparent 1.2px) 47px 61px / 131px 113px,
			radial-gradient(circle, #ffe2a0 0 .8px, transparent 1.2px) 83px 29px / 211px 179px,
			linear-gradient(#101a3ce8, #080b18f2 46%, #070912f5);
	}
	.tree, .tree * { box-sizing: border-box; }
	ol { position: relative; list-style: none; margin: 0; padding: 0; }
	p { margin: 0; }
	.pixels { display: block; width: calc(var(--w) * var(--px, 1px)); height: auto; shape-rendering: crispEdges; }
	.sky, .arm { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
	line { stroke: var(--dim); stroke-width: 2; stroke-dasharray: 2 5; }
	.spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

	.crown { position: relative; height: 112px; }
	.crown .lit { stroke: #ffce67; stroke-dasharray: none; }
	.knight { --px: 3px; position: absolute; left: 50%; top: 0; translate: -50%; }
	.crown ol { position: absolute; inset: 0; }
	.crown li {
		--hue: #ffce67;
		--deep: #ca6938;
		position: absolute;
		translate: -50% -6.5px;
		display: grid;
		justify-items: center;
		gap: 3px;
		color: #ffe2a0;
		font-size: 11px;
		line-height: 1.2;
		white-space: nowrap;
	}
	.crown .ready { --hue: #72ffff; --deep: #11baeb; color: #c9fbff; }
	.crown .ready .pixels { filter: drop-shadow(0 0 4px #72ffff); }
	.crown .locked { --hue: #52638a; --deep: #35445f; color: #9fb0cc; }
	.crown .locked .pixels { opacity: .6; }

	.edge { --hue: #ffce67; --deep: #ca6938; }
	.aegis { --hue: #8fd0ff; --deep: #3f7fd6; }
	.flux { --hue: #7df3e2; --deep: #1f9fa8; }
	.limbs { display: grid; gap: 22px; }
	section { position: relative; display: flex; flex-direction: column; min-width: 0; }
	header { display: grid; grid-template-columns: 72px 1fr; align-items: center; gap: 10px; min-height: 62px; }
	.crest { --px: 2px; position: relative; justify-self: center; }
	h3 {
		margin: 0;
		font: 700 24px/1 var(--display);
		letter-spacing: -.045em;
		color: #f7faff;
	}
	h3 span { font: bold 14px/1 ui-monospace, 'SF Mono', Menlo, monospace; letter-spacing: 0; color: var(--hue); margin-left: 4px; }
	header p { margin-top: 6px; font-size: 12px; line-height: 1.35; color: #b5c6de; }

	/* Stacked: the first limb hangs from the knight and each one runs on into the next crest. */
	.arm { display: none; }
	section:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 35px;
		bottom: -22px;
		height: 76px;
		border-left: 2px dotted var(--dim);
	}

	.course { position: relative; flex: 1; display: grid; }
	section ol { display: grid; grid-auto-rows: 1fr; }
	section li { position: relative; display: grid; align-items: center; min-height: 58px; padding: 4px 0 4px 82px; }
	section line.learned { stroke: var(--hue); stroke-width: 3; stroke-dasharray: none; }
	section line.next { stroke: var(--deep); stroke-dasharray: 5 4; }
	.gem { --px: 2px; position: absolute; left: var(--x); top: 50%; translate: -50% -50%; }
	.learned .gem { filter: drop-shadow(0 0 5px var(--deep)); }
	.perk { text-align: left; padding: 7px 10px; border: 1px solid transparent; border-left: 2px solid transparent; }
	strong { display: block; font-size: 14px; line-height: 1.3; color: #a9b8d1; font-weight: 600; text-wrap: pretty; }
	small { display: block; margin-top: 3px; font-size: 12px; line-height: 1.3; color: #93a4c0; }
	.learned strong, .next strong { color: #f7faff; }
	.learned small, .ready small { color: var(--hue); }
	.next .perk { border-color: #344a6b; border-left-color: var(--hue); background: #0c1731d9; }

	.actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 0 0 82px; }
	button {
		flex: 1 1 auto;
		min-width: 44px;
		min-height: 44px;
		padding: 8px 12px;
		font: inherit;
		line-height: 1.25;
		color: #d8e1f3;
		background: #0b101bed;
		border: 1px solid #52647f;
		border-radius: 2px;
		cursor: pointer;
		touch-action: manipulation;
	}
	.train { flex-grow: 1.5; font-weight: bold; color: #07101f; background: var(--hue); border-color: var(--hue); }
	button:disabled { cursor: default; color: #93a4c0; background: #0b101b; border-color: #2a374b; font-weight: normal; }
	button:focus-visible { outline: 2px solid #f6d589; outline-offset: 3px; }
	button:enabled:active { translate: 0 1px; }
	@media (hover: hover) {
		button:enabled:hover { color: white; background: #224b71; border-color: #82d6ff; }
		.train:enabled:hover { color: #07101f; background: #fffefa; border-color: #fffefa; }
	}

	@container (min-width: 740px) {
		.limbs { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; }
		section { padding: 48px 10px 0 0; }
		section + section { padding-left: 0; }
		section::after { display: none; }
		.arm { display: block; height: 52px; }
		.arm.lit line { stroke: var(--hue); stroke-dasharray: none; }
		.joint { fill: #d8e1f3; translate: -2px -2px; }
	}
	@container (max-width: 400px) {
		.knight { --px: 2px; top: 16px; }
		.crown li { font-size: 10px; }
	}
	@container (min-width: 820px) {
		.crown { height: 180px; }
		.crown li { --px: 2px; translate: -50% -13px; font-size: 12px; }
		.knight { --px: 5px; }
		section { padding-right: 18px; }
		header { min-height: 88px; }
		.crest { --px: 3px; }
		h3 { font-size: 32px; }
		section li { min-height: 66px; }
	}
	@media (prefers-reduced-motion: no-preference) {
		button { transition: background .12s, border-color .12s, color .12s, translate .08s; }
		.learned .gem { animation: ignite .34s calc(var(--i) * 55ms) backwards cubic-bezier(.2, .9, .3, 1); }
		.ready .gem { animation: beckon 1.6s steps(8) infinite; }
	}
	@keyframes ignite { from { scale: .2; opacity: 0; } 60% { scale: 1.35; opacity: 1; } }
	@keyframes beckon { 50% { filter: drop-shadow(0 0 7px var(--hue)); scale: 1.12; } }
</style>
