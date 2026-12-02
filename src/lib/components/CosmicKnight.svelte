<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { RELICS, STAGES, UPGRADES } from '#lib/knight/levels.ts';
	import { NO_INPUT, STEP, type Input } from '#lib/knight/physics.ts';
	import { beginning, equipment, loadCampaign, storeCampaign, type Campaign } from '#lib/knight/progress.ts';
	import { newWorld, nextStage, stepWorld, type World } from '#lib/knight/sim.ts';
	import { createScene } from '#lib/knight/render.ts';
	import { knightAudio } from '#lib/knight/audio.ts';

	let { onback }: { onback: () => void } = $props();
	type Panel = 'brief' | 'play' | 'pause' | 'fallen' | 'clear' | 'victory';
	type Control = 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'dash' | 'fire';
	const map: Record<string, Control> = {
		ArrowLeft: 'left',
		KeyA: 'left',
		ArrowRight: 'right',
		KeyD: 'right',
		ArrowDown: 'down',
		KeyS: 'down',
		ArrowUp: 'up',
		KeyW: 'up',
		Space: 'jump',
		KeyZ: 'jump',
		KeyJ: 'attack',
		KeyX: 'attack',
		KeyK: 'fire',
		KeyC: 'fire',
		ShiftLeft: 'dash',
		ShiftRight: 'dash',
		KeyL: 'dash'
	};
	const pads: { id: Control; label: string; mark: string }[] = [
		{ id: 'up', label: 'Aim up', mark: '▲' },
		{ id: 'left', label: 'Move left', mark: '◀' },
		{ id: 'down', label: 'Aim down', mark: '▼' },
		{ id: 'right', label: 'Move right', mark: '▶' },
		{ id: 'dash', label: 'Dash', mark: '⇢' },
		{ id: 'fire', label: 'Blaster', mark: '◎' },
		{ id: 'attack', label: 'Sword', mark: '⚔' },
		{ id: 'jump', label: 'Jump', mark: '↑' }
	];
	const notes = [
		'Cross the broken wall to the star arch. Hold jump to climb higher. Dash in the air to extend a leap.',
		'Descend the crypt shafts. In midair, hold down and strike the glowing bulbs or spikes to rebound.',
		'Climb the shafts with the Mag Gauntlets. Hold toward a wall and jump repeatedly. Brass exhaust lifts you.',
		'Spring from seed pods and ride the thin air. Hold blaster until it glows, then release to crack reactor plates.',
		'Each dash swaps the solid sun and moon stones. A second jump in midair reaches the high balconies.',
		'Enter the throne room. Jump the royal lance, thread the crown volley, and leave marked columns before starfall.'
	];
	let panel = $state<Panel>('brief');
	let save = $state<Campaign>(beginning());
	let world: World;
	let canvas: HTMLCanvasElement;
	let section: HTMLElement;
	let info = $state<HTMLElement>();
	let paint: (() => void) | undefined;
	let visibleTouch = $state(false),
		sound = $state(false),
		reduced = false,
		persistent = $state(true);
	let hp = $state(5),
		hearts = $state(5),
		cells = $state(3),
		maxCells = $state(3),
		shards = $state(0);
	let bossName = $state(''),
		bossHp = $state(-1),
		tip = $state(''),
		announcement = $state(''),
		mapPos = $state('');
	let stage = $derived(STAGES[save.stage]);
	const soundboard = knightAudio(),
		held = new Map<string, Control>(),
		queued = new Set<Control>();
	let down = $state<Control[]>([]),
		last = 0,
		acc = 0,
		raf = 0,
		tipUntil = 0,
		repeatBlade = 0;

	function input(): Input {
		const pressed = new Set([...held.values(), ...queued]);
		queued.clear();
		const axis = (a: Control, b: Control) => (Number(pressed.has(a)) - Number(pressed.has(b))) as -1 | 0 | 1;
		// Holding the blade button repeats deliberate strokes, including on a touch screen.
		repeatBlade = pressed.has('attack') ? repeatBlade + 1 : 0;
		return {
			x: axis('right', 'left'),
			y: axis('down', 'up'),
			jump: pressed.has('jump'),
			dash: pressed.has('dash'),
			fire: pressed.has('fire'),
			attack: pressed.has('attack') && repeatBlade % 16 !== 0
		};
	}
	function clearInput() {
		held.clear();
		queued.clear();
		down = [];
		repeatBlade = 0;
		if (world) world.knight.prev = NO_INPUT;
	}
	function engage(source: string, action: Control) {
		if (!held.has(source)) {
			held.set(source, action);
			queued.add(action);
			down = [...held.values()];
		}
	}
	function release(source: string) {
		held.delete(source);
		down = [...held.values()];
	}
	function touchStart(e: PointerEvent, id: Control) {
		if (panel !== 'play' || e.button !== 0) return;
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		engage('p' + e.pointerId, id);
	}
	function touchEnd(e: PointerEvent) {
		release('p' + e.pointerId);
	}
	function sync() {
		hp = world.hp;
		hearts = world.knight.gear.hearts;
		cells = world.knight.cells;
		maxCells = world.knight.gear.cells;
		shards = world.shards;
		bossName = world.king?.name ?? '';
		bossHp = world.king ? Math.round((100 * world.king.hp) / world.king.max) : -1;
	}
	function setWorld(s: Campaign) {
		save = structuredClone(s);
		world = newWorld(s);
		const draw = createScene(canvas, world);
		paint = () => draw(reduced);
		tip = '';
		tipUntil = 0;
		clearInput();
		sync();
		paint();
	}
	async function show(next: Panel) {
		panel = next;
		clearInput();
		last = 0;
		acc = 0;
		await tick();
		if (next === 'play') section?.focus({ preventScroll: true });
		else info?.querySelector<HTMLButtonElement>('button[data-first]')?.focus({ preventScroll: true });
	}
	function go() {
		if (panel === 'victory') {
			setWorld(beginning());
			persist(world.save);
		} else if (panel === 'clear') {
			setWorld(nextStage(world));
		} else if (panel === 'fallen') {
			setWorld(world.save);
		}
		void show('play');
		soundboard.play('chime');
	}
	function pause() {
		if (panel !== 'play') return;
		const l = world.level,
			row = Math.floor((world.knight.y + world.knight.h / 2) / 192),
			col = Math.floor(world.knight.x / 320);
		mapPos = l.stage.grid[row]?.[col] ?? '';
		void show('pause');
	}
	function toggle() {
		sound = soundboard.set(!sound);
		if (sound) soundboard.play('chime');
	}
	function persist(s: Campaign) {
		persistent = storeCampaign(s);
	}
	function step() {
		stepWorld(world, input());
		soundboard.score(world.level.index, world.time, Boolean(world.king));
		for (const e of world.events) {
			soundboard.play(e.cue);
			if (e.text) {
				tip = e.text;
				announcement = e.text;
				tipUntil = world.time + 3.6;
			}
			if (e.save) {
				persist(world.mode === 'clear' ? nextStage(world) : world.save);
				save = structuredClone(world.save);
			}
		}
		world.events.length = 0;
		if (world.time > tipUntil) tip = '';
		sync();
		if (world.mode !== 'play') void show(world.mode);
	}
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		if (panel !== 'play') {
			last = 0;
			return;
		}
		acc += last ? Math.min((now - last) / 1000, 0.1) : 0;
		last = now;
		while (acc >= STEP && panel === 'play') {
			acc -= STEP;
			step();
		}
		paint?.();
	}
	function keys(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === 'Escape' || e.code === 'KeyP') {
			e.preventDefault();
			e.stopImmediatePropagation();
			if (e.repeat) return;
			if (panel === 'play') pause();
			else if (panel === 'pause') void show('play');
			else if (e.key === 'Escape') onback();
			return;
		}
		if (e.code === 'KeyM' && !e.repeat) {
			e.preventDefault();
			toggle();
			return;
		}
		const action = map[e.code];
		if (action && panel === 'play') {
			if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
			e.preventDefault();
			engage(e.code, action);
		}
	}
	onMount(() => {
		const motion = matchMedia('(prefers-reduced-motion: reduce)'),
			touch = matchMedia('(any-pointer: coarse)');
		const prefs = () => {
			reduced = motion.matches;
			visibleTouch = touch.matches || navigator.maxTouchPoints > 0;
			paint?.();
		};
		prefs();
		setWorld(loadCampaign());
		void show(world.save.cleared ? 'victory' : 'brief');
		const up = (e: KeyboardEvent) => release(e.code),
			visibility = () => {
				if (document.hidden) pause();
			};
		const touchSeen = (e: PointerEvent) => {
			if (e.pointerType === 'touch') visibleTouch = true;
		};
		const resize = new ResizeObserver(() => paint?.());
		resize.observe(canvas);
		window.addEventListener('keydown', keys, true);
		window.addEventListener('keyup', up, true);
		window.addEventListener('blur', pause);
		window.addEventListener('pointerdown', touchSeen);
		document.addEventListener('visibilitychange', visibility);
		motion.addEventListener('change', prefs);
		touch.addEventListener('change', prefs);
		raf = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(raf);
			resize.disconnect();
			clearInput();
			soundboard.dispose();
			motion.removeEventListener('change', prefs);
			touch.removeEventListener('change', prefs);
			window.removeEventListener('keydown', keys, true);
			window.removeEventListener('keyup', up, true);
			window.removeEventListener('blur', pause);
			window.removeEventListener('pointerdown', touchSeen);
			document.removeEventListener('visibilitychange', visibility);
		};
	});
