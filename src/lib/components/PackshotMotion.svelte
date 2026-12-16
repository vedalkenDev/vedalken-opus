<script lang="ts">
	import { onMount } from 'svelte';
	import type { PackshotBatch } from '#lib/projects.ts';

	let { batch }: { batch: PackshotBatch } = $props();

	type Beat = { step: number; ms: number };
	// Upload takes two beats: the packshots stack up, then go out to the shop.
	const beats: Beat[] = [
		{ step: 0, ms: 2000 },
		{ step: 1, ms: 2600 },
		{ step: 2, ms: 3000 },
		{ step: 3, ms: 1100 },
		{ step: 3, ms: 2800 },
		{ step: 4, ms: 3800 }
	];
	const [SORT, MATCH, PREP, STACK, UPLOAD, CHECK] = beats.keys();
	const total = beats.reduce((sum, beat) => sum + beat.ms, 0);
	const stepStart = (step: number) => beats.reduce((sum, beat) => sum + (beat.step < step ? beat.ms : 0), 0);
	const sweepMs = 1600;

	// The finished scene is the prerendered one, so it also serves reduced motion.
	let time = $state(total - 1);
	let playing = $state(false);
	let visible = $state(false);
	let width = $state(960);
	let root: HTMLElement;

	const narrow = $derived(width < 600);
	const beat = $derived.by(() => {
		let end = 0;
		return beats.findIndex(({ ms }) => time < (end += ms));
	});
	const step = $derived(beats[beat].step);
	const stepProgress = $derived((time - stepStart(step)) / (stepStart(step + 1) - stepStart(step)));
	const count = $derived.by(() => {
		const to = batch.steps[step].count;
		if (step === 0) return to;
		// Each count waits for its cards: [delay, duration] for match, prep, upload and check.
		const [lead, span] = [[300, 1000], [200, sweepMs], [1100, 1900], [200, 1900]][step - 1];
		return Math.round(to * Math.min(1, Math.max(0, (time - stepStart(step) - lead) / span)));
	});

	onMount(() => {
		if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
			time = 0;
			playing = true;
		}
		const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.3 });
		observer.observe(root);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!playing || !visible) return;
		let last = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			time = (time + Math.min(now - last, 100)) % total;
			last = now;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	function show(target: number) {
		playing = false;
		time = stepStart(target + 1) - 1;
	}

	// Positions are in cqw, so 100 is the width of the stage.
	type Area = { x: number; y: number; w: number; h: number };
	type Spot = { x: number; y: number; size: number };
	function grid(n: number, { x, y, w, h }: Area): Spot[] {
		let cols = 1;
		let cell = 0;
		for (let c = 1; c <= n; c++) {
			const fit = Math.min(w / c, h / Math.ceil(n / c));
			if (fit > cell) [cols, cell] = [c, fit];
		}
		const top = y + (h - cell * Math.ceil(n / cols)) / 2;
		const left = x + (w - cell * cols) / 2;
		return Array.from({ length: n }, (_, i) => ({
			x: left + ((i % cols) + 0.5) * cell,
			y: top + (Math.floor(i / cols) + 0.5) * cell,
			size: cell * 0.86
		}));
	}
	const noise = (i: number, salt: number) => {
		const value = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
		return value - Math.floor(value);
	};

	const photos = $derived(batch.steps[0].count);
	const matched = $derived(batch.steps[1].count);
	const areas = $derived(
		narrow
			? { all: { x: 5, y: 26, w: 90, h: 94 }, bench: { x: 4, y: 25, w: 92, h: 76 }, shop: { x: 4, y: 25, w: 92, h: 78 }, held: { x: 50, y: 107, w: 46, h: 14 } }
			: { all: { x: 4, y: 15, w: 92, h: 39 }, bench: { x: 3, y: 15, w: 78, h: 38 }, shop: { x: 3, y: 14, w: 78, h: 39.5 }, held: { x: 84, y: 19, w: 13, h: 34.5 } }
	);
	const bar = $derived(narrow ? 6 : 3);
	const bench = $derived(grid(matched, areas.bench));
	const shop = $derived(grid(matched, { x: areas.shop.x + 1.5, y: areas.shop.y + bar + 1, w: areas.shop.w - 3, h: areas.shop.h - bar - 2 }));
	const tray = $derived(grid(batch.held, areas.held));
	// Which loose photo becomes which packshot is shuffled, so they cross the stage.
	const loose = $derived(
		grid(photos, areas.all)
			.map((spot, i) => ({ ...spot, order: noise(i, 9) }))
			.sort((a, b) => a.order - b.order)
	);

	const backdrops = ['#53627d', '#7b7067', '#5f7772', '#766d8a', '#8a7a5f'];
	const inks = ['#2f6fed', '#e0533d', '#12988a', '#e39a1b', '#7a4fd6'];

	function place(i: number) {
		const kept = i < matched;
		const held = !kept && i < matched + batch.held;
		if (beat === SORT) {
			const { x, y, size } = loose[i];
			return { x: x + (noise(i, 1) - 0.5) * size * 0.7, y: y + (noise(i, 2) - 0.5) * size * 0.7, size: size * 1.15, turn: (noise(i, 3) - 0.5) * 50, wait: 0, opacity: 1 };
		}
		if (held) return { ...tray[i - matched], turn: 0, wait: 500, opacity: 1 };
		if (!kept) return { ...loose[i], y: loose[i].y + 5, size: loose[i].size * 0.6, turn: 0, wait: 0, opacity: 0 };
		if (beat === MATCH || beat === PREP) return { ...bench[i], turn: 0, wait: beat === MATCH ? (i / matched) * 900 : 0, opacity: 1 };
		if (beat === STACK) {
			return { x: areas.shop.x + areas.shop.w / 2, y: areas.shop.y + areas.shop.h - bench[0].size * 0.4, size: bench[0].size, turn: (noise(i, 4) - 0.5) * 16, wait: (i / matched) * 250, opacity: 1 };
		}
		return { ...shop[i], turn: 0, wait: beat === UPLOAD ? (i / matched) * 1900 : 0, opacity: 1 };
	}
	const unit = 10;
	const description = $derived(
		`Animation of one batch. ${batch.steps.map(({ label, tool, count, noun }) => `${label}: ${count} ${noun}, ${tool}.`).join(' ')} ${batch.held} held for me.`
	);
