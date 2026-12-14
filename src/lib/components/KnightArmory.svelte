<script lang="ts">
	import { WEAPON_IDS, RUNE_IDS, RUNE_SLOTS, WEAPONS, RUNES, equipWeapon, toggleRune, type Loadout, type WeaponId } from '#lib/knight/armory.ts';
	import { glints, restLength, weaponArt } from '#lib/knight/weapon-art.ts';

	let { loadout, onchange }: { loadout: Loadout; onchange: (next: Loadout) => void } = $props();
	const sigils = {
		ember: 'M12 1 18 10 20 7 21 16 16 22H8L3 16 6 8 9 12Z M12 13 9 18 12 21 15 18Z',
		frost: 'M12 1 15 7 12 12 9 7Z M12 23 15 17 12 12 9 17Z M1 12 7 9 12 12 7 15Z M23 12 17 9 12 12 17 15Z',
		storm: 'M13 2H21L14 10H20L5 23 10 14H4Z',
		void: 'M12 1 23 12 12 23 1 12Z M12 5 19 12 12 19 5 12Z M12 8 15 12 12 16 9 12Z'
	};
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

<div class="rack">
	{#each WEAPON_IDS as id}
		<button data-weapon={id} style:--ink={glints[id][2]} aria-pressed={loadout.weapon === id}
			onclick={() => onchange(equipWeapon(loadout, id))}>
			<canvas width="48" height="44" use:icon={id} aria-hidden="true"></canvas>
			<strong>{WEAPONS[id].name}</strong>
		</button>
	{/each}
</div>
<div class="detail" aria-live="polite">
	<b>Equipped　◆　{WEAPONS[loadout.weapon].name}</b>
	<span>{WEAPONS[loadout.weapon].line}</span>
	<span>Tap three times for a combo. Hold any hit until the gold star, then release for a heavy strike.</span>
</div>
<div class="sockets">
	<strong>Sword runes</strong>
	{#each Array(RUNE_SLOTS) as _, i}
		{@const rune = loadout.runes[i]}
		<span style:color={rune ? RUNES[rune].color : undefined}>{rune ? '◆ ' + RUNES[rune].name : '◇ Empty'}</span>
	{/each}
</div>
<p>{loadout.weapon !== 'sword' ? 'Equip the sword to use your runes.' : loadout.runes.length === RUNE_SLOTS ? 'Both sockets are full. Select a fitted rune to remove it.' : 'Select up to two runes to combine their effects.'}</p>
<div class="runes">
	{#each RUNE_IDS as id}
		{@const fitted = loadout.runes.includes(id)}
		<button data-rune={id} style:--ink={RUNES[id].color} aria-pressed={fitted}
			disabled={!fitted && loadout.runes.length === RUNE_SLOTS} onclick={() => onchange(toggleRune(loadout, id))}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d={sigils[id]} /></svg>
			<strong>{RUNES[id].name} {fitted ? '◆' : ''}</strong>
			<span>{RUNES[id].line}</span>
		</button>
	{/each}
</div>

<style>
	.rack, .runes { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: 7px; }
	button {
		color: var(--ink); font: inherit; cursor: pointer; padding: 8px; min-width: 0;
		background: linear-gradient(#141d37f5,#090c20fa); border: 1px solid #776344;
		box-shadow: inset 0 0 0 3px #090c1c;
		touch-action: manipulation; position: relative;
	}
	button[aria-pressed=true] {
		background: radial-gradient(ellipse at top, color-mix(in srgb,var(--ink) 22%,#10142d),#090c20 90%);
		border-color: var(--ink); box-shadow: inset 0 -3px var(--ink);
	}
	button[aria-pressed=true]::before { content: '◆'; position: absolute; top: 4px; right: 7px; font-size: 10px; }
	button:focus-visible { outline: 2px solid #ffe296; outline-offset: 2px; }
	button:disabled { opacity: .66; cursor: default; }
	@media (hover: hover) { button:enabled:hover { border-color: var(--ink); } }
	canvas { display: block; width: min(100%,120px); margin: auto; image-rendering: pixelated; filter: drop-shadow(0 0 9px color-mix(in srgb,var(--ink) 30%,transparent)); }
	.rack button::after {
		content: '';
		position: absolute;
		inset: 6px;
		background: linear-gradient(var(--ink),var(--ink)) top left / 9px 1px,
			linear-gradient(var(--ink),var(--ink)) top left / 1px 9px,
			linear-gradient(var(--ink),var(--ink)) bottom right / 9px 1px,
			linear-gradient(var(--ink),var(--ink)) bottom right / 1px 9px;
		background-repeat: no-repeat;
		pointer-events: none;
	}
	.rack canvas {
		background: radial-gradient(circle, transparent 46%, #b698643d 47%, transparent 49%, transparent 54%, #c5a77666 55%, transparent 56%);
	}
	@media (prefers-reduced-motion:no-preference) {
		canvas { transition: transform .2s ease-out; }
		[aria-pressed=true] canvas { transform: translateY(-3px) scale(1.07); }
	}
	.detail { display: grid; border-left: 3px solid #ffd685; padding: 10px 16px; background: linear-gradient(100deg,#27253bf7,#0c1124ee); margin: 10px 0 24px; }
	.detail b { color: #ffd685; }
	.sockets { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
	.sockets strong { font: 700 24px/1.15 var(--display); color: var(--gold); }
	p { margin: 6px 0 12px; color: #bfcde5; }
	.runes { grid-template-columns: 1fr 1fr; }
	.runes button { display: grid; grid-template-columns: 42px 1fr; align-content: center; text-align: left; padding: 12px; }
	svg { width: 24px; padding: 4px; border: 1px solid currentColor; border-radius: 50%; background: #090c20; filter: drop-shadow(0 0 6px color-mix(in srgb, currentColor 30%,transparent)); grid-row: span 2; align-self: center; }
	.runes span { color: #e0ecff; font-size: 13px; }
	@media(max-width:640px) {
		.rack { gap: 3px; }
		.rack button::after { display: none; }
		.rack button { font-size: 11px; padding: 4px 1px; overflow-wrap: anywhere; }
		.runes { grid-template-columns: 1fr; }
		.sockets { gap: 6px; font-size: 12px; }
		.sockets strong { font-size: 19px; }
		.runes button { padding: 9px; }
	}
</style>
