<script lang="ts">
	import { WEAPON_IDS, WEAPONS, RUNES, equipWeapon, type Loadout, type WeaponId } from '#lib/knight/armory.ts';
	import { GUNS, GUN_IDS, equipGun, type Arsenal, type GunId } from '#lib/knight/armory.ts';
	import { drawGun, gunArt } from '#lib/knight/gun-art.ts';
	import { restLength, weaponArt } from '#lib/knight/weapon-art.ts';

	let { loadout, guns = false, vertical = false, onchange }: {
		loadout: Loadout;
		guns?: boolean;
		vertical?: boolean;
		onchange: (next: Loadout) => void;
	} = $props();
	const arsenal = $derived<Arsenal>(loadout.arsenal ?? { gun: 'bolter', mods: {} });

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

<div class="rack" class:vertical>
	{#if guns}
		{#each GUN_IDS as id}
			<button data-gun={id} aria-pressed={arsenal.gun === id}
				onclick={() => onchange({ ...loadout, arsenal: equipGun(arsenal, id) })}>
				<canvas width="72" height="66" use:gunIcon={id} aria-hidden="true"></canvas>
				{GUNS[id].name}
			</button>
		{/each}
	{:else}
		{#each WEAPON_IDS as id}
			<button data-weapon={id} aria-pressed={loadout.weapon === id}
				onclick={() => onchange(equipWeapon(loadout, id))}>
				<canvas width="48" height="44" use:icon={id} aria-hidden="true"></canvas>
				{WEAPONS[id].name}
			</button>
		{/each}
	{/if}
</div>
<style>
	.rack { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); }
	button {
		display: flex;
		flex-direction: column;
		align-items: center;
		border: 0;
		padding: 0 1px 6px;
		background: none;
		color: #efe0d1;
		font: 600 13px/1.3 Inter,sans-serif;
		cursor: pointer;
		touch-action: manipulation;
		text-wrap: balance;
		text-shadow: 0 2px 3px #100921;
	}
	canvas { width: min(100%,82px); image-rendering: pixelated; filter: drop-shadow(0 4px #100b19); }
	button[aria-pressed=true] { color: #ffde8a; box-shadow: inset 0 -3px; background: #76436761; }
	button:focus-visible { outline: 2px solid #ffeb9e; outline-offset: -3px; }
	@media (hover:hover) { button:hover { color: #ffdc82; background-color: #ffda8b1a; } }
	.rack:not(.vertical) button { padding-inline: 5px; }
	@media(min-width: 821px) {
		.vertical { grid-template-columns: 1fr; }
		.vertical button {
			position: relative;
			flex-direction: row;
			gap: 8px;
			padding: 0 12px;
			min-height: 86px;
			text-align: left;
			font: 700 clamp(15px,1.5vw,20px) var(--display);
		}
		.vertical canvas { width: 32%; }
		.vertical button[aria-pressed=true] {
			background: #410f20;
			box-shadow: inset 0 2px #d99b59, inset 0 -2px #d99b59;
		}
		.vertical button[aria-pressed=true]::after {
			content: '';
			position: absolute;
			right: 0;
			border: 10px solid transparent;
			border-right-color: #ffda8b;
		}
	}
	@media(max-width: 440px) {
		button { font-size: 11px; }
		.rack:not(.vertical) button { padding-inline: 1px; }
	}
</style>