</script>

<div class="motion" bind:this={root}>
	<div class="stage" class:narrow bind:clientWidth={width} role="img" aria-label={description}>
		<svg class="defs" aria-hidden="true">
			<symbol id="pack-box" viewBox="0 0 40 40"><rect x="5" y="10" width="30" height="22" rx="1.5" fill="currentColor" /><path d="M5 10h30v5H5z" fill="#000" opacity=".2" /><rect x="9" y="18" width="13" height="10" rx="1" fill="#fff" /><path d="M29 18v8M25 22h8" stroke="#fff" stroke-width="2.6" /></symbol>
			<symbol id="pack-roll" viewBox="0 0 40 40"><path d="M8 12v17c0 3 5.4 5 12 5s12-2 12-5V12z" fill="#f3ead9" /><path d="M8 18v8c0 3 5.4 5 12 5s12-2 12-5v-8c0 3-5.4 5-12 5S8 21 8 18z" fill="currentColor" /><ellipse cx="20" cy="12" rx="12" ry="5" fill="#fff" stroke="#b9ad98" /><ellipse cx="20" cy="12" rx="4" ry="1.7" fill="#8d826f" /></symbol>
			<symbol id="pack-tape" viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="currentColor" /><circle cx="20" cy="20" r="10" fill="none" stroke="#fff" stroke-width="1.2" opacity=".6" /><circle cx="20" cy="20" r="6.5" fill="#f4f6fb" /><circle cx="20" cy="20" r="4.5" fill="#59657a" /></symbol>
			<symbol id="pack-tall" viewBox="0 0 40 40"><rect x="10" y="5" width="20" height="30" rx="1.5" fill="#fff" stroke="#aab4c6" /><path d="M10 5h20v9H10z" fill="currentColor" /><path d="M20 18v12M17.5 21h5" stroke="currentColor" stroke-width="2" /></symbol>
			<symbol id="pack-bottle" viewBox="0 0 40 40"><rect x="17" y="3" width="6" height="5" rx="1" fill="#2a3040" /><path d="M17 8h6v4c0 3 5 4 5 9v13a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V21c0-5 5-6 5-9z" fill="currentColor" /><path d="M12 22h16v9H12z" fill="#fff" /><path d="M15 26.5h10" stroke="currentColor" stroke-width="2" /></symbol>
			<symbol id="pack-can" viewBox="0 0 40 40"><path d="M10 9v22c0 2 4.5 3.5 10 3.5S30 33 30 31V9z" fill="currentColor" /><path d="M10 16v9c0 2 4.5 3.5 10 3.5S30 27 30 25v-9c0 2-4.5 3.5-10 3.5S10 18 10 16z" fill="#fff" /><ellipse cx="20" cy="9" rx="10" ry="3.5" fill="#d5dbe6" stroke="#8f9ab0" /></symbol>
			<symbol id="pack-bag" viewBox="0 0 40 40"><path d="M10 5h20l-1.5 5c3 8 3 17 1.5 25H10c-1.5-8-1.5-17 1.5-25z" fill="currentColor" /><ellipse cx="20" cy="22" rx="7" ry="6" fill="#fff" /><path d="M11.5 10h17" stroke="#000" stroke-width="1.5" opacity=".25" /></symbol>
		</svg>

		<div class="head">
			<strong>{count}</strong><span>{batch.steps[step].noun}</span>
			<small>{batch.steps[step].tool}</small>
		</div>

		<div class="shop" class:open={beat >= STACK} style="left:{areas.shop.x}cqw;top:{areas.shop.y}cqw;width:{areas.shop.w}cqw;height:{areas.shop.h}cqw;--bar:{bar}cqw">
			<i></i><i></i><i></i>
		</div>

		<div class="tray" class:open={beat !== SORT} style="left:{areas.held.x}cqw;top:{areas.held.y}cqw;width:{areas.held.w}cqw;height:{areas.held.h}cqw"><span>Held for me</span></div>

		{#each { length: photos } as _, i}
			{@const spot = place(i)}
			{@const kept = i < matched}
			<div
				class="card"
				class:cut={batch.cutout && kept && beat >= PREP}
				class:coded={!batch.cutout && kept && beat >= PREP}
				class:listed={kept && beat >= UPLOAD}
				class:checked={kept && beat === CHECK}
				style="--backdrop:{backdrops[i % 5]};color:{inks[(i * 3 + Math.floor(i / 5)) % 5]};z-index:{kept ? 3 : i < matched + batch.held ? 4 : 1};opacity:{spot.opacity};transform:translate({spot.x - unit / 2}cqw,{spot.y - unit / 2}cqw) rotate({spot.turn}deg) scale({spot.size / unit});--wait:{spot.wait}ms;--sweep:{kept && beat === PREP ? (bench[i].x / 100) * sweepMs : 0}ms;--tick:{kept ? 200 + (i / matched) * 1900 : 0}ms"
			>
				<svg viewBox="0 0 40 40" style="--mess:translate({(noise(i, 5) - 0.5) * 14}%,{(noise(i, 6) - 0.5) * 10}%) rotate({(noise(i, 7) - 0.5) * 34}deg) scale(.72)"><use href="#pack-{batch.packs[i % batch.packs.length]}" /></svg>
				{#if kept}<b></b>{/if}
			</div>
		{/each}

		{#if beat === PREP}<div class="sweep" style="top:{areas.bench.y - 1}cqw;height:{areas.bench.h + 2}cqw;--sweep-ms:{sweepMs}ms"></div>{/if}
	</div>

	<div class="controls">
		<button class="toggle" type="button" onclick={() => (playing = !playing)} aria-label={playing ? 'Pause animation' : 'Play animation'}>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d={playing ? 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z' : 'M4 2l10 6-10 6z'} fill="currentColor" /></svg>
		</button>
		<ol>
			{#each batch.steps as { label }, i}
				<li>
					<button type="button" onclick={() => show(i)} aria-current={i === step ? 'step' : undefined}>
						<span class="track"><span style="transform:scaleX({i < step ? 1 : i === step ? stepProgress : 0})"></span></span>{label}
					</button>
				</li>
			{/each}
		</ol>
	</div>
</div>

<style>
	.motion { --out: cubic-bezier(.22, 1, .36, 1); }
	.stage { container-type: inline-size; position: relative; aspect-ratio: 16 / 9; overflow: hidden; border: 1px solid var(--line); background: color-mix(in srgb, var(--sage) 7%, transparent); }
	.stage.narrow { aspect-ratio: 4 / 5; }
	.defs { position: absolute; width: 0; height: 0; }

	.head { position: absolute; left: 3cqw; right: 3cqw; top: 2.5cqw; display: flex; align-items: baseline; gap: 1.2cqw; }
	.head strong { font: 600 8cqw/1 var(--display); letter-spacing: -.05em; font-variant-numeric: tabular-nums; }
	.head span { font: 600 3cqw/1 var(--display); letter-spacing: -.03em; }
	.head small { margin-left: auto; color: var(--sage); font: 1.6cqw/1 var(--mono); }
	.narrow .head { left: 5cqw; right: 5cqw; top: 5cqw; gap: 2cqw; }
	.narrow .head strong { font-size: 15cqw; }
	.narrow .head span { font-size: 6cqw; }
	.narrow .head small { font-size: 3.6cqw; }

	.shop { position: absolute; z-index: 2; display: flex; gap: .8cqw; padding: calc(var(--bar) * .33) 1.5cqw; box-sizing: border-box; border-radius: 1cqw; background: linear-gradient(#cbd5e8 var(--bar), #f1f4fa 0); opacity: 0; transform: translateY(12cqw); transition: transform .7s var(--out), opacity .3s; }
	.shop.open { opacity: 1; transform: none; }
	.shop i { width: calc(var(--bar) * .34); height: calc(var(--bar) * .34); border-radius: 50%; background: #8496b8; }

	.tray { position: absolute; border: 1px dashed color-mix(in srgb, var(--sage) 70%, transparent); border-radius: 1cqw; opacity: 0; transition: opacity .4s .3s; }
	.tray.open { opacity: 1; }
	.tray span { position: absolute; left: 0; bottom: calc(100% + .9cqw); color: var(--sage); font: 1.5cqw/1 var(--mono); white-space: nowrap; }
	.narrow .tray span { right: calc(100% + 3cqw); left: auto; bottom: auto; top: calc(50% - 1.8cqw); font-size: 3.6cqw; }

	.card { position: absolute; left: 0; top: 0; width: 10cqw; height: 10cqw; transition: transform .8s var(--out) var(--wait), opacity .4s; }
	.card::before { content: ''; position: absolute; inset: 0; border-radius: .7cqw; background: linear-gradient(var(--backdrop) 62%, color-mix(in srgb, var(--backdrop) 70%, #000) 0); transition: opacity .35s var(--sweep); }
	.card::after { content: ''; position: absolute; inset: 0; border: .18cqw dashed var(--sage); border-radius: .7cqw; opacity: 0; transition: opacity .35s var(--sweep); }
	.card svg { position: absolute; inset: 4%; width: 92%; height: 92%; transform: var(--mess); transition: transform .6s var(--out) var(--sweep); }
	.cut::before { opacity: 0; }
	.cut::after { opacity: .75; }
	.cut svg { transform: none; }
	.listed::after { opacity: 0; }
	.coded::after { inset: auto 8% 7% 8%; height: 17%; border: 0; border-radius: .2cqw; background: repeating-linear-gradient(90deg, #111 0 .22cqw, #fff 0 .42cqw, #111 0 .8cqw, #fff 0 1.1cqw); box-shadow: 0 0 0 .25cqw #fff; opacity: 1; }
	.card b { position: absolute; right: -5%; top: -5%; width: 36%; height: 36%; border-radius: 50%; background: #0b8f5a; transform: scale(0); }
	.card b::after { content: ''; position: absolute; left: 36%; top: 18%; width: 20%; height: 44%; border: solid #fff; border-width: 0 .5cqw .5cqw 0; transform: rotate(45deg); }
	.checked b { transform: none; transition: transform .35s cubic-bezier(.34, 1.56, .64, 1) var(--tick); }

	.sweep { position: absolute; z-index: 5; left: 0; width: .3cqw; background: var(--cream); box-shadow: 0 0 2cqw .6cqw var(--sage); animation: sweep var(--sweep-ms) linear both; }
	@keyframes sweep { from { transform: translateX(0); } 95% { opacity: 1; } to { transform: translateX(100cqw); opacity: 0; } }

	.controls { display: flex; align-items: stretch; gap: 1rem; margin-top: .75rem; }
	button { color: inherit; background: none; border: 0; cursor: pointer; }
	.toggle { flex: none; width: 2.75rem; min-height: 2.75rem; padding: 0; border: 1px solid var(--line); }
	.toggle svg { display: block; width: 1rem; margin: auto; }
	ol { flex: 1; display: grid; grid-template-columns: repeat(5, 1fr); gap: .5rem; margin: 0; padding: 0; list-style: none; }
	li { margin: 0; padding: 0; }
	li button { width: 100%; min-height: 2.75rem; padding: .35rem 0; text-align: left; font: .85rem var(--mono); color: var(--sage); }
	li button[aria-current], li button:hover { color: var(--cream); }
	button:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }
	.track { display: block; height: 3px; margin-bottom: .6rem; overflow: hidden; background: color-mix(in srgb, var(--sage) 28%, transparent); }
	.track span { display: block; height: 100%; background: var(--sage); transform-origin: left; }
	@media (max-width: 480px) { .controls { gap: .6rem; } ol { gap: .3rem; } li button { font-size: .75rem; letter-spacing: -.04em; } }
	@media (prefers-reduced-motion: reduce) {
		.card, .card::before, .card::after, .card svg, .checked b, .shop, .tray { transition: none; }
		.sweep { display: none; }
	}
</style>
