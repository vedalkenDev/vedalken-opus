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
	let stage: HTMLDivElement;

	// The modal dialog cannot itself enter fullscreen. Keep its child mounted across imports.
	async function immerse() {
		if (!document.fullscreenEnabled || document.fullscreenElement || !matchMedia('(any-pointer: coarse)').matches) return;
		try {
			await stage.requestFullscreen({ navigationUI: 'hide' });
			if (screen === 'closed' || (!pending && screen === 'select')) leaveFullscreen();
		} catch {
			// A browser or embedding page may restrict fullscreen. Play still fills the visible viewport.
		}
	}
	function leaveFullscreen() {
		if (document.fullscreenElement === stage) void document.exitFullscreen().catch(() => {});
	}

	async function startGame() {
		if (pending) return;
		const id = ++request;
		const choice = selected;
		pending = true;
		void immerse();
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
		leaveFullscreen();
		dialog?.close();
		document.documentElement.style.overflow = overflow;
		origin?.focus({ preventScroll: true });
	}

	async function arcade() {
		leaveFullscreen();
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
	<div class="arcade-stage" bind:this={stage}>
	{#if screen === 'select' || screen === 'reveal'}
		<div class="room" class:arriving={screen === 'reveal'}>
			<button type="button" class="leave" onclick={exit}>← Return to site</button>
			<div class="machine" class:knight={selected === 'knight'}>
				<div class="marquee">
					<div><img src="/brand/rom.svg" alt="" /><strong>VEDALKEN</strong></div>
				</div>
				<div class="housing">
					<div class="monitor">
						{#each ['shooter', 'knight'] as id}
							<img class="poster" class:show={id === selected} src={'/arcade/' + id + '.webp'} alt="" />
						{/each}
						<div class="readout"><span>Game select</span><span>{game.number} / 02</span></div>
						<div class="caption" aria-live="polite" aria-atomic="true">
							<small>{game.genre}</small>
							<h2>{game.name}</h2>
							<p class:error={loadError} role="status">{loadError ? 'Could not load the game. Select Play to retry.' : game.line}</p>
						</div>
						<div class="selection">
							<button type="button" aria-label="Previous game" onclick={cycle}>◀</button>
							<button type="button" class="play" bind:this={play} onclick={startGame} aria-disabled={pending}
								>{pending ? "Loading…" : "Play " + game.name}</button
							>
							<button type="button" aria-label="Next game" onclick={cycle}>▶</button>
						</div>
					</div>
				</div>
				<div class="deck">
					<button type="button" class="lever" aria-label="Switch game" onclick={cycle}><i></i></button>
					<div class="buttons">
						<button type="button" aria-label="Select previous" onclick={cycle}>◀</button>
						<button type="button" aria-label="Select next" onclick={cycle}>▶</button>
						<button type="button" aria-label="Start selected game" aria-disabled={pending} onclick={startGame}>A</button>
					</div>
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
	</div>
</dialog>

<style>
	@font-face {
		font-family: 'Press Start 2P';
		font-display: swap;
		src: url('/fonts/press-start-2p.woff2') format('woff2');
	}
	@font-face {
		font-family: Cinzel;
		font-weight: 700;
		font-display: swap;
		src: url('/fonts/cinzel-latin-700-normal.woff2') format('woff2');
	}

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
	.arcade-stage {
		width: 100%;
		height: 100%;
		overflow: hidden;
		overscroll-behavior: none;
		background: #050508;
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
		overflow: auto;
		display: grid;
		place-items: safe center;
		padding: max(52px,env(safe-area-inset-top)) 12px max(22px,env(safe-area-inset-bottom));
		background:
			radial-gradient(ellipse at 28% 48%, #30205777, transparent 48%),
			radial-gradient(ellipse at 72% 44%, #10505d66, transparent 45%),
			radial-gradient(#989acb55 .8px, transparent 1px) 0 0 / 44px 53px,
			radial-gradient(#92cdec44 .7px, transparent 1px) 0 0 / 67px 79px,
			#06070e;
	}
	.leave {
		position: absolute;
		top: max(8px,env(safe-area-inset-top));
		left: max(12px,env(safe-area-inset-left));
		background: #080913;
		border: 0;
		min-height: 40px;
		font-size: .8rem;
		z-index: 3;
	}
	.leave:hover { color: #79eede; }
	.machine {
		--accent: #83f6ea;
		--key: #ffbc50;
		width: min(100%, 850px, calc(98dvh - 78px));
		container-type: inline-size;
		filter: drop-shadow(0 2dvh 24px #000b);
	}
	.knight { --accent: #ffde90; --key: #ffce74; }
	.marquee, .housing, .deck, .apron { position: relative; }
	.marquee {
		z-index: 1;
		border-radius: 1.6cqw 1.6cqw .45cqw .45cqw;
		padding: 1cqw;
		background: linear-gradient(#9daebb,#465263 5%,#17202e 14%,#10101b 94%,#43516a);
		box-shadow: 0 .8cqw 1.2cqw #000b;
	}
	.marquee div {
		height: 10.6cqw;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.8cqw;
		border-radius: .7cqw;
		background: url(/arcade/trim.svg) center / 100% 100%, radial-gradient(ellipse at center,#30435a,#11152b 75%);
		box-shadow: inset 0 0 1.4cqw #000, 0 1px #667487;
	}
	.marquee img { width: 6.9cqw; filter: drop-shadow(0 0 .8cqw #93fff64d); }
	.marquee strong {
		font: 4.6cqw/1 'Press Start 2P',monospace;
		color: #fff8d9;
		transform: skew(-10deg);
		text-shadow: 0 .35cqw #ec805e, 0 .72cqw #853758, 0 1cqw #101225, 0 0 1.8cqw #ffcb8244;
	}
	.housing {
		margin: 0 1%;
		padding: 3.6% 5% 4%;
		background: linear-gradient(90deg,#725582,#292838 1%,#493975 1.6%,#080914 2%,transparent 3% 97%,#090f19 98%,#327578 98.4%,#202738 99%,#76cac9),
			linear-gradient(#131420,#252c3c 87%,#111220);
		box-shadow: inset 0 -1.5cqw 2cqw #0009;
	}
	.monitor {
		position: relative;
		aspect-ratio: 1.6;
		border-radius: 6% / 9%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: end;
		align-items: center;
		box-sizing: border-box;
		padding: 0 3% 3.4%;
		background: #090819;
		box-shadow: 0 0 0 .8cqw #070810,0 .25cqw 0 1cqw #515669,0 0 2.5cqw #000;
	}
	.poster, .monitor::before, .monitor::after {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.poster { object-fit: cover; object-position: center bottom; opacity: 0; }
	.poster.show { opacity: 1; }
	.monitor::before, .monitor::after { content: ''; z-index: 1; }
	.monitor::before {
		background: linear-gradient(#04061aba,transparent 19% 36%,#070822aa 59%,#06091afc 92%),
			repeating-linear-gradient(transparent 0 2px,#05051744 2px 3px);
		box-shadow: inset 0 0 3cqw #000;
	}
	.monitor::after {
		border-radius: inherit;
		box-shadow: inset 0 2px 2px #ceefff66;
		background: linear-gradient(115deg,#b8ddff14,transparent 29%);
	}
	.readout,.caption,.selection { z-index: 2; }
	.readout {
		display: flex;
		justify-content: space-between;
		position: absolute;
		top: 6%;
		inset-inline: 5%;
		font: max(9px,1.28cqw) 'Press Start 2P',monospace;
		text-transform: uppercase;
		text-shadow: 0 2px 3px black;
	}
	.readout span:first-child::before { content: '◆ '; color: var(--accent); }
	.caption { text-align: center; text-shadow: 0 2px 4px black; }
	.caption small {
		color: var(--accent);
		font: bold max(10px,1.55cqw) var(--mono);
		text-transform: uppercase;
		letter-spacing: .2em;
	}
	.caption h2 {
		font: 4.95cqw/1.35 'Press Start 2P',monospace;
		text-transform: uppercase;
		margin: .9cqw 0;
		letter-spacing: -.05em;
		color: #e4fbff;
		text-shadow: 0 .45cqw #449deb, 0 .85cqw #32256c,0 1cqw 2cqw #05051a;
	}
	.knight h2 {
		font: 700 7.9cqw/.85 Cinzel,serif;
		color: #ffe2a4;
		text-shadow: 0 2px #93512d, 0 4px #120a18;
	}
	.caption p { margin: 1.2cqw 0 2.2cqw; font-size: max(12px,1.85cqw); }
	.selection { display: flex; gap: 1.7cqw; }
	.selection button {
		border: 1px solid #7986a3;
		min-width: max(44px,7cqw);
		min-height: max(44px,6cqw);
		background: #1c2239;
		border-radius: .7cqw;
		font: bold max(12px,1.95cqw) var(--mono);
		box-shadow: inset 0 2px #ffffff21,0 .5cqw #070917;
	}
	.selection .play {
		width: max(165px,37cqw);
		color: #221227;
		background: linear-gradient(#ffe398,var(--key));
		border-color: #fff0ac;
		box-shadow: 0 .5cqw #b05b30,0 0 2cqw #ffc84c33;
	}
	.selection button:hover,.buttons button:hover { filter: brightness(1.22); }
	.selection button:active,.buttons button:active { translate: 0 2px; }
	.deck {
		height: 12cqw;
		background: linear-gradient(#131826,#515c70 87%,#8993a6 89%,#252c40 91%,#10131f);
		border-radius: 0 0 1cqw 1cqw;
	}
	.deck::before {
		content: '';
		position: absolute;
		inset: 0 2.4% 10%;
		background:
			linear-gradient(115deg,transparent 36%,#592aa4 36% 39%,#4277a2 39% 42%,#3fb6af 42% 45%,#91b9ec 45% 48%,#c18d5d 48% 51%,#d96350 51% 54%,transparent 54%),
			repeating-linear-gradient(90deg,#98add41c 0 1px,transparent 1px 5%),
			repeating-linear-gradient(#98add41c 0 1px,transparent 1px 25%),
			linear-gradient(#161c2a,#364154);
		transform: perspective(54cqw) rotateX(20deg);
	}
	.lever {
		position: absolute;
		width: 18%;
		height: 125%;
		bottom: 14%;
		left: 11%;
		border: 0;
		background: radial-gradient(ellipse 45% 15% at 50% 76%, #0b0d17 64%,#566075 69%,#181e29 74% 88%,#8591a1 93%,transparent);
	}
	.lever i {
		position: absolute;
		left: 45%;
		bottom: 23%;
		width: 10%;
		height: 43%;
		background: linear-gradient(90deg,#171928,#f4f5ef 33%,#687189 56%,#111727);
		transform-origin: bottom;
		transform: rotate(-12deg);
	}
	.lever i::before {
		content: '';
		position: absolute;
		bottom: 50%;
		left: -160%;
		width: 420%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 23%,#fff7df 1%,#ffaaa1 10%,#ff4e46 30%,#a50f30 60%,#390d29 79%,#ea6368);
		box-shadow: .6cqw 1cqw 1cqw #0007;
	}
	.lever:is(:hover,:active) i { transform: rotate(18deg); }
	.buttons {
		position: absolute;
		right: 7%;
		top: 1%;
		width: 33%;
		height: 88%;
		display: flex;
		align-items: center;
		transform: rotate(-5deg);
	}
	.buttons button {
		flex: 1;
		height: 100%;
		background: transparent;
		border: 0;
		position: relative;
		color: #060715a6;
		font: 2cqw 'Press Start 2P',monospace;
		--cap: #53e3db;
	}
	.buttons button:nth-child(2) { --cap: #ffbf52; }
	.buttons button:last-child { --cap: #ff6258; }
	.buttons button::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 27% 14%;
		border-radius: 50%;
		background: linear-gradient(#fff5,transparent 65%,#0002),var(--cap);
		box-shadow: inset 0 .3cqw #fff8,0 .65cqw color-mix(in srgb,var(--cap),black 50%),0 .55cqw 0 .85cqw #0b0b17,0 .8cqw 0 .94cqw #667082;
	}
	.apron {
		margin: 0 1.3%;
		height: 8cqw;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 13%;
		background: linear-gradient(#10121c,#252c3b 30%,#131723);
		box-shadow: inset 0 -.5cqw #080b11;
		border-radius: 0 0 1cqw 1cqw;
	}
	.vents {
		width: 20%;
		height: 37%;
		transform: skewX(-14deg);
		background: repeating-linear-gradient(90deg,#070912 0 .6cqw,#475166 .7cqw,transparent .9cqw 1.5cqw);
	}
	.coin {
		border: 1px solid #52586a;
		border-radius: .5cqw;
		background: #0b0b14;
		padding: .85em 1.2em;
		font: max(7px,1.15cqw) 'Press Start 2P',monospace;
		color: #ffc383;
		text-shadow: 0 0 .9cqw #ff6d35;
	}
	.coin i {
		display: inline-block;
		width: 2.6cqw;
		height: .65cqw;
		border: .4cqw solid #ff905c;
		box-shadow: 0 0 1cqw #ff5828;
		vertical-align: middle;
	}
	@container (max-width: 560px) {
		.monitor { aspect-ratio: auto; height: clamp(65cqw, 100dvh - 80px - 49cqw, 112cqw); padding-bottom: 6%; }
		.poster { object-position: 62% center; height: 86%; mask-image: linear-gradient(black 80%,transparent); }
		.caption h2 { font-size: 6.1cqw; }
		.knight h2 { font-size: 9.6cqw; }
		.caption p { max-width: 31ch; margin: 3cqw auto 5cqw; }
		.deck { height: 17cqw; }
		.buttons { width: 42%; right: 3%; }
		.buttons button { padding: 0; font-size: 2.8cqw; }
		.apron { height: 11cqw; gap: 8%; }
	}
	@container (max-width: 345px) {
		.selection .play { width: 45cqw; font-size: 11px; }
	}
	@media (max-height: 660px) and (orientation: landscape) {
		.room { padding: 4px; }
		.leave { font-size: 0; left: 3px; }
		.leave::before { content: '←'; font-size: 20px; }
		.machine { width: min(83vw,99dvh); }
		.monitor { height: auto; aspect-ratio: 1.55; padding-bottom: 3%; }
		.poster { height: 100%; }
		.caption p:not(.error) { display: none; }
		.caption h2 { margin-bottom: 2cqw; }
		.deck { height: 12cqw; }
		.apron { height: 8cqw; }
	}
	@media (prefers-reduced-motion: no-preference) {
		.arriving .machine { animation: power .4s ease-out both; }
		.lever i,.poster { transition: transform .16s ease-out,opacity .18s; }
		@keyframes power {
			from { transform: translateY(12px); opacity: .25; }
		}
	}
</style>
