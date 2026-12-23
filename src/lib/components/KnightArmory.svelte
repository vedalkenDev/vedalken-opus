<script lang="ts">
	import WeaponRack from './WeaponRack.svelte';
	import WeaponPreview from './WeaponPreview.svelte';
	import { sigils } from '#lib/knight/menu-art.ts';
	import { synergy } from '#lib/knight/synergy.ts';
	import { RUNE_IDS, RUNE_SLOTS, WEAPONS, RUNES, toggleRune, type Loadout } from '#lib/knight/armory.ts';
	import { GUNS, MODS, MOD_IDS, MOD_SLOTS, toggleMod, type Arsenal } from '#lib/knight/armory.ts';
	import { modColors } from '#lib/knight/gun-art.ts';
	let { loadout, onchange, gunsOnly = false }: { loadout: Loadout; gunsOnly?: boolean; onchange: (next: Loadout) => void } = $props();
	let ranged = $state(false);
	const arsenal = $derived<Arsenal>(loadout.arsenal ?? { gun: 'bolter', mods: {} });
	const fittedMods = $derived(arsenal.mods[arsenal.gun] ?? []);
	const guns = $derived(gunsOnly || ranged);
	const equipped = $derived(guns ? GUNS[arsenal.gun] : WEAPONS[loadout.weapon]);
	const pair = $derived(synergy(guns ? fittedMods : loadout.weapon === 'sword' ? loadout.runes : []));
</script>

<div class="armory" class:embedded={gunsOnly}>
	<div class="standard">
		{#if !gunsOnly}
			<div class="tabs" role="group" aria-label="Weapon type">
				<button aria-pressed={!ranged} onclick={() => ranged = false}>Melee</button>
				<button aria-pressed={ranged} onclick={() => ranged = true}>Guns</button>
			</div>
		{/if}
		<WeaponRack {loadout} {guns} {onchange} vertical={!gunsOnly} />
	</div>
	<div class="workbench">
		<WeaponPreview {loadout} ranged={guns} />
		<div class="detail" aria-live="polite">
			<h3>{equipped.name}</h3>
			<div>{equipped.line}</div>
			{#if pair}
				<div class="bonus"><strong>{pair.name}</strong> {pair.line}</div>
			{:else if guns}
				<p>With the Arc Cell, hold fire until the flash, then release.</p>
			{:else}
				<p>Tap three times to chain hits. Hold until the gold star, then release for a heavy strike.</p>
			{/if}
		</div>
		{#if guns || loadout.weapon === 'sword'}
			<div class="sockets">
				<h4>{guns ? 'Gun sigils' : 'Sword runes'}</h4>
				<span>{pair ? 'Select a fitted ' + (guns ? 'sigil' : 'rune') + ' to remove it.' : 'Fit two to unlock a bonus.'}</span>
			</div>
			<div class="runes">
				{#if guns}
					{#each MOD_IDS as id}
						{@const fitted = fittedMods.includes(id)}
						<button data-mod={id} style:--ink={modColors[id]} aria-pressed={fitted}
							disabled={!fitted && fittedMods.length >= MOD_SLOTS} onclick={() => onchange({ ...loadout, arsenal: toggleMod(arsenal, id) })}>
							{@render stone(id, MODS[id])}
						</button>
					{/each}
				{:else}
					{#each RUNE_IDS as id}
						{@const fitted = loadout.runes.includes(id)}
						<button data-rune={id} style:--ink={RUNES[id].color} aria-pressed={fitted}
							disabled={!fitted && loadout.runes.length === RUNE_SLOTS} onclick={() => onchange(toggleRune(loadout, id))}>
							{@render stone(id, RUNES[id])}
						</button>
					{/each}
				{/if}
			</div>
		{/if}
	</div>
</div>

{#snippet stone(id: keyof typeof sigils, item: { name: string; line: string })}
	<svg viewBox="0 0 14 14" aria-hidden="true" shape-rendering="crispEdges">
		{#each sigils[id].inks as ink}<path fill={ink.fill} d={ink.d} />{/each}
	</svg>
	<strong>{item.name}</strong>
	<span>{item.line}</span>
{/snippet}

<style>
	.armory { color: #e2e7ef; text-align: left; }
	.workbench { container-type: inline-size; min-width: 0; margin-top: 12px; }
	.detail { margin-top: 16px; }
	@media(min-width:821px) {
		.armory:not(.embedded) { display: grid; grid-template-columns: 31% 1fr; gap: 5%; align-items: start; }
		.armory:not(.embedded) .standard {
			padding: 20px 12px 72px;
			background: linear-gradient(90deg,#470e20,#841f35 14%,#5b132a 40%,#76162a 70%,#410d1f);
			clip-path: polygon(0 0,100% 0,100% 90%,50% 100%,0 90%);
			position: relative;
		}
		.standard::before {
			content: '';
			position: absolute;
			inset: 0 6px;
			border-inline: 2px solid #d59458;
			pointer-events: none;
		}
		.standard::after {
			content: '';
			position: absolute;
			inset: 0 0 auto;
			height: 12px;
			background: url('/arcade/rack.svg') repeat-x center / 48px 12px;
		}
		.embedded .standard::before,.embedded .standard::after { display: none; }
		.embedded .workbench { max-width: 640px; margin-inline: auto; }
	}
	button { font: inherit; cursor: pointer; color: inherit; border: 0; background: transparent; padding: 0; min-width: 0; touch-action: manipulation; }
	button:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
	button:disabled { opacity: .62; cursor: default; }
	.tabs { display: flex; font: 700 18px var(--display); color: #f4d9c4; }
	.tabs button { flex: 1; min-height: 44px; }
	.tabs [aria-pressed=true] { color: var(--gold); box-shadow: inset 0 -2px var(--gold); }
	.detail { align-self: center; }
	h3, h4 { margin: 0; color: #ffedc6; font: 700 clamp(24px,6cqw,36px)/1.2 var(--display); }
	h3 { margin-bottom: 6px; }
	p, .bonus { margin: 6px 0 0; font-size: 14px; color: #c3bfd2; }
	.bonus strong { color: #90f4ee; margin-right: 6px; }
	.sockets { grid-column: 1/-1; display: flex; gap: 16px; align-items: baseline; margin: 18px 0 6px; border-bottom: 1px solid #694550; padding-bottom: 8px; }
	h4 { font-size: 21px; }
	.sockets span, .runes span { color: #cac6d8; font-size: 13px; }
	.runes { grid-column: 1/-1; display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
	.runes button { display: grid; grid-template-columns: 40px 1fr; text-align: left; align-content: start; padding: 10px 4px; }
	.runes svg { grid-row: span 2; margin-top: 3px; width: 32px; }
	.runes [aria-pressed=true] { box-shadow: inset 0 -2px var(--ink); background: #211d32; }
	.runes [aria-pressed=true] strong { color: var(--ink); }
	.runes [aria-pressed=true] strong::after { content: ' ✓'; }
	@media (hover:hover) { button:enabled:hover { color: var(--ink,var(--gold)); background-color: #302334; } }
	@container (max-width: 660px) {
		.runes { gap: 0 12px; }
		.detail { margin-top: 10px; }
		.sockets { margin: 14px 0 4px; align-items: center; }
		h4 { font-size: 17px; white-space: nowrap; }
		.sockets span { font-size: 12px; }
		.runes button { grid-template-columns: 26px 1fr; padding-inline: 0; }
		.runes svg { width: 21px; }
		.runes span { font-size: 12px; }
	}
</style>
