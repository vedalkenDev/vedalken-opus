<script lang="ts">
	import KnightArmory from './KnightArmory.svelte';
	import { GUNS, MODS, WEAPONS, WEAPON_IDS, type Arsenal, type Loadout, type WeaponId } from '#lib/knight/armory.ts';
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
</script>

{#snippet icon({w,h,inks}:Blazon)}
	<svg viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">
		{#each inks as {fill,d}}<path {fill} {d}/>{/each}
	</svg>
{/snippet}

<div class="rift">
	{#if !run}
		<div class="bar"><button onclick={onback}>← Title</button><span>Best {legacy.best} · {legacy.crowns} crowns</span></div>
		<div class="portal" aria-hidden="true">
			<svg viewBox="0 0 260 96">
				<circle cx="130" cy="48" r="36" fill="#070922" stroke="#caa6ff" stroke-width="2"/>
				<path d="M130 5L137 39L179 48L137 56L130 91L123 56L81 48L123 39Z" fill="#87edff"/>
				<path d="M130 22L133 44L152 48L133 52L130 74L127 52L108 48L127 44Z" fill="#fffbe4"/>
				<g fill="none" stroke="#fbd490">
					<ellipse cx="130" cy="48" rx="97" ry="13" transform="rotate(-14 130 48)"/>
					<ellipse cx="130" cy="48" rx="77" ry="17" transform="rotate(21 130 48)"/>
				</g>
			</svg>
		</div>
		<h2>The Astral Rift</h2>
		<p>One life. Eighteen rooms. Defeat the King to open the next cycle.</p>
		<fieldset>
			<legend>Starting weapon</legend>
			{#each WEAPON_IDS as id}
				<button aria-pressed={weapon===id} onclick={()=>weapon=id}>{WEAPONS[id].name}</button>
			{/each}
		</fieldset>
		<details class="ranged">
			<summary>Gun · {GUNS[arsenal.gun].name} · Change</summary>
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
			<summary>Have a run code? (optional)</summary>
			<label>Run code <input bind:value={custom} maxlength="8" autocomplete="off" spellcheck="false" placeholder="A17E0001"/></label>
			<button disabled={!/^[0-9a-f]{8}$/i.test(custom)} onclick={()=>onrun(begin(legacy,weapon,parseInt(custom,16), '', arsenal))}>Play shared run</button>
		</details>
		<div class="ledger">
			<h3>Legacy · {legacy.echoes} echoes</h3>
			<p>Earn one echo per fight or three per boss. Death or leaving ends the run. Echoes stay on this device.</p>
			<div class="perks">
				{#each legacies as perk}
					<div class:lit={legacy.echoes>=perk.at}><b>{legacy.echoes>=perk.at?'◆':perk.at+' ◇'} {perk.name}</b><span>{perk.line}</span></div>
				{/each}
			</div>
		</div>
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
			<div class="paths" class:wares={stage.kind==='merchant'}>
				{#each options as opt,i}
					<button data-first={i===options.findIndex(o=>!o.disabled)?'':undefined} disabled={opt.disabled} onclick={()=>onrun(opt.next)}>
						{@render icon(opt.icon==='gate'?sectorCrests[THEMES[biome(run)]]:charmCrests[opt.icon])}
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
	.rift { width:min(100%,960px); margin:auto; text-align:center; color:#deeaff; text-shadow:0 2px 6px #030616; }
	.rift * { box-sizing:border-box; }
	h2,h3,strong { font:700 clamp(28px,4vw,48px)/1.13 var(--display); color:#fff1c6; margin:8px 0; text-wrap:balance; }
	h3 { font-size:20px; }
	p { margin:8px auto 15px; max-width:68ch; }
	.bar,.stats,.retire { display:flex; gap:10px; align-items:center; justify-content:space-between; flex-wrap:wrap; }
	.bar { border-bottom:1px solid #95734b; padding-bottom:10px; color:#f3d79f; font-size:13px; }
	.portal svg { width:220px; height:auto; margin-top:8px; filter:drop-shadow(0 0 10px #9a76ff); }
	.trail { display:flex; align-items:center; margin:22px auto 14px; width:min(100%,550px); justify-content:space-between; background:linear-gradient(#837460,#837460) center / 92% 1px no-repeat; }
	.trail div { background:#101427; border:1px solid #735f4a; border-radius:50%; padding:5px; }
	.trail .here { border-color:var(--gold); box-shadow:0 0 18px #996affab; }
	.trail div:not(.here) svg { filter:grayscale(1); opacity:.58; }
	.trail .past { border-color:#85e6df; }
	svg { width:48px; height:48px; display:block; margin:auto; }
	.place,small,legend { text-transform:uppercase; letter-spacing:.1em; font-size:12px; color:#9feaff; }
	.stats,.retire { justify-content:center; gap:8px 22px; margin:14px auto; }
	.stats b:first-child { color:#ffb4ab; }
	b { color:var(--gold); }
	button,summary { touch-action:manipulation; font:inherit; color:inherit; cursor:pointer; min-height:44px; padding:10px 14px; }
	button { background:linear-gradient(#1b2342,#0c1023); border:1px solid #85745a; box-shadow:inset 0 0 0 3px #090c1b; }
	button:disabled { opacity:.55; cursor:default; }
	button:focus-visible,summary:focus-visible { outline:2px solid #ffdf94; outline-offset:3px; }
	button[aria-pressed=true],button.bright { background:linear-gradient(#3a3366,#171835); border-color:#f5ce7e; color:#ffedb6; }
	@media (hover:hover) { button:enabled:hover { border-color:#a7fffb; filter:brightness(1.2); } }
	fieldset { border:none; display:flex; justify-content:center; margin:16px 0; gap:5px; padding:0; flex-wrap:wrap; min-width:0; }
	legend { padding-bottom:8px; }
	.paths { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; max-width:900px; margin:16px auto; gap:12px; }
	.paths button { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; padding:22px 16px; background:radial-gradient(ellipse at top,#292653,#0b1024 85%); }
	.paths button.bright { background:radial-gradient(ellipse at top,#4c397b,#191836 85%); }
	.paths svg { margin:0 auto 4px; }
	.paths strong { font-size:clamp(19px,2.1vw,25px); margin:0; }
	.paths span,.ledger span { font-size:13px; line-height:1.5; color:#c9d5f0; }
	.ledger,details { border-top:1px solid #8e7353; padding:8px 0; background:linear-gradient(90deg,transparent,#101528ce 15% 85%,transparent); }
	.ledger p,details p { font-size:12px; }
	.perks { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
	.perks span { display:block; font-size:12px; }
	.perks div:not(.lit) b { color:#bfc1da; }
	.ranged { color: #d3edff; padding: 0; margin-bottom: 12px; }
	.ranged[open] { padding: 0 8px 16px; text-align: left; }
	.ranged summary { text-align: center; }
	.seed input { width:10ch; box-sizing:content-box; padding:10px; min-height:22px; font:inherit; background:#090c1b; color:#d2f7ff; border:1px solid #84669b; text-transform:uppercase; }
	.seed button { margin:5px; }
	.leave { border:0; background:none; box-shadow:none; color:#c6c8dd; font-size:12px; }
	@media(prefers-reduced-motion:no-preference) {
		.portal g { transform-origin:center; animation:drift 7s ease-in-out infinite alternate; }
		@keyframes drift { to { transform:rotate(20deg); } }
	}
	@media(max-width:850px) {
		.wares { grid-auto-flow:row; grid-template-columns:1fr 1fr; }
		.perks { grid-template-columns:1fr 1fr; }
	}
	@media(max-width:680px) {
		.bar,.place,small { font-size:11px; }
		.portal svg { width:160px; }
		.paths { grid-auto-flow:row; grid-template-columns:1fr; gap:8px; }
		.paths button { padding:12px 10px; gap:3px; }
		.paths button:has(svg) { display:grid; grid-template-columns:52px 1fr; text-align:left; column-gap:9px; }
		.paths svg { grid-row:span 3; margin:auto; }
		.trail svg { width:32px; height:32px; }
		.trail div { padding:3px; }
		fieldset button { padding:8px; font-size:12px; }
		.stats { gap:8px; }
	}
</style>
