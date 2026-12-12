<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import type { Component } from 'svelte';

	type GameId = 'shooter' | 'knight';
	type Screen = 'closed' | 'reveal' | 'select' | GameId;
	const games = {
		shooter: {
			name: 'Cosmic Arcade',
			genre: 'Space shooter',
			line: 'Pilot your ship beyond the outer planets.',
			number: '01'
		},
		knight: {
			name: 'Cosmic Knight',
			genre: 'Action platformer',
			line: 'Cross the ruins of the astral kingdom.',
			number: '02'
		}
	} as const;
	let { open = $bindable(false) }: { open?: boolean } = $props();
	let screen = $state<Screen>('closed');
	let Game = $state.raw<Component<{ onback: () => void }>>();
	let pending = $state(false);
	let loadError = $state(false);
	let request = 0;

	async function startGame() {
		if (pending) return;
		const id = ++request;
		const choice = selected;
		pending = true;
		loadError = false;
		try {
			const module = choice === 'shooter'
				? await import('./CosmicShooter.svelte')
				: await import('./CosmicKnight.svelte');
			if (id !== request) return;
			Game = module.default;
			screen = choice;
		} catch {
			if (id === request) loadError = true;
		} finally {
			if (id === request) pending = false;
		}
	}
	let selected = $state<GameId>('shooter');
	let game = $derived(games[selected]);
	let dialog: HTMLDialogElement;
	let play = $state<HTMLButtonElement>();
	let origin: HTMLElement | null = null;
	let overflow = '';
	let revealTimer: ReturnType<typeof setTimeout>;

	export async function launch(source: HTMLCanvasElement) {
		if (screen !== 'closed') return;
		origin =
			document.activeElement instanceof HTMLElement && document.activeElement !== document.body
				? document.activeElement
				: (source.closest('button') ?? source);
		overflow = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden';
		open = true;
		screen = 'reveal';
		dialog.showModal();
		await tick();
		play?.focus({ preventScroll: true });
		revealTimer = setTimeout(
			() => {
				if (screen === 'reveal') screen = 'select';
			},
			matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 440
		);
	}

	function exit() {
		if (screen === 'closed') return;
		clearTimeout(revealTimer);
		request++;
		pending = false;
		loadError = false;
		screen = 'closed';
		open = false;
		dialog?.close();
		document.documentElement.style.overflow = overflow;
		origin?.focus({ preventScroll: true });
	}

	async function arcade() {
		screen = 'select';
		await tick();
		play?.focus({ preventScroll: true });
	}

	function cycle() {
		if (pending) return;
		loadError = false;
		selected = selected === 'shooter' ? 'knight' : 'shooter';
	}

	function keys(e: KeyboardEvent) {
		if (screen === 'closed') return;
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			e.stopImmediatePropagation();
		}
		if (screen !== 'select' && screen !== 'reveal') return;
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			if (!e.repeat) cycle();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			exit();
		}
	}

	onDestroy(() => {
		if (screen !== 'closed') exit();
	});
</script>

<svelte:window onkeydowncapture={keys} />
<dialog
	bind:this={dialog}
	class="arcade-host"
	aria-label="Cosmic Archive games"
	oncancel={(event) => {
		event.preventDefault();
		if (screen === 'select' || screen === 'reveal') exit();
	}}
