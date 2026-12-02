<script lang="ts">
	import { onMount, tick } from 'svelte';
	import UpgradeIcon from './UpgradeIcon.svelte';
	import ArcadeEmblem from './ArcadeEmblem.svelte';
	import { checkpoint, createGame, step, STEP, END_DELAY, encounterCard, BOSS_NAME, LIVES, dashReadiness, type DashReadiness, type Game, type Input, type Outcome, type Power, type Reached, type Next } from '#lib/arcade/sim.ts';
	import { createView, fit, draw, drawAttract, hullPainter, type HullPainter, type View } from '#lib/arcade/render.ts';
	import { ATTACK_TELL, PLANETS, isPlanetId, type PlanetId } from '#lib/arcade/planets.ts';
	import { SHIPS, SHIP_IDS, type ShipId } from '#lib/arcade/ships.ts';
	import { createAudio, soundSettings, type SoundSettings } from '#lib/arcade/audio.ts';
	import { insert, loadBoard, qualifies, reachLabel, saveBoard, toInitials, type Board, type ScoreEntry } from '#lib/arcade/scores.ts';
	import {
		TREE,
		UPGRADES,
		deposit,
		earned,
		loadProgress,
		offer,
		purchaseShip,
		refund,
		saveProgress,
		selectShip,
		skillState,
		take,
		unlock,
		type Picks,
		type Progress,
		type Skill,
		type UpgradeId
	} from '#lib/arcade/progress.ts';

	let { onback }: { onback: () => void } = $props();

	type Result = { outcome: Outcome; score: number; reached: Reached; dust: number; planet?: PlanetId };
	type ScoreOrigin = { kind: 'pilot' } | { kind: 'report'; result: Result; place: number };

	/** What the visitor sees. The game simulation lives apart, in `game`. */
	type Experience =
		| { kind: 'title' | 'pilot' | 'loadout' | 'wallet' | 'paused' | 'leave' }
		| { kind: 'settings' | 'sound' | 'controls'; from: 'pilot' | 'paused' }
		| { kind: 'scores' | 'record'; from: ScoreOrigin }
		| { kind: 'tree' }
		| { kind: 'hangar' }
		| { kind: 'playing' }
		/** Between formations: the run waits while the pilot picks one of `choices`. */
		| { kind: 'upgrade' }
		| { kind: 'initials'; result: Result }
		| { kind: 'results' | 'report'; result: Result; place: number };

	type Held = 'left' | 'right' | 'up' | 'down' | 'fire';
	const KEYS: Partial<Record<string, Held>> = {
		ArrowLeft: 'left',
		KeyA: 'left',
		ArrowRight: 'right',
		KeyD: 'right',
		ArrowUp: 'up',
		KeyW: 'up',
		ArrowDown: 'down',
		KeyS: 'down',
		Space: 'fire'
	};

	let experience = $state<Experience>({ kind: 'title' });
	let board = $state<Board>({ entries: [], persistent: true });
	let sound = $state<SoundSettings>(soundSettings());
	let touch = $state(false);
	let status = $state('');
	let initials = $state('');
	let initialsError = $state('');
	let knob = $state({ x: 0, y: 0 });
	let progress = $state<Progress>({ dust: 0, unlocked: [], persistent: true });
	let shopId = $state<UpgradeId>(TREE[0].id);
	let selectedSkill = $derived(TREE.find((skill) => skill.id === shopId)!);
	let scoreIndex = $state(0);
	const WORDMARK = [
		[
			'╭███╸ ╭███╮ ╭████ █╲ ╱█ ╺███╸ ╭███╸',
			'██    ██ ██ ╰███╮ ██╳██   █   ██   ',
			'██    ██ ██     █ ██ ██   █   ██   ',
			'╰███╸ ╰███╯ ████╯ ██ ██ ╺███╸ ╰███╸'
		],
		[
			'╭███╮ ╭███╮ ╭███╸ ╭███╮ ████╮ ╺████',
			'██ ██ ██ ██ ██    ██ ██ ██ ██ ██━━╸',
			'██━██ ██╲╯  ██    ██━██ ██ ██ ██   ',
			'██ ██ ██ ╲╸ ╰███╸ ██ ██ ████╯ ╺████'
		]
	] as const;
	let inspectedShip = $state<ShipId>('basic');
	let selectedShip = $derived(progress.fleet?.selected ?? 'basic');
	let combat = $state(false);
	let splitActive = $state(false);
	let actionReady = $state(true);
	let dash = $state.raw<DashReadiness>({ kind: 'unavailable' });
	let shipAction = $derived(selectedShip === 'twin' ? (splitActive ? 'Fuse' : 'Split') : selectedShip === 'dodger' ? 'Evade' : '');
	/** This run's picks and the offer waiting on the pilot, if any. Both reset with every run. */
	let picks = $state<Picks>({});
	let choices = $state<UpgradeId[]>([]);
	/** Keys held through the formation's last shot must not pick a card the moment it appears. */
	let offerAt = 0;
	const OFFER_ARM = 450;

	let session: HTMLDivElement | undefined;
	let screenEl: HTMLDivElement | undefined;
	let canvasEl: HTMLCanvasElement | undefined;
	let portraitEl: HTMLCanvasElement | undefined = $state();
	/** The hangar portrait's painter, made again whenever the hangar mounts a fresh canvas. */
	let portrait: { canvas: HTMLCanvasElement; paint: HullPainter } | undefined;
	let stickEl: HTMLDivElement | undefined;
	let titleEl: HTMLElement | undefined = $state();
	/** How far down the screen the title's words reach, so the attract cast can stand clear of them. */
	let titleReach = 0;

	// Owned by the loop, never rendered by Svelte.
	let game: Game | null = null;
	let view: View | null = null;
	let raf = 0;
	let last = 0;
	let acc = 0;
	const held = new Set<Held>();
	let lastTap: { direction: Exclude<Held, 'fire'>; time: number } | null = null;
	let pendingDash: { x: number; y: number } | undefined;
	let pendingSpecial = false;
	let stickDirection: Exclude<Held, 'fire'> | null = null;
	function clearInput() {
		held.clear();
		lastTap = null;
		pendingDash = undefined;
		pendingSpecial = false;
	}
	const stick = { x: 0, y: 0, id: -1, cx: 0, cy: 0, r: 1 };
	const audio = createAudio();

	let reduce: MediaQueryList | null = null;
	let coarse: MediaQueryList | null = null;
	const reduced = () => reduce?.matches ?? false;


	async function focusPanel() {
		await tick();
		const target = screenEl?.querySelector<HTMLElement>('[data-autofocus]') ?? screenEl?.querySelector<HTMLElement>('.panel button');
		target?.focus({ preventScroll: true });
	}

	async function toTitle() {
		game = null;
		choices = [];
		clearInput();
		releaseStick();
		board = loadBoard();
		progress = loadProgress();
		status = '';
		experience = { kind: 'title' };
		await tick();
		await focusPanel();
	}

	function start() {
		// Each hull starts with its own flight profile and no upgrades from earlier runs.
		progress = loadProgress();
		game = createGame((Math.random() * 2 ** 31) | 0, undefined, selectedShip);
		picks = {};
		choices = [];
		combat = false;
		splitActive = false;
		actionReady = true;
		dash = { kind: 'unavailable' };
		acc = 0;
		last = performance.now();
		clearInput();
		releaseStick();
		status = encounterStatus(game, { wave: 1, formation: 1 });
		experience = { kind: 'playing' };
		audio.play('select');
		screenEl?.focus({ preventScroll: true });
	}

	function pause() {
		if (experience.kind !== 'playing' && experience.kind !== 'upgrade') return;
		clearInput();
		releaseStick();
		audio.music('none');
		experience = { kind: 'paused' };
		status = 'Paused.';
		void focusPanel();
	}

	function resume() {
		if (experience.kind !== 'paused' || !game) return;
		if (choices.length) {
			showOffer();
			return;
		}
		last = performance.now();
		acc = 0;
		experience = { kind: 'playing' };
		status = '';
		screenEl?.focus({ preventScroll: true });
	}

	function openOffer() {
		choices = offer(progress.unlocked, picks, Math.random, !!game && game.lives < LIVES);
		showOffer();
	}

	function showOffer() {
		clearInput();
		releaseStick();
		const names = choices.map((id) => UPGRADES[id].name);
		status = `Choose ${names.slice(0, -1).join(', ')} or ${names.at(-1)}.`;
		offerAt = performance.now();
		experience = { kind: 'upgrade' };
		void focusPanel();
	}

	function choose(id: UpgradeId) {
		if (experience.kind !== 'upgrade' || !game || !choices.includes(id)) return;
		if (performance.now() - offerAt < OFFER_ARM) return;
		picks = take(game, picks, id);
		choices = [];
		status = game.stage.kind === 'banner' ? encounterStatus(game, game.stage.next) : UPGRADES[id].name;
		audio.play('select');
		last = performance.now();
		acc = 0;
		experience = { kind: 'playing' };
		screenEl?.focus({ preventScroll: true });
	}

	function finish(g: Game) {
		if (g.stage.kind !== 'ended') return;
		const base = { outcome: g.stage.outcome, score: g.score, reached: g.reached };
		const id = g.stage.boss?.id;
		const result: Result = { ...base, dust: earned(base), ...(isPlanetId(id) && { planet: id }) };
		// Banked before initials, so skipping or leaving never loses it.
		progress = saveProgress(deposit(loadProgress(), result.dust));
		game = null;
		choices = [];
		audio.music('none');
		board = loadBoard();
		status = qualifies(board.entries, result.score) ? 'New high score.' : `${result.outcome === 'victory' ? 'Victory' : 'Game over'}. Score ${result.score}.`;
		initials = '';
		initialsError = '';
		experience = qualifies(board.entries, result.score) ? { kind: 'initials', result } : { kind: 'results', result, place: -1 };
		void focusPanel();
	}

	function saveInitials(raw: string | null) {
		if (experience.kind !== 'initials') return;
		const result = experience.result;
		if (raw === null) {
			status = '';
			experience = { kind: 'results', result, place: -1 };
			void focusPanel();
			return;
		}
		const tag = toInitials(raw);
		if (!tag) {
			initialsError = 'Use three letters or numbers.';
			return;
		}
		const entry: ScoreEntry = {
			initials: tag,
			score: result.score,
			reached: checkpoint(result.reached),
			victory: result.outcome === 'victory',
			at: Date.now(),
			run: 9,
			...(result.planet && { planet: result.planet })
		};
		const next = insert(loadBoard().entries, entry);
		board = saveBoard(next.entries);
		audio.play('select');
		status = '';
		experience = { kind: 'results', result, place: next.place };
		void focusPanel();
	}

	function showTree() {
		progress = loadProgress();
		shopId = TREE[0].id;
		experience = { kind: 'tree' };
		status = 'Choose a run upgrade to unlock.';
		void focusPanel();
	}

	function showHangar() {
		progress = loadProgress();
		inspectedShip = selectedShip;
		experience = { kind: 'hangar' };
		status = 'Choose a ship.';
		void focusPanel();
	}

	function shipOwned(id: ShipId) {
		return id === 'basic' || Boolean(progress.fleet?.unlocked.includes(id));
	}

	function equipShip(id: ShipId) {
		const current = loadProgress();
		const bought = purchaseShip(current, id);
		const next = selectShip(bought, id);
		if (next === current) return;
		progress = saveProgress(next);
		status = `${SHIPS[id].name} equipped.`;
		audio.play('select');
		void focusPanel();
	}

	const nodeName = (id: UpgradeId) => UPGRADES[id].name;

	function nodeState(skill: Skill): string {
		switch (skillState(progress, skill.id)) {
			case 'owned': return 'Unlocked';
			case 'open': return `${skill.cost} stardust`;
			case 'short': return `Need ${skill.cost - progress.dust} more stardust`;
		}
	}

	function buy(skill: Skill) {
		const state = skillState(progress, skill.id);
		if (state !== 'open') {
			status = state === 'owned' ? `${nodeName(skill.id)} is already unlocked.` : `${nodeName(skill.id)}: ${nodeState(skill)}.`;
			return;
		}
		progress = saveProgress(unlock(loadProgress(), skill.id));
		audio.play('select');
		status = `${nodeName(skill.id)} unlocked for future runs.`;
		void focusPanel();
	}

	function refundAll() {
		if (!progress.unlocked.length) return;
		progress = saveProgress(refund(loadProgress()));
		audio.play('select');
		status = `Upgrade shop refunded. ${progress.dust} stardust.`;
		void focusPanel();
	}

	function showScores(from: ScoreOrigin = { kind: 'pilot' }) {
		board = loadBoard();
		scoreIndex = from.kind === 'report' ? Math.min(Math.max(0, from.place), Math.max(0, board.entries.length - 1)) : 0;
		menu({ kind: 'scores', from });
	}

	function menu(next: Experience) {
		experience = next;
		status = '';
		void focusPanel();
	}

	function back() {
		switch (experience.kind) {
			case 'title': return onback();
			case 'pilot':
			case 'results': return void toTitle();
			case 'record': return menu({ kind: 'scores', from: experience.from });
			case 'scores': return menu(experience.from);
			case 'loadout': return menu({ kind: 'pilot' });
			case 'wallet':
			case 'tree':
			case 'hangar': return menu({ kind: 'loadout' });
			case 'playing':
			case 'upgrade': return pause();
			case 'paused': return resume();
			case 'leave': return menu({ kind: 'paused' });
			case 'settings': return menu({ kind: experience.from });
			case 'controls':
			case 'sound': return menu({ kind: 'settings', from: experience.from });
			case 'initials': return saveInitials(null);
			case 'report': return menu({ ...experience, kind: 'results' });
		}
	}

	function setSound(next: Partial<SoundSettings>) {
		sound = audio.set(next);
		audio.play('select');
	}

	const toggleMute = () => setSound({ muted: !sound.muted });

	function directionTap(direction: Exclude<Held, 'fire'>) {
		const now = performance.now();
		if (lastTap?.direction === direction && now - lastTap.time < 350) {
			pendingDash = { x: direction === 'left' ? -1 : direction === 'right' ? 1 : 0, y: direction === 'up' ? -1 : direction === 'down' ? 1 : 0 };
			lastTap = null;
		} else lastTap = { direction, time: now };
	}

	function input(): Input {
		let x = stick.x;
		let y = stick.y;
		if (held.has('left')) x -= 1;
		if (held.has('right')) x += 1;
		if (held.has('up')) y -= 1;
		if (held.has('down')) y += 1;
		return { x, y, fire: touch || held.has('fire') };
	}

	const POWER_NAME: Record<Power, string> = { rapid: 'Rapid fire', spread: 'Spread shot', dash: 'Dash' };

	function encounterStatus(g: Game, next: Next) {
		const card = encounterCard(g, next, touch);
		return `${card.title}. ${card.tell}`;
	}

	function drain(g: Game) {
		const said: string[] = [];
		for (const e of g.events) {
			switch (e.kind) {
				case 'shot':
				case 'hit':
				case 'kill':
					audio.play(e.kind);
					break;
				case 'down':
					audio.play('down');
					said.push(e.lives > 0 ? `Ship lost. ${e.lives} ${e.lives === 1 ? 'life' : 'lives'} left.` : 'Ship lost.');
					break;
				case 'banner':
					audio.play('banner');
					said.push(encounterStatus(g, e.next));
					break;
				case 'formationCleared':
					break;
				case 'cleared':
					audio.play('cleared');
					break;
				case 'lockedAim':
					said.push('Aim locked. Leave the marked lane.');
					break;
				case 'cometMarked':
					said.push('Comet marked. Move sideways out of the lane.');
					break;
				case 'anomaly':
					audio.play('banner');
					said.push(PLANETS[e.planet].advice);
					break;
				case 'planetAttack':
					audio.play('banner');
					said.push(ATTACK_TELL[e.attack]);
					break;
				case 'planetOpen':
					said.push('Fire at the open core.');
					break;
				case 'split':
					splitActive = e.active;
					said.push(e.active ? 'Twin hulls split. Two guns, shared lives.' : 'Twin hulls fused.');
					break;
				case 'evade':
					said.push('Evading.');
					break;
				case 'bossPhase':
					audio.play('bossPhase');
					said.push(`${BOSS_NAME[e.boss]} shifts.`);
					break;
				case 'bossDown':
					audio.play('bossDown');
					said.push(`${BOSS_NAME[e.boss]} falls.`);
					break;
				case 'felled':
					audio.play('cleared');
					break;
				case 'power':
					said.push(`${POWER_NAME[e.power]} level ${e.level}, ${Math.round(e.seconds)} seconds.`);
					break;
				case 'shielded':
					audio.play('blocked');
					said.push(e.left > 0 ? `Shield took the hit. ${e.left} left.` : 'Shield took the hit. Shield down until the wave is cleared.');
					break;
				case 'faded':
					said.push(`${POWER_NAME[e.power]} ended.`);
					break;
				case 'blocked':
					audio.play('blocked');
					break;
				case 'ended':
					audio.play(e.outcome === 'victory' ? 'victory' : 'defeat');
					break;
			}
		}
		g.events.length = 0;
		if (g.stage.kind === 'ended') status = g.stage.outcome === 'victory' ? 'Victory.' : 'Signal lost.';
		else if (g.stage.kind === 'banner' && said.length) status = encounterStatus(g, g.stage.next);
		else if (said.length) status = said.join(' ');
	}

	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		if (!view || !canvasEl) return;
		const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
		last = now;
		const x = experience;
		if (x.kind === 'playing' && game) {
			fit(view, canvasEl, touch);
			acc = Math.min(acc + dt, 0.25);
			let cleared = false;
			while (acc >= STEP && !cleared) {
				step(game, { ...input(), dash: pendingDash, special: pendingSpecial }, STEP);
				pendingDash = undefined;
				pendingSpecial = false;
				acc -= STEP;
				cleared = game.events.some((e) => e.kind === 'formationCleared');
			}
			combat = game.stage.kind === 'wave' || game.stage.kind === 'boss';
			drain(game);
			const readiness = dashReadiness(game);
			if (readiness.kind !== dash.kind || 'side' in readiness || 'charge' in readiness) dash = readiness;
			if (game.frame.id === 'dodger' || game.frame.id === 'twin') {
				actionReady = game.frame.cooldown <= 0 && (game.frame.id !== 'dodger' || game.dash.remaining <= 0);
			}
			if (cleared && game.stage.kind === 'banner') openOffer();
			audio.music(game.stage.kind === 'boss' ? 'boss' : 'waves');
			draw(view, game, touch);
			if (game.stage.kind === 'ended' && game.stage.t >= END_DELAY) finish(game);
		} else {
			if (x.kind === 'title') {
				fit(view, canvasEl);
				drawAttract(view, now / 1000, titleReach);
			}
			if (x.kind === 'hangar' && portraitEl) {
				if (portrait?.canvas !== portraitEl) {
					const paint = hullPainter(portraitEl);
					portrait = paint ? { canvas: portraitEl, paint } : undefined;
				}
				portrait?.paint(inspectedShip, now / 1000, view.reduced);
			}
			if (x.kind === 'title' || x.kind === 'scores' || x.kind === 'tree' || x.kind === 'hangar') audio.music('title');
		}
	}

	// Measure the settled title so its orbit art clears the menu.
	$effect(() => {
		const el = titleEl;
		if (!el) return;
		const measure = () => {
			const last = el.lastElementChild as HTMLElement | null;
			titleReach = last && el.offsetHeight ? (last.offsetTop + last.offsetHeight) / el.offsetHeight : 0;
		};
		const watch = new ResizeObserver(measure);
		watch.observe(el);
		for (const part of el.children) watch.observe(part);
		return () => {
			watch.disconnect();
			titleReach = 0;
		};
	});

	function startLoop() {
		if (raf) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	}

	function stopLoop() {
		cancelAnimationFrame(raf);
		raf = 0;
	}

	/** Arrow keys move between menu rows, like the site index. */
	function moveFocus(dir: 1 | -1) {
		const rows = [...(screenEl?.querySelectorAll<HTMLButtonElement>('.panel .menu button:not(:disabled)') ?? [])];
		if (rows.length === 0) return;
		const i = rows.findIndex((row) => row === document.activeElement);
		const next = i < 0 ? (dir > 0 ? 0 : rows.length - 1) : (i + dir + rows.length) % rows.length;
		rows[next]?.focus();
		audio.play('move');
	}

	function onKeyDown(e: KeyboardEvent) {
		// The site index shortcut stays asleep while the arcade owns the screen.
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			e.stopImmediatePropagation();
			return;
		}
		if (e.key === 'Escape') {
			// Preventing the keydown keeps the dialog from closing itself.
			e.preventDefault();
			e.stopImmediatePropagation();
			back();
			return;
		}
		const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
		if (!typing && e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey) {
			toggleMute();
			return;
		}
		if (experience.kind === 'upgrade') {
			// A key held from the fight would otherwise repeat into the focused card.
			if (e.repeat) {
				e.preventDefault();
				return;
			}
			const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
			const id = n ? choices[Number(n[1]) - 1] : undefined;
			if (id) {
				e.preventDefault();
				choose(id);
				return;
			}
		}
		if (experience.kind === 'playing') {
			if (e.code === 'KeyP') {
				e.preventDefault();
				pause();
				return;
			}
			if (e.code === 'KeyX' && shipAction && !e.metaKey && !e.ctrlKey && !e.altKey) {
				e.preventDefault();
				if (!e.repeat) pendingSpecial = true;
				return;
			}
			const k = KEYS[e.code];
			if (!k) return;
			e.preventDefault();
			touch = false;
			if (k !== 'fire' && !e.repeat && !held.has(k)) directionTap(k);
			held.add(k);
			return;
		}
		if (!typing && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
			e.preventDefault();
			moveFocus(e.key === 'ArrowDown' ? 1 : -1);
		}
	}

	function onKeyUp(e: KeyboardEvent) {
		const k = KEYS[e.code];
		if (k) held.delete(k);
	}

	function releaseStick() {
		stick.x = 0;
		stick.y = 0;
		stick.id = -1;
		stickDirection = null;
		knob = { x: 0, y: 0 };
	}

	function stickMove(e: PointerEvent) {
		if (e.pointerId !== stick.id) return;
		let dx = e.clientX - stick.cx;
		let dy = e.clientY - stick.cy;
		const d = Math.hypot(dx, dy);
		if (d > stick.r) {
			dx = (dx / d) * stick.r;
			dy = (dy / d) * stick.r;
		}
		knob = { x: dx, y: dy };
		const dead = 0.14;
		const m = Math.min(1, d / stick.r);
		const k = m < dead ? 0 : (m - dead) / (1 - dead) / (m || 1);
		stick.x = (dx / stick.r) * k;
		stick.y = (dy / stick.r) * k;
		const direction = m < 0.35 ? null : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
		if (direction && direction !== stickDirection && stickDirection === null) directionTap(direction);
		stickDirection = direction;
	}

	function stickDown(e: PointerEvent) {
		if (!stickEl || experience.kind !== 'playing' || stick.id !== -1) return;
		e.preventDefault();
		const box = stickEl.getBoundingClientRect();
		stick.id = e.pointerId;
		stick.cx = box.left + box.width / 2;
		stick.cy = box.top + box.height / 2;
		stick.r = box.width * 0.36;
		stickEl.setPointerCapture?.(e.pointerId);
		stickMove(e);
	}

	function stickUp(e: PointerEvent) {
		if (e.pointerId === stick.id) releaseStick();
	}

	function dashToward(side: -1 | 1) {
		if (experience.kind === 'playing' && dash.kind === 'ready') pendingDash = { x: side, y: 0 };
	}

	/** Bumpers fire on press so a thumb gets the dash at once; a pointer's later click is ignored. */
	function bumperDown(e: PointerEvent, side: -1 | 1) {
		e.preventDefault();
		dashToward(side);
	}

	function bumperClick(e: MouseEvent, side: -1 | 1) {
		if (e.detail === 0) dashToward(side);
	}

	function onInitials(e: Event & { currentTarget: HTMLInputElement }) {
		const clean = e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
		e.currentTarget.value = clean;
		initials = clean;
		initialsError = '';
	}

	/** A run that has not ended in victory, named by where it stopped. */
	const stoppedAt = (r: Reached) => (typeof r === 'string' ? BOSS_NAME[r].toLowerCase() : `wave ${r}`);
	const pad = (n: number) => String(n).padStart(6, '0');

	onMount(() => {
		reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
		coarse = window.matchMedia('(pointer: coarse)');
		const sleep = () => {
			if (document.hidden) pause();
		};
		const blur = () => pause();
		const anyTouch = (e: PointerEvent) => {
			if (e.pointerType === 'touch') touch = true;
		};
		touch = coarse.matches;
		if (canvasEl) view = createView(canvasEl, reduced());
		void toTitle();
		startLoop();
		const motion = () => {
			if (view) view.reduced = reduced();
		};
		window.addEventListener('keydown', onKeyDown, { capture: true });
		window.addEventListener('keyup', onKeyUp, { capture: true });
		window.addEventListener('blur', blur);
		document.addEventListener('visibilitychange', sleep);
		reduce.addEventListener('change', motion);
		session?.addEventListener('pointerdown', anyTouch);
		stickEl?.addEventListener('pointerdown', stickDown);
		stickEl?.addEventListener('pointermove', stickMove);
		stickEl?.addEventListener('pointerup', stickUp);
		stickEl?.addEventListener('pointercancel', stickUp);
		stickEl?.addEventListener('lostpointercapture', stickUp);
		return () => {
			window.removeEventListener('keydown', onKeyDown, { capture: true });
			window.removeEventListener('keyup', onKeyUp, { capture: true });
			window.removeEventListener('blur', blur);
			document.removeEventListener('visibilitychange', sleep);
			reduce?.removeEventListener('change', motion);
			session?.removeEventListener('pointerdown', anyTouch);
			stickEl?.removeEventListener('pointerdown', stickDown);
			stickEl?.removeEventListener('pointermove', stickMove);
			stickEl?.removeEventListener('pointerup', stickUp);
			stickEl?.removeEventListener('pointercancel', stickUp);
			stickEl?.removeEventListener('lostpointercapture', stickUp);
			stopLoop();
			audio.dispose();
		};
	});
