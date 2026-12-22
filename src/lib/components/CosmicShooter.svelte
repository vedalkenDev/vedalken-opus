<script lang="ts">
	import ArcadeRange from './ArcadeRange.svelte';
	import { RANKS, TREES, outfitted, train, tune, linked, spent, apex, circuits, triggers, overdrives } from '#lib/arcade/mastery.ts';
	import { WEAPONS, evolved } from '#lib/arcade/weapons.ts';
	import { onMount, tick } from 'svelte';
	import { createAudio, soundSettings, type Sound } from '#lib/arcade/audio.ts';
	import { REMNANTS } from '#lib/arcade/boss-art.ts';
	import { BOSSES } from '#lib/arcade/bosses.ts';
	import { CAMPAIGNS, WAVE_COUNT, campaign } from '#lib/arcade/campaigns.ts';
	import { multiplier } from '#lib/arcade/foes.ts';
	import { GOAL_NAMES, mastery, order, unarmed } from '#lib/arcade/goals.ts';
	import { CHECKPOINTS, dailyLegs, OVERDRIVE, TWISTS, type Checkpoint, type Mission } from '#lib/arcade/missions.ts';
	import { MODULES, SHOP, type ModuleId } from '#lib/arcade/modules.ts';
	import { IDLE, type Input } from '#lib/arcade/pilot.ts';
	import { deposit, earned, loadProgress, pool, purchaseShip, requirement, recordClear, refund, saveProgress, selectShip, unlock } from '#lib/arcade/progress.ts';
	import { attract, createView, paintIcon } from '#lib/arcade/render.ts';
	import { ANONYMOUS, insert, loadBoard, qualifies, reachLabel, saveBoard, toInitials } from '#lib/arcade/scores.ts';
	import { SHIPS, SHIP_IDS, type ShipId } from '#lib/arcade/ships.ts';
	import { choose, createGame, medalCount, stepGame, takeCourse, waveOf } from '#lib/arcade/sim.ts';
	import { MODULE_ART, SHIP_ART } from '#lib/arcade/sprites.ts';
	import { H, W, STEP, type Event, type Game } from '#lib/arcade/world.ts';

	let { onback }: { onback: () => void } = $props();
	type Menu = 'deck' | 'chart' | 'hangar' | 'modules' | 'modes' | 'manual' | 'scores';
	let menu = $state<Menu>('deck');
	let sector = $state(0);
	let tape = $derived(CAMPAIGNS[sector]);
	let progress = $state.raw(loadProgress());
	let board = $state.raw(loadBoard());
	let ship = $derived(progress.fleet?.selected ?? 'basic');
	let inspect = $state<ShipId>('basic');
	let upgrade = $state(false);
	const selected = $derived(SHIPS[inspect]);
	const weapon = $derived(WEAPONS[inspect]);
	const fitted = $derived(outfitted(progress, inspect));
	const log = $derived(progress.logbook?.[inspect]);
	const owned = $derived(inspect === 'basic' || !!progress.fleet?.unlocked.includes(inspect));
	let socket = $state(0);
	let node = $state(0);
	const tier = $derived(Math.floor(socket / 2));
	const mod = $derived(TREES[inspect][tier][socket % 2]);
	const active = $derived(log?.choices[tier]);
	const nodes = $derived(log?.build?.[mod] ?? []);
	const available = $derived((log?.clears ?? 0) * 2 - spent(log?.build));
	const refundCount = $derived(active ? log?.build?.[active]?.length ?? 0 : 0);
	const unlocked = $derived(owned && (log?.clears ?? 0) >= RANKS[tier]);
	const canTune = $derived(owned && tune(progress, inspect, mod, node) !== progress);
	const gate = $derived(requirement(progress, inspect));
	let record = $derived(progress.records?.[tape.id]);
	let assist = $state(false);
	let sound = $state(soundSettings());
	const audio = createAudio();
	let root: HTMLElement;
	let screen = $state<HTMLCanvasElement>();
	let poster = $state<HTMLCanvasElement>();
	let view: ReturnType<typeof createView> | undefined;
	let reduced = false;
	let paused = $state(false);
	let initials = $state('');
	let submitted = $state(false);
	let day = $state(new Date().toISOString().slice(0, 10));
	const pad = (v: number) => String(v).padStart(2, '0');
	const seed = () => Math.floor(Math.random() * 0x100000000);

	// Only publish snapshots to Svelte. The simulation and painter share the same mutable game.
	let game: Game | null = null;
	function read(g: Game) {
		const leg = g.legs[g.leg];
		const { goal } = g;
		const objective = g.wave.goal.k;
		const count = objective === 'clear' ? g.tally.kills + ' destroyed'
			: objective === 'escort' ? Math.ceil(goal.allies[0].hull / goal.allies[0].max * 100) + '% hull'
			: objective === 'boss' ? 'Phase ' + (g.boss?.phase ?? 1)
			: objective === 'survive' ? '' : goal.done + '/' + goal.of;
		return {
			stage: g.stage, legs: g.legs, leg, vault: g.inVault, focus: Math.floor((g.ship.focus ?? 0) * 100), evolved: evolved(g), wave: g.wave, mission: g.mission, at: g.leg + 1, length: g.legs.length,
			lives: g.lives, shield: g.ship.shield, score: g.score, charge: Math.floor(g.ship.charge * 100),
			chain: multiplier(g), count, left: Number.isFinite(goal.left) ? Math.ceil(goal.left) + 's' : '',
			medals: g.medals[g.leg], fitted: g.fitted, dust: earned(g), unarmed: unarmed(g)
		};
	}
	let hud = $state.raw<ReturnType<typeof read> | null>(null);
	let inFlight = $derived(hud && !paused && hud.stage.kind !== 'ended' && hud.stage.kind !== 'offer' && hud.stage.kind !== 'route');
	const held = new Set<string>();
	let input: Input = { ...IDLE };
	let pointer: number | null = null;
	let elapsed = 0;
	let altPointer: number | null = null;
	let altTap = false;
	function focusShot(e: PointerEvent) {
		if (!inFlight || altPointer !== null) return;
		altTap = true;
		altPointer = e.pointerId;
		(e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
		screen?.focus({ preventScroll: true });
	}
	function releaseShot(e: PointerEvent) {
		if (e.pointerId === altPointer) altPointer = null;
	}


	function resetControls() {
		held.clear();
		altTap = false;
		altPointer = null;
		if (game) game.ship.focus = 0;
		input = { ...IDLE };
		pointer = null;
		elapsed = 0;
	}

	async function focusFirst() {
		await tick();
		root?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
	}
	function open(next: Menu) {
		resetControls();
		audio.play('select');
		if (next === 'hangar' && menu !== 'modules') { inspect = ship; socket = 0; node = 0; upgrade = false; }
		menu = next;
		root.scrollTo(0, 0);
		root.querySelector('.keys')?.scrollTo(0, 0);
		if (next === 'modes') day = new Date().toISOString().slice(0, 10);
		game = hud = null;
		view = undefined;
		paused = false;
		void focusFirst();
	}
	function cycle(by: number) {
		sector = (sector + by + CAMPAIGNS.length) % CAMPAIGNS.length;
		audio.play('move');
	}
	function toggleSound() {
		sound = audio.set({ muted: !sound.muted });
		audio.play('select');
	}
	function start(mission: Mission) {
		resetControls();
		paused = submitted = false;
		initials = '';
		game = createGame({ mission, ship, pool: pool(progress), starter: outfitted(progress, ship), build: progress.logbook?.[ship]?.build, assist, seed: seed() });
		hud = read(game);
		view = undefined;
		audio.play('select');
		void focusFirst();
	}
	function launch(from: Checkpoint = 0, overdrive = false) {
		start({ kind: 'campaign', campaign: tape.id, from, overdrive });
	}
	function pause() {
		if (!inFlight) return;
		resetControls();
		paused = true;
		void focusFirst();
	}
	function resume() {
		paused = false;
		resetControls();
		void focusFirst();
	}
	function fit(id: ModuleId | number) {
		if (!game) return;
		if (typeof id === 'number') takeCourse(game, id);
		else choose(game, id);
		hud = read(game);
		audio.play('select');
		resetControls();
		void focusFirst();
	}
	function saveScore() {
		if (!hud || hud.stage.kind !== 'ended' || submitted) return;
		const { mission, leg } = hud;
		const reached = mission.kind === 'campaign' ? mission.from + hud.at : mission.kind === 'single' ? (leg.wave === 'boss' ? 10 : leg.wave + 1) : hud.at;
		const entry = insert(board.entries, {
			initials: toInitials(initials) ?? ANONYMOUS, run: 90, score: hud.score, sector: leg.campaign, assist,
			mode: mission.kind === 'campaign' && mission.overdrive ? 'overdrive' : mission.kind,
			reached, victory: hud.stage.outcome === 'victory', at: Date.now()
		});
		board = saveBoard(entry.entries);
		submitted = true;
	}

	const cues: Partial<Record<Event['kind'], Sound>> = {
		shot: 'shot', hit: 'hit', kill: 'kill', blocked: 'blocked', shielded: 'blocked', down: 'down',
		phase: 'bossPhase', bossDown: 'bossDown', charged: 'banner', won: 'cleared', goal: 'select',
		focus: 'focus', focused: 'focused', alt: 'alt', chargedShot: 'chargedShot', graze: 'graze',
		special: 'special', pickup: 'select', brief: 'banner', failed: 'down'
	};
	function advance(g: Game, dt: number) {
		if (!screen || !inFlight) return;
		view ??= createView(screen, reduced);
		elapsed += dt;
		const before = g.stage;
		while (elapsed >= STEP && g.stage.kind !== 'offer' && g.stage.kind !== 'route' && g.stage.kind !== 'ended') {
			input.x = Number(held.has('ArrowRight') || held.has('KeyD')) - Number(held.has('ArrowLeft') || held.has('KeyA'));
			input.y = Number(held.has('ArrowDown') || held.has('KeyS')) - Number(held.has('ArrowUp') || held.has('KeyW'));
			input.fire = held.has('Space') || held.has('KeyZ') || pointer !== null;
			input.alt = altTap || held.has('KeyC') || altPointer !== null;
			altTap = false;
			stepGame(g, input);
			input.special = false;
			elapsed -= STEP;
			for (const e of g.events) {
				view.event(e, g.t);
				const cue = cues[e.kind];
				if (cue) audio.play(cue, g.ship.id);
				if (e.kind === 'won') progress = saveProgress(recordClear(progress, g));
				if (e.kind === 'ended') {
					progress = saveProgress(deposit(progress, earned(g)));
					audio.play(e.outcome);
				}
			}
			g.events.length = 0;
		}
		view.draw(g);
		if (before !== g.stage || Math.floor(g.t * 12) !== Math.floor((g.t - dt) * 12)) hud = read(g);
		if (g.stage.kind === 'offer' || g.stage.kind === 'route' || g.stage.kind === 'ended') {
			resetControls();
			void focusFirst();
		}
	}

	function keys(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			if (e.repeat) return;
			if (paused) resume();
			else if (inFlight) pause();
			else if (hud?.stage.kind === 'offer' || hud?.stage.kind === 'route') return;
			else if (hud || menu !== 'deck') open('deck');
			else onback();
			return;
		}
		if (e.target instanceof HTMLInputElement) return;
		if (e.code === 'KeyP' && (paused || inFlight)) {
			if (!e.repeat) paused ? resume() : pause();
			return;
		}
		if (inFlight) {
			if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
			if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyZ','KeyC','Space','KeyX','ShiftLeft','ShiftRight'].includes(e.code)) return;
			e.preventDefault();
			held.add(e.code);
			if (!e.repeat && e.code === 'KeyC') altTap = true;
			if (!e.repeat && (e.code === 'KeyX' || e.key === 'Shift')) input.special = true;
		} else if (!hud && (menu === 'deck' || menu === 'chart') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
			e.preventDefault();
			cycle(e.key === 'ArrowLeft' ? -1 : 1);
		} else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			const items = [...root.querySelectorAll<HTMLButtonElement>('button:enabled')];
			const active = items.indexOf(document.activeElement as HTMLButtonElement);
			e.preventDefault();
			items[(active + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length]?.focus();
		}
	}

	function drag(e: PointerEvent) {
		if (!screen || e.pointerId !== pointer || !inFlight) return;
		const r = screen.getBoundingClientRect();
		input.to = { x: W * (e.clientX - r.left) / r.width, y: H * (e.clientY - r.top) / r.height - (e.pointerType === 'touch' ? 24 : 0) };
	}
	function press(e: PointerEvent) {
		if (!screen || !inFlight || pointer !== null) return;
		pointer = e.pointerId;
		screen.setPointerCapture(pointer);
		screen.focus({ preventScroll: true });
		drag(e);
	}
	function release(e: PointerEvent) {
		if (pointer !== e.pointerId) return;
		pointer = input.to = null;
	}
	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		sound = audio.set(sound);
		void focusFirst();
		let last = performance.now();
		let frame = 0;
		let previousPoster: HTMLCanvasElement | undefined;
		let previousScene = '';
		function run(now: number) {
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			if (game) advance(game, dt);
			else if (poster && (!reduced || previousPoster !== poster || previousScene !== tape.id + ship)) {
				attract(poster, tape.id, ship, reduced ? 0 : now / 1000);
				previousPoster = poster;
				previousScene = tape.id + ship;
			}
			audio.music(document.hidden || paused ? 'none' : game ? (game.boss ? 'boss' : 'waves') : 'title');
			frame = requestAnimationFrame(run);
		}
		frame = requestAnimationFrame(run);
		return () => {
			cancelAnimationFrame(frame);
			audio.dispose();
		};
	});
