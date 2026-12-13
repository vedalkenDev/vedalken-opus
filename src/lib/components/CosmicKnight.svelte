<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { KEEPS, LAST_KEEP, RELICS, UPGRADES } from '#lib/knight/keeps.ts';
	import { CHARM_IDS, CHARMS, type CharmId } from '#lib/knight/charms.ts';
	import { MISSIONS, missionsIn, GOALS, FEATS, SORTIES, keepOf } from '#lib/knight/missions.ts';
	import { BOSSES } from '#lib/knight/bosses.ts';
	import { PARS } from '#lib/knight/pars.ts';
	import { controls, canDash, steerThumb, slideAction, keys as bindings, type Control, type Direction } from '#lib/knight/controls.ts';
	import { STEP, type Action } from '#lib/knight/physics.ts';
	import { beginning, bank, loadCampaign, storeCampaign, outfitFor, isOpen, settle, marksOf, MARKS,
		rankOf, thresholds, unspent, train, charmSlots, forge, wear, purse, sortiesNeeded, type Campaign, type Debrief } from '#lib/knight/progress.ts';
	import { CHAIN_WINDOW, CHAIN_REWARD, newWorld, type World, type Mission } from '#lib/knight/world.ts';
	import { stepWorld } from '#lib/knight/sim.ts';
	import { readout } from '#lib/knight/tasks.ts';
	import { createScene } from '#lib/knight/render.ts';
	import { knightAudio } from '#lib/knight/audio.ts';
	import KnightArmory from './KnightArmory.svelte';
	import MasteryTree from './MasteryTree.svelte';

	let { onback }: { onback: () => void } = $props();
	type Panel = 'title' | 'chart' | 'forge' | 'armory' | 'play' | 'pause' | 'fallen' | 'clear';
	const arrows: { id: Direction; label: string; mark: string }[] = [
		{ id: 'up', label: 'Aim up', mark: '▲' },
		{ id: 'left', label: 'Move left', mark: '◀' },
		{ id: 'down', label: 'Aim down', mark: '▼' },
		{ id: 'right', label: 'Move right', mark: '▶' }
	];
	let save = $state.raw<Campaign>(beginning());
	const melee = {
		sword: { label: 'Sword', path: 'M7 14 17 4l4-1-1 4-10 10M4 11l9 9M8 16l-5 5m0-2 2 2' },
		lance: { label: 'Lance', path: 'M3 21 18 6M14 10l1-5 7-3-3 7zM12 12l-1 7-3-3' },
		hammer: { label: 'Hammer', path: 'M3 21 14 10M7 6l4-4 11 11-4 4zM11 10l4-4' },
		twins: { label: 'Twins', path: 'M3 3l4 1 13 16M21 3l-4 1L4 20M3 14l7 7M21 14l-7 7' },
		scythe: { label: 'Scythe', path: 'M4 22 16 2M8 4q12 0 13 16Q17 10 8 8Z' }
	};
	const attack = $derived(melee[save.loadout.weapon]);
	const actions = $derived<{ id: Action; label: string; path: string }[]>([
		{ id: 'dash', label: 'Dash', path: 'M3 6h6l6 6-6 6H3l6-6z M15 6l6 6-6 6' },
		{ id: 'fire', label: 'Blaster', path: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M11 12h2' },
		{ id: 'attack', ...attack },
		{ id: 'jump', label: 'Jump', path: 'M4 12l8-8 8 8M12 5v13M5 21h14' }
	]);
	const notes = [
		'Hold jump to climb higher. Dash in the air to extend a leap.',
		'Descend the crypt shafts. In midair, hold down and strike the glowing bulbs or spikes to rebound.',
		'Climb the shafts with the Mag Gauntlets. Hold toward a wall and jump repeatedly. Brass exhaust lifts you.',
		'Spring from seed pods and ride the thin air. Hold blaster until it glows, then release to crack reactor plates.',
		'Each dash swaps the solid sun and moon stones. A second jump in midair reaches the high balconies.',
		'Enter the throne room. Jump the royal lance, thread the crown volley, and leave marked columns before starfall.'
	];
	let panel = $state<Panel>('title');
	let mission = $state.raw<Mission>(MISSIONS[0]);
	let result = $state.raw<Debrief>();
	let previousBest = $state<number | null>(null);
	let streak = $state(0), streakLeft = $state(0), opening = $state(false);
	let feedback = $state(''), feedbackUntil = 0;
	let armoryReturn = $state<'title' | 'chart' | 'forge' | 'fallen'>('title');
	let world = $state.raw<World>()!;
	let canvas: HTMLCanvasElement;
	let section: HTMLElement;
	let scene: ReturnType<typeof createScene> | undefined;
	let visibleTouch = $state(false), sound = $state(false), reduced = false, persistent = $state(true);
	let tip = $state(''), bossName = $state(''), bossHp = $state(0);
	let maxHp = $state(5), maxCells = $state(3);
	let hp = $state(5), cells = $state(3), shards = $state(0), seconds = $state(0);
	let task = $state.raw<ReturnType<typeof readout>>({ label: '', value: '', gauge: null });
	let hint = $state('');
	const sector = $derived(mission.sector);
	const keep = $derived(KEEPS[sector]);
	const entry = $derived(save.log[mission.id]);
	const needed = $derived(sortiesNeeded(save, sector));
	const rank = $derived(rankOf(save));
	const points = $derived(unspent(save));
	const money = $derived(purse(save));
	const slots = $derived(charmSlots(save));
	const won = $derived(panel === 'clear' && mission.slot === SORTIES && sector === LAST_KEEP);
	const fresh = $derived(!Object.keys(save.log).length && save.pass < 0);
	const number = (n: number) => String(n).padStart(2, '0');
	const awards = { clear: 'Clear', par: 'Par', feat: 'Feat' } as const;
	const marks = (m: Mission) => {
		const log = save.log[m.id];
		return log ? '★' + (log.par ? '★' : '☆') + (log.feat ? '★' : '☆') : '☆☆☆';
	};
	function nextIn(s: number) {
		const gate = keepOf(s);
		return isOpen(save, gate) && !save.log[gate.id] ? gate : missionsIn(s).find((m) => !save.log[m.id] && isOpen(save, m)) ?? gate;
	}
	const soundboard = knightAudio();
	const pad = controls();
	let down = $state<Control[]>([]);
	let pollController = true;
	let swapped = $state(false), large = $state(false), dashReady = $state(true);
	const layoutKey = 'cosmic-knight:touch:v1';
	function changeLayout(option: 'swap' | 'large') {
		if (option === 'swap') swapped = !swapped;
		else large = !large;
		try {
			localStorage.setItem(layoutKey, JSON.stringify({ swapped, large }));
		} catch {
			// The layout still applies for this session.
		}
	}
	let last = 0, acc = 0, raf = 0, tipUntil = 0, freeze = 0;

	function steer(e: PointerEvent) {
		const area = e.currentTarget as HTMLElement;
		if (!area.hasPointerCapture(e.pointerId)) return;
		const box = area.getBoundingClientRect();
		const x = (e.clientX - box.left) / box.width - 0.5;
		const y = (e.clientY - box.top) / box.height - 0.5;
		const aim = steerThumb(x * 2, y * 2, pad.held.get('x' + e.pointerId), pad.held.get('y' + e.pointerId));
		pad.set('x' + e.pointerId, aim.x);
		pad.set('y' + e.pointerId, aim.y);
		down = [...pad.held.values()];
	}
	function touchStart(e: PointerEvent, action?: Action) {
		if (panel !== 'play' || e.button !== 0) return;
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		if (action) {
			pad.set('p' + e.pointerId, action);
			down = [...pad.held.values()];
		} else steer(e);
	}
	function slide(e: PointerEvent) {
		if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
		const box = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
		const source = 'p' + e.pointerId;
		const previous = pad.held.get(source) as Action | undefined;
		const next = slideAction((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, previous);
		if (next === previous) return;
		pad.set(source, next);
		down = [...pad.held.values()];
	}
	function touchEnd(e: PointerEvent) {
		for (const axis of ['x', 'y', 'p']) {
			const source = axis + e.pointerId;
			if (e.type === 'pointerup') pad.set(source);
			else if (pad.held.has(source)) pad.cancel(source);
		}
		down = [...pad.held.values()];
	}
	function sync() {
		dashReady = canDash(world.knight);
		streak = world.chain.hits;
		streakLeft = streak >= 2 ? Math.max(0, (world.chain.until - world.time) / CHAIN_WINDOW) : 0;
		opening = !!world.boss && world.boss.phase === 'recover' && !BOSSES[world.boss.id].floats;
		if (world.time >= feedbackUntil) feedback = '';
		maxHp = world.knight.gear.hearts;
		maxCells = world.knight.gear.cells;
		hp = world.hp;
		cells = world.knight.cells;
		shards = world.taken.length;
		seconds = Math.floor(world.time);
		bossName = world.boss ? BOSSES[world.boss.id].name + (world.boss.furious ? ' · II' : '') : '';
		bossHp = world.boss ? world.boss.hp / world.boss.max : 0;
		task = readout(world);
		const col = world.knight.x / 16;
		hint = mission === MISSIONS[0] ? (
			col < 9 ? (visibleTouch ? 'Hold ▶ to move' : 'Move with ← → or A D') :
			col < 27 ? (visibleTouch ? 'Hold Jump to leap higher' : 'Hold Space to jump higher') :
			col < 38 ? (visibleTouch ? 'Jump, then tap Dash' : 'Jump, then Shift to dash') :
			col < 63 ? (visibleTouch ? `Hold ${attack.label} or tap Blaster` : 'Hold X to attack or tap C to fire') :
			col < 78 ? 'Break cracked stone to find shards' :
			col < 92 ? 'Dash into a shot just before it hits to send it back' : 'Cross the glowing arch'
		) : '';
	}
	function persist(next: Campaign) {
		save = next;
		persistent = storeCampaign(next);
	}
	function equip(id: CharmId) {
		persist(save.owned.includes(id) ? wear(save, id) : forge(save, id));
		soundboard.play('chime');
	}
	async function show(next: Panel) {
		if (next === 'armory' && (panel === 'title' || panel === 'forge' || panel === 'chart' || panel === 'fallen')) {
			armoryReturn = panel;
		}
		panel = next;
		pad.clear(world?.knight);
		down = [];
		freeze = 0;
		last = 0;
		acc = 0;
		await tick();
		if (next === 'play') {
			section.focus({ preventScroll: true });
			scene?.draw(reduced);
		} else section.querySelector<HTMLButtonElement>('[data-first]')?.focus({ preventScroll: true });
	}
	function launch(m: Mission) {
		if (!isOpen(save, m)) return;
		mission = m;
		previousBest = save.log[m.id]?.best ?? null;
		feedback = '';
		feedbackUntil = 0;
		world = newWorld(m, outfitFor(save, m));
		scene = createScene(canvas, world);
		tip = m === MISSIONS[0] ? '' : m.brief;
		tipUntil = 5;
		sync();
		void show('play');
		soundboard.play('chime');
	}
	function pause() {
		if (panel === 'play') void show('pause');
	}
	function toggle() {
		sound = soundboard.set(!sound);
		if (sound) soundboard.play('chime');
		if (panel === 'play') section.focus({ preventScroll: true });
	}
	function step() {
		if (freeze > 0) {
			freeze--;
			return;
		}
		stepWorld(world, pad.sample(world.knight));
		scene?.effects(reduced);
		soundboard.score(sector, world.time, Boolean(world.boss));
		for (const e of world.events) {
			soundboard.play(e.cue, world.chain.hits);
			if (e.cue === 'counter' || e.cue === 'recharge') {
				feedback = e.cue === 'counter' ? 'Counter!' : '+1 cell';
				feedbackUntil = world.time + .85;
				if (!reduced && e.cue === 'counter') freeze = Math.max(freeze, 2);
			}
			if (!reduced && (e.cue === 'hit' || e.cue === 'finish' || e.cue === 'clang' || e.cue === 'hurt')) {
				const heavy = e.cue === 'finish' || e.cue === 'hurt' || world.knight.attack?.combo === 2;
				freeze = Math.max(freeze, heavy ? 3 : 1);
			}
			if (e.text) {
				tip = e.text;
				tipUntil = world.time + 2.5;
			}
		}
		if (world.time > tipUntil) tip = '';
		sync();
		if (world.mode === 'clear') {
			result = settle(save, world);
			persist(result.save);
			void show('clear');
		} else {
			if (world.saved) persist(bank(save, world));
			if (world.mode === 'fallen') void show('fallen');
		}
	}
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		if (panel !== 'play') {
			last = 0;
			return;
		}
		if (pollController && navigator.getGamepads) {
			try {
				const devices = navigator.getGamepads();
				const controller = devices.find((p): p is Gamepad => p?.mapping === 'standard');
				pad.gamepad(controller);
			} catch {
				// The Gamepad API may be blocked in an embedded arcade.
				pollController = false;
				pad.gamepad();
			}
		}
		acc += last ? Math.min((now - last) / 1000, 0.1) * 1.22 : 0;
		last = now;
		while (acc >= STEP && panel === 'play') {
			acc -= STEP;
			step();
		}
		scene?.draw(reduced);
	}
	function keys(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === 'Escape' || e.code === 'KeyP') {
			e.preventDefault();
			e.stopImmediatePropagation();
			if (e.repeat) return;
			if (panel === 'play') pause();
			else if (panel === 'pause') void show('play');
			else if (e.key === 'Escape') {
				if (panel === 'title') onback();
				else if (panel === 'armory') void show(armoryReturn);
				else void show(panel === 'chart' ? 'title' : 'chart');
			}
			return;
		}
		if (e.code === 'KeyM' && !e.repeat) {
			e.preventDefault();
			toggle();
			return;
		}
		const action = bindings[e.code];
		if (action && panel === 'play') {
			if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
			e.preventDefault();
			if (!e.repeat) {
				pad.set(e.code, action);
				down = [...pad.held.values()];
			}
		}
	}
	onMount(() => {
		const motion = matchMedia('(prefers-reduced-motion: reduce)'),
			touch = matchMedia('(any-pointer: coarse)');
		const prefs = () => {
			reduced = motion.matches;
			visibleTouch = touch.matches || navigator.maxTouchPoints > 0;
			scene?.draw(reduced);
		};
		prefs();
		try {
			const layout = JSON.parse(localStorage.getItem(layoutKey) ?? '{}');
			swapped = layout?.swapped === true;
			large = layout?.large === true;
		} catch {
			// Ignore an unreadable layout independently of the campaign.
		}
		save = loadCampaign();
		mission = nextIn(save.stage);
		void show('title');
		const up = (e: KeyboardEvent) => {
			pad.set(e.code);
			down = [...pad.held.values()];
		},
			visibility = () => {
				if (document.hidden) pause();
			};
		const touchSeen = (e: PointerEvent) => {
			if (e.pointerType === 'touch') visibleTouch = true;
		};
		const orientation = matchMedia('(orientation: landscape)');
		const rotate = () => { if (visibleTouch) pause(); };
		orientation.addEventListener('change', rotate);
		const resize = new ResizeObserver(() => scene?.draw(reduced));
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
			orientation.removeEventListener('change', rotate);
			pad.clear(world?.knight);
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

<section class="game" class:touchplay={visibleTouch && panel === 'play'} class:swapped class:large data-phase={panel}
	bind:this={section} tabindex="-1" aria-label="Cosmic Knight">
	<header>
		{#if panel === 'play'}
			<div class="hp" class:critical={hp === 1}>
				<span role="img" aria-label="{hp} of {maxHp} hearts">
					{#each Array(maxHp) as _, i}<i class:full={i < hp}></i>{/each}
				</span>
				<span class="cells" role="img" aria-label="{cells} of {maxCells} cells">
					{#each Array(maxCells) as _, i}<i class:full={i < cells}></i>{/each}
				</span>
			</div>
			<span class="dash-gem" title="Dash" class:ready={dashReady} aria-label={dashReady ? 'Dash ready' : 'Dash unavailable'} role="img">»</span>
			{#if streak >= 2 || feedback}
				<div class="chain" class:charged={streak >= CHAIN_REWARD || !!feedback}>
					{#key streak}<strong>{feedback || streak + ' hits'}</strong>{/key}
					{#if streak >= 2}<i style:transform={'scaleX(' + streakLeft + ')'}></i>{/if}
				</div>
			{/if}
			<span class="telemetry" class:compact={streak >= 2 || !!feedback}>{#if world.level.shards.length}◆ {shards}/{mission.level().shards.length}　{/if}{seconds}s</span>
		{:else}
			<button aria-label="Back to arcade" onclick={onback}>← <span>Back to arcade</span></button>
			<span class="telemetry">★ {marksOf(save)} / {MARKS}</span>
		{/if}
		<button class="sound" aria-pressed={sound} aria-label="Sound {sound ? 'on' : 'off'}" onclick={toggle}>
			<i aria-hidden="true">{sound ? '◖))' : '◖×'}</i> <span>Sound {sound ? 'on' : 'off'}</span>
		</button>
		{#if panel === 'play'}<button class="pause" aria-label="Pause" onclick={pause}><i aria-hidden="true">Ⅱ</i> <span>Pause</span></button>{/if}
	</header>
	<div class="field" class:behind={panel !== 'play'}>
		<canvas bind:this={canvas} aria-label="Side-scrolling knight adventure"></canvas>
		{#if panel === 'play'}
			<div class="objective" class:boss={!!bossName} class:opening>
				<span>{bossName || task.label} <b>{opening ? ' · Guard down' : bossName ? '' : task.value}</b></span>
				{#if bossName || task.gauge !== null}
					<meter min="0" max="1" value={bossName ? bossHp : task.gauge ?? 0} aria-label={bossName ? 'Boss health' : task.label}></meter>
				{/if}
			</div>
			{#if tip || hint}<div class="tip" aria-live="polite">{tip || hint}</div>{/if}
		{/if}
	</div>
	{#if panel === 'play'}
		{#if visibleTouch}
			<div class="pads">
				<div class="directions" role="group" aria-label="Move and aim"
					onpointerdown={(e) => touchStart(e)} onpointermove={steer} onpointerup={touchEnd}
					onlostpointercapture={touchEnd} onpointercancel={touchEnd} oncontextmenu={(e) => e.preventDefault()}>
					<div class="pivot" aria-hidden="true"
						style:--dx={Number(down.includes('right')) - Number(down.includes('left'))}
						style:--dy={Number(down.includes('down')) - Number(down.includes('up'))}></div>
					{#each arrows as arrow}
						<button class={arrow.id} aria-label={arrow.label} class:pressed={down.includes(arrow.id)}>{arrow.mark}</button>
					{/each}
				</div>
				<div class="moves">
					{#each actions as action}
						<button class={action.id} class:waiting={(action.id === 'dash' && !dashReady) || (action.id === 'fire' && !cells)} aria-label={action.label} class:pressed={down.includes(action.id)}
							onpointerdown={(e) => touchStart(e, action.id)} onpointermove={slide} onpointerup={touchEnd}
							onlostpointercapture={touchEnd} onpointercancel={touchEnd} oncontextmenu={(e) => e.preventDefault()}>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
								<path d={action.path} />
							</svg>
							<small>{action.label}</small>
						</button>
					{/each}
				</div>
			</div>
		{:else}
			<footer>← → Move　 Space Jump　 X {attack.label}　 C Blaster　 Shift Dash　 Esc Pause</footer>
		{/if}
	{:else}
		<div class="screen" class:title={panel === 'title'} class:overlay={panel === 'pause' || panel === 'clear' || panel === 'fallen'}
			style:--sky={'url(/arcade/' + (panel === 'title' ? 'knight' : mission.theme) + '.webp)'}>
			{#if panel === 'title'}
				<div class="intro">
					<div class="eyebrow">✦　THE ASTRAL CAMPAIGN</div>
					<h1>Cosmic<br/><strong>Knight</strong></h1>
					<p>{fresh ? 'Breach six keeps and reclaim the stars from the Astral King.' : save.cleared ? 'The crown is yours. Return for missed marks and hidden upgrades.' : keep.name + '　/　' + mission.name}</p>
					<div class="actions">
						<button class="primary" data-first onclick={() => launch(mission)}>
							{fresh && mission === MISSIONS[0] ? 'Enter the ramparts' : 'Launch ' + mission.name}　▸
						</button>
						<button onclick={() => show('chart')}>Star chart</button>
						<button onclick={() => show('armory')}>Armory</button>
						<button onclick={() => show('forge')}>Forge</button>
					</div>
					<div class="keys">{visibleTouch ? 'Hold ▶ to move　·　Hold Jump to leap' : 'Arrows to move　·　Space to jump　·　X to attack'}</div>
				</div>
			{:else if panel === 'chart'}
				<div class="chart">
					<div class="stripe"><button onclick={() => show('title')}>← Title</button>
						<div class="eyebrow">Star chart</div><button onclick={() => show('forge')}>Forge　★ {money}</button></div>
					<nav aria-label="Sectors">
						{#each KEEPS as k, i}
							<button class:current={i === sector} disabled={i > save.stage}
								aria-label={k.name} aria-pressed={i === sector} onclick={() => mission = nextIn(i)}>
								<span>{number(i + 1)}</span> <small>{k.theme}</small>
							</button>
						{/each}
					</nav>
					<h2>{keep.name}</h2>
					<div class="nodes">
						{#each missionsIn(sector) as m}
							<button disabled={!isOpen(save, m)} class:current={m === mission} aria-pressed={m === mission}
								aria-label={m.name} onclick={() => mission = m}>
								{m.slot === SORTIES ? '♜' : number(m.slot + 1)}
								<small>{marks(m)}</small>
							</button>
						{/each}
					</div>
					<small>{needed ? 'Clear ' + needed + ' more to open the keep.' : '♜ Keep unlocked'}　·　{save.upgrades.length} / 10 upgrades</small>
					<div class="brief">
						<div>
							<div class="eyebrow">{GOALS[mission.goal.kind].name}　{marks(mission)}</div>
							<h3>{mission.name}</h3>
							<p>{mission.brief} {mission.slot === SORTIES ? notes[sector] : ''}</p>
							{#if mission.slot === SORTIES && keep.upgrades.length}
								<small>{keep.upgrades.map((id) => (save.upgrades.includes(id) ? '◆ ' : '◇ ') + UPGRADES[id].name).join('　')}</small>
							{/if}
						</div>
						<div>
							<small>★ Clear　 ★ {PARS[mission.id]}s　 ★ {FEATS[mission.feat].line}</small>
							{#if entry?.best}<p>Best {entry.best.toFixed(2)}s</p>{/if}
							<button class="primary" data-first onclick={() => launch(mission)}>
								{outfitFor(save, mission).keep.beacon >= 0 ? 'From beacon' : 'Launch mission'}　▸
							</button>
							<button onclick={() => show('armory')}>Armory · {attack.label}</button>
						</div>
					</div>
				</div>
			{:else if panel === 'armory'}
				<div class="chart">
					<div class="stripe">
						<button data-first onclick={() => show(armoryReturn)}>← {armoryReturn === 'chart' ? 'Star chart' : armoryReturn === 'fallen' ? 'Results' : armoryReturn === 'forge' ? 'Forge' : 'Title'}</button>
						<button class="primary" onclick={() => launch(mission)}>{armoryReturn === 'fallen' ? 'Retry' : 'Play'} · {mission.name} ▸</button>
					</div>
					<h2>Armory</h2>
					<KnightArmory loadout={save.loadout} onchange={(loadout) => {
						persist({ ...save, loadout });
						soundboard.play('chime');
					}} />
				</div>
			{:else if panel === 'forge'}
				<div class="chart">
					<div class="stripe"><button data-first onclick={() => show('chart')}>← Star chart</button>
						<button onclick={() => show('armory')}>Armory</button>
						<div class="eyebrow">★ {money} available</div></div>
					<h2>Mastery　{rank} / {thresholds.length}</h2>
					<p class="mastery-summary" aria-live="polite">{points} {points === 1 ? 'point' : 'points'} available · {marksOf(save)} lifetime marks
						{#if thresholds[rank]} · Next point at {thresholds[rank]} ★{/if}</p>
					<small>Earn marks by clearing missions, beating par and completing feats. Refund ranks freely. Forging charms keeps your mastery.</small>
					<MasteryTree mastery={save.mastery} {rank} {points} ontrain={(id, delta) => persist(train(save, id, delta))} />
					<h2>Charm forge</h2>
					<p>Spend marks to forge charms. Equipped {save.worn.length}/{slots}.</p>
					<div class="forge">
						{#each CHARM_IDS as id}
							{@const charm = CHARMS[id]}
							{@const owned = save.owned.includes(id)}
							{@const worn = save.worn.includes(id)}
							<button class:current={worn} disabled={owned ? !worn && save.worn.length === slots : money < charm.cost} onclick={() => equip(id)}>
								<strong>{charm.name}</strong> <b>{owned ? worn ? 'Remove' : 'Equip' : '★ ' + charm.cost}</b>
								<small>{charm.line}</small>
							</button>
						{/each}
					</div>
				</div>
			{:else}
				<div class="report">
					<div class="eyebrow">{number(sector + 1)}　/　{mission.name}</div>
					{#if panel === 'pause'}
						<h2>Paused</h2>
						{#if visibleTouch}
							<div class="layout" role="group" aria-label="Touch layout">
								<button aria-pressed={swapped} onclick={() => changeLayout('swap')}>Swap sides {swapped ? '✓' : ''}</button>
								<button aria-pressed={large} onclick={() => changeLayout('large')}>Large controls {large ? '✓' : ''}</button>
							</div>
						{/if}
						<p>{mission.brief}</p>
						<p>{notes[sector]}</p>
						<small>Dash into an incoming shot at the last moment to return it. Chain {CHAIN_REWARD} hits without taking damage to refill a cell.</small>
						<small>{visibleTouch ? `Slide to steer and aim. Hold ${attack.label} to chain attacks. Dim buttons are recharging.` : 'Arrows or WASD move and aim · Space or Z jumps · Hold X or J to chain attacks · C or K fires · Shift or L dashes'}</small>
						{#if !visibleTouch}<small>Gamepad · Stick or D-pad to move · A jump · X attack · Y fire · B or RB dash</small>{/if}
					{:else if panel === 'fallen'}
						<h2>Knight down</h2>
						<p>{world.cause}</p>
					{:else}
						<h2>{won ? 'The crown is yours' : 'Mission clear'}</h2>
						<div class="awards">
							{#each Object.keys(awards) as id}
								{@const key = id as keyof typeof awards}
								{@const earned = key === 'clear' || (key === 'par' ? entry?.par : entry?.feat)}
								{@const gained = result?.gained[key]}
								<span class:earned class:gained>
									<b aria-hidden="true">{earned ? '★' : '☆'}</b>
									{awards[key]}
									<small>{gained ? 'New' : earned ? 'Earned' : 'Open'}</small>
								</span>
							{/each}
						</div>
						{#if !world.resumed && previousBest !== null && previousBest - world.time >= .005}
							<p class="eyebrow">Personal best · {(previousBest - world.time).toFixed(2)}s faster</p>
						{/if}
						{#if points}<button onclick={() => show('forge')}>Spend {points} mastery {points === 1 ? 'point' : 'points'}</button>
						{:else if thresholds[rank]}<small>Next mastery point　{marksOf(save)} / {thresholds[rank]} ★</small>{/if}
						<p>{world.resumed ? 'Beacon run' : world.time.toFixed(2) + 's'}　/　Par {PARS[mission.id]}s　·　{FEATS[mission.feat].line}</p>
						{#if result?.opened && keep.relic}
							<p>{RELICS[keep.relic].name} acquired. {RELICS[keep.relic].line}</p>
							<div class="eyebrow">{KEEPS[result.opened].name} open</div>
						{:else if won}
							<p>The Astral King has fallen. Your chart and every earned mark are saved.</p>
						{/if}
					{/if}
					{#if panel !== 'pause'}
						<div class="recap">
							<span>Defeated<b>{world.tally.kills}</b></span>
							<span>Best streak<b>{world.chain.best}</b></span>
							<span>Hits taken<b>{world.tally.hurts}</b></span>
						</div>
					{/if}
					<div class="actions">
						{#if panel === 'pause'}
							<button class="primary" data-first onclick={() => show('play')}>Resume</button>
						{:else if panel === 'fallen'}
							<button class="primary" data-first onclick={() => launch(mission)}>Retry</button>
							<button onclick={() => show('armory')}>Change weapon</button>
						{:else}
							{@const next = nextIn(result?.opened ?? sector)}
							<button class="primary" data-first onclick={() => launch(next)}>{next === mission ? 'Replay' : next.name}　▸</button>
						{/if}
						<button onclick={() => show('chart')}>{panel === 'pause' ? 'Exit to star chart' : 'Star chart'}</button>
						{#if panel === 'pause'}<button onclick={() => launch(mission)}>Restart</button>
						{:else if panel === 'clear' && mission.slot !== SORTIES}<button onclick={() => launch(mission)}>Replay</button>{/if}
					</div>
				</div>
			{/if}
		</div>
	{/if}
	{#if !persistent}<small class="storage">Storage unavailable. Progress lasts until you close this page.</small>{/if}
</section>

<style>
	.game {
		--metal: #d8e1f3;
		--lit: #82d6ff;
		--line: #344356;
		--void: #050508;
		position: relative;
		isolation: isolate;
		height: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		color: var(--metal);
		background: var(--void);
		font: 14px/1.55 ui-monospace, 'SF Mono', Menlo, monospace;
		outline: none;
		user-select: none;
	}
	.game * { box-sizing: border-box; }
	button {
		font: inherit;
		color: inherit;
		background: #0b101bed;
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 10px 15px;
		line-height: 1.25;
		cursor: pointer;
		min-height: 42px;
		touch-action: manipulation;
	}
	button:disabled { opacity: .49; cursor: default; }
	button:focus-visible { outline: 2px solid #f6d589; outline-offset: 3px; }
	button.current, button.pressed { border-color: var(--lit); background: #193e60; color: white; }
	@media (hover: hover) {
		button:enabled:hover { color: white; background: #224b71; border-color: var(--lit); }
	}
	header, .stripe, .actions, .hp {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	header {
		z-index: 4;
		background: #050508;
		padding: max(5px, env(safe-area-inset-top)) max(2vw, env(safe-area-inset-right)) 5px max(2vw, env(safe-area-inset-left));
		border-bottom: 1px solid var(--line);
	}
	header button { background: none; border: 0; padding: 5px; }
	header i { font-style: normal; color: var(--lit); }
	.telemetry { color: #ffe2a0; margin-left: auto; font-variant-numeric: tabular-nums; }
	.dash-gem { font: bold 23px/1 monospace; color: #53617a; }
	.dash-gem.ready { color: #9ffff0; text-shadow: 0 0 7px #1ef2d6a8; }
	.chain { color: #94fff5; font-size: 13px; text-transform: uppercase; min-width: 64px; white-space: nowrap; }
	.chain.charged { color: #ffcf78; }
	.chain i { display: block; height: 3px; margin-top: 1px; transform-origin: left; background: currentColor; }
	.chain strong { display: block; transform-origin: left; }
	@media (prefers-reduced-motion: no-preference) {
		.chain strong { animation: strike-note .17s ease-out; }
		.awards .gained { animation: strike-note .28s ease-out backwards; }
		.awards span:nth-child(2) { animation-delay: .13s; }
		.awards span:nth-child(3) { animation-delay: .26s; }
	}
	@keyframes strike-note { from { transform: scale(1.15); color: white; } }
	.recap, .awards { display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; }
	.recap { border-top: 1px solid #39435b; margin-top: 16px; padding-top: 12px; color: #c7d6ed; font-size: clamp(10px, 2.6vw, 13px); }
	.recap b { display: block; font-size: 20px; font-variant-numeric: tabular-nums; }
	.recap span + span { border-left: 1px solid #39435b; }
	.awards { margin: 12px 0 20px; color: #9cacc3; }
	.awards span { display: grid; justify-items: center; line-height: 1.3; font-weight: bold; }
	.awards b { font-size: 30px; color: inherit; }
	.awards .earned { color: #ffcf78; }
	.gained b { text-shadow: 0 0 12px #fd8b4c99; }
	.gained small { color: #83ffdc; }
	.hp { display: grid; gap: 3px; }
	.hp span { display: flex; gap: 2px; }
	.hp i {
		width: clamp(10px, 1.7vw, 17px);
		aspect-ratio: 1;
		background: #44364f;
		clip-path: polygon(0 16%,16% 16%,16% 0,40% 0,40% 16%,60% 16%,60% 0,84% 0,84% 16%,100% 16%,100% 55%,84% 55%,84% 72%,66% 72%,66% 86%,56% 86%,56% 100%,44% 100%,44% 86%,34% 86%,34% 72%,16% 72%,16% 55%,0 55%);
	}
	.hp .full { background: linear-gradient(#ffab96 24%, #ff5367 24% 65%, #be2d58 65%); }
	.critical .full { background: #ffb56e; }
	.cells i { flex: 1; height: 4px; clip-path: none; transform: skew(-20deg); background: #303b54; }
	.cells .full { background: #67faff; }
	b { color: var(--lit); }
	.screen {
		z-index: 2;
		position: relative;
		isolation: isolate;
		display: grid;
		align-content: safe center;
		overflow: auto;
		padding: clamp(20px, 5vh, 64px) 6vw max(32px, env(safe-area-inset-bottom));
		scrollbar-width: thin;
		background: linear-gradient(#060913b8,#050508f5), var(--sky) center/cover fixed;
	}
	.title {
		padding-left: 9vw;
		background: linear-gradient(90deg,#050508 3%,#08091bec 23%,#07081950 56%,transparent 80%),
			linear-gradient(0deg,#050508 0%,transparent 28%), var(--sky) center 38% / cover;
	}
	.title::after, .field::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: repeating-linear-gradient(transparent 0 3px, #0708171f 3px 4px);
	}
	.intro { width: min(48vw, 630px); position: relative; z-index: 1; }
	.eyebrow {
		color: var(--lit);
		font-size: clamp(11px, 1.2vw, 15px);
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: .16em;
	}
	.game h1, .game h2, .game h3 {
		font-family: 'Arial Black', Impact, sans-serif;
		font-weight: 1000;
		margin: 0;
		line-height: 1;
		letter-spacing: -.055em;
		text-transform: none;
		text-wrap: balance;
		color: #f7faff;
	}
	.game h1 {
		font-size: min(10vw, 17vh, 155px);
		text-transform: uppercase;
		font-style: italic;
		line-height: .82;
		margin: .24em 0;
		filter: drop-shadow(0 3px #284677) drop-shadow(0 6px #11172b);
	}
	h1 strong {
		display: inline-block;
		padding: .03em .1em .1em 0;
		color: transparent;
		background: linear-gradient(#fff 5%,#d1fbff 30%,#769ede 49%,#c2a2ff 51%,#91eeff 80%,white);
		background-clip: text;
	}
	.game h2 { font-size: clamp(30px, 5vw, 66px); margin: .3em 0; }
	.game h3 { font-size: clamp(24px, 3vw, 38px); margin: .4em 0; }
	p { max-width: 55ch; margin: .65em 0; }
	.mastery-summary { max-width: none; }
	.intro p { font-size: clamp(14px, 1.4vw, 18px); max-width: 36ch; text-shadow: 1px 1px 3px black; }
	.keys, small, footer { color: #b5c6de; font-size: 12px; }
	.actions { flex-wrap: wrap; margin: 26px 0 18px; }
	.primary {
		color: #050c21;
		font-weight: bold;
		background: linear-gradient(107deg,#87eaff,#a9cdff 66%,#d9bdff);
		border-color: #cde8ff;
		min-height: 48px;
		padding-inline: 22px;
	}
	.stripe { justify-content: space-between; }
	.chart, .report { margin: auto; width: min(100%, 1000px); }
	nav, .nodes { display: grid; gap: 5px; margin-top: 20px; grid-template-columns: repeat(6, 1fr); }
	nav button, .nodes button { padding: 9px 2px; }
	nav small { text-transform: uppercase; }
	.nodes { grid-template-columns: repeat(11, 1fr); margin: 14px 0 8px; }
	.nodes button { font-size: 20px; }
	.nodes small { display: block; color: #ffd184; }
	.brief, .report {
		background: #080c15f2;
		border-block: 1px solid #577496;
		padding: clamp(18px, 3vw, 36px);
	}
	.brief {
		margin-top: 18px;
		display: grid;
		grid-template-columns: 1.4fr 1fr;
		gap: 1.5em;
		align-items: center;
	}
	.brief .primary { display: block; margin-top: 15px; }
	.forge { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
	.forge button { text-align: left; }
	.forge b { float: right; font-size: 12px; }
	.forge small { display: block; margin-top: .5em; line-height: 1.45; clear: both; }
	.forge button:disabled { opacity: .7; }
	.overlay { background: #050508a1; }
	.report { max-width: 620px; }
	.field { position: relative; min-height: 0; overflow: hidden; }
	.field.behind { position: absolute; inset: 0; }
	canvas { width: 100%; height: 100%; display: block; image-rendering: pixelated; }
	.objective, .tip {
		z-index: 1;
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		text-align: center;
		padding: 4px 12px;
		width: max-content;
		max-width: 96%;
		background: #050811e6;
		font-size: clamp(11px, 1.3vw, 15px);
		pointer-events: none;
	}
	.objective {
		--signal: #67faff;
		top: 8px;
		border-inline: 2px solid var(--signal);
		box-shadow: 0 2px #0c0a20;
	}
	.objective.boss { --signal: #ff766f; min-width: min(46%, 22rem); }
	.objective.opening { --signal: #73ffdb; }
	.objective b { color: var(--signal); }
	meter::-webkit-meter-bar { background: #332d49; border: 0; border-radius: 0; }
	meter::-webkit-meter-optimum-value { background: var(--signal); }
	meter::-moz-meter-bar { background: var(--signal); }
	meter { display: block; width: 100%; height: 9px; }
	.tip { bottom: 2%; color: #fff2bd; max-width: min(90%, 76ch); line-height: 1.25; }
	footer { padding: 8px; text-align: center; }
	.layout { display: flex; gap: 8px; flex-wrap: wrap; }
	.layout button { flex: 1; min-height: 44px; padding: 8px; }
	.layout [aria-pressed=true] { background: #14314b; border-color: var(--lit); }
	.touchplay {
		--pad: clamp(136px, 40vw, 174px);
		--inset-left: max(10px, env(safe-area-inset-left));
		--inset-right: max(10px, env(safe-area-inset-right));
		grid-template-rows: auto minmax(0, 1fr) auto;
		grid-template-columns: minmax(0, 1fr);
		overscroll-behavior: none;
		touch-action: none;
	}
	.touchplay.large { --pad: min(46vw, 210px); }
	.touchplay header { padding: env(safe-area-inset-top) var(--inset-right) 0 var(--inset-left); gap: 5px; }
	.touchplay header button { min-width: 44px; min-height: 44px; }
	.touchplay .pause i { font-size: 18px; }
	.touchplay .field {
		display: grid;
		grid-template-rows: 28px minmax(0, 1fr) 34px;
		grid-template-columns: minmax(0, 1fr);
		background: #080e19;
	}
	.touchplay canvas { object-fit: contain; grid-row: 2; min-width: 0; min-height: 0; }
	.touchplay .objective, .touchplay .tip {
		position: static;
		transform: none;
		place-self: center;
		max-width: 100%;
		line-height: 1.2;
		background: transparent;
		padding: 1px 6px;
		font-size: 12px;
	}
	.touchplay .objective { grid-row: 1; box-shadow: none; }
	.touchplay .tip { grid-row: 3; }
	.touchplay meter { height: 6px; }
	.pads {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 8px var(--inset-right) max(12px, env(safe-area-inset-bottom)) var(--inset-left);
		background: linear-gradient(#101d31, #060c16);
		border-top: 1px solid #314761;
	}
	.swapped .pads { flex-direction: row-reverse; }
	.directions, .moves {
		width: var(--pad);
		height: var(--pad);
		display: grid;
		touch-action: none;
		-webkit-touch-callout: none;
	}
	.directions {
		position: relative;
		grid-template: repeat(3, 1fr) / repeat(3, 1fr);
		border-radius: 50%;
		background: radial-gradient(circle, #060d19 0 32%, #1e344d 33% 34%, #0a1322 35% 63%, #263f5b 64% 65%, transparent 66%);
	}
	.pivot {
		grid-area: 2 / 2;
		place-self: center;
		width: 72%;
		aspect-ratio: 1;
		z-index: 1;
		border-radius: 50%;
		border: 2px solid #719cbd;
		background: radial-gradient(circle at 40% 30%, #517d9e, #1a324c 70%);
		box-shadow: 0 3px 0 #050917;
		transform: translate(calc(var(--dx) * 45%), calc(var(--dy) * 45%));
		pointer-events: none;
	}
	.moves {
		grid-template: .9fr 1.1fr / 1fr 1fr;
		gap: 6px;
	}
	.pads button {
		display: grid;
		place-content: center;
		touch-action: none;
		color: #d6edff;
		font-size: clamp(18px, 5vw, 25px);
		padding: 0;
		border-radius: 28%;
		border-color: #507299;
		background: #192c43;
		box-shadow: inset 0 2px #ffffff13, inset 0 -4px #05091770;
	}
	.moves button { border-radius: 40%; }
	.moves svg { width: clamp(20px, 5.8vw, 26px); justify-self: center; margin-bottom: 3px; }
	.pads small { font-size: clamp(11px, 2.8vw, 13px); line-height: 1.2; }
	.pads .jump { background: #15466d; border-color: #8adfff; }
	.pads .attack { background: #632642; border-color: #ff7fa2; }
	.pads .dash { color: #ffda89; border-color: #c69554; }
	.pads .fire { color: #99ffed; border-color: #48c8c7; }
	.pads .waiting { color: #a3afc5; border-color: #394561; background: #101828; }
	.pads .pressed { background: #bdefff; color: #061426; border-color: white; box-shadow: inset 0 3px #518caa; }
	.up { grid-area: 1/2; } .left { grid-area: 2/1; } .down { grid-area: 3/2; } .right { grid-area: 2/3; }
	.storage { position: absolute; bottom: 2px; left: 8px; z-index: 6; background: #050508; }
	@media (max-width: 540px) {
		.chain { font-size: 11px; margin-right: auto; min-width: 52px; }
		.telemetry.compact { display: none; }
		.dash-gem { font-size: 18px; }
	}
	@media (max-width: 760px) {
		.game { font-size: 13px; }
		.screen { padding: 18px 5vw 32px; }
		header { gap: 6px; font-size: 12px; }
		.sound span, nav small { display: none; }
		.sound { min-width: 38px; font-size: 16px; }
		.hp { display: grid; gap: 1px; }
		.brief { grid-template-columns: 1fr; gap: 12px; }
		.forge { grid-template-columns: 1fr 1fr; }
		.forge button { padding: 9px; }
		.nodes { grid-template-columns: repeat(6, 1fr); }
		.nodes small { font-size: 10px; }
		.stripe button { padding: 8px; }
		.actions { gap: 6px; margin: 16px 0 10px; }
		.actions button { padding-inline: 12px; }
		.actions .primary { width: 100%; }
		.actions button { flex-grow: 1; }
		.intro { width: 100%; }
		.keys { font-size: 11px; }
	}
	@media (max-aspect-ratio: 4/5) {
		.title {
			align-content: safe end;
			padding-top: 34vh;
			background: linear-gradient(0deg,#050508 14%,#080922d9 42%,transparent 70%), var(--sky) 78% top / auto 66% no-repeat, #050508;
		}
		.game h1 { font-size: min(18vw, 10vh); }
		.intro { width: 100%; }
	}
	@media (orientation: landscape) and (max-height: 560px), (orientation: landscape) and (pointer: coarse) {
		header { padding-block: 0; }

		.title { padding-block: 10px; }
		.intro { width: min(65%, 550px); }
		.game h1 { font-size: 14vh; }
		.actions { margin: 10px 0; }
		.actions .primary { width: auto; }
		.game h2 { font-size: 28px; }
		.report { padding: 12px 22px; }
		.overlay { padding-block: 10px; }
		.report p { margin: .3em 0; }
		.keys { display: none; }
	}
	@media (orientation: landscape) {
		.touchplay {
			--pad: clamp(132px, min(18vw, 40dvh), 180px);
			padding-inline: var(--inset-left) var(--inset-right);
			grid-template: auto minmax(0, 1fr) / var(--pad) minmax(0, 1fr) var(--pad);
			column-gap: 6px;
			background: #091120;
		}
		.touchplay.large { --pad: clamp(132px, min(21vw, 48dvh), 210px); }
		.touchplay header { grid-column: 1 / -1; padding-inline: 0; }
		.touchplay .field { grid-area: 2/2; }
		.touchplay .pads { display: contents; }
		.directions, .moves { align-self: end; margin-bottom: max(10px, env(safe-area-inset-bottom)); }
		.directions, .swapped .moves { grid-area: 2/1; }
		.moves, .swapped .directions { grid-area: 2/3; }
		.touchplay .tip { font-size: 11px; }
		.touchplay .field { border-inline: 1px solid #2d415a; }
		.touchplay .pads button { font-size: 19px; }
		.touchplay .pads small { font-size: 12px; }
		.touchplay .moves svg { width: 22px; }
	}
	@media (pointer: coarse), (max-width: 760px) {
		.screen {
			padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));
			padding-bottom: max(20px, env(safe-area-inset-bottom));
			overscroll-behavior: contain;
			background-attachment: scroll;
		}
		.game button { min-height: 44px; }
		.game header { padding-top: env(safe-area-inset-top); }
		.game:not(.touchplay) header { padding-left: max(10px, env(safe-area-inset-left)); }
		.game .screen { grid-template-columns: minmax(0, 1fr); }
		.game .sound { min-width: 44px; }
		.game .sound span, .pause span { display: none; }
		.game .chart, .game .report { min-width: 0; }
		.game .nodes, .game nav { gap: 4px; }
		.game .nodes button { min-width: 0; padding-inline: 1px; }
		.game .forge button { overflow-wrap: anywhere; }
		.game .stripe { flex-wrap: wrap; gap: 5px; }
	}
	@media (max-width: 360px) {
		.game .forge { grid-template-columns: 1fr; }
		.game .stripe .eyebrow { order: 3; width: 100%; }
		.game .telemetry { font-size: 11px; }
	}
</style>