</script>

{#snippet soundRows()}
	<li>
		<button type="button" aria-pressed={!sound.muted} onclick={toggleMute}>sound: {sound.muted ? 'off' : 'on'}</button>
	</li>
	{#if !sound.muted}
		<li>
			<button type="button" aria-pressed={sound.music} onclick={() => setSound({ music: !sound.music })}>music: {sound.music ? 'on' : 'off'}</button>
		</li>
		<li>
			<button type="button" aria-pressed={sound.effects} onclick={() => setSound({ effects: !sound.effects })}>effects: {sound.effects ? 'on' : 'off'}</button>
		</li>
	{/if}
{/snippet}

{#snippet dustLine()}
	<p class="dust"><span aria-hidden="true">✦</span> {progress.dust} stardust</p>
{/snippet}

{#snippet storageNote()}
	{#if !board.persistent || !progress.persistent}
		<p class="note">Storage unavailable. Progress lasts for this visit.</p>
	{/if}
{/snippet}

{#snippet bumper(side: -1 | 1)}
	<button
		type="button"
		class="bumper"
		data-side={side < 0 ? 'left' : 'right'}
		data-dash={dash.kind === 'dashing' ? (dash.side === side ? 'lit' : 'cooling') : dash.kind}
		style:--charge={dash.kind === 'cooling' ? dash.charge : dash.kind === 'dashing' ? 0 : 1}
		aria-label={side < 0 ? 'Dash left' : 'Dash right'}
		aria-disabled={dash.kind !== 'ready'}
		onpointerdown={(e) => bumperDown(e, side)}
		onclick={(e) => bumperClick(e, side)}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d={side < 0 ? 'M12 4 4 12l8 8M20 4l-8 8 8 8' : 'M12 4l8 8-8 8M4 4l8 8-8 8'} />
		</svg>
		<span class="charge" aria-hidden="true"></span>
	</button>
{/snippet}

<div bind:this={session} class="arcade" class:touch data-phase={experience.kind} data-combat={combat}>
	<header class="bar">
		{#if experience.kind === 'playing'}
			<span class="brand" aria-hidden="true">{combat ? 'COSMIC ARCADE' : ''}</span>
			<div class="actions">
				{#if combat && shipAction && !touch}
					<span class="action-hint">X {shipAction.toLowerCase()}{!actionReady ? ' · cooling' : ''}</span>
				{/if}
				<button type="button" class="bar-pause" aria-keyshortcuts="Escape P" onclick={pause}>Pause</button>
			</div>
		{/if}
	</header>

	<div class="well">
		<div class="screen" bind:this={screenEl} tabindex="-1">
			<canvas bind:this={canvasEl} aria-hidden="true"></canvas>

			{#if experience.kind === 'title'}
				<section class="panel title" aria-labelledby="arcade-title" bind:this={titleEl}>
					<h2 id="arcade-title" class="logo" aria-label="Cosmic Arcade">
						{#each WORDMARK as word}
							<span class="logo-word" aria-hidden="true">{#each word as row}<span>{row}</span>{/each}</span>
						{/each}
					</h2>
					<div class="title-art"><ArcadeEmblem kind="eye" /></div>
					<nav class="title-nav" aria-label="Arcade menu">
						<ul class="menu launch-menu">
							<li><button class="primary" type="button" data-autofocus onclick={start}>Start <span class="play-mark" aria-hidden="true"></span></button></li>
							<li><button type="button" onclick={() => menu({ kind: 'pilot' })}>Pilot menu</button></li>
							<li><button type="button" onclick={onback}>Back to arcade</button></li>
						</ul>
					</nav>
				</section>
			{:else if experience.kind === 'pilot' || experience.kind === 'loadout' || experience.kind === 'settings' || experience.kind === 'sound' || experience.kind === 'controls' || experience.kind === 'leave'}
				<section class="panel interruption" aria-label={{ pilot: 'Pilot menu', loadout: 'Loadout', settings: 'Settings', sound: 'Sound', controls: 'Flight controls', leave: 'Leave run' }[experience.kind]}>
					<ul class="menu outcome-menu">
						{#if experience.kind === 'pilot'}
							<li><button type="button" onclick={() => menu({ kind: 'loadout' })}>Loadout</button></li>
							<li><button type="button" onclick={() => showScores()}>High scores</button></li>
							<li><button type="button" onclick={() => menu({ kind: 'settings', from: 'pilot' })}>Settings</button></li>
						{:else if experience.kind === 'loadout'}
							<li><button type="button" onclick={showHangar}>Hangar</button></li>
							<li><button type="button" onclick={showTree}>Upgrade shop</button></li>
							<li><button type="button" onclick={() => menu({ kind: 'wallet' })}>Stardust</button></li>
						{:else if experience.kind === 'settings'}
							{@const from = experience.from}
							<li><button type="button" onclick={() => menu({ kind: 'sound', from })}>Sound</button></li>
							<li><button type="button" onclick={() => menu({ kind: 'controls', from })}>Flight controls</button></li>
						{:else if experience.kind === 'sound'}
							{@render soundRows()}
						{:else if experience.kind === 'controls'}
							<li>{touch ? 'Drag the stick to fly' : 'Arrows or WASD to fly'}</li>
							<li>{touch ? 'Guns fire automatically' : 'Space to fire'}</li>
							<li>{touch ? 'Collect D, then tap a dash arrow' : 'Collect D, then double-tap a direction'}</li>
						{:else}
							<li><button type="button" onclick={start}>Restart run</button></li>
							<li><button type="button" onclick={() => toTitle()}>Quit to title</button></li>
							<li><button type="button" onclick={onback}>Back to arcade</button></li>
						{/if}
						<li><button type="button" onclick={back}>Back</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'wallet'}
				<section class="panel" aria-label="Stardust">
					{@render dustLine()}
					{@render storageNote()}
					<ul class="menu outcome-menu">
						{#if progress.unlocked.length}<li><button type="button" onclick={refundAll}>Refund shop unlocks</button></li>{/if}
						<li><button type="button" onclick={back}>Back</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'scores'}
				{@const from = experience.from}
				<section class="panel station" aria-label="High scores">
					<ArcadeEmblem kind="relay" />
					{#if board.entries.length}
						<select class="selector" aria-label="High scores by rank" bind:value={scoreIndex} data-autofocus>
							{#each board.entries as entry, i}
								<option value={i}>{i + 1}. {entry.initials}</option>
							{/each}
						</select>
						<ul class="menu">
							<li><button class="primary" type="button" onclick={() => menu({ kind: 'record', from })}>{pad(board.entries[scoreIndex].score)} points ▸</button></li>
							<li><button type="button" onclick={back}>Back</button></li>
						</ul>
					{:else}
						<p class="tag">No scores recorded yet.</p>
						<ul class="menu"><li><button type="button" data-autofocus onclick={back}>Back</button></li></ul>
					{/if}
				</section>
			{:else if experience.kind === 'record'}
				{@const entry = board.entries[scoreIndex]}
				<section class="panel station" aria-label="Score details">
					<p class="tag">{entry.initials}</p>
					<p class="score">{pad(entry.score)}</p>
					<p class="tag">Reached {reachLabel(entry)}</p>
					<ul class="menu"><li><button type="button" onclick={back}>Back</button></li></ul>
				</section>
			{:else if experience.kind === 'tree'}
				{@const selection = skillState(progress, shopId)}
				<section class="panel station" aria-label="Upgrade shop">
					<UpgradeIcon id={shopId} />
					<select class="selector" aria-label="Run upgrade to unlock" bind:value={shopId} data-autofocus>
						{#each TREE as skill}<option value={skill.id}>{nodeName(skill.id)}</option>{/each}
					</select>
					<p class="tag">{UPGRADES[shopId].text}</p>
					<ul class="menu">
						<li><button class="primary" type="button" disabled={selection !== 'open'} onclick={() => buy(selectedSkill)}>
							{selection === 'open' ? `Unlock for ${selectedSkill.cost} stardust` : nodeState(selectedSkill)}
						</button></li>
						<li><button type="button" onclick={back}>Back</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'hangar'}
				{@const hull = SHIPS[inspectedShip]}
				{@const owned = shipOwned(inspectedShip)}
				{@const equipped = selectedShip === inspectedShip}
				<section class="panel station" aria-label="Hangar">
					<canvas class="hull-portrait" bind:this={portraitEl} aria-hidden="true"></canvas>
					<select class="selector" aria-label="Ship" bind:value={inspectedShip} data-autofocus>
						{#each SHIP_IDS as id}<option value={id}>{SHIPS[id].name}</option>{/each}
					</select>
					<p class="tag">{'action' in hull && !touch ? '[X] ' : ''}{hull.description}</p>
					<ul class="menu">
						<li><button class="primary" type="button" disabled={equipped || (!owned && progress.dust < hull.cost)} onclick={() => equipShip(inspectedShip)}>
							{equipped ? 'Equipped' : owned ? 'Equip ship' : progress.dust < hull.cost ? `Need ${hull.cost - progress.dust} more stardust` : `Unlock for ${hull.cost} stardust`}
						</button></li>
						<li><button type="button" onclick={back}>Back</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'upgrade'}
				<section class="panel upgrade" aria-labelledby="arcade-upgrade">
					<h2 id="arcade-upgrade">Choose an upgrade</h2>
					<ul class="menu choices">
						{#each choices as id, i (id)}
							{@const up = UPGRADES[id]}
							<li>
								<button type="button" data-autofocus={i === 0 ? true : undefined} aria-keyshortcuts={String(i + 1)} onclick={() => choose(id)}>
									<span class="choice-icon"><UpgradeIcon {id} /></span>
									<span class="choice-copy">
										<span class="choice-name">{up.name}</span>
										<span class="what">{up.text}</span>
									</span>
									{#if !touch}<kbd class="key" aria-hidden="true">{i + 1}</kbd>{/if}
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{:else if experience.kind === 'paused'}
				<section class="panel interruption" aria-labelledby="arcade-paused">
					<header class="pause-head">
						<h2 id="arcade-paused">Paused</h2>
						<ArcadeEmblem kind="pause" />
					</header>
					<ul class="menu outcome-menu">
						<li class="wide"><button class="primary" type="button" data-autofocus onclick={resume}>Resume <span class="play-mark" aria-hidden="true"></span></button></li>
						<li><button type="button" onclick={() => menu({ kind: 'settings', from: 'paused' })}>Settings</button></li>
						<li><button type="button" onclick={() => menu({ kind: 'leave' })}>Leave run</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'initials'}
				<section class="panel transmission" aria-labelledby="arcade-initials">
					<div class="report-content">
						<h2 id="arcade-initials">New high score</h2>
					</div>
					<div class="report-art"><ArcadeEmblem kind="relay" /></div>
					<form
						class="initials"
						onsubmit={(e) => {
							e.preventDefault();
							saveInitials(initials);
						}}
					>
						<label for="arcade-initials-input">{initialsError || 'Initials (3 letters or digits)'}</label>
						<input
							id="arcade-initials-input"
							data-autofocus
							value={initials}
							oninput={onInitials}
							maxlength="3"
							autocomplete="off"
							autocapitalize="characters"
							spellcheck="false"
							inputmode="text"
							aria-invalid={initialsError !== ''}
						/>
						<ul class="menu">
							<li><button class="primary" type="submit" disabled={toInitials(initials) === null}>Save</button></li>
							<li><button type="button" onclick={() => saveInitials(null)}>Skip</button></li>
						</ul>
					</form>
				</section>
			{:else if experience.kind === 'results'}
				{@const r = experience.result}
				<section class="panel transmission" class:win={r.outcome === 'victory'} aria-labelledby="arcade-results">
					<div class="report-content">
						<h2 id="arcade-results">{r.outcome === 'victory' ? 'The Unwritten is unmade' : 'Signal lost'}</h2>
						<p class="score">{pad(r.score)}</p>
					</div>
					<div class="report-art"><ArcadeEmblem kind={r.outcome === 'victory' ? 'victory' : 'lost'} /></div>
					<ul class="menu outcome-menu">
						<li class="wide"><button class="primary" type="button" data-autofocus onclick={start}>Play again <span class="play-mark" aria-hidden="true"></span></button></li>
						<li><button type="button" onclick={() => menu({ kind: 'report', result: r, place: experience.kind === 'results' ? experience.place : -1 })}>Run report</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'report'}
				{@const r = experience.result}
				{@const place = experience.place}
				<section class="panel" aria-label="Run report">
					<p class="tag">Reached {r.planet ? BOSS_NAME[r.planet] : stoppedAt(r.reached)}</p>
					<p class="dust">+{r.dust} stardust</p>
					<ul class="menu outcome-menu">
						<li><button type="button" onclick={() => showScores({ kind: 'report', result: r, place })}>High scores</button></li>
						<li><button type="button" onclick={() => toTitle()}>Title</button></li>
					</ul>
				</section>
			{/if}
		</div>
	</div>

	<footer class="foot">
		<div class="pad">
			<div class="stick" bind:this={stickEl} class:live={touch && experience.kind === 'playing'} aria-hidden="true">
				<span class="knob" style:transform="translate({knob.x}px, {knob.y}px)"></span>
			</div>
			{#if experience.kind === 'playing' && touch}
				<div class="dash-pair">{@render bumper(-1)}{@render bumper(1)}</div>
			{/if}
		</div>
		{#if experience.kind === 'playing' && combat && touch && shipAction}
			<div class="flight-actions">
				<button class="ship-action" type="button" aria-disabled={!actionReady} aria-label={!actionReady ? `${shipAction} · cooling` : undefined} onclick={() => { if (actionReady) pendingSpecial = true; }}>
					{shipAction}{#if !actionReady}<span aria-hidden="true">◷</span>{/if}
				</button>
			</div>
		{/if}
		{#if !touch && combat && experience.kind === 'playing'}
			<p class="hint">Esc pauses</p>
		{/if}
	</footer>

	<p class="sr-only" aria-live="polite">{status}</p>

</div>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		padding: 0;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}

	/* The arcade wears the site's own palette: near-black ground, cream type, visor colours as accents. */
	.arcade {
		--chrome: 1px solid var(--cream);
		--rule: color-mix(in srgb, var(--cream) 24%, var(--ground));
		--muted: color-mix(in srgb, var(--cream) 64%, var(--ground));
		--bright: var(--amber);
		--signal: var(--sage);
		--glitch: 1px 0 var(--coral), -1px 0 var(--teal);
		--display: ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace;
		box-sizing: border-box;
		width: 100vw;
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: max(0.75rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
			max(0.75rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
		border: 0;
		background: var(--ground);
		color: var(--cream);
		font: inherit;
		overflow: hidden;
		overscroll-behavior: contain;
	}

	.arcade {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 0.75rem;
	}

	.arcade:not([data-phase='playing']) {
		grid-template-rows: minmax(0, 1fr);
	}
	.arcade:not([data-phase='playing']) :is(.bar, .foot) { display: none; }
	.arcade[data-combat='false'] .dash-pair { visibility: hidden; }
	.arcade:not([data-phase='playing'], [data-phase='title']) .screen > canvas { visibility: hidden; }

	/* The title settles onto the screen the reveal just landed. */
	.arcade[data-phase='title'] .panel {
		animation: settle 0.22s ease-out;
	}

	@keyframes settle {
		from {
			opacity: 0;
		}
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		width: min(100%, 62rem);
		margin-inline: auto;
		font-size: 0.8rem;
	}

	.brand {
		font: 700 0.8rem/1 var(--display);
		letter-spacing: 0.16em;
		white-space: nowrap;
		text-shadow: var(--glitch);
	}

	.actions {
		display: flex;
		flex-shrink: 0;
		gap: 0.5rem;
	}

	.actions button { white-space: nowrap; }

	.touch .actions button {
		min-width: 2.75rem;
		min-height: 2.75rem;
	}

	@media (max-width: 26rem) {
		.bar { gap: 0.35rem; }
		.brand { font-size: 0.7rem; letter-spacing: 0.08em; }
		.actions { gap: 0.3rem; }
		.actions button { font-size: 0.72rem; }
		.arcade[data-phase='playing']:not(.touch) .brand { display: none; }
		.arcade[data-phase='playing']:not(.touch) .actions { margin-inline-start: auto; }
	}

	.actions button,
	.menu button {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0.2rem 0.4rem;
		letter-spacing: inherit;
	}

	.actions button {
		border: 1px solid var(--rule);
	}

	.actions button:hover,
	.actions button:focus-visible {
		border-color: var(--cream);
		text-shadow: var(--glitch);
	}

	.well {
		container-type: size;
		display: grid;
		place-items: center;
		min-height: 0;
	}

	/* One cabinet for every phase: a cream rule split by the visor's two edge colours, as on the homepage. */
	.screen {
		container-type: inline-size;
		position: relative;
		width: min(100cqw, 75cqh);
		aspect-ratio: 3 / 4;
		border: var(--chrome);
		box-shadow:
			2px 0 var(--coral),
			-2px 0 var(--teal);
		background: var(--ground);
		outline: none;
	}

	.screen > canvas {
		display: block;
		width: 100%;
		height: 100%;
		cursor: default;
		image-rendering: auto;
	}

	/* The menu can use the cabinet's full height on a phone. The playfield keeps its 3:4 scale. */
	.arcade:is([data-phase='title'], [data-phase='hangar'], [data-phase='tree'], [data-phase='scores'], [data-phase='initials'], [data-phase='results']) .screen {
		width: min(100cqw, 42rem, 106cqh);
		height: min(100cqh, 52rem);
		aspect-ratio: auto;
	}

	.arcade:is([data-phase='hangar'], [data-phase='tree']) .screen {
		width: min(100cqw, 58rem);
	}

	.arcade[data-phase='title'] .screen {
		width: min(100cqw, 46rem);
		height: min(100cqh, 49rem);
		overflow: hidden;
		isolation: isolate;
	}

	.arcade:is([data-phase='title']) .screen > canvas {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: min(100%, 75cqh);
		height: auto;
		aspect-ratio: 3 / 4;
		transform: translateX(-50%);
	}

	.panel {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: safe center;
		gap: 0.75rem;
		padding: clamp(1rem, 5cqw, 2.5rem);
		overflow: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;
		scrollbar-color: var(--rule) var(--ground);
		text-align: center;
		font-size: clamp(13px, 3.6cqw, 15px);
		line-height: 1.45;
		background: var(--ground);
	}

	/* The title lets the attract scene show through. */
	.panel.title {
		background: color-mix(in srgb, var(--ground) 84%, transparent);
	}

	.panel > * { flex-shrink: 0; }

	.panel.title {
		--signal: color-mix(in srgb, var(--sage) 70%, var(--cream));
		display: grid;
		grid-template-areas: 'logo' 'art' 'menu';
		grid-template-columns: minmax(0, 1fr);
		align-content: safe center;
		justify-content: normal;
		justify-items: center;
		gap: clamp(0.75rem, 3cqw, 1.5rem);
		padding: clamp(1rem, 5cqw, 2.5rem);
		text-align: center;
	}

	.title-art {
		grid-area: art;
		max-width: 100%;
		--eye-glyph: clamp(6.5px, 2.72cqw, 17px);
	}

	.title-nav {
		grid-area: menu;
		width: min(100%, 27rem);
		min-width: 0;
	}

	/* Headings follow the homepage: small, uppercase, widely tracked, split by the visor's edges. */
	.panel h2 {
		margin: 0;
		font: 400 clamp(0.95rem, 3.8cqw, 1.2rem)/1.25 var(--display);
		letter-spacing: 0.16em;
		text-transform: uppercase;
		text-wrap: balance;
		text-shadow: var(--glitch);
	}

	.panel h2.logo {
		grid-area: logo;
		display: grid;
		justify-items: center;
		gap: 0.42em;
		font: 700 clamp(9px, 4cqw, 19px)/1 var(--display);
		letter-spacing: 0;
		text-wrap: nowrap;
		text-shadow: none;
	}

	.logo-word {
		display: grid;
		color: var(--cream);
		text-shadow: var(--glitch);
		white-space: pre;
	}

	.logo-word:last-child { color: color-mix(in srgb, var(--amber) 70%, var(--cream)); }

	.tag,
	.hint,
	.note {
		margin: 0;
		color: var(--sage);
	}

	.hint,
	.note {
		font-size: 0.82em;
	}

	@media (prefers-reduced-motion: reduce) {
		.arcade[data-phase='title'] .panel { animation: none; }
		.bar, .foot { transition: none; }
	}

	.dust {
		margin: 0;
		color: var(--bright);
	}

	.dust span {
		color: var(--cream);
	}

	.station {
		--upgrade-icon-size: 6rem;
		--upgrade-icon-glyph: 1rem;
		--emblem-glyph: clamp(6px, 2cqw, 12px);
	}
	.station .selector, .station .menu { width: min(100%, 19rem); }
	.station .tag { max-width: 35ch; }
	.selector {
		padding: 0.65rem 0.8rem;
		border: 1px solid var(--rule);
		background: var(--ground);
		color: var(--cream);
		font: inherit;
	}
	.selector:focus-visible { outline: 2px solid var(--amber); }
	.hull-portrait { width: min(40cqw, 28dvh, 14rem); aspect-ratio: 1; }

	.panel.upgrade {
		--signal: var(--amber);
		gap: 0.75rem;
	}

	.menu.choices {
		align-self: stretch;
		gap: 0.3rem;
		min-width: 0;
		margin: 0.75rem 0;
	}

	.choices li { min-width: 0; }

	.choices li button {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		height: 100%;
		min-height: 4.85rem;
		padding: 0.65rem;
		border: 1px solid transparent;
		border-block-start-color: var(--rule);
		color: var(--cream);
	}

	.choice-icon {
		--upgrade-icon-size: clamp(2.25rem, 10cqw, 3.4rem);
		--upgrade-icon-glyph: clamp(0.58rem, 2.5cqw, 0.92rem);
	}

	.choice-copy {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.25em;
		font: 400 0.85rem/1.4 var(--display);
	}

	.choice-name {
		font: 400 clamp(0.9rem, 3.6cqw, 1.05rem)/1.2 var(--display);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		text-wrap: balance;
	}

	.choices .key {
		align-self: start;
		color: var(--bright);
		font: 400 0.8rem/1 var(--display);
	}

	.choices .key::before { content: '[' / ''; color: var(--muted); }
	.choices .key::after { content: ']' / ''; color: var(--muted); }

	.choices .what { color: var(--muted); }

	.touch .menu button { min-height: 2.75rem; }

	@container (min-width: 31rem) {
		.menu.choices {
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.75rem;
		}

		.choices li button {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			align-items: start;
			padding: 1rem 0.85rem 0.85rem;
		}

		.choice-icon {
			--upgrade-icon-size: 5.1rem;
			--upgrade-icon-glyph: 1.05rem;
			justify-self: center;
		}

		.choices .key {
			position: absolute;
			inset: 0.6em 0.6em auto auto;
		}
	}

	.panel.transmission {
		--signal: var(--coral);
		display: grid;
		grid-template-areas: 'report' 'art' 'options';
		grid-template-columns: minmax(0, 1fr);
		align-content: safe center;
		align-items: center;
		justify-content: normal;
		gap: clamp(1rem, 4.5cqw, 2rem);
		text-align: left;
	}

	.panel.transmission.win { --signal: var(--teal); }

	.report-content {
		grid-area: report;
		display: grid;
		gap: 0.5em;
		min-width: 0;
		color: var(--muted);
		font: 400 0.88rem/1.45 var(--display);
	}

	.report-art {
		grid-area: art;
		--emblem-glyph: clamp(7px, 2.5cqw, 13px);
		display: grid;
		place-items: center;
		min-width: 0;
		padding-block: 0.4rem;
	}

	.transmission > .menu,
	.transmission > .initials { grid-area: options; }

	.score {
		margin: 0.2em 0 0.1em;
		color: var(--cream);
		font: 400 clamp(1.9rem, 8cqw, 3rem)/1 var(--display);
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.08em;
		text-shadow: 2px 0 var(--coral), -2px 0 var(--teal);
	}

	@container (min-width: 34rem) {
		.panel.transmission {
			grid-template-areas: 'report art' 'options options';
			grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		}

		.report-art { --emblem-glyph: min(1.9cqw, 12px); }
	}

	.menu {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.1em;
		margin: 0.4em 0;
		padding: 0;
		list-style: none;
		min-width: 11em;
	}

	.menu button {
		width: 100%;
		min-height: 2.35rem;
		text-align: left;
		padding: 0.35em 0.6em;
		position: relative;
		cursor: pointer;
	}

	/* Text rows carry the homepage's cursor: a '>' that appears on the row you are on. */
	:is(.launch-menu, .outcome-menu, .station .menu, .initials .menu) button {
		padding-inline-start: 1.6em;
	}

	:is(.launch-menu, .outcome-menu, .station .menu, .initials .menu) button::before {
		content: '>' / '';
		position: absolute;
		left: 0.55em;
		opacity: 0;
	}

	:is(.launch-menu, .outcome-menu, .station .menu, .initials .menu) button:is(:hover, :focus-visible, .primary):not(:disabled)::before {
		opacity: 1;
	}

	.menu.launch-menu { width: min(100%, 20rem); margin: 0 auto; }

	.menu.outcome-menu {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		width: min(100%, 30rem);
		min-width: 0;
		gap: 0.15rem 0.75rem;
		margin: 0;
	}

	.transmission .menu.outcome-menu { width: min(100%, 33rem); }

	.pause-head {
		--emblem-glyph: clamp(6px, 2cqw, 12px);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4em;
		width: min(100%, 30rem);
		padding-block-end: 0.6rem;
		margin-block-end: 0.4rem;
		border-block-end: 1px solid var(--rule);
		text-align: left;
	}

	.menu .wide { grid-column: 1 / -1; }

	.outcome-menu button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 100%;
		gap: 0.5em;
		font: 400 clamp(0.85rem, 3.6cqw, 0.95rem)/1.2 var(--display);
		text-transform: lowercase;
	}

	.launch-menu button {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.6rem;
		font: 400 clamp(0.83rem, 3.8cqw, 1rem)/1.2 var(--display);
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.play-mark {
		width: 0;
		height: 0;
		border-block: 0.34em solid transparent;
		border-left: 0.5em solid currentColor;
	}

	/* The main action is the same text row, boxed in cream rule and always showing its cursor. */
	.menu button.primary {
		border: 1px solid var(--cream);
		color: var(--cream);
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}

	.outcome-menu .primary,
	.launch-menu .primary { min-height: 2.9rem; }



	.menu button:hover,
	.menu button:focus-visible {
		background: color-mix(in srgb, var(--cream) 7%, transparent);
		text-shadow: var(--glitch);
	}

	.choices li button:hover {
		border-color: var(--rule);
		color: var(--cream);
	}

	.choices li button:focus-visible { border-color: var(--rule); }

	.arcade button { -webkit-tap-highlight-color: transparent; }

	.menu button:focus-visible, .actions button:focus-visible {
		outline: 2px solid var(--cream);
		outline-offset: -3px;
	}

	.menu button:disabled,
	.menu button.primary:disabled {
		color: var(--muted);
		border-color: var(--rule);
		border-style: dashed;
		background: none;
		text-shadow: none;
		cursor: default;
	}

	.menu button:disabled::before { opacity: 0; }

	.initials {
		display: grid;
		justify-items: start;
		gap: 0.6rem;
		font: 400 0.9rem/1.4 var(--display);
	}

	.initials label {
		color: var(--cream);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.initials input {
		width: 6.3em;
		min-height: 2.75rem;
		padding: 0.15em 0;
		border: 1px solid var(--cream);
		caret-color: var(--bright);
		background: var(--ground);
		color: var(--cream);
		font: 400 1.5rem/1 var(--display);
		letter-spacing: 0.28em;
		text-indent: 0.28em;
		text-align: center;
		text-transform: uppercase;
	}

	.initials input:focus-visible {
		outline: none;
		box-shadow:
			2px 0 var(--coral),
			-2px 0 var(--teal);
	}

	.initials .menu {
		flex-direction: row;
		gap: 0.6rem;
		min-width: 0;
		margin: 0.25em 0 0;
	}

	.initials .menu button { min-width: 6rem; }

	@media (max-width: 26rem) and (max-height: 43rem) {
		.arcade {
			padding-inline: max(0.6rem, env(safe-area-inset-left)) max(0.6rem, env(safe-area-inset-right));
		}

		.arcade { gap: 0.45rem; }
		.panel { padding: 0.65rem; }

		.panel.title { gap: 0.55rem; }
		.panel h2.logo { font-size: clamp(9px, 3.9cqw, 15px); }
		.title-art { --eye-glyph: clamp(6.5px, 2.5cqw, 10px); }

		.panel.transmission { gap: 0.55rem; }

	}

	@media (max-height: 31rem) and (min-width: 31rem) {
		.arcade[data-phase='title'] .screen { width: min(100cqw, 55rem); }
		.panel.title {
			grid-template-areas: 'logo art' 'menu art';
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: center;
			gap: 0.5rem;
			padding: 0.75rem;
		}
		.panel h2.logo { font-size: min(1.5cqw, 12px); }
		.title-art { --eye-glyph: min(1.36cqw, 11px); }

		.arcade:is([data-phase='scores'], [data-phase='initials'], [data-phase='results']) .screen {
			width: min(100cqw, 39rem);
		}
		.panel.transmission { gap: 0.6rem; padding: 0.85rem; }
		.transmission .score { font-size: 2.2rem; }
		.transmission .menu.outcome-menu { grid-template-columns: repeat(3, minmax(0, 1fr)); }

		.arcade:is([data-phase='paused'], [data-phase='upgrade']) .screen {
			width: min(100cqw, 38rem);
			height: 100cqh;
			aspect-ratio: auto;
		}
		.arcade:is([data-phase='paused'], [data-phase='upgrade']) .screen > canvas {
			position: absolute;
			inset-inline: 0;
			width: min(100%, 75cqh);
			margin-inline: auto;
		}
		.panel.upgrade { gap: 0.4rem; padding: 0.8rem; }
		.panel.upgrade .choices button { padding: 0.55rem; }
		.panel.upgrade .choice-icon { --upgrade-icon-size: 3.2rem; }
		.panel.upgrade .choice-copy { font-size: 0.78rem; }
	}

	.foot {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 1.5rem;
	}

	/* Touch flight: brand and pause in a strip above the playfield, the controls under the thumbs below it. */
	.arcade.touch[data-phase='playing'] {
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 4px;
		padding: env(safe-area-inset-top) env(safe-area-inset-right)
			max(4px, env(safe-area-inset-bottom)) env(safe-area-inset-left);
	}

	.touch[data-phase='playing'] .bar {
		box-sizing: border-box;
		padding-inline: clamp(0.5rem, 3vw, 1rem);
	}
	.touch[data-phase='playing'] .actions > :not(.bar-pause) { display: none; }

	.touch[data-phase='playing'] .screen {
		box-sizing: border-box;
		width: min(100cqw, 67cqh);
		aspect-ratio: 67 / 100;
		border-color: var(--rule);
		box-shadow: none;
	}

	/* Portrait: the stick sits dead centre with a dash chevron either side; the ship action keeps the right edge. */
	.touch[data-phase='playing'] .foot {
		--stick: clamp(5rem, min(15dvh, 27vw), 7.5rem);
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		padding-inline: clamp(0.25rem, 2vw, 1rem);
	}

	.pad,
	.dash-pair { display: contents; }

	.touch[data-phase='playing'] .pad {
		grid-column: 2;
		display: grid;
		grid-template-columns: auto auto auto;
		column-gap: clamp(0.75rem, 4.25vw, 1.5rem);
	}

	.touch[data-phase='playing'] .pad .bumper[data-side='left'] { grid-area: 1 / 1; }
	.touch[data-phase='playing'] .pad .stick { grid-area: 1 / 2; }
	.touch[data-phase='playing'] .pad .bumper[data-side='right'] { grid-area: 1 / 3; }

	.touch[data-phase='playing'] :is(.pad, .flight-actions) {
		-webkit-user-select: none;
		user-select: none;
		-webkit-touch-callout: none;
	}

	.touch[data-phase='playing'] .flight-actions {
		grid-area: 1 / 3;
		justify-self: end;
		display: flex;
	}

	.flight-actions button {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		padding: 0.35em 0.4em;
		border: 1px solid var(--teal);
		background: var(--ground);
		color: var(--cream);
		font: 0.72rem/1.15 var(--display);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		touch-action: manipulation;
	}

	.ship-action[aria-disabled='true'] { color: var(--muted); border-style: dashed; }
	.flight-actions button:focus-visible { outline: 2px solid var(--cream); outline-offset: 2px; }

	/* Dash chevrons stand alone, with no frame in any state: dim until a dash is held, cream when ready, amber for the
	   burst. The hit area is the whole invisible button; a thin rule under the glyph refills through the cooldown. */
	.bumper {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 2.75rem;
		min-block-size: 2.75rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--muted);
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		transition: color 240ms cubic-bezier(0.16, 1, 0.3, 1);
	}

	.bumper:focus-visible { outline: none; }
	.bumper:focus-visible svg { filter: drop-shadow(1px 0 var(--coral)) drop-shadow(-1px 0 var(--teal)); }

	.bumper svg {
		inline-size: 1.75rem;
		block-size: 1.75rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.25;
		stroke-linecap: square;
		opacity: 0.32;
		transition:
			opacity 240ms cubic-bezier(0.16, 1, 0.3, 1),
			transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
	}

	.charge {
		position: absolute;
		inset-inline-start: calc(50% - 0.75rem);
		inset-block-start: calc(50% + 1.1rem);
		inline-size: 1.5rem;
		block-size: 2px;
		background: var(--teal);
		opacity: 0;
		transform: scaleX(var(--charge, 1));
	}

	.bumper[data-side='left'] .charge { transform-origin: right; }
	.bumper[data-side='right'] .charge { transform-origin: left; }

	.bumper[data-dash='cooling'] svg { opacity: 0.5; }
	.bumper[data-dash='cooling'] .charge { opacity: 0.85; }

	.bumper[data-dash='ready'] { color: var(--cream); }
	.bumper[data-dash='ready'] svg { opacity: 1; }

	.bumper[data-dash='lit'] {
		color: var(--amber);
		transition-duration: 0ms;
	}

	.bumper[data-dash='lit'] svg { opacity: 1; transition-duration: 0ms; }
	@media (prefers-reduced-motion: no-preference) {
		.bumper[data-dash='lit'][data-side='left'] svg { transform: translateX(-4px); }
		.bumper[data-dash='lit'][data-side='right'] svg { transform: translateX(4px); }
	}

	/* Landscape is a gamepad: brand and pause head the side columns, the stick sits under the left thumb, and the
	   dash chevrons and ship action under the right. */
	@media (orientation: landscape) {
		.arcade.touch[data-phase='playing'] {
			grid-template-columns: minmax(64px, 1fr) auto minmax(64px, 1fr);
			grid-template-rows: minmax(0, 1fr) auto;
		}

		.touch[data-phase='playing'] :is(.bar, .foot, .pad) { display: contents; }

		.touch[data-phase='playing'] .brand {
			grid-area: 1 / 1;
			align-self: start;
			justify-self: center;
			margin-block-start: clamp(0.85rem, 5dvh, 1.4rem);
		}

		.touch[data-phase='playing'] .actions {
			grid-area: 1 / 3;
			align-self: start;
			justify-self: center;
			margin-block-start: clamp(0.4rem, 3dvh, 1rem);
		}

		.touch[data-phase='playing'] .well {
			grid-area: 1 / 2 / 3 / 3;
			width: min(75dvh, calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 136px));
		}

		.touch[data-phase='playing'] .screen { width: min(100cqw, 75cqh); aspect-ratio: 3 / 4; }

		.touch[data-phase='playing'] .foot { --stick: clamp(5.5rem, 30dvh, 7.5rem); }

		.touch[data-phase='playing'] .pad .stick {
			grid-area: 2 / 1;
			justify-self: center;
			margin-block-end: clamp(0.65rem, 5dvh, 1.5rem);
		}

		.touch[data-phase='playing'] .dash-pair {
			grid-area: 2 / 3;
			align-self: center;
			justify-self: center;
			display: flex;
			gap: clamp(1.25rem, 7dvh, 2rem);
			margin-block-end: clamp(0.65rem, 5dvh, 1.5rem);
		}

		.touch[data-phase='playing'] .dash-pair .bumper { inline-size: 3.25rem; block-size: 4rem; }

		.touch[data-phase='playing'] .flight-actions {
			grid-area: 1 / 3;
			align-self: end;
			justify-self: center;
		}
	}

	.action-hint {
		align-self: center;
		color: var(--sage);
	}

	.foot .hint {
		font-size: 0.75rem;
	}

	.stick {
		display: none;
		position: relative;
		width: var(--stick, 4.3rem);
		aspect-ratio: 1;
		border: 1px dashed color-mix(in srgb, var(--cream) 45%, transparent);
		border-radius: 50%;
		touch-action: none;
	}

	.stick.live {
		display: block;
	}

	/* The knob scales with the ring so the stick reads the same at every size. */
	.knob {
		position: absolute;
		left: 33%;
		top: 33%;
		width: 34%;
		height: 34%;
		border: 1px solid var(--cream);
		border-radius: 50%;
		background: var(--ground);
		box-shadow:
			2px 0 var(--coral),
			-2px 0 var(--teal);
	}


</style>