</script>

<svelte:window onkeydown={keys} onkeyup={(e) => held.delete(e.code)} onblur={pause} />
<svelte:document onvisibilitychange={() => { if (document.hidden) pause(); }} />

{#snippet soundButton()}
	<button class="quiet" type="button" aria-pressed={!sound.muted} onclick={toggleSound}>Sound {sound.muted ? 'off' : 'on'}</button>
{/snippet}

{#snippet sectorDial()}
	<div class="dial">
		<button aria-label="Previous sector" onclick={() => cycle(-1)}>‹</button>
		<div aria-live="polite">
			<small>Sector {pad(sector + 1)} / {CAMPAIGNS.length}</small>
			<h3>{tape.name}</h3>
		</div>
		<button aria-label="Next sector" onclick={() => cycle(1)}>›</button>
	</div>
{/snippet}

{#snippet deckButton()}
	<button class="quiet" onclick={() => open('deck')}>← Flight deck</button>
{/snippet}

<section class="console" bind:this={root} aria-label="Cosmic Arcade">
	{#if !hud}
		<div class="cabinet">
			<header>
				{#if menu === 'deck'}
					<button class="quiet" onclick={onback} aria-label="Back to arcade">← Back to arcade</button>
				{:else}
					{@render deckButton()}
				{/if}
				<span class="serial">Cosmic Arcade</span>
				{@render soundButton()}
			</header>
			<div class="main" class:hangar={menu === 'hangar'}>
				{#if menu === 'hangar'}
					<div class="hangar-view">
						<ArcadeRange build={log?.build} id={inspect} {fitted} {upgrade} />
					</div>
				{:else}
				<div class="art" class:sub={menu !== 'deck'}>
					<canvas bind:this={poster} width={W} height={H} aria-hidden="true"></canvas>
					<h2 class="sr">Cosmic Arcade</h2>
					{#if menu === 'chart'}
						<div class="guardian">
							{#key tape.id}<canvas use:paintIcon={REMNANTS[tape.boss]} aria-hidden="true"></canvas>{/key}
							<small>Guardian</small><h3>{BOSSES[tape.boss].name}</h3>
							<p>{BOSSES[tape.boss].lesson}</p>
						</div>
					{/if}
					<div class="caption"><span>{pad(sector + 1)} ── {tape.place}</span><span>✦</span></div>
				</div>
				{/if}
				<div class="keys" class:sub={menu !== 'deck'}>
					{#if menu === 'deck'}
						<div class="kicker"><span>Mission select</span><span>✦ {progress.dust}</span></div>
						{@render sectorDial()}
						<div class="route" aria-label="Campaign progress">
							{#each [...tape.waves, tape.lair] as wave, i}
								<i class:done={record?.medals[i]} title={wave.name}></i>
							{/each}
						</div>
						<p class="rule">{tape.rule}</p>
						<button class="primary" aria-label="Start" data-first onclick={() => launch()}>Start <span aria-hidden="true">▶</span></button>
						{#if record?.from}
							<button onclick={() => launch(record?.from)}>Continue · {record.from === 9 ? 'Guardian' : 'Wave ' + (record.from + 1)}</button>
						{/if}
						<button class="row" onclick={() => open('chart')}><canvas use:paintIcon={MODULE_ART.seeker} aria-hidden="true"></canvas>Wave chart <small>{WAVE_COUNT} waves</small></button>
						<button class="row" onclick={() => open('hangar')}>{#key ship}<canvas use:paintIcon={SHIP_ART[ship]} aria-hidden="true"></canvas>{/key}Hangar <small>{SHIPS[ship].name}</small></button>
						<button class="row" onclick={() => open('modes')}><canvas use:paintIcon={MODULE_ART.ricochet} aria-hidden="true"></canvas>Challenges <small>Daily / Deep</small></button>
						<div class="pair"><button onclick={() => open('manual')}>How to play</button><button onclick={() => open('scores')}>High scores</button></div>
						<button class="quiet assist" aria-pressed={assist} onclick={() => assist = !assist}>Assist {assist ? 'on' : 'off'} · Extra ships, slower fire</button>
					{:else if menu === 'chart'}
						{@render sectorDial()}
						<p>Fly any wave solo. In a campaign, clear three waves to save a checkpoint.</p>
						<div class="list">
							{#each [...tape.waves, tape.lair] as wave, i}
								{@const bits = record?.medals[i] ?? 0}
								<button class="row" data-first={i === 0 ? '' : undefined} onclick={() => start({ kind: 'single', campaign: tape.id, wave: i === 9 ? 'boss' : i })}>
									<span><small>{i === 9 ? '◆' : pad(i + 1)}</small> {wave.name}</span>
									<span aria-label={medalCount(bits) + ' of 3 medals'} class="stars">{[1,2,4].map(bit => bits & bit ? '✦' : '·').join('')}</span>
								</button>
							{/each}
						</div>
						{#each CHECKPOINTS.filter(n => n && n <= (record?.from ?? 0)) as n}
							<button onclick={() => launch(n)}>Continue campaign · {n === 9 ? 'Guardian' : 'Wave ' + (n + 1)}</button>
						{/each}
					{:else if menu === 'hangar'}
						<div class="kicker"><h3>Hangar</h3><span>✦ {progress.dust}</span></div>
						<div class="fleet" role="group" aria-label="Inspect ship">
							{#each SHIP_IDS as id}
								<button data-first={inspect === id ? '' : undefined} aria-label={SHIPS[id].name} title={SHIPS[id].name}
									aria-pressed={inspect === id} class:equipped={ship === id} onclick={() => { inspect = id; socket = 0; node = 0; upgrade = false; }}>
									<canvas aria-hidden="true" use:paintIcon={SHIP_ART[id]}></canvas>
								</button>
							{/each}
						</div>
						<div class="hull">
							<h3>{selected.name}</h3>
							<p>{selected.note}</p>
							<p><b>{weapon.alt}</b>　{weapon.line}</p>
							<p><b>{selected.special}</b>　{selected.does}</p>
						</div>
						<button class="row evolve" aria-pressed={upgrade} onclick={() => upgrade = !upgrade}>
							<span>{weapon.evolution}<em>{weapon.pair.map(m => MODULES[m].name).join(' + ')}. {weapon.bonus}</em></span>
							<small>{upgrade ? 'Base' : 'Preview'}</small>
						</button>
						<div class="pair">
							<button class="primary" disabled={ship === inspect || !!gate || (!owned && progress.dust < selected.cost)}
								onclick={() => progress = saveProgress(selectShip(purchaseShip(progress, inspect), inspect))}>
								{ship === inspect ? 'Equipped' : gate ? 'Locked' : owned ? 'Equip' : selected.cost ? 'Buy ✦ ' + selected.cost : 'Claim'}
							</button>
							<button onclick={() => open('modules')}>Module shop</button>
						</div>
						{#if gate}<p class="gate">{gate}</p>{/if}
						<div class="mastery">
							<div class="kicker"><b>Hull mastery</b><span>{log?.clears ?? 0} clears</span></div>
							<div class="tree">
								{#each TREES[inspect] as pair, i}
									<small>{RANKS[i]}</small>
									{#each pair as item, j}
										<button aria-pressed={log?.choices[i] === item} class:preview={socket === i*2+j}
											title={MODULES[item].note} onclick={() => { socket = i*2+j; node = 0; }}>
											<canvas aria-hidden="true" use:paintIcon={MODULE_ART[item]}></canvas>
											{MODULES[item].name}{log?.choices[i] === item ? ' ✓' : ''}
										</button>
									{/each}
								{/each}
							</div>
							<p class="note">Pick one module per row at 2, 6 and 12 wave clears. Each clear earns two points for this hull.</p>
							<p><b>{MODULES[mod].name}</b> · {MODULES[mod].note}</p>
							<button disabled={!unlocked} onclick={() => progress = saveProgress(train(progress, inspect, tier, mod))}>
								{!owned ? 'Hull locked' : !unlocked ? 'Unlock at ' + RANKS[tier] + ' clears' :
									(active === mod ? 'Remove ' : 'Fit ') + MODULES[mod].name + (refundCount ? ' · Refund ' + refundCount + (refundCount === 1 ? ' pt' : ' pts') : '')}
							</button>
						</div>
						<section class="circuits" aria-label="Module circuits">
							<div class="kicker"><b>{MODULES[mod].name} · {nodes.length}/19</b><span>{available} pts free</span></div>
							<p>{triggers[tier]} · {socket % 2 ? 'Wide spread' : 'Focused spread'}</p>
							{#each circuits as track, i}
								<div class="track">
									<b>{track[0]}</b>
									{#each track.slice(1) as effect, j}
										{@const n = i*6+j}
										<button aria-pressed={node === n} class:lit={nodes.includes(n)} class:ready={active === mod && linked(nodes, n)}
											aria-label="{track[0]} {j+1} · {effect}" title={effect} onclick={() => node = n}>
											{nodes.includes(n) ? '★' : j === 5 ? '✧' : '◆'}
										</button>
									{/each}
								</div>
							{/each}
							<button class="apex" class:lit={nodes.includes(apex)} aria-pressed={node === apex} onclick={() => node = apex}>
								✦ {overdrives[inspect][0]} · Finish two tracks
							</button>
							<p aria-live="polite">{node === apex ? overdrives[inspect][1] : circuits[Math.floor(node/6)][node%6+1]}</p>
							<button class:primary={canTune} disabled={!canTune} onclick={() => progress = saveProgress(tune(progress, inspect, mod, node))}>
								{active !== mod ? 'Fit ' + MODULES[mod].name + ' first' : nodes.includes(node) ? canTune ? 'Refund 1 point' : 'Refund later nodes first' :
									!linked(nodes, node) ? node === apex ? 'Complete two tracks' : 'Unlock previous node' : available ? 'Spend 1 point' : 'Clear waves for points'}
							</button>
						</section>
					{:else if menu === 'modules'}
						<div class="kicker"><h3>Modules</h3><span>✦ {progress.dust}</span></div>
						<p>Unlock modules to add them to future upgrade choices. Fitted gear lasts one run.</p>
						<div class="list">
							{#each SHOP as id}
								{@const mod = MODULES[id]}
								{@const owned = progress.unlocked.includes(id)}
								<button class="item" disabled={owned || progress.dust < mod.cost} onclick={() => progress = saveProgress(unlock(progress, id))}>
									<canvas aria-hidden="true" use:paintIcon={MODULE_ART[id]}></canvas>
									<span>{mod.name} · {owned ? 'Owned' : 'Buy ✦ ' + mod.cost}<em>{mod.note}</em></span>
								</button>
							{/each}
						</div>
						<button disabled={!progress.unlocked.length} onclick={() => progress = saveProgress(refund(progress))}>Refund all modules</button>
						<button data-first onclick={() => open('hangar')}>← Hangar</button>
					{:else if menu === 'modes'}
						<h3>Challenges</h3>
						<p>Eight waves and a guardian, matched to the UTC date. Today’s twist is {TWISTS[dailyLegs(day)[0].twists[0]].name}. Hull mastery stays in the Hangar.</p>
						<button data-first onclick={() => start({ kind: 'daily', day })}>Daily signal · {day}</button>
						<p>Choose your next flight of three waves. Take no hits before a fork to reveal a vault. A guardian awaits every tenth stage.</p>
						<button onclick={() => start({ kind: 'deep', seed: seed() })}>Deep run</button>
						<p>Clear {tape.name} in campaign mode to fly with {OVERDRIVE[tape.id].map(t => TWISTS[t].name).join(' and ')} for 1.5× points.</p>
						<button disabled={!record?.cleared} onclick={() => launch(0, true)}>Overdrive {record?.overdrive ? '★' : ''}</button>
					{:else if menu === 'manual'}
						<h3>Flight manual</h3>
						<p><b>Steer</b> with the arrows or WASD. Hold Space or Z to fire. Drag to fly and fire together.</p>
						<p><b>Secondary</b> · Tap C or the secondary button for a quick shot. Hold to charge, then release. Primary fire works while charging.</p>
						<p><b>Evolution</b> · Fit both modules listed in the Hangar to evolve your primary for the run.</p>
						<p><b>Dodge</b> red bolts and striped lanes. Near misses and kills charge your special. Press X or Shift, or tap the charge bar.</p>
						<p><b>{SHIPS[ship].special}</b> · {SHIPS[ship].does}</p>
						<p><b>Pause</b> with Escape or P. Fit a module after every second campaign wave.</p>
						<p>Earn medals for clearing a wave, taking no hits and mastering its objective. Finish a run to bank stardust for ships and modules.</p>
						<button data-first class="primary" onclick={() => launch()}>Start · {tape.name}</button>
					{:else}
						<h3>High scores</h3>
						<p>{board.persistent ? 'Best flights on this device' : 'Scores for this session'}</p>
						{#each board.entries as entry}
							<div class="row score">{entry.initials}<em>{reachLabel(entry)}</em>{entry.score}</div>
						{:else}
							<p>No scores yet. Finish a run to log your initials.</p>
						{/each}
						<button data-first onclick={() => open('deck')}>Return to flight deck</button>
					{/if}
				</div>
			</div>
			<footer>
				<span>{progress.persistent ? 'Local save' : 'Session only'}</span>
				<span class="hint">← → Sector · ↑ ↓ Select · Enter</span>
				<span>{WAVE_COUNT} waves / {CAMPAIGNS.length} guardians</span>
			</footer>
		</div>
	{:else}
		{@const h = hud}
		{@const s = h.stage}
		{@const sectorName = campaign(h.leg.campaign).name}
		{@const position = h.vault ? 'Vault' : h.leg.wave === 'boss' ? 'Guardian' : 'Wave ' + pad(h.leg.wave + 1)}
		{@const special = SHIPS[ship].special}
		<div class="flight" class:routing={s.kind === 'route'}>
			<div class="telemetry" inert={!inFlight}>
				<div class="mission"><small>{sectorName} / {position}</small><h3>{h.wave.name}</h3></div>
				<div class="row">
					<div><small>Score</small><strong>{String(h.score).padStart(6, '0')}</strong></div>
					<div><small>Ships</small><strong>{pad(h.lives)}</strong></div>
					<div><small>Shield</small><strong>{pad(h.shield)}</strong></div>
					<button aria-keyshortcuts="Escape P" onclick={pause}>Pause</button>
				</div>
				<p class="order" aria-live="polite">{order(h.wave.goal)}</p>
				<div class="row details"><small>{position} · {h.count} {h.left}</small><span>×{h.chain}</span></div>
				<div class="instructions">
					<p>{h.wave.brief}</p>
					{#each h.leg.twists as t}<p>{TWISTS[t].name} · {TWISTS[t].note}</p>{/each}
					<small>{assist ? 'Assist on · ' : ''}{h.mission.kind} {h.at}/{h.length}</small>
				</div>
			</div>
			<div class="field">
				<canvas class="game" bind:this={screen} width={W} height={H} tabindex="-1" data-first={inFlight ? '' : undefined}
					aria-label="Flight controls. Arrow keys or WASD to fly, Space to fire, C for secondary, X for special. Drag to fly and fire."
					onpointerdown={press} onpointermove={drag} onpointerup={release} onpointercancel={release} onlostpointercapture={release}></canvas>
				{#if !paused && (s.kind === 'brief' || s.kind === 'won' || s.kind === 'failed')}
					<div class="banner" role="status">
						{#if s.kind === 'brief'}
							<small>{position} / {GOAL_NAMES[h.wave.goal.k]}</small>
							<h3>{h.wave.name}</h3>
							<p>{h.wave.brief}</p>
							{#if h.at === 1 && !h.unarmed}
								<span class="hint">Space to fire · Hold C and release</span>
								<span class="touch">Drag to fly and fire · Hold secondary</span>
							{/if}
						{:else if s.kind === 'won'}
							<small>{h.vault ? 'Vault cleared · +35 stardust' : 'Clear'}</small>
							{#if h.vault}
								<h3>Luna Moth plans</h3><p>Claim the ship in the Hangar.</p>
							{:else}
								<h3 class="stars">{[1, 2, 4].map(bit => h.medals & bit ? '✦' : '·').join(' ')}</h3>
								<p>{h.medals & 2 ? 'Untouched' : 'Cleared'}{h.medals & 4 ? ' · Mastered' : ''}</p>
							{/if}
						{:else}
							<h3>{s.why}</h3><p>{h.lives > 0 ? 'Retrying · ' + h.lives + ' ships left' : 'Flight ended'}</p>
						{/if}
					</div>
				{/if}
			</div>
			<div class="controls" inert={!inFlight}>
				<div class="instructions">
					<small>{SHIPS[ship].name}</small>
					<h3>{special}</h3>
					<p>{SHIPS[ship].does}</p>
					<b>{h.evolved ? WEAPONS[ship].evolution : WEAPONS[ship].primary}</b>
					<p>Arrows / WASD · Fly<br/>Space / Z · Fire<br/>C · Charge and release<br/>X / Shift · Special<br/>Esc / P · Pause</p>
				</div>
				<div class="triggers">
					<button class="secondary" aria-label={'Secondary · ' + WEAPONS[ship].alt} disabled={h.unarmed}
						onpointerdown={focusShot} onpointerup={releaseShot} onpointercancel={releaseShot} onlostpointercapture={releaseShot}
						onclick={e => { if (!e.detail) altTap = true; }}>
						{h.focus === 100 ? 'Release' : h.focus ? h.focus + '%' : WEAPONS[ship].alt}
						<i style:width={h.focus + '%'}></i>
					</button>
				<button class="power" aria-label={'Use ' + special + ', ' + h.charge + '% charged'} disabled={h.charge < 100} onclick={() => { input.special = true; screen?.focus(); }}>
					<span>{special} {h.charge === 100 ? 'ready' : h.charge + '%'}</span>
					<i style:width={h.charge + '%'}></i>
				</button>
				</div>
				<span class="touch">{h.unarmed ? 'Guns offline' : 'Drag to fire · Hold left button to charge'}</span>
				<div class="instructions">{@render soundButton()}</div>
			</div>
		</div>

		{#if paused || s.kind === 'route' || s.kind === 'offer' || s.kind === 'ended'}
			<div class="shade">
				<div class="overlay">
					<div class="kicker"><span>{s.kind === 'route' ? 'Deep run · Wave ' + (s.at + 1) : sectorName + ' / ' + position}</span><span>{h.score}</span></div>
					{#if paused}
						<h3>Paused</h3>
						<p>{h.wave.name} · {order(h.wave.goal)}. {h.wave.goal.k === 'boss' ? BOSSES[campaign(h.leg.campaign).boss].lesson : h.wave.brief}</p>
						<p>Mastery · {mastery(h.wave.goal, h.wave.par)}</p>
						{#each h.leg.twists as t}<p>{TWISTS[t].name} · {TWISTS[t].note}</p>{/each}
						{#if h.fitted.length}<p>Fitted · {h.fitted.map(id => MODULES[id].name).join(', ')}</p>{/if}
						<button class="primary" data-first onclick={resume}>Resume</button>
						<div class="pair">{@render soundButton()}<button onclick={() => open('deck')}>Leave run</button></div>
					{:else if s.kind === 'route'}
						<h3>Plot a course</h3>
						<p>Choose which wave to fly first. The others follow before the next fork.</p>
						{#each s.options as option, i}
							{@const leg = h.legs[option.index]}
							{@const wave = waveOf(leg)}
							<button class="course" data-first={i === 0 ? '' : undefined} onclick={() => fit(i)}>
								<small>{campaign(leg.campaign).name} · {GOAL_NAMES[wave.goal.k]}</small>
								<strong>{wave.name}</strong>
								{#if option.kind === 'dock'}
									<em>Dock first. Gain a ship and 50% special charge.</em>
								{:else if option.kind === 'pact'}
									<em>Cursed {MODULES[option.mod].name} now. Earn 25 dust on clear. For three waves, {TWISTS[option.twist].note.toLowerCase()}</em>
								{:else if option.kind === 'vault'}
									<em>Secret vault first. Win {MODULES[option.mod].name}, 35 stardust and the Luna Moth plans.</em>
								{:else}
									<em>Salvage {MODULES[option.mod].name} after clearing this wave.</em>
								{/if}
							</button>
						{/each}
						<button class="quiet" onclick={() => open('deck')}>Leave run</button>
					{:else if s.kind === 'offer'}
						<h3>Fit a module</h3>
						<p>Choose one for this run.{s.left ? ' Then choose ' + s.left + ' more.' : ''}</p>
						{#each s.picks as id, i (id)}
							<button class="item" data-first={i === 0 ? '' : undefined} onclick={() => fit(id)}>
								<canvas use:paintIcon={MODULE_ART[id]} aria-hidden="true"></canvas>
								<span>{MODULES[id].name}<em>{MODULES[id].note}</em>
									{#if !h.evolved && WEAPONS[ship].pair.includes(id)}
										<b>{WEAPONS[ship].pair.every(m => m === id || h.fitted.includes(m)) ? 'Activates' : 'Builds toward'} {WEAPONS[ship].evolution}</b>
									{/if}
								</span>
							</button>
						{/each}
						<button class="quiet" onclick={() => open('deck')}>Leave run</button>
					{:else if s.kind === 'ended'}
						<h3>{s.outcome === 'victory' ? 'Mission complete' : 'Game over'}</h3>
						<p>{h.wave.name} · +{h.dust} stardust</p>
						{#if submitted}
							<p role="status">{board.persistent ? 'Score saved' : 'Saved for this session'}</p>
						{:else if qualifies(board.entries, h.score)}
							<form onsubmit={(e) => { e.preventDefault(); saveScore(); }}>
								<label>High score · Enter three initials or leave blank
									<input bind:value={initials} maxlength="3" placeholder="---" autocomplete="off" aria-label="Initials"/>
								</label>
								<button disabled={!!initials && !toInitials(initials)}>Save score</button>
							</form>
						{/if}
						<button data-first class="primary" onclick={() => start(h.mission)}>Play again</button>
						{#if s.outcome === 'victory' && h.mission.kind === 'campaign' && sector < CAMPAIGNS.length - 1}
							<button onclick={() => { cycle(1); launch(); }}>Next sector · {CAMPAIGNS[sector + 1].name}</button>
						{/if}
						{@render deckButton()}
					{/if}
				</div>
			</div>
		{/if}
	{/if}
</section>

<style>
	.console {
		--ice: #91d7ff;
		--line: #34526b;
		--dim: #9eb4c5;
		--iris: linear-gradient(100deg, #91c7ff, #8df1dc 36%, #ffd9ba 68%, #bb92ef);
		box-sizing: border-box;
		color: #ecf5ff;
		background: radial-gradient(ellipse at 27% 40%, #102944, #060914 68%);
		height: 100%;
		width: 100%;
		display: grid;
		place-items: center;
		overflow: auto;
		font: 14px/1.45 Inter, sans-serif;
		overscroll-behavior: contain;
	}
	.console *, .console *::before, .console *::after { box-sizing: border-box; }
	h2, h3, p, button, input { margin: 0; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
	h3 { line-height: 1.15; font-family: "Space Grotesk", sans-serif; font-size: clamp(21px, 2.3vw, 30px); letter-spacing: -.04em; }
	p, em { color: #bdccdb; font-style: normal; }
	em { display: block; font-size: 12px; margin-top: 3px; }
	b { color: var(--ice); }
	button, input {
		font: inherit;
		font-weight: 600;
		min-height: 42px;
		color: inherit;
		background: #101e2c66;
		border: 1px solid #34526b88;
		padding: 10px 14px;
		border-radius: 2px;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:disabled { cursor: default; color: var(--dim); background: #0c1420; border-color: #243446; }
	button:focus-visible, input:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
	button[aria-pressed=true] { color: #8eeadb; border-color: #549d9c; }
	@media (hover: hover) { button:enabled:hover { background: #223f5d; color: #fff; border-color: var(--ice); } }
	button:enabled:active { transform: translateY(1px); }
	button.primary {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 12px;
		color: #061327;
		background: #91f3dd;
		clip-path: polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);
		border: 0;
		font-size: 17px;
		text-transform: uppercase;
		letter-spacing: .1em;
		min-height: 48px;
	}
	button.primary:enabled:hover { background: #c6edff; color: #061327; }
	.quiet { color: var(--ice); background: transparent; padding: 6px 8px; border-color: transparent; font-size: 13px; }
	.assist { font-size: 12px; }
	.cabinet { width: min(940px, 94vw, 124dvh); min-width: min(780px, 94vw); padding: 12px 0; }
	header, footer, .row, .kicker, .caption, .pair, .dial, .item, form {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 9px;
	}
	header, footer { padding: 6px 0; }
	footer { padding: 14px 0 0; }
	small, footer, .kicker, .serial, .caption {
		font-size: 11px;
		letter-spacing: .12em;
		text-transform: uppercase;
		color: var(--ice);
		font-weight: 500;
	}
	.serial { letter-spacing: .32em; }
	footer { color: var(--dim); }
	.main {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		background: #060c18;
		border-block: 1px solid #304158;
	}
	.overlay::before { content: ''; position: absolute; inset: -1px -1px auto; height: 2px; background: var(--iris); }
	.art { position: relative; overflow: hidden; background: #07070f; }
	canvas { image-rendering: pixelated; display: block; }
	.art canvas { width: 100%; height: 100%; object-fit: cover; position: absolute; inset: 0; }
	.art::after, .field::after {
		content: '';
		pointer-events: none;
		position: absolute;
		inset: 0;
		box-shadow: inset 0 0 35px #0505087a;
		background: repeating-linear-gradient(transparent 0 2px, #02030819 2px 3px);
	}
	.caption { position: absolute; bottom: 0; width: 100%; padding: 32px 16px 16px; background: linear-gradient(transparent, #050508); color: white; }
	.keys, .overlay, .list, .telemetry, .controls { display: flex; flex-direction: column; gap: 9px; }
	.keys { padding: clamp(18px, 3vw, 38px); justify-content: center; min-height: min(69dvh, 595px); }
	.keys.sub { height: min(76dvh, 630px); min-height: 490px; justify-content: flex-start; overflow: auto; }
	.kicker { padding-bottom: 10px; border-bottom: 1px solid var(--line); }
	.kicker h3 { color: white; text-transform: none; }
	.dial { text-align: center; margin: 6px 0; }
	.dial button { font-size: 27px; width: 43px; padding: 0; background: transparent; color: var(--ice); flex: none; }
	.dial h3 { font-size: clamp(18px, 2vw, 24px); }
	.route { display: flex; gap: 5px; align-items: center; }
	.route i { height: 4px; flex: 1; background: #2c445c; }
	.route i:last-child { height: 9px; flex: 0 0 9px; transform: rotate(45deg); }
	.route i.done { background: #91eddf; }
	.rule { min-height: 3.1em; font-size: 13px; margin: 3px 0; }
	.pair > * { flex: 1; }
	.item, .row { text-align: left; }
	.item { justify-content: flex-start; gap: 15px; width: 100%; }
	.item canvas { flex: none; width: 36px; height: 36px; object-fit: contain; }
	.list { overflow: auto; padding: 4px; margin: 0 -4px; min-height: 156px; }
	.list button { flex: none; }
	.score { border-bottom: 1px solid #203448; padding: 9px 0; }
	.stars { color: #ffda8e; letter-spacing: .15em; }
	.flight {
		display: grid;
		grid-template-columns: minmax(186px, 240px) min(72dvh, 54vw) minmax(160px, 220px);
		gap: clamp(14px, 2vw, 34px);
		align-items: center;
		width: max-content;
		max-width: 98vw;
		margin: auto;
	}
	.routing { visibility: hidden; }
	.field { position: relative; box-shadow: 0 0 0 1px #45647c, 0 0 0 5px #101928, 0 0 0 6px #243245; }
	.field::after { box-shadow: none; }
	.game { width: 100%; touch-action: none; outline: none; cursor: crosshair; }
	.telemetry, .controls { min-width: 0; gap: 16px; }
	.telemetry .row:has(button) { flex-wrap: wrap; }
	.telemetry strong { display: block; font-size: 17px; }
	.telemetry button { width: 100%; }
	.order { color: #f7fbff; font-weight: bold; }
	.details { border-top: 1px solid var(--line); padding-top: 10px; color: #ffdf9b; }
	.instructions p { margin: 12px 0; font-size: 13px; }
	.power { position: relative; overflow: hidden; text-transform: uppercase; letter-spacing: .035em; }
	.power:disabled { color: white; }
	.power i { position: absolute; inset: auto auto 0 0; height: 5px; background: var(--iris); }
	.power:enabled { background: var(--ice); color: #050508; }
	.touch { display: none; }
	.banner { position: absolute; top: 36%; width: 100%; padding: 18px; text-align: center; pointer-events: none; background: #060c17e8; border-block: 1px solid var(--line); }
	.banner p, .banner h3 { margin: 6px auto; }
	.banner span { color: var(--ice); font-size: 12px; }
	.shade { position: absolute; inset: 0; background: #02040bc9; display: grid; place-items: center; overflow: auto; padding: 14px; }
	.overlay { position: relative; border: 1px solid var(--line); background: #080f19; width: min(420px, 100%); padding: clamp(14px, 4vw, 30px); gap: 14px; }
	form { align-items: flex-end; font-size: 13px; }
	input { display: block; margin-top: 6px; width: 100%; text-transform: uppercase; }
	form button { flex: none; }
	.serial, small, .kicker, .caption, .telemetry strong, footer { font-family: "Plex Mono", monospace; }
	.primary:focus-visible { box-shadow: inset 0 0 0 4px #ffcb79; }
	.primary:disabled { background: #1b2c3c; color: #bddef5; }
	.keys button.row, .item, .course { background: transparent; border: 0; border-bottom: 1px solid #31465f85; padding-inline: 4px; }
	.keys button.row { min-height: 46px; }
	.keys .row canvas { width: 28px; height: 27px; object-fit: contain; }
	.keys .row small:last-child { margin-left: auto; }
	.keys .row:hover:enabled, .item:hover:enabled, .course:hover:enabled { background: #123044; color: #9af9e1; }
	.keys button.evolve { border-block: 1px solid #395673; }
	.keys button.evolve[aria-pressed=true] { color: #99f7d1; background: #11302f; }
	.keys > .pair button:not(.primary) { background: transparent; border-color: transparent; color: #b8d9f5; }
	.keys > .pair button:not(.primary):hover { color: #fff; background: #152939; }
	.guardian { position: absolute; inset: 0; background: #020719de; padding: 13%; display: flex; flex-direction: column; gap: 10px; align-items: center; justify-content: center; text-align: center; }
	.art .guardian canvas { position: static; width: 70%; height: 45%; object-fit: contain; }
	.guardian small { color: #ffcb79; }
	.hangar-view { position: relative; overflow: hidden; }
	.hangar .keys { padding: 15px 20px; }
	.fleet { display: flex; justify-content: space-between; }
	.fleet button { flex: 1; min-width: 0; padding: 5px; display: grid; place-items: center; border: 0; background: transparent; position: relative; }
	.fleet button[aria-pressed=true] { background: linear-gradient(transparent,#164455); box-shadow: inset 0 -2px #82fbd4; }
	.fleet button.equipped::before { content: ''; position: absolute; right: 3px; top: 1px; width: 5px; height: 5px; background: #ffdf84; transform: rotate(45deg); }
	.fleet canvas { width: min(100%,46px); height: 44px; object-fit: contain; }
	.hull h3 { color: #fff0c4; }
	.hull p, .gate, .note { margin-top: 4px; font-size: 13px; }
	.gate { color: #ffd288; }
	.tree { display: grid; grid-template-columns: 23px 1fr 1fr; gap: 4px; align-items: center; }
	.tree button { display: flex; align-items: center; padding: 4px; gap: 8px; font-size: 12px; }
	.tree button[aria-pressed=true] { background: #0a3536; }
	.tree canvas { width: 24px; height: 24px; }
	.course { text-align: left; padding: 9px 6px; }
	.course strong { display: block; font-size: 18px; }
	.course small { color: #8eeadb; }
	.triggers { display: grid; gap: 8px; }
	.secondary { position: relative; color: #ffdf98; border-color: #b98f51; touch-action: none; user-select: none; }
	.secondary i { position: absolute; bottom: 0; left: 0; height: 5px; background: #ffc165; }
	@media (pointer: coarse) {
		.touch { display: block; }
		.hint { display: none; }
	}
	@media (max-width: 780px) {
		.console { font-size: 13px; }
		.cabinet { width: min(96vw, 480px); min-width: 0; padding: 4px 0 12px; }
		header { padding: 0; }
		.main { grid-template-columns: 1fr; padding: 4px; }
		.art { height: clamp(138px, 33dvh, 310px); }
		.art canvas { object-fit: contain; background: #050508; height: 119%; top: -6%; }
		.hangar-view { height: 228px; }
		.hangar .keys { height: auto; min-height: 0; padding: 10px; }
		.fleet button { padding: 3px; }
		.art.sub, .caption, .serial, footer .hint { display: none; }
		.keys { padding: 13px; gap: 6px; min-height: auto; }
		.keys.sub { height: min(79dvh, 650px); min-height: min(480px, 78dvh); }
		.kicker { padding-bottom: 6px; }
		.rule { min-height: 0; }
		.dial { margin: 0; }
		footer { font-size: 9px; padding: 10px 6px 0; }
		button { padding: 8px 10px; }
		.assist { font-size: 11px; }
	}
	@media (max-width: 940px) and (orientation: portrait) {
		.flight { grid-template-columns: min(96vw, (100dvh - 205px) * .75); gap: 12px; }
		.telemetry { gap: 4px; }
		.telemetry button { width: auto; }
		.telemetry strong { font-size: 15px; }
		.telemetry small { font-size: 10px; }
		.details { padding-top: 3px; }
		.mission, .instructions { display: none; }
		.controls { gap: 6px; text-align: center; }
		.triggers { grid-template-columns: repeat(2,1fr); }
		.triggers button { min-height: 44px; padding: 6px; font-size: 12px; }
		.touch { font-size: 12px; color: var(--dim); }
		.banner { top: 30%; }
	}
	@media (max-height: 600px) and (orientation: landscape), (max-width: 940px) and (orientation: landscape) {
		.flight { grid-template-columns: minmax(104px, 1fr) min(71dvh, 47vw) minmax(96px, 1fr); gap: 13px; width: 96vw; }
		.telemetry, .controls { gap: 6px; font-size: 12px; }
		.telemetry .row { flex-wrap: wrap; gap: 4px; }
		.telemetry strong { font-size: 13px; }
		.telemetry small { font-size: 9px; }
		.mission, .instructions { display: none; }
		.banner { top: 20%; padding: 8px; font-size: 12px; }
		.power { font-size: 11px; padding: 6px; }
	}
	.mastery { display: grid; gap: 10px; }
	.tree button.preview { box-shadow: inset 0 -3px #ffc460; }
	.circuits { grid-column: 1/-1; display: grid; gap: 8px; background: #08122ae6; padding: clamp(8px,2vw,20px); border-block: 1px solid #325174; }
	.circuits p { font-size: 14px; }
	.track { display: grid; grid-template-columns: 16% repeat(6,1fr); align-items: center; font-size: clamp(10px,2vw,14px); }
	.track button { padding: 0; border: none; color: #708197; font-size: 20px; background: linear-gradient(#344662,#344662) center / 100% 2px no-repeat; }
	.track .ready { color: #78d6ff; }
	.circuits .lit { color: #ffce61; text-shadow: 0 0 9px #ee8b32; }
	.circuits button[aria-pressed=true] { box-shadow: inset 0 0 0 2px #95f9e1; background-color: #164051; }
	.circuits .apex { font-size: 13px; color: #e7bdff; }
</style>