</script>

<section
	class="game"
	class:touch={visibleTouch}
	data-phase={panel}
	bind:this={section}
	tabindex="-1"
	aria-label="Cosmic Knight"
>
	<header class="toolbar" inert={panel !== 'play'} aria-hidden={panel !== 'play'}>
		<span class="wordmark">Cosmic Knight</span>
		<div>
			<button type="button" onclick={toggle} aria-pressed={sound}>Sound {sound ? 'on' : 'off'}</button>
			{#if panel === 'play'}<button type="button" onclick={pause}>Pause</button>{/if}
			<button type="button" onclick={onback}>Back to arcade</button>
		</div>
	</header>
	<div class="field">
		<canvas bind:this={canvas} aria-label="Side-scrolling knight adventure"></canvas>
		{#if panel === 'play'}
			<div class="hud">
				<div class="vitals">
					<div class="hearts" aria-label={'Armor ' + hp + ' of ' + hearts}>
						{#each Array(hearts) as _, i}<i class:empty={i >= hp}></i>{/each}
					</div>
					<div class="cells" aria-label={'Blaster cells ' + cells + ' of ' + maxCells}>
						{#each Array(maxCells) as _, i}<i class:empty={i >= cells}></i>{/each}
					</div>
				</div>
				<div class="location"><span>0{save.stage + 1} / 06</span> {stage.name}</div>
			</div>
			{#if bossHp >= 0}<div class="bossbar">
					{bossName} <meter min="0" max="100" value={bossHp} aria-label={bossName + ' armor'}></meter>
				</div>{/if}
			{#if tip}<p class="tip">{tip}</p>{/if}
		{/if}
	</div>
	{#if visibleTouch && panel === 'play'}
		<div class="controls" aria-label="Touch controls">
			{#each [pads.slice(0, 4), pads.slice(4)] as group, i}
				<div class={i === 0 ? 'direction' : 'action'}>
					{#each group as pad}
						<button
							type="button"
							class:pressed={down.includes(pad.id)}
							data-control={pad.id}
							aria-label={pad.label}
							onpointerdown={(e) => touchStart(e, pad.id)}
							onpointerup={touchEnd}
							onpointercancel={touchEnd}
							onlostpointercapture={touchEnd}
							onclick={(e) => {
								if (e.detail === 0) queued.add(pad.id);
							}}
						>
							<b aria-hidden="true">{pad.mark}</b>{#if i === 1}<small>{pad.label}</small>{/if}
						</button>
					{/each}
				</div>
			{/each}
		</div>
	{:else if panel === 'play'}
		<div class="legend">
			← → Move <span>Space Jump</span> <span>J Sword</span> <span>K Blaster</span> <span>Shift Dash</span>
			<span>Esc Pause</span>
		</div>
	{/if}
	{#if panel !== 'play'}
		<div class="veil" class:illustrated={panel === 'brief' || panel === 'victory'}>
			<section class="card" bind:this={info} aria-labelledby="knight-heading">
				<p class="chapter">{panel === 'victory' ? 'Campaign complete' : 'Chapter 0' + (save.stage + 1) + ' / 06'}</p>
				<h2 id="knight-heading">
					{panel === 'victory'
						? 'The eclipse lifts'
						: panel === 'fallen'
							? 'Armor broken'
							: panel === 'pause'
								? 'Paused'
								: panel === 'clear'
									? 'Gate liberated'
									: stage.name}
				</h2>
				{#if panel === 'victory'}
					<p>The Astral King’s crown shatters. Daylight reaches the ramparts for the first time in a hundred years.</p>
					<p class="muted">{save.upgrades.length} of 10 hidden upgrades recovered.</p>
				{:else if panel === 'fallen'}
					<p>
						{save.beacon >= 0 ? 'Your beacon holds.' : 'The chapter entrance holds.'} Your equipment returns with you.
					</p>
				{:else if panel === 'clear' && stage.relic}
					<p class="relic">✦ {RELICS[stage.relic].name}</p>
					<p>{RELICS[stage.relic].line}</p>
				{:else}
					<p>{notes[save.stage]}</p>
					{#if panel === 'pause'}
						<div class="chart" aria-label="Stage map. The gold room is your location.">
							{#each stage.grid as row}<div>
									{#each [...row] as room}<i class:room={room !== '.'} class:here={room === mapPos}></i>{/each}
								</div>{/each}
						</div>
						<p class="muted">Beacon {save.beacon + 1} · {shards} shards · {save.upgrades.length} hidden upgrades</p>
					{/if}
					<details>
						<summary>Controls &amp; equipment</summary>
						<p>
							{visibleTouch
								? 'Hold the arrows to move or aim. Combine movement with the four right-hand buttons.'
								: 'Move with arrows or WASD. Space jumps, J swings the sword, K fires and Shift dashes. Esc pauses. Hold J to keep swinging.'}
						</p>
						<p>
							Four star shards restore one heart. Gold beacons save your position. A warden’s raised shield guards its
							front. Cross behind it or strike as the shield drops. Strike cracked walls and follow trails above the
							main route.
						</p>
						{#each STAGES.slice(0, save.stage) as cleared}{#if cleared.relic}<p>
									<strong>{RELICS[cleared.relic].name}</strong> · {RELICS[cleared.relic].line}
								</p>{/if}{/each}
						{#if save.upgrades.length}<p>{save.upgrades.map((id) => UPGRADES[id].name).join(' · ')}</p>{/if}
						<p>Armor {equipment(save).hearts} · Cells {equipment(save).cells} · Blade {equipment(save).blade}</p>
					</details>
				{/if}
				{#if !persistent}<p class="muted">Storage is unavailable. Your checkpoint lasts for this page visit.</p>{/if}
				<div class="card-actions">
					{#if panel === 'victory'}
						<button type="button" class="primary" data-first onclick={onback}>Back to arcade</button><button
							type="button"
							onclick={go}>New campaign</button
						>
					{:else}
						<button type="button" class="primary" data-first onclick={go}
							>{panel === 'fallen'
								? 'Retry checkpoint'
								: panel === 'clear'
									? 'Enter ' + STAGES[save.stage + 1].name
									: panel === 'pause'
										? 'Resume'
										: save.beacon >= 0 || save.stage > 0 || save.upgrades.length || save.ward
											? 'Continue campaign'
											: 'Enter the ramparts'} ▸</button
						>
						<button type="button" onclick={onback}>Back to arcade</button>
					{/if}
					<button type="button" aria-pressed={sound} onclick={toggle}>Sound {sound ? 'on' : 'off'}</button>
				</div>
			</section>
		</div>
	{/if}
	<span class="sr" aria-live="polite">{announcement}</span>
</section>

<style>
	.game {
		height: 100dvh;
		width: 100%;
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		outline: 0;
		background: #111421;
		color: #f5efda;
		font-family: ui-monospace, monospace;
		overflow: hidden;
	}
	button,
	summary {
		cursor: pointer;
		font: inherit;
		color: inherit;
	}
	button:focus-visible,
	summary:focus-visible {
		outline: 2px solid #ffda8c;
		outline-offset: 2px;
	}
	.toolbar {
		position: relative;
		z-index: 3;
		background: #10131c;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.4rem;
		padding: max(0.35rem, env(safe-area-inset-top)) max(0.65rem, env(safe-area-inset-right)) 0.35rem
			max(0.65rem, env(safe-area-inset-left));
		border-bottom: 1px solid #585660;
	}
	.toolbar[aria-hidden='true'] {
		visibility: hidden;
	}
	.wordmark {
		font-weight: 900;
		font-style: italic;
		letter-spacing: -0.055em;
		text-transform: uppercase;
		color: #f4d493;
	}
	.toolbar div,
	.card-actions {
		display: flex;
		gap: 0.4rem;
	}
	button {
		border: 1px solid #6e6970;
		background: #1e2430;
		border-radius: 2px;
	}
	.toolbar button {
		min-height: 34px;
		font-size: clamp(0.65rem, 1.2vw, 0.83rem);
		padding: 0.3rem 0.65rem;
	}
	.field {
		position: relative;
		overflow: hidden;
		min-height: 0;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
	}
	.hud {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 5px;
		padding: clamp(0.45rem, 1.4vw, 1.25rem);
		pointer-events: none;
	}
	.vitals,
	.location,
	.bossbar,
	.tip {
		background: #131322e6;
		border: 1px solid #afa78a85;
		box-shadow: 2px 2px #0d1018a8;
	}
	.vitals {
		padding: 8px;
	}
	.hearts,
	.cells {
		display: flex;
		gap: 3px;
	}
	.hearts i {
		width: 10px;
		height: 10px;
		background: #f3bd6b;
		clip-path: polygon(0 14%, 30% 14%, 50% 30%, 70% 14%, 100% 14%, 100% 54%, 50% 100%, 0 54%);
	}
	.cells {
		margin-top: 4px;
	}
	.cells i {
		width: 13px;
		height: 4px;
		background: #78e3da;
		transform: skewX(-14deg);
	}
	.vitals .empty {
		background: #575366;
	}
	.location,
	.bossbar {
		padding: 0.4rem 0.6rem;
		font-size: clamp(0.62rem, 1.3vw, 0.85rem);
	}
	.location span {
		color: #f3bc77;
	}
	.bossbar {
		position: absolute;
		top: 3.8rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
	}
	meter {
		width: clamp(60px, 14vw, 180px);
		accent-color: #c77388;
	}
	.tip {
		position: absolute;
		bottom: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		max-width: 90%;
		width: max-content;
		margin: 0;
		padding: 0.4rem 0.7rem;
		text-align: center;
		font-size: clamp(0.66rem, 1.3vw, 0.86rem);
		pointer-events: none;
	}
	.legend {
		display: flex;
		justify-content: center;
		gap: 2.5vw;
		flex-wrap: wrap;
		padding: 0.45rem;
		font-size: 0.7rem;
		color: #c5bfd0;
		background: #141620;
	}
	.veil {
		position: absolute;
		z-index: 2;
		inset: 0;
		display: grid;
		place-items: safe center;
		justify-content: center;
		overflow: auto;
		padding: 4rem 0.85rem 1rem;
		background: #111326b8;
		box-sizing: border-box;
	}
	.veil.illustrated {
		background:
			linear-gradient(90deg, #0c0b18e8, #100f21ad 47%, #10112026),
			url('/arcade/knight.webp') 65% center/cover;
		justify-content: start;
		padding-inline: max(5vw, 1rem);
	}
	.card {
		width: min(calc(95vw - 1rem), 31rem);
		box-sizing: border-box;
		background: #131522f5;
		border: 1px solid #968879;
		border-top: 3px solid #e5b76b;
		padding: clamp(1rem, 3.5vw, 2.5rem);
		box-shadow: 5px 5px #070a1699;
	}
	.card h2 {
		margin: 0.4rem 0 0.8rem;
		font:
			900 italic clamp(1.65rem, 3.6vw, 3rem)/1.02 ui-monospace,
			monospace;
		letter-spacing: -0.065em;
	}
	.card p,
	.card details {
		font-size: clamp(0.74rem, 1.4vw, 0.93rem);
		line-height: 1.6;
		margin: 0.75em 0;
	}
	.card .chapter {
		font-size: 0.69rem;
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: 0.14em;
		color: #edbc78;
	}
	.card .muted {
		color: #bcb8c4;
	}
	.card .relic {
		color: #f3cf85;
		font-weight: bold;
	}
	.card summary {
		color: #a3dfd4;
		padding: 0.4rem 0;
	}
	.card-actions {
		margin-top: 1rem;
		flex-wrap: wrap;
	}
	.card-actions button {
		padding: 0.7rem 0.85rem;
		min-height: 44px;
		font-size: 0.78rem;
	}
	.card-actions .primary {
		background: #ead4a4;
		color: #1b1b25;
		font-weight: bold;
	}
	.chart {
		display: inline-grid;
		gap: 2px;
		padding: 0.5rem;
		background: #242735;
	}
	.chart div {
		display: flex;
		gap: 2px;
	}
	.chart i {
		width: 12px;
		height: 8px;
	}
	.chart .room {
		background: #576775;
	}
	.chart .here {
		background: #ffd998;
	}
	.controls {
		user-select: none;
		-webkit-user-select: none;
		touch-action: none;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.7rem max(0.65rem, env(safe-area-inset-right)) max(0.7rem, env(safe-area-inset-bottom))
			max(0.65rem, env(safe-area-inset-left));
		background: linear-gradient(#252834, #151722);
		border-top: 1px solid #535260;
	}
	.controls button {
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		position: relative;
		display: grid;
		align-content: center;
		justify-items: center;
		min-width: 44px;
		min-height: 44px;
		font-size: 1rem;
		line-height: 1;
		box-shadow: inset 0 -3px #0a0c1670;
	}
	.controls button.pressed {
		background: #656071;
		border-color: #fff0c3;
	}
	.direction {
		display: grid;
		grid-template-columns: repeat(3, clamp(44px, 11vw, 68px));
		gap: 3px;
	}
	.direction button:first-child {
		grid-column: 2;
	}
	.direction button:nth-child(2) {
		grid-column: 1;
	}
	.action {
		display: grid;
		grid-template-columns: repeat(2, clamp(44px, 13vw, 72px));
		gap: 5px;
	}
	.action button {
		border-radius: 16px;
		border-color: #998363;
	}
	.action small {
		font-size: 0.56rem;
		margin-top: 1px;
	}
	.action button[data-control='jump'] {
		background: #25464c;
		color: #b8f6ec;
	}
	.action button[data-control='attack'] {
		background: #55313c;
		color: #ffceae;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		clip-path: inset(50%);
		overflow: hidden;
	}
	@media (max-width: 35rem) {
		.wordmark {
			font-size: 0.78rem;
		}
		.toolbar button {
			padding: 0.25rem 0.35rem;
			min-height: 40px;
		}
		.veil.illustrated {
			align-items: end;
			padding-bottom: max(1rem, env(safe-area-inset-bottom));
			background:
				linear-gradient(0deg, #0b0b18ef, transparent 70%),
				url('/arcade/knight.webp') 65% top/auto 75% no-repeat,
				#11131f;
		}
		.card {
			width: min(100%, 29rem);
		}
	}
	@media (orientation: landscape) and (max-height: 38rem) {
		.touch .controls {
			position: absolute;
			bottom: 0;
			inset-inline: 0;
			background: transparent;
			border: 0;
			pointer-events: none;
			padding-block: 4px;
		}
		.controls button {
			pointer-events: auto;
			opacity: 0.87;
		}
		.direction {
			grid-template-columns: repeat(3, 44px);
		}
		.action {
			grid-template-columns: repeat(2, 48px);
		}
		.toolbar button {
			min-height: 30px;
		}
		.card {
			padding: 0.7rem 1rem;
		}
		.card p,
		.card details {
			margin: 0.25rem 0;
		}
		.veil {
			padding-top: 3rem;
		}
		.card-actions {
			margin-top: 0.35rem;
		}
		.card-actions button {
			padding: 0.3rem 0.6rem;
		}
	}
</style>
