<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	const narrow = new MediaQuery('(max-width: 760px)');
	let detail = $state(false);
	let forgeReturn = $state<'title' | 'chart' | 'clear'>('title');
	import { knight, type Blazon } from '#lib/knight/heraldry.ts';
	import { sectorCrests, charmCrests } from '#lib/knight/menu-art.ts';
	import { onMount, tick, setContext } from 'svelte';
	import { KEEPS, LAST_KEEP, RELICS, UPGRADES, wardenOf } from '#lib/knight/keeps.ts';
	import { CHARM_IDS, CHARMS, type CharmId } from '#lib/knight/charms.ts';
	import { MISSIONS, missionsIn, GOALS, FEATS, SORTIES, keepOf } from '#lib/knight/missions.ts';
	import type { Cut } from '#lib/knight/encounter-art.ts';
	import { airborne, BOSSES, executable, finalForm } from '#lib/knight/bosses.ts';
	import { PARS } from '#lib/knight/pars.ts';
	import { controls, canDash, steerThumb, slideAction, keys as bindings, type Control, type Direction } from '#lib/knight/controls.ts';
	import { GUNS } from '#lib/knight/armory.ts';
	import { STEP, PLAY_RATE, type Action } from '#lib/knight/physics.ts';
	import { beginning, bank, loadCampaign, storeCampaign, outfitFor, isOpen, settle, marksOf, MARKS,
		rankOf, thresholds, unspent, train, toggleStar, charmSlots, forge, wear, purse, sortiesNeeded, type Campaign, type Debrief } from '#lib/knight/progress.ts';
	import { CHAIN_WINDOW, CHAIN_REWARD, newWorld, type World, type Mission } from '#lib/knight/world.ts';
	import { stepWorld } from '#lib/knight/sim.ts';
	import { readout } from '#lib/knight/tasks.ts';
	import { createScene } from '#lib/knight/render.ts';
	import { knightAudio } from '#lib/knight/audio.ts';
	import KnightArmory from './KnightArmory.svelte';
	import RiftMenu from './RiftMenu.svelte';
	import { RIFT_KEY, biome, blankLegacy, ended, enter, parseLegacy, recordScore, resolve, type Run } from '#lib/knight/rift.ts';
	import { AFFIXES, MUTATIONS } from '#lib/knight/rift-combat.ts';
	import MasteryTree from './MasteryTree.svelte';

	let { onback }: { onback: () => void } = $props();
	type Panel = 'rift' | 'title' | 'chart' | 'forge' | 'armory' | 'play' | 'pause' | 'fallen' | 'clear';
	const arrows: { id: Direction; label: string; mark: string }[] = [
		{ id: 'up', label: 'Aim up', mark: '▲' },
		{ id: 'left', label: 'Move left', mark: '◀' },
		{ id: 'down', label: 'Aim down', mark: '▼' },
		{ id: 'right', label: 'Move right', mark: '▶' }
	];
	let charms = $state(false);
	// Route coordinates in half-cell units, shared by the trail and mission buttons.
	const trail = [[1,1], [3,1.25], [5,1], [7,0.75], [9,1], [11,1.25],
		[11,3.25], [9,3], [7,2.75], [5,3], [3,3.25]];
	const routePoints = trail.map(point => point.join(',')).join(' ');
	let save = $state.raw<Campaign>(beginning());
	const melee = {
		sword: { label: 'Sword', path: 'M7 14 17 4l4-1-1 4-10 10M4 11l9 9M8 16l-5 5m0-2 2 2' },
		lance: { label: 'Lance', path: 'M3 21 18 6M14 10l1-5 7-3-3 7zM12 12l-1 7-3-3' },
		hammer: { label: 'Hammer', path: 'M3 21 14 10M7 6l4-4 11 11-4 4zM11 10l4-4' },
		twins: { label: 'Twins', path: 'M3 3l4 1 13 16M21 3l-4 1L4 20M3 14l7 7M21 14l-7 7' },
		scythe: { label: 'Scythe', path: 'M4 22 16 2M8 4q12 0 13 16Q17 10 8 8Z' }
	};
	let run = $state.raw<Run|null>(null);
	let legacy = $state.raw(blankLegacy());
	let riftStorage = $state(true);
	let abandoning = $state(false);
	const affix = $derived(run?.stage.kind === 'combat' && run.stage.room.affix ? AFFIXES[run.stage.room.affix] : undefined);
	const attack = $derived(melee[run?.weapon ?? save.loadout.weapon]);
	const gun = $derived(run?.arsenal.gun ?? save.loadout.arsenal?.gun ?? 'bolter');
	const fireLabel = $derived(({ bolter: 'Blaster', scatter: 'Fan', rail: 'Rail', disc: 'Disc', wisp: 'Wisp' })[gun]);
	const actions = $derived<{ id: Action; label: string; path: string }[]>([
		{ id: 'dash', label: 'Dash', path: 'M3 6h6l6 6-6 6H3l6-6z M15 6l6 6-6 6' },
		{ id: 'fire', label: fireLabel, path: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M11 12h2' },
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
	const hasBeacon = $derived(outfitFor(save, mission).keep.beacon >= 0);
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
	let cut = $state.raw<Cut>();
	let pressure = $state(0), bossAction = $state(''), warning = $state('');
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
	const soundboard = setContext(knightAudio, knightAudio());
	const pad = controls();
	let down = $state<Control[]>([]);
	let heavyReady = $state(false);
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
	const playRate = PLAY_RATE;
	const recoveryFrames = Math.ceil(.6 * playRate / STEP);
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
			else if (pad.held.has(source)) pad.cancel(source, world.knight);
		}
		down = [...pad.held.values()];
	}
	function sync() {
		dashReady = canDash(world.knight);
		streak = world.chain.hits;
		streakLeft = streak >= 2 ? Math.max(0, (world.chain.until - world.time) / CHAIN_WINDOW) : 0;
		const boss = world.boss;
		opening = !!boss && boss.phase === 'recover';
		pressure = boss?.pressure ?? 0;
		bossAction = !boss ? '' : executable(boss) ? 'Execute' : boss.staggered ? 'Staggered' :
			boss.ultimate?.name ?? (opening && !airborne(boss) ? 'Guard down' : '');
		warning = boss?.staggered ? (executable(boss) ? 'Use a heavy strike or third hit to execute' : 'Staggered · attack now')
			: boss?.ultimate?.dodge ?? '';
		if (world.time >= feedbackUntil) feedback = '';
		maxHp = world.knight.gear.hearts;
		maxCells = world.knight.gear.cells;
		hp = world.hp;
		cells = world.knight.cells;
		shards = world.taken.length;
		seconds = Math.floor(world.time);
		bossName = boss ? finalForm(boss) ? 'The Unbound Sun · III' : BOSSES[boss.id].name + (boss.furious ? ' · II' : '') : '';
		bossHp = world.boss ? world.boss.hp / world.boss.max : 0;
		task = readout(world);
		if (world.task.kind === 'relays' && world.task.lit.length < world.level.relays.length) {
			hint = 'Move next to a gold switch to open a door.';
			return;
		}
		const col = world.knight.x / 16;
		hint = run ? (affix ? affix.name + ' · ' + affix.line : '') : mission === MISSIONS[0] ? (
			col < 9 ? (visibleTouch ? 'Hold ▶ to move' : 'Move with ← → or A D') :
			col < 27 ? (visibleTouch ? 'Hold Jump to leap higher' : 'Hold Space to jump higher') :
			col < 38 ? (visibleTouch ? 'Jump, then tap Dash' : 'Jump, then double-tap ← or → to dash') :
			col < 63 ? `Tap ${visibleTouch ? attack.label : 'X'} to chain hits. Hold, then release at the gold star.` :
			col < 78 ? 'Break cracked stone to find shards' :
			col < 92 ? 'Hold ↓ while standing still to return shots' : 'Cross the glowing arch'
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
		if (next === 'forge' && panel !== 'armory') {
			forgeReturn = panel === 'title' || panel === 'clear' ? panel : 'chart';
			charms = false;
		}
		detail = false;
		abandoning = false;
		panel = next;
		pad.clear(world?.knight);
		heavyReady = false;
		down = [];
		freeze = 0;
		last = 0;
		acc = 0;
		await tick();
		if (next === 'play') {
			section.focus({ preventScroll: true });
			drawScene();
		} else {
			section.querySelector('.screen')?.scrollTo(0, 0);
			section.querySelector<HTMLButtonElement>('[data-first]')?.focus({ preventScroll: true });
		}
	}
	function launch(m: Mission, route: 'resume' | 'entrance' = 'resume') {
		if (!isOpen(save, m)) return;
		mission = m;
		previousBest = save.log[m.id]?.best ?? null;
		playWorld(newWorld(m, outfitFor(save, m), route));
	}
	function storeLegacy(value: typeof legacy) {
		legacy = value;
		try {
			localStorage.setItem(RIFT_KEY, JSON.stringify(value));
			riftStorage = true;
		} catch {
			riftStorage = false;
		}
	}
	function changeRun(next: Run | null) {
		if (next && run && next.score > run.score) storeLegacy(recordScore(legacy, next));
		run = next;
		if (next?.stage.kind === 'combat') playWorld(enter(next));
		else {
			soundboard.play('chime');
			void show('rift');
		}
	}
	function playWorld(next: World) {
		feedback = '';
		feedbackUntil = 0;
		cut = undefined;
		world = next;
		const m = world.mission;
		scene = createScene(canvas, world, false, () => visibleTouch);
		tip = run ? (affix ? affix.name + ' · ' + affix.line : 'Shards are worth 3 gold. Health carries over.') : m === MISSIONS[0] ? '' : m.brief;
		tipUntil = 5;
		sync();
		void show('play');
		soundboard.play('chime');
	}
	function pause() {
		if (panel === 'play' && world.mode === 'play') void show('pause');
	}
	function toggle() {
		sound = soundboard.set(!sound);
		if (sound) soundboard.play('chime');
		if (panel === 'play') section.focus({ preventScroll: true });
	}
	function drawScene() {
		scene?.draw(reduced, cut, 1 - freeze / recoveryFrames);
	}
	function step() {
		if (cut) {
			cut.elapsed += STEP;
			if (!reduced && cut.elapsed < cut.duration) return;
			cut = undefined;
			if (world.mode === 'clear') {
				void show(run ? 'rift' : 'clear');
				return;
			}
		}
		if (freeze > 0) {
			freeze--;
			if (!freeze && world.knight.hazard) pad.recover(world.knight);
			return;
		}
		const previous = world.boss;
		const k = world.knight;
		stepWorld(world, pad.sample(k));
		heavyReady = soundboard.combat(world, heavyReady);
		if (!reduced && world.mode !== 'fallen') {
			const boss = world.boss;
			if (previous && !boss) {
				const executed = world.events.some(e => e.cue === 'execute');
				cut = { boss: previous, kind: executed ? 'execute' : 'fall', elapsed: 0, duration: 1.05 };
			} else if (boss && (!previous || world.events.some(e => e.cue === 'ascend'))) {
				cut = { boss, kind: previous ? 'ascend' : 'arrival', elapsed: 0, duration: previous ? .8 : 1.1 };
			}
		}
		scene?.effects(reduced);
		soundboard.score(world.mission.sector, world.time, Boolean(world.boss));
		for (const e of world.events) {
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
		if (k.hazard && world.mode === 'play') {
			freeze = recoveryFrames;
			pad.recover(k);
			tip = 'Protected. Release held controls and press again.';
			tipUntil = world.time + world.immune;
		}
		if (world.time > tipUntil || (world.boss && world.boss.phase === 'recover')) tip = '';
		sync();
		if (run) {
			if (world.mode !== 'play') {
				const outcome = resolve(run, world, legacy);
				run = outcome.run;
				storeLegacy(outcome.legacy);
				if (!cut) void show('rift');
			}
			return;
		}
		if (world.mode === 'clear') {
			result = settle(save, world);
			persist(result.save);
			if (!cut) void show('clear');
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
		acc += last ? Math.min((now - last) / 1000, 0.1) * playRate : 0;
		last = now;
		while (acc >= STEP && panel === 'play') {
			acc -= STEP;
			step();
		}
		drawScene();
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
				else if (panel === 'rift') {
					if (!run) void show('title');
					else if (ended(run)) changeRun(null);
				}
				else if (panel === 'armory') void show(armoryReturn);
				else if (panel === 'forge') {
					if (detail && narrow.current) detail = false;
					else void show(forgeReturn);
				}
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
				pad.set(e.code, action, e.timeStamp);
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
			drawScene();
		};
		prefs();
		try {
			const layout = JSON.parse(localStorage.getItem(layoutKey) ?? '{}');
			swapped = layout?.swapped === true;
			large = layout?.large === true;
		} catch {
			// Ignore an unreadable layout independently of the campaign.
		}
		try {
			legacy = parseLegacy(localStorage.getItem(RIFT_KEY));
		} catch {
			riftStorage = false;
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
		const resize = new ResizeObserver(drawScene);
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

{#snippet seal({ w, h, inks }: Blazon)}
	<svg class="seal" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">
		{#each inks as { fill, d }}<path {fill} {d} />{/each}
	</svg>
{/snippet}

{#snippet wings()}
	<svg class="wings" viewBox="0 0 300 36" fill="currentColor" aria-hidden="true">
		<path d="M0 12H124L136 21L101 18Z M64 21H122L137 26L100 25Z M300 12H176L164 21L199 18Z M236 21H178L163 26L200 25Z"/>
		<path d="M150 1L156 12L169 17L156 22L150 35L144 22L131 17L144 12Z"/>
		<path fill="#192339" d="M150 7L154 15L162 17L154 20L150 28L146 20L138 17L146 15Z"/>
		<path fill="#a2ffff" d="M150 11L152 17L150 23L148 17Z"/>
	</svg>
{/snippet}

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
			<span class="telemetry" class:compact={streak >= 2 || !!feedback}>{#if run}R{run.depth} · {run.gold + shards*3}g{:else}{#if world.level.shards.length}◆ {shards}/{world.level.shards.length}　{/if}{seconds}s{/if}</span>
		{:else if panel === 'rift' || run}
			{#if !run && narrow.current}<button class="return" onclick={() => show('title')}>← Title</button>
			{:else}<span class="rift-title">Astral Rift</span>{/if}
			<span class="telemetry">{legacy.echoes} {legacy.echoes === 1 ? 'echo' : 'echoes'}</span>
		{:else}
			{#if narrow.current && (panel === 'forge' || panel === 'chart' || panel === 'armory')}
				{@const dest = panel === 'armory' ? armoryReturn : panel === 'forge' ? forgeReturn : 'title'}
				<button class="return" onclick={() => detail ? detail = false : show(dest)}>← {detail ? 'Ranks' : dest === 'chart' ? 'Star chart' : dest === 'title' ? 'Title' : dest === 'forge' ? 'Forge' : 'Results'}</button>
			{:else}
			<button aria-label="Back to arcade" onclick={onback}>← <span>Back to arcade</span></button>
			{/if}
			<span class="telemetry">★ {marksOf(save)} / {MARKS}</span>
		{/if}
		<button class="sound" aria-pressed={sound} aria-label="Sound {sound ? 'on' : 'off'}" onclick={toggle}>
			<i aria-hidden="true">{sound ? '◖))' : '◖×'}</i> <span>Sound {sound ? 'on' : 'off'}</span>
		</button>
		{#if panel === 'play'}<button class="pause" aria-label="Pause" onclick={pause}><i aria-hidden="true">Ⅱ</i> <span>Pause</span></button>{/if}
	</header>
	<div class="field" class:cinematic={!!cut} class:behind={panel !== 'play'}>
		<canvas bind:this={canvas} aria-label="Side-scrolling knight adventure"></canvas>
		{#if panel === 'play'}
			<div class="objective" class:boss={!!bossName} class:opening>
				<span>{bossName || task.label} <b>{bossAction ? ' · ' + bossAction : bossName ? '' : task.value}</b></span>
				{#if bossName || task.gauge !== null}
					<meter min="0" max="1" value={bossName ? bossHp : task.gauge ?? 0} aria-label={bossName ? 'Boss health' : task.label}></meter>
				{/if}
				{#if bossName}
					<div class="poise" role="meter" aria-label="Stagger" aria-valuenow={pressure} aria-valuemin="0" aria-valuemax="100">
						<i style:width={pressure + '%'}></i>
					</div>
				{/if}
			</div>
			{#if warning || heavyReady || tip || hint}
				<div class="tip" aria-live="polite">{warning || (heavyReady ? 'Release for heavy strike' : tip || hint)}</div>
			{/if}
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
						<button class={action.id} class:charged={action.id === 'attack' && heavyReady} class:waiting={(action.id === 'dash' && !dashReady) || (action.id === 'fire' && !cells)} aria-label={action.label} class:pressed={down.includes(action.id)}
							onpointerdown={(e) => touchStart(e, action.id)} onpointermove={slide} onpointerup={touchEnd}
							onlostpointercapture={touchEnd} onpointercancel={touchEnd} oncontextmenu={(e) => e.preventDefault()}>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
								<path d={action.path} />
							</svg>
							<small>{action.id === 'attack' && heavyReady ? 'Release' : action.label}</small>
						</button>
					{/each}
				</div>
			</div>
		{:else}
			<footer>← → Move　 Space Jump　 X Tap / Hold　 C {fireLabel}　 Shift Dash　 Esc Pause</footer>
		{/if}
	{:else}
		<div class="screen" class:crossing={panel === 'rift' && !run} class:journey={panel === 'rift' && !!run} class:armory={panel === 'armory'} class:atlas={panel === 'chart' || panel === 'forge' || panel === 'armory' || panel === 'rift'} class:title={panel === 'title'} class:overlay={panel === 'pause' || panel === 'clear' || panel === 'fallen'}
			style:--sky={'url(/arcade/' + (panel === 'title' ? 'knight' : run ? KEEPS[biome(run)].theme : panel === 'rift' ? 'citadel' : panel === 'forge' ? 'foundry' : mission.theme) + '.webp)'}>
			{#if panel === 'title'}
				<div class="intro">
					<div class="eyebrow">THE ASTRAL CAMPAIGN</div>
					<h1>Cosmic<br/><strong>Knight</strong></h1>
					{@render wings()}
					<p>{fresh ? 'Breach six keeps and reclaim the stars from the Astral King.' : save.cleared ? 'The crown is yours. Return for missed marks and hidden upgrades.' : mission.slot === SORTIES ? keep.tagline : keep.name}</p>
					<div class="actions">
						<button class="primary" data-first onclick={() => launch(mission)}>
							{fresh && mission === MISSIONS[0] ? 'Enter the ramparts' : 'Launch ' + mission.name}
						</button>
						<button class="rift-link" onclick={() => show('rift')}>
							<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor"/><path d="M12 0L14 10L24 12L14 14L12 24L10 14L0 12L10 10Z" fill="currentColor"/></svg>
							The Astral Rift
						</button>
						<button onclick={() => show('chart')}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9Z M12 8L9 12L12 16L15 12Z"/></svg>Star chart{#if narrow.current}<small>Missions</small>{/if}</button>
						<button onclick={() => show('armory')}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M22 2L20 9L10 17L13 20L11 22L7 18L3 22L1 20L5 16L1 12L3 10L6 13L15 3Z M8 14L9 15L19 5Z"/></svg>Armory{#if narrow.current}<small>Weapons</small>{/if}</button>
						<button onclick={() => show('forge')}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 6H9V4H22V9L17 12V15L21 19V21H5V19L10 15V13Q2 12 1 6Z M4 8L10 11V8Z"/></svg>Forge{#if narrow.current}<small>Skills & charms</small>{/if}</button>
					</div>
					<div class="keys">{visibleTouch ? 'Hold ▶ to move　·　Hold Jump to leap' : 'Arrows to move　·　Space to jump　·　X to attack'}</div>
				</div>
			{:else if panel === 'rift'}
				{#key run}
					<RiftMenu {run} {legacy} initial={save.loadout} onrun={changeRun} onback={() => show('title')} />
				{/key}
			{:else if panel === 'chart'}
				<div class="chart">
					<div class="stripe"><button onclick={() => show('title')}>← Title</button>
						<h2>Star chart</h2><button onclick={() => show('forge')}>Forge　★ {money}</button></div>
					<nav aria-label="Sectors">
						{#each KEEPS as k, i}
							<button class:current={i === sector} disabled={i > save.stage}
								aria-label={k.name} aria-pressed={i === sector} onclick={() => mission = nextIn(i)}>
								{@render seal(sectorCrests[k.theme])}<small>{k.theme}</small>
							</button>
						{/each}
					</nav>
					<div class="vista">
						<div class="eyebrow">Sector {number(sector + 1)}</div>
						<h2>{keep.name}</h2>
						<div class="nodes">
							<svg viewBox="0 0 12 4" preserveAspectRatio="none" aria-hidden="true">
								<polyline points={routePoints} vector-effect="non-scaling-stroke" />
							</svg>
							{#each missionsIn(sector) as m, i}
								{@const open = isOpen(save, m)}
								<button disabled={!open} class:current={m === mission} class:cleared={!!save.log[m.id]}
									style:left={trail[i][0] / 12 * 100 + '%'} style:top={trail[i][1] * 25 + '%'}
									aria-pressed={m === mission} aria-label={m.name} title={m.name} onclick={() => mission = m}>
									{#if m === mission}{@render seal(knight)}{/if}
									<span>
										{#if m.slot === SORTIES}
											<svg viewBox="0 0 16 16" width="22" aria-hidden="true" fill="currentColor">
												<path d="M1 1H4V4H6V1H10V4H12V1H15V7H13V13H15V15H10V10H6V15H1V13H3V7H1Z"/>
											</svg>
										{:else}{number(m.slot + 1)}{/if}
									</span>
									{#if save.log[m.id]}<small>{marks(m)}</small>{/if}
								</button>
							{/each}
						</div>
						<p>{needed ? 'Clear ' + needed + ' more to open the keep' : 'Keep unlocked'} · {save.upgrades.length}/10 upgrades</p>
					</div>
					<div class="brief">
						<div>
							<div class="eyebrow">{GOALS[mission.goal.kind].name}</div>
							<h3>{mission.slot === SORTIES ? BOSSES[wardenOf(sector)].name : mission.name}</h3>
							<p>{mission.brief} {mission.slot === SORTIES ? notes[sector] : ''}</p>
							{#if mission.slot === SORTIES && keep.upgrades.length}
								<small>{keep.upgrades.map((id) => (save.upgrades.includes(id) ? '◆ ' : '◇ ') + UPGRADES[id].name).join('　')}</small>
							{/if}
						</div>
						<div>
							<div class="goals">
								<small class:earned={!!entry}>Clear</small>
								<small class:earned={entry?.par}>Beat {PARS[mission.id]}s</small>
								<small class:earned={entry?.feat}>{FEATS[mission.feat].line}</small>
							</div>
							{#if entry?.best}<p>Best {entry.best.toFixed(2)}s</p>{/if}
							<button class="primary" data-first onclick={() => launch(mission)}>
								{hasBeacon ? 'From beacon' : 'Launch mission'}
							</button>
							{#if hasBeacon}
								<button onclick={() => launch(mission, 'entrance')}>Start at entrance</button>
							{/if}
							<button onclick={() => show('armory')}>Armory · {attack.label}</button>
						</div>
					</div>
				</div>
			{:else if panel === 'armory'}
				<div class="chart">
					<div class="stripe">
						<button data-first onclick={() => show(armoryReturn)}>← {armoryReturn === 'chart' ? 'Star chart' : armoryReturn === 'fallen' ? 'Results' : armoryReturn === 'forge' ? 'Forge' : 'Title'}</button>
						<h2>Armory</h2>
						<button class="primary" onclick={() => launch(mission)}>{armoryReturn === 'fallen' ? 'Retry' : 'Play'} · {mission.name}</button>
					</div>
					<KnightArmory loadout={save.loadout} onchange={(loadout) => {
						persist({ ...save, loadout });
						soundboard.play('chime');
					}} />
				</div>
			{:else if panel === 'forge'}
				<div class="chart">
					{#if !detail || !narrow.current}
					<div class="stripe"><button data-first onclick={() => show(forgeReturn)}>← {forgeReturn === 'title' ? 'Title' : forgeReturn === 'clear' ? 'Results' : 'Star chart'}</button>
						<h2>Forge</h2>
						<button onclick={() => show('armory')}>Armory</button></div>
					<div class="smithy" role="group" aria-label="Forge craft">
						<button aria-pressed={!charms} onclick={() => charms = false}>Mastery <b>{rank}/{thresholds.length}</b></button>
						<button aria-pressed={charms} onclick={() => charms = true}>Charms <b>{save.worn.length}/{slots}</b></button>
					</div>
					{/if}
					{#if !charms}
						<MasteryTree mobile={narrow.current} bind:detail {save} ontoggle={(id, tier, node) => persist(toggleStar(save, id, tier, node))} {rank} {points} marks={marksOf(save)} ontrain={(id, delta) => persist(train(save, id, delta))} />
					{:else}
						<p class="balance">★ {money} available to forge charms · {save.worn.length}/{slots} equipped</p>
						<div class="forge">
							{#each CHARM_IDS as id}
								{@const charm = CHARMS[id]}
								{@const owned = save.owned.includes(id)}
								{@const worn = save.worn.includes(id)}
								<button class:current={worn} disabled={owned ? !worn && save.worn.length === slots : money < charm.cost} onclick={() => equip(id)}>
									{@render seal(charmCrests[id])}
									<strong>{charm.name}</strong> <b>{owned ? worn ? 'Remove' : 'Equip' : '★ ' + charm.cost}</b>
									<small>{charm.line}</small>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<div class="report">
					<div class="insignia">
						{@render wings()}
						{@render seal(panel === 'clear' ? sectorCrests[keep.theme] : knight)}
					</div>
					<div class="eyebrow">{run ? 'Rift ' + run.depth + ' · ' + world.mission.name : number(sector + 1) + ' / ' + mission.name}</div>
					{#if panel === 'pause'}
						<h2>Paused</h2>
						{#if visibleTouch}
							<div class="layout" role="group" aria-label="Touch layout">
								<button aria-pressed={swapped} onclick={() => changeLayout('swap')}>Swap sides {swapped ? '✓' : ''}</button>
								<button aria-pressed={large} onclick={() => changeLayout('large')}>Large controls {large ? '✓' : ''}</button>
							</div>
						{/if}
						<p>{world.mission.brief}</p>
						<details class="field-guide">
							<summary>Controls &amp; combat tips</summary>
							<small>{GUNS[gun].name} · {GUNS[gun].line}</small>
							<small>Hold ↓ on solid ground to brace. Gold shields reflect the next shot, except bombs and mines.</small>
							<small>{#if world.boss}Break cover or counter shots to fill the gold bar. Land a third hit or heavy strike on a staggered boss below 20% health to execute.{:else}Dash just before impact to return a shot. Land {CHAIN_REWARD} hits unhurt to refill a cell.{/if}</small>
							<small>{visibleTouch ? `Slide to aim. Tap ${attack.label} to chain three hits. Hold until the gold star, then release for a heavy strike.` : 'Arrows or WASD move and aim · Space or Z jumps · Tap X or J to chain three hits · Hold and release at the gold star for a heavy strike · C or K fires · Double-tap ←, →, A or D to dash, or press Shift or L'}</small>
							{#if !visibleTouch}<small>Gamepad · Stick or D-pad to move · A jump · X attack · Y fire · B or RB dash</small>{/if}
						</details>
						{#if run}
							<p>{run.gold + shards*3} gold · {run.score} points · {run.mutations.length} mutations</p>
							{#if affix}<small>{affix.name} · {affix.line}</small>{/if}
							{#if run.mutations.length}
								<details><summary>Run build</summary>
									{#each run.mutations as id}<small>{MUTATIONS[id].name} · {MUTATIONS[id].line}</small>{/each}
								</details>
							{/if}
						{:else}<p>{notes[sector]}</p>{/if}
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
							<button class="primary" data-first onclick={() => launch(next)}>{next === mission ? 'Replay' : next.name}</button>
						{/if}
						{#if run}
							{#if abandoning}
								<button onclick={() => changeRun(null)}>End run and lose this build</button>
							{:else}
								<button onclick={() => abandoning = true}>Abandon run</button>
							{/if}
						{:else}
							<button onclick={() => show('chart')}>{panel === 'pause' ? 'Exit to star chart' : 'Star chart'}</button>
							{#if panel === 'pause'}
								<button onclick={() => launch(mission)}>{hasBeacon ? 'Restart from beacon' : 'Restart'}</button>
							{:else if panel === 'clear' && mission.slot !== SORTIES}
								<button onclick={() => launch(mission)}>Replay</button>
							{/if}
							{#if panel !== 'clear' && hasBeacon}
								<button onclick={() => launch(mission, 'entrance')}>Start at entrance</button>
							{/if}
						{/if}
					</div>
				</div>
			{/if}
		</div>
	{/if}
	{#if (panel === 'rift' || run) ? !riftStorage : !persistent}<small class="storage">Storage unavailable. Progress lasts until you close this page.</small>{/if}
</section>

<style>
	.game {
		--display: Cinzel, Georgia, serif;
		--gold: #ffda8b;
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
	header, .actions, .hp {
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
	.screen { font: 15px/1.5 Inter, sans-serif; }
	.title {
		padding-left: 6vw;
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
	.intro { width: min(45vw, 580px); position: relative; z-index: 1; text-align: center; }
	.screen .eyebrow {
		color: var(--gold);
		font-size: clamp(11px, 1.2vw, 14px);
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: .16em;
	}
	.game h1, .game h2, .game h3 {
		font: 700 1em/1.1 var(--display);
		margin: 0;
		text-wrap: balance;
		color: #fff2cd;
	}
	.game h1 {
		font-size: min(9.2vw, 15vh, 118px);
		text-transform: uppercase;
		line-height: .9;
		margin: .22em 0 .06em;
		letter-spacing: -.045em;
		color: #ebf7ff;
		filter: drop-shadow(0 2px #51678f) drop-shadow(0 5px #0b1027);
	}
	h1 strong {
		font-weight: inherit;
		color: transparent;
		background: linear-gradient(#fff8db 18%,#ffd282 48%,#d48a3c 51%,#ffe09c 78%);
		background-clip: text;
	}
	.game h2 { font-size: clamp(26px, 3.4vw, 44px); margin: .4em 0 .2em; }
	.game h3 { font-size: clamp(23px, 2.7vw, 35px); margin: .3em 0; }
	p { max-width: 55ch; margin: .65em 0; }

	.intro p { font-size: clamp(14px, 1.4vw, 18px); margin: .6em auto; max-width: 36ch; text-shadow: 1px 1px 3px black; }
	.keys, small, footer { color: #b5c6de; font-size: 12px; }
	.actions { flex-wrap: wrap; margin: 26px 0 18px; }
	.screen .primary {
		color: #050c21;
		font-weight: bold;
		background: linear-gradient(#fff0b5,#efbb6b);
		border-color: #fff3bb; box-shadow: inset 0 0 0 2px #8e5a32, 0 3px #5b371d;
		min-height: 48px;
		padding-inline: 22px;
	}
	.stripe {
		display: grid;
		align-items: center;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		gap: 10px;
		padding-bottom: 12px;
		border-bottom: 1px solid #a38150;
		margin-bottom: 16px;
	}
	.stripe button:first-child { justify-self: start; }
	.stripe button:last-child { justify-self: end; }
	.stripe h2 { margin: 0; font-size: clamp(22px, 3vw, 36px); }
	.chart, .report { margin: auto; width: min(100%, 1000px); }
	.report {
		background: radial-gradient(ellipse at top,#192445f7, #080d1afc 80%);
		border: 1px solid #cfaa67;
		box-shadow: inset 0 0 0 4px #090e1d, inset 0 0 0 5px #876744, 0 14px 40px #03011088;
		padding: clamp(18px, 3vw, 36px);
	}
	.brief {
		margin-top: 18px;
		display: grid;
		grid-template-columns: 1.4fr 1fr;
		gap: 1.5em;
		align-items: center;
	}
	.brief .primary { display: block; margin: 12px 0 8px; width: 100%; }
	.forge { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
	.forge button { text-align: left; display: grid; grid-template-columns: 48px 1fr auto; align-items: center; column-gap: 9px; }
	.forge b { font-size: 12px; color: var(--gold); }
	.forge small { grid-column: 2/-1; margin-top: .35em; line-height: 1.45; }
	.forge button:disabled { opacity: .7; }
	.overlay { background: #050508a1; }
	.report { max-width: 620px; }
	.game:not([data-phase=play]) header {
		background: linear-gradient(100deg,#080d1d,#192038 52%,#080d1d);
		border-color: #886636;
	}
	.screen { scrollbar-color: #aa8455 #101425; }
	.screen :where(button:not(.primary)) {
		background: linear-gradient(#1a2541f5,#0a1127fa);
		border-color: #76664f;
		box-shadow: inset 0 0 0 2px #090e1e;
	}
	.screen button.current {
		color: #fff4cd;
		background: radial-gradient(ellipse at bottom,#21527b,#121c39);
		border-color: var(--gold);
		box-shadow: inset 0 -2px var(--gold), 0 0 12px #5dcaff35;
	}
	@media (hover:hover) {
		.screen button:enabled:hover { border-color: #abecff; filter: brightness(1.23); }
		.screen .primary:hover { color: #121629; }
	}
	.wings { width: 70%; max-width: 310px; color: var(--gold); }
	.seal { display: block; width: 48px; height: 48px; margin: auto; filter: drop-shadow(0 2px 2px #03020a); }
	.intro .actions { display: grid; grid-template-columns: 1.25fr 1fr 1fr; margin-inline: auto; max-width: 460px; }
	.intro button { display: flex; justify-content: center; align-items: center; gap: 8px; padding: 10px 3px; }
	.intro button svg { width: 18px; color: var(--gold); }
	.rift-title { font: 700 17px var(--display); color: #d4b2ff; }
	.intro .actions .rift-link {
		grid-column: 1/-1;
		background: linear-gradient(110deg,#141830,#392561,#141830);
		font: 700 17px var(--display);
		border-color: #ad8be7;
		color: #f0e6ff;
	}
	.intro .actions .rift-link svg { color: #9fffff; }
	.intro .primary {
		grid-column: 1/-1;
		font: 700 clamp(16px,1.65vw,22px)/1.2 var(--display);
		min-height: 56px;
		margin-bottom: 5px;
	}
	.brief button { width: 100%; }
	.goals { display: flex; flex-wrap: wrap; gap: 4px 16px; }
	.goals small::before { content: '☆ '; }
	.goals .earned::before { content: '★ '; color: var(--gold); }
	.forge .seal { grid-row: span 2; }
	.forge strong { color: #fff0ca; }
	.report { text-align: center; }
	.report p { margin-inline: auto; }
	.report small { display: block; margin-top: 8px; }
	.report .actions { justify-content: center; margin-bottom: 0; }
	.insignia { display: grid; place-items: center; margin-bottom: 10px; }
	.insignia > * { grid-area: 1/1; }
	.insignia .seal { width: 64px; height: 64px; }
	[data-phase=fallen] .report { --gold: #ffa390; border-color: var(--gold); background: radial-gradient(ellipse at top,#422038,#100e1c 76%); }
	[data-phase=fallen] .seal { filter: grayscale(.7) sepia(.6); transform: rotate(-12deg); }
	[data-phase=clear] .seal { filter: drop-shadow(0 0 9px #ffd46177); }
	@media (prefers-reduced-motion:no-preference) {
		.intro, .report, .chart { animation: reveal .23s ease-out; }
		@keyframes reveal { from { opacity: .85; translate: 0 4px; } }
		.screen button { transition: filter .14s, border-color .14s; }
		.screen button:active:enabled { translate: 0 2px; }
	}
	.field { position: relative; min-height: 0; overflow: hidden; }
	.cinematic .objective, .cinematic .tip { visibility: hidden; }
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
	.poise { height: 3px; background: #443449; }
	.poise i { display: block; height: 100%; background: #ffc460; }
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
	.touchplay .field:has(.boss) { grid-template-rows: 38px minmax(0, 1fr) 36px; }
	.touchplay .objective.boss { width: 100%; max-width: 30rem; }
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
	.moves button { border-radius: 40%; -webkit-tap-highlight-color: transparent; }
	.moves svg { width: clamp(20px, 5.8vw, 26px); justify-self: center; margin-bottom: 3px; }
	.pads small { color: inherit; font-size: clamp(11px, 2.8vw, 13px); line-height: 1.2; }
	.pads .jump { background: #15466d; border-color: #8adfff; }
	.pads .attack { background: #632642; border-color: #ff7fa2; }
	.pads .dash { color: #ffda89; border-color: #c69554; }
	.pads .fire { color: #99ffed; border-color: #48c8c7; }
	.pads .attack.charged { background: #ffda74; color: #341b0d; border-color: #fff5cd; box-shadow: inset 0 3px #fff1ad; }
	.pads .waiting { color: #a3afc5; border-color: #394561; background: #101828; }
	.pads .pressed { background: #bdefff; color: #061426; border-color: white; box-shadow: inset 0 3px #518caa; }
	.up { grid-area: 1/2; } .left { grid-area: 2/1; } .down { grid-area: 3/2; } .right { grid-area: 2/3; }
	.storage { position: absolute; bottom: 2px; left: 8px; z-index: 6; background: #050508; }
	@media (max-width: 540px) {
		.chain { font-size: 11px; margin-right: auto; min-width: 52px; }
		.telemetry.compact { display: none; }
		.dash-gem { font-size: 18px; }
	}
	@media (max-width: 920px) {
		.intro button:not(.primary) { gap: 4px; font-size: 12px; white-space: nowrap; }
		.intro button svg { width: 14px; }
	}
	@media (max-width: 760px) {
		.game { font-size: 13px; }
		.screen { padding: 18px 5vw 32px; }
		header { gap: 6px; font-size: 12px; }
		.sound span, nav small { display: none; }
		.sound { min-width: 38px; font-size: 16px; }
		.hp { display: grid; gap: 1px; }
		.hp span { max-width: 30vw; flex-wrap: wrap; }
		.brief { grid-template-columns: 1fr; gap: 12px; }
		.forge { grid-template-columns: 1fr; }
		.forge button { padding: 9px; }
		nav .seal { width: 32px; height: 32px; }
		.stripe { grid-template-columns: auto 1fr; gap: 5px; }
		.stripe h2 { grid-area: 1/1/2/-1; text-align: center; margin-bottom: 4px; }
		.intro .primary { min-height: 46px; }
		.insignia .seal { width: 44px; height: 44px; }
		.stripe button { padding: 8px; }
		.actions { gap: 6px; margin: 16px 0 10px; }
		.report .actions button { padding-inline: 12px; }
		.report .actions .primary { width: 100%; }
		.actions button { flex-grow: 1; }
		.intro { width: 100%; }
		.keys { font-size: 11px; }
	}
	@media (max-aspect-ratio: 4/5) {
		.title {
			align-content: safe end;
			padding-top: min(30vh, 64vw);
			background: linear-gradient(0deg,#050508 14%,#080922d9 42%,transparent 70%), var(--sky) 78% top / auto 66% no-repeat, #050508;
		}
		.game h1 { font-size: min(18vw, 10vh); }
		.intro { width: 100%; }
	}
	@media (orientation: landscape) and (max-height: 560px), (orientation: landscape) and (pointer: coarse) {
		header { padding-block: 0; }

		.title { padding-block: 10px; background-position: center, center, center 18%; }
		.intro { width: min(58%, 510px); }
		.game h1 { font-size: min(12vh,10vw); margin-top: .1em; }
		.intro .wings, .insignia { display: none; }
		.intro p { font-size: 12px; max-width: 48ch; }
		.intro .actions { margin-block: 6px; gap: 5px; }
		.intro .primary { min-height: 44px; margin: 0; }
		.actions { margin: 10px 0; }
		.report .actions .primary { width: auto; }
		.game h2 { font-size: 28px; }
		.report { padding: 12px 22px; max-width: 760px; }
		.report small { margin-top: 4px; }
		.report .actions { margin-block: 8px 0; }
		.report .layout { justify-content: center; }
		.report .layout button { flex: 0 1 180px; }
		.overlay { padding-block: 10px; }
		.report p { margin-block: .3em; }
		.keys { display: none; }
	}
	@media (orientation: landscape) {
		.touchplay {
			--pad: clamp(144px, min(20vw, 43dvh), 190px);
			grid-template: minmax(0, 1fr) / minmax(0, 1fr);
		}
		.touchplay.large { --pad: clamp(156px, min(24vw, 51dvh), 218px); }
		.touchplay header {
			position: absolute;
			inset: 0 0 auto;
			background: linear-gradient(#050715e8, #05071566 75%, transparent);
			border: 0;
			text-shadow: 0 1px 3px black;
		}
		.touchplay header button { padding: 4px; }
		.touchplay .sound span, .touchplay .pause span { display: none; }
		.touchplay .field { grid-area: 1 / 1; display: block; }
		.touchplay .objective, .touchplay .tip {
			position: absolute;
			transform: translateX(-50%);
			background: #080d20b8;
			text-shadow: 0 1px 2px black;
			padding: 4px 8px;
			border-radius: 3px;
		}
		.touchplay .objective {
			top: max(6px,env(safe-area-inset-top));
			z-index: 5;
			max-width: 38%;
		}
		.touchplay .tip {
			max-width: calc(100% - 2 * var(--pad) - var(--inset-left) - var(--inset-right) - 12px);
			bottom: max(8px,env(safe-area-inset-bottom));
		}
		.touchplay .pads {
			position: absolute;
			inset: auto 0 0;
			z-index: 3;
			background: none;
			border: 0;
			pointer-events: none;
		}
		.directions, .moves { pointer-events: auto; }
		.touchplay .pads button { font-size: 19px; opacity: .76; text-shadow: 0 1px 2px #000; }
		.touchplay .pads button.pressed, .touchplay .pads button.charged { opacity: 1; text-shadow: none; }
		.touchplay .directions { background: radial-gradient(circle,#060d1955 0 63%,#95bded66 64% 65%,transparent 66%); }
		.touchplay .pads small { font-size: 12px; }
		.touchplay .moves svg { width: 22px; }
	}
	@media (orientation: landscape) and (max-width: 740px) {
		.touchplay .telemetry, .touchplay .dash-gem { display: none; }
		.touchplay .sound { margin-left: auto; }
		.touchplay .chain { position: absolute; top: 44px; left: var(--inset-left); }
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
		.game .forge button { overflow-wrap: anywhere; }
	}
	@media (max-width: 360px) {
		.intro button svg { display: none; }
		.intro button:not(.primary) { font-size: 11px; }
		.game .telemetry { font-size: 11px; }
	}
	.screen .stripe button:not(.primary), .intro .actions button:not(.primary):not(.rift-link),
	nav button, .forge button:not(.current), .report .actions button:not(.primary) {
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}
	.screen .stripe button:first-child { padding-left: 0; }
	.screen .stripe { border-color: #a8875a66; }
	.screen .stripe button:not(.primary):hover, .intro .actions button:not(.primary):hover,
	nav button:enabled:hover, .forge button:enabled:hover, .report .actions button:not(.primary):hover { color: #ffda94; }


	.screen .primary {
		background: linear-gradient(90deg,#4c1029,#a9223d 30%,#a9223d 70%,#4c1029);
		color: #fff2c0;
		text-shadow: 0 2px #420d20;
		font-family: var(--display);
		border: 1px solid #ffdc86;
		box-shadow: inset 0 0 0 3px #461326, inset 0 0 0 4px #d59754, 0 3px #301125;
	}
	.screen .primary:enabled:hover { color: white; background-color: #91203c; }
	.screen .primary:focus-visible { outline: 3px solid #98ffff; outline-offset: 3px; }
	.intro .primary::before, .intro .primary::after {
		content: '';
		width: clamp(18px, 5vw, 54px);
		height: 18px;
		background: linear-gradient(#fff6bc 50%,#d19a4b 50%);
		clip-path: polygon(0 38%,20% 38%,20% 0,27% 0,31% 33%,85% 33%,100% 50%,85% 67%,31% 67%,27% 100%,20% 100%,20% 62%,0 62%);
	}
	.intro .primary::after { transform: scaleX(-1); }
	.intro .actions { gap: 4px; }
	.intro .actions .rift-link {
		background: linear-gradient(90deg,transparent,#2c2057 40% 60%,transparent);
		border-image: linear-gradient(90deg,transparent,#bb96ff,transparent) 1;
		border-width: 1px 0;
		box-shadow: none;
	}
	.intro .actions button:not(.primary) { font-family: var(--display); color: #ffe6ae; }
	.intro .actions .rift-link:not(.primary) { color: #ede1ff; }
	.screen .report {
		background:
			linear-gradient(135deg,#ecc477 10px,transparent 11px),
			linear-gradient(225deg,#ecc477 10px,transparent 11px),
			linear-gradient(45deg,#ecc477 10px,transparent 11px),
			linear-gradient(315deg,#ecc477 10px,transparent 11px),
			linear-gradient(#231831f5,#080c1bf7);
	}
	.field-guide { margin: 14px auto; max-width: 52ch; }
	.field-guide summary { cursor: pointer; color: var(--gold); font: 700 14px var(--display); }
	.field-guide small { text-align: left; font-size: 14px; }
	.report .actions button:not(.primary) { font-family: var(--display); }
	@media(max-width:640px) { .screen { font-size: 14px; } }
	.screen.atlas { background: #100e1d; padding-block: 16px 30px; }
	.screen.armory {
		background: linear-gradient(#0b0817c9,#110b1dda 56%,#0b0817f5),url('/arcade/throne.webp') center / cover;
		align-content: start;
		padding-top: clamp(16px, 5vh, 52px);
	}
	.screen.journey { background: linear-gradient(#100b1ca6,#0c081aeb 40%,#0c081af5),var(--sky) center / cover; }
	.screen.crossing {
		background: linear-gradient(90deg,#08081af5,#09071bb8 42%,#07061b26),var(--sky) center / cover;
	}
	.armory .chart { width: min(100%,1120px); }
	.armory .stripe { border: none; }
	.armory .stripe h2 { font-size: clamp(26px,4.5vw,56px); text-shadow: 0 3px #572b26; }
	@media(max-width:760px) {
		.screen.crossing { background: linear-gradient(#0a081a65,#09081bf2 52%),var(--sky) center top / auto 100%; }
	}
	.armory .stripe .primary { padding-inline: 14px; }
	@media (max-width: 760px) {
		.screen.armory { padding-top: 12px; }
		.armory .stripe .primary { padding-inline: 8px; }
	}
	.atlas .stripe { margin: 0; padding: 0 0 8px; }
	.atlas .stripe h2 { font-size: clamp(22px, 3vw, 32px); margin: 0; }
	.atlas .stripe button { font-family: var(--display); color: #ffe2a4; }
	nav { display: grid; grid-template-columns: repeat(6,minmax(0,1fr)); background: #1b182c; }
	nav button { padding: 6px 0; }
	nav small { display: block; font: 700 13px var(--display); }
	.atlas nav button.current { background: #72223b; box-shadow: inset 0 -3px #ffc86a; }
	nav button:disabled { opacity: .68; }
	nav button:disabled .seal { filter: grayscale(1); }
	.vista {
		text-align: center;
		background: linear-gradient(#100b20aa,transparent 38%,#100e1d 99%),var(--sky) center / cover;
		padding: 18px 3% 0;
		text-shadow: 0 2px 2px #100b20, 0 0 6px #100b20;
	}
	.vista h2 { margin: 0; font-size: clamp(21px, 4vw, 40px); }
	.vista p, .balance { margin: 0 auto; text-align: center; color: #ffdf9c; padding: 12px 0; }
	.nodes {
		position: relative;
		height: 208px;
		margin-top: 26px;
	}
	.nodes > svg { position: absolute; width: 100%; height: 100%; inset: 0; pointer-events: none; }
	.nodes polyline { fill: none; stroke: #ffe5a3; stroke-dasharray: 5 5; stroke-width: 3; }
	.vista .nodes button {
		position: absolute;
		transform: translate(-50%, -50%);
		width: min(16.66%, 72px);
		height: 52px;
		padding: 0;
		background: none;
		border: none;
		box-shadow: none;
		opacity: 1;
		font: bold 16px 'Plex Mono',monospace;
	}
	.nodes span {
		display: grid;
		place-items: center;
		margin: auto;
		width: 38px;
		height: 38px;
		color: #fff7cf;
		background: #3f3150;
		border: 3px solid #ffce79;
		box-shadow: 0 0 0 3px #160f27, 0 6px #160f27;
	}
	.nodes button:disabled span { color: #b6a8bd; background: #211e33; border-color: #675774; }
	.nodes .cleared span { background: #12665e; }
	.nodes button:enabled:hover span, .nodes .current span { background: #ffcb65; color: #25132b; border-color: #ffefab; }
	.nodes .seal, .nodes small { position: absolute; left: 50%; translate: -50%; }
	.nodes .seal { bottom: calc(50% + 16px); width: 52px; height: 44px; }
	.nodes small { top: calc(50% + 22px); color: #ffce67; }
	.atlas .brief { border-top: 1px solid #886448; padding: 18px 2% 0; }
	.atlas .brief button:not(.primary) { font-family: var(--display); border: none; background: none; box-shadow: none; }
	.smithy { display: flex; justify-content: center; background: #22182a; }
	.smithy button { flex: 1; color: #ddc9b5; font: 700 clamp(14px,2vw,19px) var(--display); }
	.atlas .smithy button { border: 0; background: none; box-shadow: none; padding: 12px 4px; }
	.atlas .smithy button[aria-pressed=true] { background: #762239; box-shadow: inset 0 -3px #ffce67; color: #fff0b8; }
	.smithy b { margin-left: 6px; font: 14px 'Plex Mono',monospace; }
	.atlas .forge button { border-bottom: 1px solid #57404b; }
	@media (max-width: 760px) {
		.atlas .brief { margin-top: 0; padding-top: 10px; }
		.atlas nav small { display: none; }
		.atlas .stripe { grid-template-columns: 1fr auto 1fr; }
		.atlas .stripe h2 { grid-area: auto; font-size: 19px; }
		.atlas .stripe button { font-size: 12px; padding-inline: 0; }
		.nodes span { width: 33px; height: 33px; font-size: 14px; }
		.vista { padding-inline: 0; }
		.vista p { font-size: 12px; }
	}
	@media(max-width:760px) {
		.game .crossing :global(.bar button), .game .atlas .stripe > button:first-child { display:none; }
		.game .atlas .stripe { grid-template-columns: 1fr auto; }
		.game .atlas .stripe h2 { text-align:left; }
		.game .atlas { align-content:start; padding-top:8px; }
		.game header .return { font-size:14px; min-height:48px; }
		.game .intro .actions button:has(small) { display:flex; flex-direction:column; gap:2px; font-size:14px; min-height:68px; padding:5px 0; }
		.intro .actions small { font:12px Inter,sans-serif; color:#decfd4; }
	}
</style>
