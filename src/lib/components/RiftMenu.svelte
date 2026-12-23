<script lang="ts">
	import WeaponRack from './WeaponRack.svelte';
	import { drawCrossing, drawPatrol } from '#lib/knight/rift-art.ts';
	import KnightArmory from './KnightArmory.svelte';
	import { GUNS, MODS, WEAPONS, type Arsenal, type Loadout, type WeaponId } from '#lib/knight/armory.ts';
	import { THEMES } from '#lib/knight/atlas.ts';
	import { KEEPS } from '#lib/knight/keeps.ts';
	import { charmCrests, sectorCrests } from '#lib/knight/menu-art.ts';
	import type { Blazon } from '#lib/knight/heraldry.ts';
	import { MUTATIONS } from '#lib/knight/rift-combat.ts';
	import { begin, biome, choices, cycle, dailySeed, ended, legacies, seedCode, today, type Legacy, type Run } from '#lib/knight/rift.ts';

	let {run, legacy, initial, onrun, onback}:{
		run:Run|null; legacy:Legacy; initial:Loadout; onrun:(run:Run|null)=>void; onback:()=>void;
	}=$props();
	let weapon=$state<WeaponId>('sword');
	let arsenal=$state.raw<Arsenal>({ gun: 'bolter', mods: {} });
	let day=$state(today());
	let confirm=$state(false);
	let custom=$state('');
	$effect(()=>{
		weapon=initial.weapon;
		arsenal=initial.arsenal ?? { gun: 'bolter', mods: {} };
		const tick=setInterval(()=>day=today(),15000);
		return ()=>clearInterval(tick);
	});
	const titles={route:'Choose your path',merchant:'Night market',treasure:'Lost reliquary',shrine:'Moon shrine',reward:'Claim a blessing',lost:'The Rift takes you',crown:'The King has fallen',retired:'Return crowned',combat:''};
	const options=$derived(run?choices(run):[]);
	const daily=$derived(begin(legacy,weapon,dailySeed(day),day));

	function crossing(canvas: HTMLCanvasElement) {
		$effect(() => drawCrossing(canvas, weapon));
	}
</script>

