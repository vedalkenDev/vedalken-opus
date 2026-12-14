<script lang="ts">
	import WeaponPreview from './WeaponPreview.svelte';
	import { sigils } from '#lib/knight/menu-art.ts';
	import { synergy } from '#lib/knight/synergy.ts';
	import { WEAPON_IDS, RUNE_IDS, RUNE_SLOTS, WEAPONS, RUNES, equipWeapon, toggleRune, type Loadout, type WeaponId } from '#lib/knight/armory.ts';
	import { GUNS, GUN_IDS, MODS, MOD_IDS, MOD_SLOTS, equipGun, toggleMod, type Arsenal, type GunId } from '#lib/knight/armory.ts';
	import { drawGun, gunArt, modColors } from '#lib/knight/gun-art.ts';
	import { glints, restLength, weaponArt } from '#lib/knight/weapon-art.ts';

	let { loadout, onchange, gunsOnly = false }: { loadout: Loadout; gunsOnly?: boolean; onchange: (next: Loadout) => void } = $props();
	let ranged = $state(false);
	const arsenal = $derived<Arsenal>(loadout.arsenal ?? { gun: 'bolter', mods: {} });
	const fittedMods = $derived(arsenal.mods[arsenal.gun] ?? []);
	const guns = $derived(gunsOnly || ranged);
	const equipped = $derived(guns ? GUNS[arsenal.gun] : WEAPONS[loadout.weapon]);
	const pair = $derived(synergy(guns ? fittedMods : loadout.weapon === 'sword' ? loadout.runes : []));
	function gunIcon(canvas: HTMLCanvasElement, id: GunId) {
		const c = canvas.getContext('2d')!;
		$effect(() => {
			c.clearRect(0, 0, 72, 66);
			c.save();
			c.translate(36, 33);
			c.rotate(-Math.PI / 5);
			const scale = id === 'rail' ? 2.6 : 3;
			c.scale(scale, scale);
			drawGun(c, id, arsenal.mods[id] ?? [], 4 - Math.floor(gunArt[id].rows[0].length / 2), 0, 0, 0, 0);
			c.restore();
		});
	}
	function icon(canvas: HTMLCanvasElement, id: WeaponId) {
		const c = canvas.getContext('2d')!;
		$effect(() => {
			c.clearRect(0, 0, 48, 44);
			const gems = id === 'sword' ? loadout.runes.map(r => RUNES[r].color) : [];
			const length = restLength[id];
			const x = Math.round(23 - length * .28);
			if (id === 'twins') weaponArt(c, id, { x: 31, y: 29, dx: -.71, dy: -.71, length: 19 }, false);
			weaponArt(c, id, { x, y: 29, dx: .71, dy: -.71, length }, false, gems);
		});
	}
</script>