>
	{#if screen === 'select' || screen === 'reveal'}
		<div class="room" class:arriving={screen === 'reveal'}>
			<button type="button" class="leave" onclick={exit}>← Return to site</button>
			<div class="machine">
				<div class="marquee">
					<span class="marquee-lines" aria-hidden="true"></span>
					<div><img src="/brand/rom.svg" alt="" /><strong>VEDALKEN</strong></div>
					<span class="marquee-lines" aria-hidden="true"></span>
				</div>
				<div class="housing">
					<div class="monitor">
						{#each ['shooter', 'knight'] as id}
							<img class="poster" class:show={id === selected} src={'/arcade/' + id + '.webp'} alt="" />
						{/each}
						<div class="readout"><span>GAME SELECT</span><span>{game.number} / 02</span></div>
						<div class="caption" aria-live="polite" aria-atomic="true">
							<small>{game.genre}</small>
							<h2>{game.name}</h2>
							<p role="status">{loadError ? 'Could not load the game. Select Play to retry.' : game.line}</p>
						</div>
						<div class="selection">
							<button type="button" aria-label="Previous game" onclick={cycle}>◀</button>
							<button type="button" class="play" bind:this={play} onclick={startGame} aria-disabled={pending}
								>{pending ? "Loading…" : "Play " + game.name} <span aria-hidden="true">▸</span></button
							>
							<button type="button" aria-label="Next game" onclick={cycle}>▶</button>
						</div>
					</div>
				</div>
				<div class="deck" aria-hidden="true">
					<i class="lever"></i>
					<div class="deck-graphic"></div>
					<div class="buttons"><i></i><i></i><i></i></div>
				</div>
				<div class="apron" aria-hidden="true">
					<div class="vents"></div>
					<div class="coin"><i></i> FREE PLAY</div>
					<div class="vents"></div>
				</div>
			</div>
		</div>
	{:else if Game && (screen === 'shooter' || screen === 'knight')}
		<Game onback={arcade} />
	{/if}
</dialog>

<style>
	.arcade-host {
		inset: 0;
		margin: 0;
		padding: 0;
		border: 0;
		width: 100%;
		height: 100dvh;
		max-height: none;
		max-width: none;
		color: var(--cream);
		background: var(--ground);
		font: 15px/1.5 var(--mono);
		overflow: hidden;
	}
	.arcade-host::backdrop {
		background: var(--ground);
	}
	button {
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	button:focus-visible {
		outline: 2px solid #fff4b3;
		outline-offset: 2px;
	}
	.room {
		height: 100%;
		box-sizing: border-box;
		position: relative;
		overflow: auto;
		display: grid;
		justify-items: center;
		align-content: safe center;
		padding: max(3.3rem, env(safe-area-inset-top)) 0.8rem 1.2rem;
		isolation: isolate;
		background: var(--ground);
	}
	.room::before {
		content: '';
		position: absolute;
		pointer-events: none;
		inset: 0;
		z-index: -1;
		opacity: 0.3;
		background-image: radial-gradient(#a0bcbd 0.65px, transparent 1px);
		background-size: 16px 16px;
		mask-image: radial-gradient(ellipse at center, transparent 18%, black 90%);
	}
	.leave {
		position: absolute;
		top: max(0.65rem, env(safe-area-inset-top));
		left: max(1rem, env(safe-area-inset-left));
		min-height: 40px;
		background: transparent;
		border: 0;
		font-size: 0.76rem;
	}
	.machine {
		width: min(100%, 45rem, 91dvh);
		position: relative;
		isolation: isolate;
		filter: drop-shadow(0 22px 24px #000a);
	}
	.machine::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: -0.5% -1.1% 0;
		background: linear-gradient(
			90deg,
			#61474c,
			#af7660 1.1%,
			#384958 2%,
			#20232e 94%,
			#34485a 98%,
			#84aba5 99%,
			#2b323d
		);
		clip-path: polygon(
			1% 0,
			99% 0,
			100% 12%,
			97% 21%,
			96% 71%,
			100% 81%,
			98% 100%,
			2% 100%,
			0 81%,
			4% 71%,
			3% 21%,
			0 12%
		);
	}
	.marquee {
		margin: 0 0.3%;
		background: linear-gradient(110deg, #191d35, #243848 45%, #152331 80%);
		border: 3px solid #11151d;
		border-top: 4px solid #77858a;
		padding: 1.4% 3%;
		display: flex;
		align-items: center;
		gap: 4%;
		box-shadow:
			inset 0 1px #a7b8bc,
			inset 0 -4px #0009,
			0 7px 8px #0009;
		position: relative;
		z-index: 1;
	}
	.marquee div {
		display: flex;
		align-items: center;
		gap: 0.4em;
	}
	.marquee img {
		width: clamp(27px, 5vw, 47px);
		height: auto;
	}
	.marquee strong {
		font:
			900 clamp(1.1rem, 3.1vw, 2.35rem)/1 ui-monospace,
			monospace;
		letter-spacing: 0.11em;
		font-style: italic;
		text-shadow:
			2px 2px #243446,
			3px 2px var(--teal),
			-1px -1px var(--coral);
	}
	.marquee-lines {
		flex: 1;
		height: 14px;
		background: var(--visor);
		mask-image: repeating-linear-gradient(0deg, #000 0 2px, transparent 2px 5px);
		transform: skewX(-28deg);
	}
	.housing {
		margin: 0 2%;
		background: linear-gradient(115deg, #202c34, #0c0e15 22%, #11131a 80%, #293540);
		padding: 3.5% 4.2% 3%;
		border: 2px solid #343d48;
		border-top: 7px solid #080a0e;
		box-shadow: inset 0 6px 12px #050608;
	}
	.monitor {
		position: relative;
		aspect-ratio: 1.74;
		border-radius: 6% / 9%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: end;
		box-sizing: border-box;
		padding: 4%;
		background: #0b1020;
		box-shadow:
			0 0 0 4px #040509,
			0 0 0 6px #38404b,
			inset 0 0 20px 5px #0009;
	}
	.poster {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 45%;
		opacity: 0;
		pointer-events: none;
	}
	.poster.show {
		opacity: 1;
	}
	.monitor::before {
		content: '';
		z-index: 1;
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(0deg, #040817f5 0%, #09071973 40%, transparent 75%);
		box-shadow: inset 0 0 16px 2px #0009;
	}
	.monitor::after {
		z-index: 2;
		content: '';
		pointer-events: none;
		position: absolute;
		inset: 0;
		opacity: 0.25;
		background: repeating-linear-gradient(0deg, transparent 0 2px, #050913 2px 3px);
	}
	.readout,
	.caption,
	.selection {
		z-index: 1;
	}
	.readout {
		display: flex;
		justify-content: space-between;
		position: absolute;
		top: 5%;
		inset-inline: 5%;
		font-size: clamp(0.62rem, 1vw, 0.76rem);
		letter-spacing: 0.16em;
		font-weight: bold;
		text-shadow: 0 1px 3px #000;
	}
	.caption small {
		color: var(--ice);
		font-size: clamp(0.65rem, 1.1vw, 0.83rem);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.13em;
	}
	.caption h2 {
		font:
			900 italic clamp(1.8rem, 5.6vw, 4.5rem)/1.02 ui-monospace,
			monospace;
		text-transform: uppercase;
		margin: 0.05em 0;
		letter-spacing: -0.08em;
		text-shadow:
			3px 3px #393444,
			4px 4px #64b9b4;
	}
	.caption p {
		margin: 0.4rem 0 0.9rem;
		font-size: clamp(0.68rem, 1.2vw, 0.9rem);
	}
	.selection {
		display: flex;
		gap: 0.5rem;
	}
	.selection button {
		border: 1px solid #798a98;
		min-width: 44px;
		min-height: 44px;
		background: #0c1120e6;
		border-radius: 2px;
		font-weight: 700;
		font-size: clamp(0.72rem, 1.2vw, 0.9rem);
	}
	.selection .play {
		flex: 1;
		color: #101520;
		background: #f4efdb;
		border-color: #fff7d8;
	}
	.selection button:hover {
		border-color: var(--teal);
		box-shadow: inset 0 -3px var(--teal);
	}
	.deck {
		position: relative;
		height: clamp(2.7rem, 6.6dvh, 4.8rem);
		background: linear-gradient(180deg, #273039, #394653 60%, #273440 92%);
		clip-path: polygon(2.5% 0, 97.5% 0, 100% 90%, 99.6% 100%, 0.4% 100%, 0 90%);
		border-bottom: 5px solid #65727c;
		box-shadow: inset 0 -5px #171e29;
	}
	.deck-graphic {
		position: absolute;
		inset: 7% 30% 12% 30%;
		background: var(--visor);
		opacity: 0.65;
		clip-path: polygon(0 75%, 85% 25%, 0 60%, 0 50%, 100% 14%, 0 93%);
	}
	.lever {
		position: absolute;
		width: 11%;
		height: 21%;
		left: 15%;
		bottom: 21%;
		background: #080a10;
		border-radius: 50%;
		box-shadow:
			0 1px 1px #afb2aa,
			inset 0 3px #181e27;
	}
	.lever::before,
	.lever::after {
		content: '';
		position: absolute;
		left: 38%;
		bottom: 40%;
		width: 15%;
		height: 190%;
		transform: rotate(-8deg);
		background: linear-gradient(90deg, #1b1e26, #c3b6a0, #474957);
	}
	.lever::after {
		left: 15%;
		bottom: 135%;
		width: clamp(15px, 3.3vw, 28px);
		aspect-ratio: 1;
		height: auto;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 23%, #ffd7af, #c96157 27%, #8e3c42 62%, #3c2331 85%);
	}
	.buttons {
		position: absolute;
		right: 11%;
		top: 32%;
		display: flex;
		gap: 6%;
		width: 22%;
	}
	.buttons i {
		flex: 1;
		aspect-ratio: 1.9;
		border-radius: 50%;
		background: radial-gradient(ellipse at top, #7fd3c4, #43857f);
		box-shadow:
			0 3px #20413f,
			0 5px 0 2px #0a0b10;
	}
	.buttons i:nth-child(2) {
		transform: translateY(-18%);
		background: linear-gradient(#e2bb85, #b47f5f);
	}
	.buttons i:last-child {
		transform: translateY(-32%);
		background: linear-gradient(#e48c75, #a65051);
	}
	.apron {
		margin: 0 1%;
		height: clamp(2.2rem, 7dvh, 4.8rem);
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 7%;
		background: linear-gradient(#292d38, #10151e);
		box-shadow:
			inset 0 4px #11141b,
			inset 0 -4px #080b11;
		border-bottom: 3px solid #434653;
	}
	.vents {
		width: 20%;
		height: 30%;
		transform: skewX(-14deg);
		background: repeating-linear-gradient(90deg, #090b11 0 3px, #353d49 4px, transparent 5px 8px);
	}
	.coin {
		border: 1px solid #414854;
		padding: 0.45em 0.8em;
		box-shadow: inset 0 0 0 2px #0a0c12;
		font: bold 0.6rem monospace;
		letter-spacing: 0.11em;
		color: #c6c2ab;
	}
	.coin i {
		display: inline-block;
		width: 12px;
		height: 4px;
		border: 2px solid #af7655;
		background: black;
		vertical-align: middle;
	}
	@media (max-width: 36rem) and (orientation: portrait) {
		.monitor {
			aspect-ratio: 1.12;
		}
		.poster {
			object-position: 58% center;
		}
		.caption h2 {
			font-size: clamp(2rem, 8vw, 3rem);
		}
		.room {
			padding-inline: 0.65rem;
		}
	}
	@media (max-height: 31rem) and (orientation: landscape) {
		.room {
			padding: 8px;
		}
		.machine {
			width: min(65vw, 100dvh);
		}
		.monitor {
			aspect-ratio: 1.86;
		}
		.caption p {
			margin: 0.25rem 0;
		}
		.caption h2 {
			font-size: 1.8rem;
		}
		.selection button {
			min-height: 36px;
		}
		.marquee img {
			width: 22px;
		}
		.deck {
			height: 26px;
		}
		.apron {
			height: 24px;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.arriving .machine {
			animation: power 0.44s ease-out both;
		}
		@keyframes power {
			from {
				transform: translateY(12px);
				filter: brightness(0.35);
			}
		}
	}
</style>