{#snippet icon({w,h,inks}:Blazon)}
	<svg viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">
		{#each inks as {fill,d}}<path {fill} {d}/>{/each}
	</svg>
{/snippet}

<div class="rift" class:lobby={!run}>
	{#if !run}
		<div class="bar"><button onclick={onback}>← Title</button><span>Best {legacy.best} · {legacy.crowns} crowns</span></div>
		<canvas class="crossing" use:crossing aria-hidden="true"></canvas>
		<div class="entrance">
			<div>
				<h2>The Astral<br/> <em>Rift</em></h2>
				<p>One life. Eighteen rooms. Defeat the King to open the next cycle.</p>
			</div>
		</div>
		<fieldset>
			<legend>Starting weapon</legend>
			<WeaponRack loadout={{weapon, runes: []}} onchange={next => weapon = next.weapon} />
		</fieldset>
		<details class="ranged">
			<summary>Change gun · {GUNS[arsenal.gun].name}</summary>
			<KnightArmory gunsOnly loadout={{ weapon, runes: [], arsenal }} onchange={next => {
				if (next.arsenal) arsenal = next.arsenal;
			}} />
		</details>
		<div class="paths">
			<button class="bright" data-first onclick={()=>onrun(begin(legacy,weapon,crypto.getRandomValues(new Uint32Array(1))[0], '', arsenal))}>
				<strong>Start run</strong>
				<span>{WEAPONS[weapon].name} · {legacies.filter(l=>l.at<=legacy.echoes).length} legacy bonuses</span>
			</button>
			<button onclick={()=>onrun(begin(legacy,weapon,0,today()))}>
				<strong>Daily Rift</strong>
				<span>{daily.day} UTC · {WEAPONS[daily.weapon].name} · {GUNS[daily.arsenal.gun].name} · No bonuses</span>
				<small>Today's best {legacy.day===day?legacy.dailyBest:0}</small>
			</button>
		</div>
		<details class="seed">
			<summary>Play a shared run</summary>
			<label>Run code <input bind:value={custom} maxlength="8" autocomplete="off" spellcheck="false" placeholder="A17E0001"/></label>
			<button disabled={!/^[0-9a-f]{8}$/i.test(custom)} onclick={()=>onrun(begin(legacy,weapon,parseInt(custom,16), '', arsenal))}>Play shared run</button>
		</details>
		<details class="ledger">
			<summary>Legacy · {legacy.echoes} echoes</summary>
			<p>Earn one echo per fight or three per boss. Death or leaving ends the run. Echoes stay on this device.</p>
			<div class="perks">
				{#each legacies as perk}
					<div class:lit={legacy.echoes>=perk.at}><b>{legacy.echoes>=perk.at?'◆':perk.at+' ◇'} {perk.name}</b><span>{perk.line}</span></div>
				{/each}
			</div>
		</details>
	{:else}
		{@const stage=run.stage}
		<div class="bar">
			<span>{run.day ? 'Daily · '+run.day : 'Astral Rift'}</span>
			<span>{run.score} pts · {legacy.echoes} {legacy.echoes===1?'echo':'echoes'}</span>
		</div>
		<div class="trail" aria-label="Cycle {cycle(run)+1}, room {run.depth}">
			{#each THEMES as theme,i}
				<div class:here={i===biome(run)} class:past={i<biome(run)}>{@render icon(sectorCrests[theme])}</div>
			{/each}
		</div>
		<div class="place">Cycle {cycle(run)+1} · Room {run.depth} · {KEEPS[biome(run)].name}</div>
		<h2>{titles[stage.kind]}</h2>
		{#if stage.kind==='lost'}<p>{stage.cause}</p>
		{:else if stage.kind==='reward'}<p>Room cleared · +{stage.room.gold} gold. Choose one gift for this run.</p>
		{:else if stage.kind==='merchant'}<p>Buy one item or keep your gold for later.</p>
		{:else if stage.kind==='crown'}<p>You can leave with the crown or carry your powers into a harder cycle.</p>
		{:else if stage.kind==='route' && run.depth===1}<p>Health carries over. Death ends the run. Echoes stay with you.</p>
		{/if}
		<div class="stats"><b>{Math.max(0,run.hp)}/{run.hearts} hearts</b><b>{run.gold} gold</b><span>{WEAPONS[run.weapon].name} · {GUNS[run.arsenal.gun].name}</span></div>
		{#if ended(run)}
			<p>{run.cleared} fights won · {run.kills} defeated · {Math.floor(run.seconds)}s</p>
			<div class="paths">
				<button class="bright" data-first onclick={()=>onrun(begin(legacy,run.weapon,run.seed,run.day,run.arsenal))}><strong>{run.day ? 'Retry daily Rift' : 'Replay same map'}</strong></button>
				<button onclick={()=>onrun(null)}><strong>Rift entrance</strong></button>
			</div>
		{:else}
			<div class="paths choices" class:routes={stage.kind === 'route'} class:wares={stage.kind==='merchant'}>
				{#each options as opt,i}
					<button data-first={i===options.findIndex(o=>!o.disabled)?'':undefined} disabled={opt.disabled} onclick={()=>onrun(opt.next)}>
						<span class="gate" data-icon={opt.icon}>
							{#if opt.next.stage.kind === 'combat' && !opt.next.stage.room.boss}
								<canvas width="120" height="76" use:drawPatrol={opt.next} aria-hidden="true"></canvas>
							{:else}
								{@render icon(opt.icon==='gate'?sectorCrests[THEMES[biome(run)]]:charmCrests[opt.icon])}
							{/if}
						</span>
						<small>{opt.tag}</small>
						<strong>{opt.name}</strong>
						<span>{opt.line}</span>
					</button>
				{/each}
			</div>
		{/if}
		<details>
			<summary>Run build · {run.mutations.length} mutations</summary>
			{#if !run.day}<p>Share this run · {seedCode(run.seed)}</p>{/if}
			{#each run.arsenal.mods[run.arsenal.gun] ?? [] as id}
				<p><b>{MODS[id].name}</b> · {MODS[id].line}</p>
			{/each}
			<p>+{run.blade} damage · +{run.reach} reach · +{run.cells} cells</p>
			{#each run.mutations as id}<p><b>{MUTATIONS[id].name}</b> · {MUTATIONS[id].line}</p>{/each}
		</details>
		{#if !ended(run)}
			{#if confirm}
				<div class="retire">
					End this run?
					<button onclick={()=>onrun(null)}>Leave Rift</button>
					<button onclick={()=>confirm=false}>Stay</button>
				</div>
			{:else}
				<button class="leave" onclick={()=>confirm=true}>Abandon run</button>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.rift { width: min(100%,960px); margin: auto; text-align: center; color: #e4def7; }
	.rift * { box-sizing: border-box; }
	h2, strong { font: 700 clamp(28px,4vw,48px)/1.13 var(--display); color: #fff1c6; margin: 8px 0; text-wrap: balance; }
	p { margin: 8px auto 15px; max-width: 60ch; }
	.bar, .stats, .retire { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
	.bar { border-bottom: 1px solid #95734b; padding: 0 0 6px; color: #f3d79f; font: 700 14px var(--display); }
	.rift { position: relative; isolation: isolate; text-shadow: 0 2px 4px #09061b; }
	.lobby { width: min(100%,1160px); display: grid; grid-template-columns: 46% 1fr; column-gap: 3%; align-items: center; }
	.lobby > * { grid-column: 1; }
	.lobby .bar, .lobby .ranged[open] { grid-column: 1/-1; }
	.crossing {
		grid-column: 2;
		grid-row: 2 / 6;
		width: 100%;
		align-self: start;
		margin-top: 12%;
		pointer-events: none;
		z-index: -1;
	}
	.lobby:has(.ranged[open]) .crossing { grid-row: 2/4; }
	.entrance { margin-top: 18px; }
	.entrance h2 { font-size: clamp(38px,5vw,68px); letter-spacing: -.04em; line-height: .96; }
	em { font-style: normal; font-size: 1.65em; color: #c7b2ff; text-shadow: 0 3px #523486,0 6px #160f32; }
	.entrance p { max-width: 39ch; margin: 16px auto 4px; }
	canvas { image-rendering: pixelated; }
	.lobby .paths { width: 100%; grid-auto-flow: row; gap: 0; margin: 4px 0; }
	.lobby .paths button { padding: 11px 8px; }
	.lobby .paths button:not(.bright) { background: none; border: 0; }
	.lobby .paths .bright { background: #69204b; border: 1px solid #ffdb86; box-shadow: inset 0 0 0 3px #331329, inset 0 0 0 4px #b57b58; }
	.lobby .bar { border: none; }
	.lobby details { border: none; padding: 0; }
	.lobby .ledger[open] { grid-column: 1/-1; background: #100c22e8; padding-bottom: 14px; }
	.ranged[open] { background: #100c22fa; padding: 12px; }
	.trail {
		display: flex;
		justify-content: center;
		gap: 3%;
		padding: 8px 0;
		background: transparent;
	}
	.trail div { padding: 6px; }
	.trail .here { background: #70213d; box-shadow: inset 0 -3px #ffcb67; }
	.trail div:not(.here,.past) svg { filter: grayscale(1); opacity: .65; }
	svg { width: 48px; height: 48px; display: block; margin: auto; }
	.place, small, legend { font: 13px 'Plex Mono',monospace; color: #b6eaff; }
	.stats, .retire { justify-content: center; gap: 8px 22px; margin: 14px auto; }
	.stats b:first-child { color: #ffb4ab; }
	b { color: var(--gold); }
	button, summary { touch-action: manipulation; font: inherit; color: inherit; cursor: pointer; min-height: 44px; padding: 10px; }
	button { background: none; border: none; }
	button:disabled { opacity: .55; cursor: default; }
	button:focus-visible, summary:focus-visible { outline: 2px solid #ffdf94; outline-offset: 2px; }
	fieldset { border: none; margin: 0; padding: 0; min-width: 0; }
	legend { padding: 10px; }
	.paths { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; margin: 10px auto 18px; gap: 12px; }
	.paths button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; padding: 15px; }
	.paths:not(.choices) button { border-block: 1px solid #95734b; background: #211935; }
	.paths:not(.choices) .bright { background: #77213d; border-color: #ffdb86; }
	.paths strong { font-size: clamp(18px,2.1vw,25px); margin: 0; }
	.paths span, .ledger span { font-size: 13px; line-height: 1.45; color: #e4dcf2; }
	.paths.choices button { justify-content: start; }
	.gate { display: grid; place-items: center; margin-bottom: 6px; }
	.gate > * { grid-area: 1/1; }
	.rift:not(.lobby) { padding: 18px 3%; }
	.routes .gate {
		width: 100%;
		aspect-ratio: 120/76;
		background: linear-gradient(var(--tint,transparent) 12%,transparent 62%),linear-gradient(transparent 60%,#160f2a99 82%,#755771 83% 85%,#20162d 85%),var(--sky) left center / cover;
		clip-path: polygon(0 100%,0 24%,10% 24%,10% 14%,22% 14%,22% 8%,36% 8%,36% 0,64% 0,64% 8%,78% 8%,78% 14%,90% 14%,90% 24%,100% 24%,100% 100%);
	}
	.routes .gate[data-icon=thorns] { --tint: #6618cacc; }
	.routes .gate[data-icon=siphon] { --tint: #b30926ef; }
	.routes button:nth-child(2) .gate { background-position: center; }
	.routes button:nth-child(3) .gate { background-position: right; }
	.gate canvas { width: 100%; min-width: 0; }
	.gate svg { width: 62px; height: 62px; filter: drop-shadow(0 3px #0e0924); }
	.routes button:only-child { max-width: 360px; justify-self: center; }
	details { border-top: 1px solid #4a3550; padding: 3px 0; }
	details p { font-size: 14px; }
	summary { font: 700 16px var(--display); color: #e6d6ff; }
	.perks { display: grid; grid-template-columns: repeat(4,1fr); gap: 8px; }
	.perks span { display: block; }
	.perks div:not(.lit) b { color: #bfc1da; }
	.ranged { border: none; }
	.seed input { width: 11ch; box-sizing: content-box; padding: 10px; min-height: 22px; font: inherit; background: #090c1b; color: #d2f7ff; border: 1px solid #84669b; text-transform: uppercase; }
	.seed button, .retire button { background: #332049; color: #ffe1a6; }
	.leave { color: #c6c8dd; font-size: 14px; }
	@media (hover:hover) {
		button:enabled:hover, summary:hover { color: var(--gold); background-color: #382047; }
		.paths button:enabled:hover { box-shadow: inset 0 -3px #ffdc86; }
	}
	@media(max-width:850px) {
		.wares { grid-auto-flow: row; grid-template-columns: 1fr 1fr; }
		.perks { grid-template-columns: 1fr 1fr; }
	}
	@media(max-width:820px) {
		.lobby { display: block; max-width: 560px; }
		.lobby .crossing { float: right; width: 49%; margin: 0; }
		.entrance { margin-top: 10px; }
		.entrance h2 { font-size: clamp(24px,6vw,34px); padding-top: 12px; }
		.entrance p { clear: both; padding-top: 8px; }
		.lobby:has(.ranged[open]) .crossing { display: none; }
	}
	@media(max-width:680px) {
		.bar, .place, small { font-size: 12px; }
		.entrance p { margin: 4px auto; }
		.paths { grid-auto-flow: row; grid-template-columns: 1fr; gap: 5px; }
		.paths button { padding: 10px 6px; gap: 3px; }
		.paths.choices button { display: grid; grid-template-columns: 33% 1fr; text-align: left; column-gap: 10px; }
		.gate { grid-row: span 3; margin: auto; }
		.rift:not(.lobby) { padding-inline: 4px; }
		.gate svg { width: 40px; height: 40px; }
		.trail { padding: 18px 0; gap: 1%; }
		.trail svg { width: 34px; height: 34px; }
		.trail div { padding: 4px; }
		.stats { gap: 6px 14px; }
	}
</style>