<div class="armory">
	<div class="workbench">
		<div class="inventory">
			{#if !gunsOnly}
				<div class="tabs" role="group" aria-label="Weapon type">
					<button aria-pressed={!ranged} onclick={() => ranged = false}>Melee</button>
					<button aria-pressed={ranged} onclick={() => ranged = true}>Guns</button>
				</div>
			{/if}
			<div class="rack">
				{#if guns}
					{#each GUN_IDS as id}
						<button data-gun={id} style:--ink={gunArt[id].colors[2]} aria-pressed={arsenal.gun === id}
							onclick={() => onchange({ ...loadout, arsenal: equipGun(arsenal, id) })}>
							<canvas width="72" height="66" use:gunIcon={id} aria-hidden="true"></canvas>
							{GUNS[id].name}
						</button>
					{/each}
				{:else}
					{#each WEAPON_IDS as id}
						<button data-weapon={id} style:--ink={glints[id][2]} aria-pressed={loadout.weapon === id}
							onclick={() => onchange(equipWeapon(loadout, id))}>
							<canvas width="48" height="44" use:icon={id} aria-hidden="true"></canvas>
							{WEAPONS[id].name}
						</button>
					{/each}
				{/if}
			</div>
		</div>
		<div class="inspection">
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
		</div>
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

{#snippet stone(id: keyof typeof sigils, item: { name: string; line: string })}
	<svg viewBox="0 0 14 14" aria-hidden="true" shape-rendering="crispEdges">
		{#each sigils[id].inks as ink}<path fill={ink.fill} d={ink.d} />{/each}
	</svg>
	<strong>{item.name}</strong>
	<span>{item.line}</span>
{/snippet}

<style>
	.armory { container-type: inline-size; color: #e2e7ef; text-align: left; }
	.workbench { display: grid; grid-template-columns: 30% minmax(0,1fr); gap: 5%; }
	button { font: inherit; cursor: pointer; color: inherit; border: 0; background: transparent; padding: 0; min-width: 0; touch-action: manipulation; }
	button:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
	button:disabled { opacity: .56; cursor: default; }
	.tabs { display: flex; font: 700 18px var(--display); color: #adbad1; }
	.tabs button { flex: 1; min-height: 44px; border-bottom: 1px solid #afa58552; }
	.tabs [aria-pressed=true] { color: var(--gold); border-bottom: 2px solid; }
	.rack button { display: flex; align-items: center; width: 100%; gap: 12px; min-height: 62px; padding-left: 10px; font: 600 16px Inter, sans-serif; }
	.rack canvas { width: min(36%,84px); image-rendering: pixelated; }
	.rack [aria-pressed=true] { background: linear-gradient(90deg,color-mix(in srgb,var(--ink) 16%,transparent),transparent); color: var(--ink); box-shadow: inset 3px 0; }
	.rack [aria-pressed=true] canvas { filter: drop-shadow(0 0 9px color-mix(in srgb,var(--ink) 35%,transparent)); }
	.detail { margin-top: 14px; line-height: 1.45; }
	h3, h4 { margin: 0; color: #ffedc6; font: 700 clamp(24px,4cqw,40px)/1.2 var(--display); }
	h3 { margin-bottom: 4px; }
	p, .bonus { margin: 5px 0 0; font-size: 14px; color: #abbcd2; }
	.bonus strong { color: #90f4ee; margin-right: 6px; }
	.sockets { display: flex; gap: 16px; align-items: baseline; margin: 22px 0 8px; border-bottom: 1px solid #b395625e; padding-bottom: 8px; }
	h4 { font-size: 21px; }
	.sockets span, .runes span { color: #bac8df; font-size: 13px; }
	.runes { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 14px; }
	.runes button { display: grid; grid-template-columns: 36px 1fr; text-align: left; align-content: start; padding: 10px 4px; }
	.runes svg { grid-row: span 2; margin-top: 3px; width: 28px; }
	.runes [aria-pressed=true] strong { color: var(--ink); }
	.runes [aria-pressed=true] strong::after { content: ' ✓'; }
	.runes [aria-pressed=true] svg { filter: drop-shadow(0 0 5px color-mix(in srgb,var(--ink) 48%,transparent)); }
	@media (hover:hover) { button:enabled:hover { color: var(--ink,var(--gold)); background-color: #c9dfff0d; } }
	@container (max-width: 820px) {
		.rack button { gap: 4px; padding: 0 4px; font-size: 14px; }
		.runes { grid-template-columns: 1fr 1fr; gap: 0 12px; }
	}
	@container (max-width: 660px) {
		.workbench { display: block; }
		.rack { display: flex; margin-bottom: 12px; }
		.rack button { flex-direction: column; justify-content: start; padding: 0 2px 6px; font-size: clamp(10px,3.1cqw,13px); }
		.rack canvas { width: min(100%,76px); }
		.rack [aria-pressed=true] { box-shadow: inset 0 -2px; background: linear-gradient(0deg,color-mix(in srgb,var(--ink) 14%,transparent),transparent); }
		.detail { margin-top: 8px; }
		.sockets { margin: 14px 0 4px; align-items: center; }
		h4 { font-size: 17px; white-space: nowrap; }
		.sockets span { font-size: 12px; }
		.runes button { grid-template-columns: 26px 1fr; padding-inline: 0; }
		.runes svg { width: 21px; }
		.runes span { font-size: 12px; }
	}
</style>
