<script lang="ts">
	import { onMount, tick } from 'svelte';
	import UpgradeIcon from './UpgradeIcon.svelte';
	import ArcadeEmblem from './ArcadeEmblem.svelte';
	import { checkpoint, createGame, step, STEP, END_DELAY, planetAt, LORE, BOSS_NAME, BOSS_LORE, WAVES, ROUNDS, LIVES, newcomers, dashReadiness, type DashReadiness, type Game, type Input, type Outcome, type Power, type Reached, type Round, type BossId, type Next } from '#lib/arcade/sim.ts';
	import { createView, fit, draw, drawAttract, hullPainter, paintHull, type HullPainter, type View } from '#lib/arcade/render.ts';
	import { ATTACK_TELL, PLANETS, isPlanetId, type PlanetId } from '#lib/arcade/planets.ts';
	import { SECTOR_LORE, SECTOR_NAME, sectorBegins } from '#lib/arcade/hazards.ts';
	import { CACHE_TELL, GUARDIAN_CACHE, ROUND_MODIFIERS, roundModifier } from '#lib/arcade/rounds.ts';
	import { SHIPS, SHIP_IDS, type ShipId } from '#lib/arcade/ships.ts';
	import { createAudio, soundSettings, type SoundSettings } from '#lib/arcade/audio.ts';
	import { insert, loadBoard, qualifies, reachLabel, saveBoard, toInitials, type Board, type ScoreEntry } from '#lib/arcade/scores.ts';
	import {
		BRANCHES,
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
		type Branch,
		type Picks,
		type Progress,
		type Skill,
		type UpgradeId
	} from '#lib/arcade/progress.ts';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	type Result = { outcome: Outcome; score: number; reached: Reached; dust: number; planet?: PlanetId };

	/** What the visitor sees. The game simulation lives apart, in `game`. */
	type Experience =
		| { kind: 'closed' }
		| { kind: 'reveal' }
		| { kind: 'title' }
		| { kind: 'scores'; highlight: number }
		| { kind: 'tree' }
		| { kind: 'hangar' }
		| { kind: 'playing' }
		/** Between formations: the run waits while the pilot picks one of `choices`. */
		| { kind: 'upgrade' }
		| { kind: 'paused' }
		| { kind: 'initials'; result: Result }
		| { kind: 'results'; result: Result; place: number };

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

	let experience = $state<Experience>({ kind: 'closed' });
	let board = $state<Board>({ entries: [], persistent: true });
	let sound = $state<SoundSettings>(soundSettings());
	let touch = $state(false);
	let lit = $state(false);
	let status = $state('');
	let initials = $state('');
	let initialsError = $state('');
	let knob = $state({ x: 0, y: 0 });
	let progress = $state<Progress>({ dust: 0, unlocked: [], persistent: true });
	let selectedSkill = $state<Skill>(TREE[0]);
	let selectedBranch = $state<Branch>(TREE[0].branch);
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
	const HULL_ROLE: Record<ShipId, string> = {
		basic: 'Balanced fighter', heavy: 'Heavy gunship', swift: 'Interceptor',
		twin: 'Split fighter', dodger: 'Phase fighter'
	};
	const BRANCH_ICON: Record<Branch, UpgradeId> = {
		weapons: 'twin', hull: 'shield', salvage: 'magnet', flight: 'boost'
	};
	let inspectedShip = $state<ShipId>('basic');
	let selectedShip = $derived(progress.fleet?.selected ?? 'basic');
	let splitActive = $state(false);
	let actionReady = $state(true);
	let dash = $state.raw<DashReadiness>({ kind: 'unavailable' });
	let shipAction = $derived(selectedShip === 'twin' ? (splitActive ? 'Fuse' : 'Split') : selectedShip === 'dodger' ? 'Evade' : '');
	/** This run's picks and the offer waiting on the pilot, if any. Both reset with every run. */
	let picks = $state<Picks>({});
	let choices = $state<UpgradeId[]>([]);
	const seenOffers = new Set<UpgradeId>();
	let offerRound = $state<Round>({ wave: 1, formation: 1 });
	/** Keys held through the formation's last shot must not pick a card the moment it appears. */
	let offerAt = 0;
	const OFFER_ARM = 450;

	let dialog: HTMLDialogElement | undefined;
	let screenEl: HTMLDivElement | undefined;
	let canvasEl: HTMLCanvasElement | undefined;
	let portraitEl: HTMLCanvasElement | undefined = $state();
	/** The hangar portrait's painter, made again whenever the hangar mounts a fresh canvas. */
	let portrait: { canvas: HTMLCanvasElement; paint: HullPainter } | undefined;
	let stickEl: HTMLDivElement | undefined;
	let snapEl: HTMLCanvasElement | undefined = $state();
	let cartArt: HTMLCanvasElement | undefined = $state();
	let cartEl: HTMLDivElement | undefined = $state();
	let consoleEl: HTMLDivElement | undefined = $state();
	let tvEl: HTMLSpanElement | undefined = $state();
	let rigEl: HTMLDivElement | undefined = $state();
	let feedEl: HTMLCanvasElement | undefined = $state();
	let veilEl: HTMLDivElement | undefined = $state();
	let titleEl: HTMLElement | undefined = $state();
	/** How far down the screen the title's words reach, so the attract cast can stand clear of them. */
	let titleReach = 0;

	// Owned by the loop, never rendered by Svelte.
	let game: Game | null = null;
	let view: View | null = null;
	let raf = 0;
	let last = 0;
	let acc = 0;
	let revealRun = 0;
	let restore: { scrollY: number; focus: HTMLElement | null; overflow: string } | null = null;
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

	const best = $derived(board.entries[0]);

	export async function launch(source: HTMLCanvasElement) {
		if (!dialog || experience.kind !== 'closed') return;
		const html = document.documentElement;
		restore = {
			scrollY: window.scrollY,
			focus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
			overflow: html.style.overflow
		};
		html.style.overflow = 'hidden';
		board = loadBoard();
		progress = loadProgress();
		sound = soundSettings();
		touch = coarse?.matches ?? false;
		lit = false;
		experience = { kind: 'reveal' };
		open = true;
		dialog.showModal();
		await tick();
		screenEl?.focus({ preventScroll: true });
		if (canvasEl && !view) view = createView(canvasEl, reduced());
		if (view) view.reduced = reduced();
		startLoop();
		const run = ++revealRun;
		await reveal(source, run);
		if (run === revealRun && experience.kind === 'reveal') await toTitle();
	}

	/**
	 * The helmet condenses into a cartridge, the cartridge glides up over a console and slides into its
	 * slot, the console's screen powers on with the live attract loop, and that screen grows into the
	 * game's own. Each beat starts once the last has landed, so nothing crosses anything else.
	 */
	async function reveal(source: HTMLCanvasElement, run: number) {
		const go = (el: Element | undefined, frames: Keyframe[], options: KeyframeAnimationOptions) =>
			el?.animate ? el.animate(frames, { fill: 'both', ...options }).finished : Promise.resolve();
		const alive = () => run === revealRun && experience.kind === 'reveal';
		const out = 'cubic-bezier(0.16, 1, 0.3, 1)';
		const inOut = 'cubic-bezier(0.65, 0, 0.35, 1)';
		try {
			if (cartArt) {
				cartArt.width = source.width;
				cartArt.height = source.height;
				cartArt.getContext('2d')?.drawImage(source, 0, 0);
			}
			if (reduced()) {
				// No travel: the page dims, the console is already loaded and on, then it gives way to the game.
				lit = true;
				powerFeed();
				await Promise.all([
					go(veilEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 180 }),
					go(rigEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 180 }),
					go(feedEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 180 })
				]);
				await go(rigEl, [{ opacity: 1 }, { opacity: 1 }], { duration: 650 });
				if (!alive()) return;
				await Promise.all([
					go(rigEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }),
					go(feedEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }),
					go(screenEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 })
				]);
				return;
			}
			const box = source.getBoundingClientRect();
			if (snapEl) {
				snapEl.width = source.width;
				snapEl.height = source.height;
				snapEl.getContext('2d')?.drawImage(source, 0, 0);
				Object.assign(snapEl.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
			}
			// The cart's box is measured where it rests, its contacts on the slot's lip.
			const cart = cartEl?.getBoundingClientRect() ?? box;
			const h = cartEl?.offsetHeight ?? 0;
			const lift = h * 0.24;
			const depth = h * 0.26;
			const s = Math.min(1.6, Math.max(0.7, box.width / cart.width / 2));
			// The rig is scaled up on big screens, and the cart moves inside it, so screen distances shrink by that scale.
			const k = rigEl?.offsetWidth ? rigEl.getBoundingClientRect().width / rigEl.offsetWidth : 1;
			const dx = (box.left + box.width / 2 - (cart.left + cart.width / 2)) / k;
			const dy = (box.top + box.height / 2 - (cart.top + cart.height / 2)) / k;
			const hover = `translate(0px, ${-lift}px) scale(1)`;
			const split = (px: number) => `drop-shadow(${px}px 0 #d96350) drop-shadow(${-px}px 0 #3fb6af)`;

			await Promise.all([
				// The page dims away and leaves the helmet, which splits into its two lights and condenses.
				go(veilEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }),
				go(
					snapEl,
					[
						{ opacity: 1, transform: 'none', filter: split(0) },
						{ opacity: 1, transform: 'none', filter: split(3), offset: 0.35 },
						{ opacity: 0, transform: `scale(${(s * cart.width) / box.width})`, filter: split(1) }
					],
					{ duration: 420, delay: 80, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' }
				),
				go(cartEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: 340 }),
				// It rises to hang over the slot before the console arrives beneath it.
				go(cartEl, [{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: hover }], {
					duration: 460,
					delay: 500,
					easing: inOut
				}),
				go(consoleEl, [{ opacity: 0, transform: 'translateY(1.5rem)' }, { opacity: 1, transform: 'none' }], {
					duration: 360,
					delay: 900,
					easing: out
				})
			]);
			if (!alive()) return;
			// Clip the cart's bottom by as much as it has passed the slot's lip, so it slides in rather than over.
			const clip = (px: number) => `inset(-0.5rem -0.5rem ${px}px -0.5rem)`;
			await go(
				cartEl,
				[
					{ transform: hover, clipPath: clip(0) },
					{ transform: 'translate(0px, 0px) scale(1)', clipPath: clip(0), offset: lift / (lift + depth) },
					{ transform: `translate(0px, ${depth}px) scale(1)`, clipPath: clip(depth) }
				],
				{ duration: 280, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' }
			);
			if (!alive()) return;
			lit = true;
			const tv = powerFeed();
			// A tube warming up: a bright line that opens into the picture.
			await go(
				feedEl,
				[
					{ opacity: 0, transform: 'scale(0.5, 0.02)', filter: 'brightness(3)' },
					{ opacity: 1, transform: 'scale(1, 0.02)', filter: 'brightness(3)', offset: 0.35 },
					{ opacity: 1, transform: 'scale(1, 1)', filter: 'brightness(1.4)', offset: 0.8 },
					{ opacity: 1, transform: 'scale(1, 1)', filter: 'brightness(1)' }
				],
				{ duration: 340, delay: 40, easing: 'ease-out' }
			);
			if (!alive() || !tv) return;
			// The little screen becomes the game's: same picture, flown to the same rectangle.
			const to = canvasEl?.getBoundingClientRect() ?? tv;
			const fx = to.left + to.width / 2 - (tv.left + tv.width / 2);
			const fy = to.top + to.height / 2 - (tv.top + tv.height / 2);
			await Promise.all([
				go(feedEl, [{ transform: 'none' }, { transform: `translate(${fx}px, ${fy}px) scale(${to.width / tv.width}, ${to.height / tv.height})` }], {
					duration: 600,
					delay: 160,
					easing: inOut
				}),
				go(rigEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 160, easing: 'ease-out' }),
				go(screenEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 660 })
			]);
		} catch {
			// Cancelled by a skip or an exit.
		}
	}

	/** Lays the feed over the console's screen and starts it showing what the game's screen shows. */
	function powerFeed(): DOMRect | undefined {
		if (!feedEl || !tvEl || !canvasEl) return;
		const r = tvEl.getBoundingClientRect();
		feedEl.width = canvasEl.width;
		feedEl.height = canvasEl.height;
		Object.assign(feedEl.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
		feedEl.getContext('2d')?.drawImage(canvasEl, 0, 0);
		return r;
	}

	function skipReveal() {
		revealRun++;
		void toTitle();
	}

	function clearScreenAnimations() {
		for (const a of screenEl?.getAnimations?.() ?? []) a.cancel();
	}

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
		experience = { kind: 'title' };
		await tick();
		clearScreenAnimations();
		await focusPanel();
	}

	function start() {
		// Each hull starts with its own flight profile and no upgrades from earlier runs.
		progress = loadProgress();
		game = createGame((Math.random() * 2 ** 31) | 0, undefined, selectedShip);
		picks = {};
		choices = [];
		seenOffers.clear();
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

	function openOffer(round: Round) {
		const planetAhead = round.wave < 8 || (round.wave === 8 && round.formation === 1);
		const finale = ROUNDS[ROUNDS.length - 1];
		const formationAhead = round.wave !== finale.wave || round.formation !== finale.formation;
		/** Upgrades that need an encounter still ahead, or a life to regain. */
		const situational: Partial<Record<UpgradeId, boolean>> = {
			grounding: planetAhead,
			quarry: round.wave < 6 || planetAhead,
			hammer: formationAhead,
			ram: formationAhead,
			bounty: formationAhead,
			patch: !!game && game.lives < LIVES
		};
		choices = offer(progress.unlocked, picks, Math.random, seenOffers, (id) => situational[id] ?? true);
		for (const id of choices) seenOffers.add(id);
		offerRound = round;
		showOffer();
	}

	function showOffer() {
		clearInput();
		releaseStick();
		const names = choices.map((id) => UPGRADES[id].name);
		status = `Wave ${offerRound.wave}, formation ${offerRound.formation} cleared. Choose ${names.slice(0, -1).join(', ')} or ${names.at(-1)}.`;
		offerAt = performance.now();
		experience = { kind: 'upgrade' };
		void focusPanel();
	}

	function choose(id: UpgradeId) {
		if (experience.kind !== 'upgrade' || !game || !choices.includes(id)) return;
		if (performance.now() - offerAt < OFFER_ARM) return;
		picks = take(game, picks, id);
		choices = [];
		const level = picks[id] ?? 1;
		const upgrade = UPGRADES[id];
		status = `${upgrade.name}${upgrade.max !== 1 && upgrade.max !== null ? ` level ${level}` : ''} taken.`;
		if (game.stage.kind === 'banner') status += ` ${encounterStatus(game, game.stage.next)}`;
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
		status = `${result.outcome === 'victory' ? 'Victory' : 'Game over'}. Score ${result.score}. ${result.dust} stardust earned.`;
		initials = '';
		initialsError = '';
		experience = qualifies(board.entries, result.score) ? { kind: 'initials', result } : { kind: 'results', result, place: -1 };
		void focusPanel();
	}

	function saveInitials(raw: string | null) {
		if (experience.kind !== 'initials') return;
		const result = experience.result;
		if (raw === null) {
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
		experience = { kind: 'results', result, place: next.place };
		void focusPanel();
	}

	function showTree() {
		progress = loadProgress();
		selectedSkill = TREE[0];
		selectedBranch = selectedSkill.branch;
		experience = { kind: 'tree' };
		status = `Skill tree. ${progress.dust} stardust.`;
		void focusPanel();
	}

	function showBranch(branch: Branch) {
		const first = TREE.find((skill) => skill.branch === branch);
		if (!first || selectedBranch === branch) return;
		selectedBranch = branch;
		selectedSkill = first;
	}

	function showHangar() {
		progress = loadProgress();
		inspectedShip = selectedShip;
		experience = { kind: 'hangar' };
		status = `Hangar. ${SHIPS[selectedShip].name} selected. ${progress.dust} stardust.`;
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
		status = bought !== current ? `${SHIPS[id].name} unlocked and selected. ${progress.dust} stardust left.` : `${SHIPS[id].name} selected.`;
		audio.play('select');
		void focusPanel();
	}

	const nodeName = (id: UpgradeId) => UPGRADES[id].name;

	function nodeState(skill: Skill): string {
		const prerequisite = skill.needs ? ` · requires ${nodeName(skill.needs)}` : '';
		switch (skillState(progress, skill.id)) {
			case 'owned':
				return 'unlocked' + prerequisite;
			case 'open':
				return `${skill.cost} stardust` + prerequisite;
			case 'short':
				return `${skill.cost} stardust, need ${skill.cost - progress.dust} more` + prerequisite;
			case 'locked':
				return skill.needs ? `requires ${nodeName(skill.needs)}` : 'locked';
		}
	}

	async function focusSelectedSkill() {
		await tick();
		screenEl?.querySelector<HTMLButtonElement>('.node button[aria-pressed="true"]')?.focus();
	}

	function buy(skill: Skill) {
		const state = skillState(progress, skill.id);
		if (state !== 'open') {
			status = state === 'owned' ? `${nodeName(skill.id)} is already unlocked.` : `${nodeName(skill.id)}: ${nodeState(skill)}.`;
			return;
		}
		progress = saveProgress(unlock(loadProgress(), skill.id));
		audio.play('select');
		status = `${nodeName(skill.id)} unlocked. It can now be offered after formations. ${progress.dust} stardust left.`;
		void focusSelectedSkill();
	}

	function refundAll() {
		if (!progress.unlocked.length) return;
		progress = saveProgress(refund(loadProgress()));
		audio.play('select');
		status = `Skill tree refunded. ${progress.dust} stardust.`;
		void focusSelectedSkill();
	}

	function showScores(highlight = -1) {
		board = loadBoard();
		experience = { kind: 'scores', highlight };
		void focusPanel();
	}

	function exit() {
		if (experience.kind === 'closed') return;
		revealRun++;
		experience = { kind: 'closed' };
		game = null;
		choices = [];
		clearInput();
		releaseStick();
		audio.music('none');
		stopLoop();
		open = false;
		clearScreenAnimations();
		if (dialog?.open) dialog.close();
		const r = restore;
		restore = null;
		if (!r) return;
		document.documentElement.style.overflow = r.overflow;
		r.focus?.focus({ preventScroll: true });
		window.scrollTo({ top: r.scrollY, behavior: 'instant' });
	}

	/** Escape walks one step back toward the page. */
	function back() {
		switch (experience.kind) {
			case 'reveal':
				return skipReveal();
			case 'title':
				return exit();
			case 'scores':
			case 'tree':
			case 'hangar':
			case 'results':
				return void toTitle();
			case 'playing':
			case 'upgrade':
				return pause();
			case 'paused':
				return resume();
			case 'initials':
				return saveInitials(null);
			case 'closed':
				return;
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

	function guardianStatus(id: BossId) {
		return `Warning. ${BOSS_NAME[id]} approaches. ${BOSS_LORE[id][0].toUpperCase()}${BOSS_LORE[id].slice(1)}.`;
	}

	function roundStatus(round: Round) {
		const fresh = newcomers(round).map((kind) => ` New: ${kind}, ${LORE[kind]}.`).join('');
		return `Wave ${round.wave} of ${WAVES.length}, formation ${round.formation} of 2.${fresh}`;
	}

	function encounterStatus(g: Game, next: Next) {
		if (typeof next === 'string') {
			return isPlanetId(next) ? guardianStatus(next) : `${guardianStatus(next)} ${GUARDIAN_CACHE[g.encounters.guardians[next]]}. ${CACHE_TELL}`;
		}
		const world = planetAt(g, next.wave);
		const sector = world ? null : sectorBegins(next);
		const modifier = ROUND_MODIFIERS[roundModifier(g.encounters, next)];
		const hull = SHIPS[g.frame.id];
		const intro = next.wave === 1 && next.formation === 1 && 'action' in hull
			? `${hull.name}. ${touch ? 'Tap' : 'Press X to'} ${hull.action.toLowerCase()}. `
			: '';
		return `${intro}${roundStatus(next)} ${modifier.name}. ${modifier.tell}` + (sector ? ` Entering ${SECTOR_NAME[sector]}. ${SECTOR_LORE[sector].join(', ')}.` : '')
			+ (world ? ` ${PLANETS[world].name}, inspired by ${PLANETS[world].world}. ${PLANETS[world].advice}` : '');
	}

	/** One step can clear a wave and announce the next, so every message from a drain is kept. */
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
					said.push(`Wave ${e.wave} cleared. Bonus ${e.bonus}.`);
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
				case 'planetGuard':
					audio.play('blocked');
					said.push('Grounding mesh absorbed the hit.');
					break;
				case 'lastLight':
					said.push('Last light armed for three volleys against the formation.');
					break;
				case 'scrapReady':
					said.push('Scrap shield ready.');
					break;
				case 'scrapSpent':
					audio.play('blocked');
					said.push('Scrap shield spent.');
					break;
				case 'cache':
					said.push(`${GUARDIAN_CACHE[e.power]} dropping at center.`);
					break;
				case 'intercepted':
					audio.play('blocked');
					said.push('Point defence intercepted a bullet. Recharges after the wave.');
					break;
				case 'rammed':
					audio.play('blocked');
					said.push('Ram plate destroyed the diver. Recharges after the wave.');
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
					said.push(`Bonus ${e.bonus}. ${e.lives} ${e.lives === 1 ? 'life' : 'lives'}. The run goes on.`);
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
		if (said.length) status = said.join(' ');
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
			let cleared: Round | undefined;
			while (acc >= STEP && !cleared) {
				step(game, { ...input(), dash: pendingDash, special: pendingSpecial }, STEP);
				pendingDash = undefined;
				pendingSpecial = false;
				acc -= STEP;
				cleared = game.events.findLast((e) => e.kind === 'formationCleared')?.round;
			}
			drain(game);
			const readiness = dashReadiness(game);
			if (readiness.kind !== dash.kind || 'side' in readiness || 'charge' in readiness) dash = readiness;
			if (game.frame.id === 'dodger' || game.frame.id === 'twin') {
				actionReady = game.frame.cooldown <= 0 && (game.frame.id !== 'dodger' || game.dash.remaining <= 0);
			}
			if (cleared && game.stage.kind === 'banner') openOffer(cleared);
			audio.music(game.stage.kind === 'boss' ? 'boss' : 'waves');
			draw(view, game);
			if (game.stage.kind === 'ended' && game.stage.t >= END_DELAY) finish(game);
		} else if ((x.kind === 'paused' || x.kind === 'upgrade') && game) {
			fit(view, canvasEl);
			draw(view, game);
		} else {
			if (x.kind === 'title' || x.kind === 'reveal') {
				fit(view, canvasEl);
				drawAttract(view, now / 1000, x.kind === 'title' ? titleReach : 0);
			}
			if (x.kind === 'hangar' && portraitEl) {
				if (portrait?.canvas !== portraitEl) {
					const paint = hullPainter(portraitEl);
					portrait = paint ? { canvas: portraitEl, paint } : undefined;
				}
				portrait?.paint(inspectedShip, now / 1000, view.reduced);
			}
			if (x.kind === 'title' || x.kind === 'scores' || x.kind === 'tree' || x.kind === 'hangar') audio.music('title');
			if (x.kind === 'reveal' && feedEl?.width) feedEl.getContext('2d')?.drawImage(canvasEl, 0, 0, feedEl.width, feedEl.height);
		}
	}

	// Layout offsets ignore the title's settle animation, and the menu grows when sound rows appear.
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
		if (experience.kind === 'closed') return;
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
		if (experience.kind === 'reveal') {
			e.preventDefault();
			skipReveal();
			return;
		}
		const typing = e.target instanceof HTMLInputElement;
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
		if (experience.kind === 'hangar' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
			const buttons = [...(screenEl?.querySelectorAll<HTMLButtonElement>('.hull-list button') ?? [])];
			const index = buttons.findIndex((button) => button === document.activeElement);
			if (index >= 0) {
				e.preventDefault();
				const direction = e.key === 'ArrowRight' ? 1 : -1;
				buttons[(index + direction + buttons.length) % buttons.length]?.focus();
				audio.play('move');
				return;
			}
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

	function onCancel(e: Event) {
		e.preventDefault();
		back();
	}

	function onClose() {
		if (experience.kind !== 'closed') exit();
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
			if (e.pointerType === 'touch' && experience.kind !== 'closed') touch = true;
		};
		// A click, not a press, skips: the whole tap is spent before the title's menu appears under it.
		const tapSkip = () => {
			if (experience.kind === 'reveal') skipReveal();
		};
		const motion = () => {
			if (view) view.reduced = reduced();
		};
		window.addEventListener('keydown', onKeyDown, { capture: true });
		window.addEventListener('keyup', onKeyUp, { capture: true });
		window.addEventListener('blur', blur);
		document.addEventListener('visibilitychange', sleep);
		reduce.addEventListener('change', motion);
		dialog?.addEventListener('pointerdown', anyTouch);
		dialog?.addEventListener('click', tapSkip);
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
			dialog?.removeEventListener('pointerdown', anyTouch);
			dialog?.removeEventListener('click', tapSkip);
			stickEl?.removeEventListener('pointerdown', stickDown);
			stickEl?.removeEventListener('pointermove', stickMove);
			stickEl?.removeEventListener('pointerup', stickUp);
			stickEl?.removeEventListener('pointercancel', stickUp);
			stickEl?.removeEventListener('lostpointercapture', stickUp);
			stopLoop();
			audio.dispose();
			if (restore) document.documentElement.style.overflow = restore.overflow;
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
		<p class="note">storage is unavailable. scores last until you leave the page.</p>
	{/if}
{/snippet}

{#snippet skillLine(skills: readonly Skill[], autofocus = false)}
	<ul class="node-line">
		{#each skills as skill, i (skill.id)}
			{@const state = skillState(progress, skill.id)}
			{@const children = TREE.filter((child) => child.needs === skill.id)}
			<li class="node" data-state={state}>
				<button
					type="button"
					data-autofocus={autofocus && i === 0 ? true : undefined}
					aria-pressed={selectedSkill.id === skill.id}
					aria-controls="arcade-skill-detail"
					aria-describedby="arcade-node-{skill.id}"
					onfocus={() => (selectedSkill = skill)}
					onclick={() => (selectedSkill = skill)}
				>
					<span class="node-icon"><UpgradeIcon id={skill.id} /></span>
					<span class="node-name">{nodeName(skill.id)}</span>
					<span class="cost" aria-hidden="true">
						{state === 'owned' ? 'Unlocked' : state === 'locked' ? 'Locked' : `${skill.cost} ✦`}
					</span>
				</button>
				<span class="sr-only" id="arcade-node-{skill.id}">{UPGRADES[skill.id].text}. {nodeState(skill)}.</span>
				{#if children.length}
					{@render skillLine(children)}
				{/if}
			</li>
		{/each}
	</ul>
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

<dialog
	bind:this={dialog}
	class="arcade"
	class:touch
	data-phase={experience.kind}
	aria-label="Cosmic arcade"
	oncancel={onCancel}
	onclose={onClose}
>
	<header class="bar">
		<span class="brand" aria-hidden="true">COSMIC ARCADE</span>
		<div class="actions">
			{#if experience.kind === 'playing' && shipAction && !touch}
				<span class="action-hint">X {shipAction.toLowerCase()}{!actionReady ? ' · cooling' : ''}</span>
			{/if}
			<button type="button" aria-pressed={!sound.muted} onclick={toggleMute}>{sound.muted ? 'sound off' : 'sound on'}</button>
			{#if experience.kind === 'playing'}
				<button type="button" class="bar-pause" onclick={pause}>pause</button>
			{/if}
			<button type="button" onclick={exit}>exit</button>
		</div>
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
							<li><button type="button" onclick={showHangar}>Hangar <small>{SHIPS[selectedShip].name}</small></button></li>
							<li><button type="button" onclick={showTree}>Skill tree</button></li>
							<li><button type="button" onclick={() => showScores()}>High scores{#if best}<small>{pad(best.score)} · {best.initials}</small>{/if}</button></li>
						</ul>
						<ul class="menu title-settings" aria-label="Sound and exit">
							{@render soundRows()}
							<li><button type="button" onclick={exit}>Exit</button></li>
						</ul>
					</nav>
					<aside class="title-controls" aria-label="Stardust and flight controls">
						{#if progress.dust}{@render dustLine()}{/if}
						<details class="flight-note" open={!touch}>
							<summary>Flight controls</summary>
							{#if touch}
								<p>Drag to fly · Auto-fire</p>
								<p>Collect D, then tap a dash chevron or double-flick to dash.</p>
							{:else}
								<p>Arrows or WASD to fly · Space to fire</p>
								<p>Collect D, then double-tap a direction to dash.</p>
							{/if}
							<p>R rapid fire · P spread shot · ! dive warning<br />Dash breaks asteroids.</p>
							{#if selectedShip === 'twin' || selectedShip === 'dodger'}
								<p>{touch ? 'Tap' : 'X'} · {SHIPS[selectedShip].action}</p>
							{/if}
						</details>
					</aside>
				</section>
			{:else if experience.kind === 'scores'}
				<section class="panel ledger" aria-labelledby="arcade-scores">
					<header class="ledger-head">
						<h2 id="arcade-scores">High scores</h2>
						<ArcadeEmblem kind="relay" />
					</header>
					{#if board.entries.length === 0}
						<p class="tag empty-board">No scores recorded yet.</p>
					{:else}
						<div class="rank-head" aria-hidden="true"><span>Rank</span><span>Pilot</span><span>Score</span><span>Reached</span></div>
						<ol class="board" role="list">
							{#each board.entries as entry, i (entry.at + entry.initials + i)}
								<li class:mine={i === experience.highlight} aria-current={i === experience.highlight ? 'true' : undefined}>
									<span class="rank"><span class="sr-only">Rank </span>{String(i + 1).padStart(2, '0')}</span>
									<span><span class="sr-only">Pilot </span>{entry.initials}</span>
									<span class="pts"><span class="sr-only">Score </span>{pad(entry.score)}</span>
									<span class="reach"><span class="sr-only">Reached </span>{reachLabel(entry)}</span>
								</li>
							{/each}
						</ol>
					{/if}
					{@render storageNote()}
					<ul class="menu">
						<li><button class="back" type="button" data-autofocus onclick={() => toTitle()}><span aria-hidden="true">←</span> Back</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'tree'}
				{@const selection = skillState(progress, selectedSkill.id)}
				<section class="panel tree" aria-labelledby="arcade-tree">
					<header class="menu-head"><h2 id="arcade-tree">Skill tree</h2>{@render dustLine()}</header>
					<ul class="menu branch-tabs" aria-label="Skill branches">
						{#each BRANCHES as branch (branch)}
							<li><button type="button" aria-pressed={selectedBranch === branch} aria-controls="arcade-branch-panel" onclick={() => showBranch(branch)}>
								<UpgradeIcon id={BRANCH_ICON[branch]} />
								{branch}
							</button></li>
						{/each}
					</ul>
					<div class="tree-map" id="arcade-branch-panel" role="group" aria-label={selectedBranch + ' skill paths'}>
						<div class="tree-branches menu">
							{@render skillLine(TREE.filter((skill) => skill.branch === selectedBranch && skill.needs === null), true)}
						</div>
					</div>
					<div class="skill-details" id="arcade-skill-detail">
						<div class="skill-reading">
							<UpgradeIcon id={selectedSkill.id} />
							<div>
								<h3>{nodeName(selectedSkill.id)}</h3>
								<p>{UPGRADES[selectedSkill.id].text}</p>
								<p class="skill-status">{nodeState(selectedSkill)}</p>
							</div>
						</div>
						{#if selection === 'open'}
							<ul class="menu skill-unlock">
								<li><button class="primary" type="button" onclick={() => buy(selectedSkill)}>Unlock · {selectedSkill.cost} ✦</button></li>
							</ul>
						{/if}
						{@render storageNote()}
					</div>
					<ul class="menu panel-controls">
						<li><button class="back" type="button" onclick={() => toTitle()}><span aria-hidden="true">←</span> Back</button></li>
						{#if progress.unlocked.length}
							<li><button type="button" onclick={refundAll}>Refund all</button></li>
						{/if}
					</ul>
				</section>
			{:else if experience.kind === 'hangar'}
				{@const hull = SHIPS[inspectedShip]}
				{@const owned = shipOwned(inspectedShip)}
				{@const equipped = selectedShip === inspectedShip}
				<section class="panel hangar" aria-labelledby="arcade-hangar">
					<header class="menu-head"><h2 id="arcade-hangar">Hangar</h2>{@render dustLine()}</header>
					<div class="hull-bay" data-hull={inspectedShip} aria-hidden="true">
						<canvas class="hull-portrait" bind:this={portraitEl}></canvas>
					</div>
					<ul class="menu hull-list" aria-label="Ships">
						{#each SHIP_IDS as id (id)}
							{@const inService = id === selectedShip}
							{@const inFleet = shipOwned(id)}
							<li>
								<button type="button" data-hull={id} data-autofocus={inService ? true : undefined}
									aria-pressed={inspectedShip === id} aria-controls="arcade-hull-detail" aria-describedby="arcade-hull-{id}"
									onfocus={() => (inspectedShip = id)} onclick={() => (inspectedShip = id)}>
									<canvas class="hull-thumb" use:paintHull={id} aria-hidden="true"></canvas>
									<span class="hull-label">{SHIPS[id].name}</span>
									<small aria-hidden="true">{inService ? 'Equipped' : inFleet ? 'Owned' : `${SHIPS[id].cost} ✦`}</small>
								</button>
								<span class="sr-only" id="arcade-hull-{id}">
									{HULL_ROLE[id]}. {inService ? 'Equipped' : inFleet ? 'Unlocked' : `Locked. ${SHIPS[id].cost} stardust`}.
								</span>
							</li>
						{/each}
					</ul>
					<div class="hull-detail" id="arcade-hull-detail" data-hull={inspectedShip}>
						<div class="hull-name">
							<div>
								<h3>{hull.name}</h3>
								<p class="hull-role">{HULL_ROLE[inspectedShip]}</p>
							</div>
							{#if equipped}<span class="active-hull"><span aria-hidden="true">◆</span> Equipped</span>{/if}
						</div>
						<p>{hull.description}</p>
						{#if 'action' in hull}
							<p class="skill-status">{touch ? 'Tap' : 'X'} · {hull.action}{inspectedShip === 'dodger' ? ' · 2.8s recharge' : ''}</p>
						{/if}
						{@render storageNote()}
					</div>
					<ul class="menu panel-controls">
						<li><button class="back" type="button" onclick={() => toTitle()}><span aria-hidden="true">←</span> Back</button></li>
						{#if !equipped}
							<li><button class="primary" type="button" disabled={!owned && progress.dust < hull.cost} onclick={() => equipShip(inspectedShip)}>
								{owned ? 'Equip ship' : progress.dust < hull.cost ? `Need ${hull.cost - progress.dust} more stardust` : `Unlock · ${hull.cost} ✦`}
							</button></li>
						{/if}
					</ul>
				</section>
			{:else if experience.kind === 'upgrade'}
				<section class="panel upgrade" aria-labelledby="arcade-upgrade" aria-describedby="arcade-upgrade-help">
					<h2 id="arcade-upgrade">Choose an upgrade</h2>
					<p class="tag" id="arcade-upgrade-help">Wave {offerRound.wave} · Formation {offerRound.formation} cleared · Lasts this run</p>
					<ul class="menu choices">
						{#each choices as id, i (id)}
							{@const up = UPGRADES[id]}
							{@const level = (picks[id] ?? 0) + 1}
							<li>
								<button type="button" data-autofocus={i === 0 ? true : undefined} onclick={() => choose(id)}>
									<span class="choice-icon"><UpgradeIcon {id} /></span>
									<span class="choice-copy">
										<span class="choice-name">{up.name}</span>
										{#if up.max !== 1 && up.max !== null}<span class="level">Level {level}{up.max === null ? '' : `/${up.max}`}</span>{/if}
										<span class="what">{up.text}</span>
									</span>
									{#if !touch}<kbd class="key" aria-hidden="true">{i + 1}</kbd>{/if}
								</button>
							</li>
						{/each}
					</ul>
					{#if !touch}
						<p class="hint"><kbd>1</kbd>–<kbd>{choices.length}</kbd> to choose · Arrow keys and Enter</p>
					{/if}
				</section>
			{:else if experience.kind === 'paused'}
				<section class="panel interruption" aria-labelledby="arcade-paused">
					<header class="pause-head">
						<h2 id="arcade-paused">Paused</h2>
						<ArcadeEmblem kind="pause" />
					</header>
					<ul class="menu outcome-menu">
						<li class="wide"><button class="primary" type="button" data-autofocus onclick={resume}>Resume <span class="play-mark" aria-hidden="true"></span></button></li>
						<li><button type="button" onclick={start}>restart</button></li>
						{@render soundRows()}
						<li><button type="button" onclick={() => toTitle()}>quit to title</button></li>
						<li><button type="button" onclick={exit}>exit arcade</button></li>
					</ul>
				</section>
			{:else if experience.kind === 'initials'}
				<section class="panel transmission" aria-labelledby="arcade-initials">
					<div class="report-content">
						<h2 id="arcade-initials">New high score</h2>
						<p class="score">{pad(experience.result.score)}</p>
						<p class="dust">+{experience.result.dust} stardust · {progress.dust} banked</p>
					</div>
					<div class="report-art"><ArcadeEmblem kind="relay" /></div>
					<form
						class="initials"
						onsubmit={(e) => {
							e.preventDefault();
							saveInitials(initials);
						}}
					>
						<label for="arcade-initials-input">Your initials</label>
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
							aria-describedby="arcade-initials-help"
							aria-invalid={initialsError !== ''}
						/>
						<p id="arcade-initials-help" class="note" class:error={initialsError !== ''}>
							{initialsError || 'Three letters or numbers.'}
						</p>
						<ul class="menu">
							<li><button class="primary" type="submit" disabled={toInitials(initials) === null}>Save</button></li>
							<li><button type="button" onclick={() => saveInitials(null)}>Skip</button></li>
						</ul>
					</form>
					{@render storageNote()}
				</section>
			{:else if experience.kind === 'results'}
				{@const r = experience.result}
				<section class="panel transmission" class:win={r.outcome === 'victory'} aria-labelledby="arcade-results">
					<div class="report-content">
						<h2 id="arcade-results">{r.outcome === 'victory' ? 'The Unwritten is unmade' : 'Signal lost'}</h2>
						<p class="score">{pad(r.score)}</p>
						<p class="tag">
							{r.outcome === 'victory' ? 'All nine waves, three planetary bosses and three guardians.' : `Reached ${r.planet ? BOSS_NAME[r.planet] : stoppedAt(r.reached)}.`}
							{#if experience.place >= 0}Rank {experience.place + 1}.{/if}
						</p>
						<p class="dust">+{r.dust} stardust · {progress.dust} banked</p>
						{@render storageNote()}
					</div>
					<div class="report-art"><ArcadeEmblem kind={r.outcome === 'victory' ? 'victory' : 'lost'} /></div>
					<ul class="menu outcome-menu">
						<li class="wide"><button class="primary" type="button" data-autofocus onclick={start}>Play again <span class="play-mark" aria-hidden="true"></span></button></li>
						<li><button type="button" onclick={showTree}>skill tree</button></li>
						<li><button type="button" onclick={showHangar}>hangar</button></li>
						<li><button type="button" onclick={() => showScores(experience.kind === 'results' ? experience.place : -1)}>high scores</button></li>
						<li><button type="button" onclick={() => toTitle()}>title</button></li>
						<li><button type="button" onclick={exit}>exit</button></li>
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
		{#if experience.kind === 'playing' && touch && shipAction}
			<div class="flight-actions">
				<button class="ship-action" type="button" aria-disabled={!actionReady} aria-label={!actionReady ? `${shipAction} · cooling` : undefined} onclick={() => { if (actionReady) pendingSpecial = true; }}>
					{shipAction}{#if !actionReady}<span aria-hidden="true">◷</span>{/if}
				</button>
			</div>
		{/if}
		{#if !touch}
			<p class="hint">esc {experience.kind === 'playing' ? 'pauses' : 'steps back'}</p>
		{/if}
	</footer>

	<p class="sr-only" aria-live="polite">{status}</p>

	{#if experience.kind === 'reveal'}
		<div class="reveal" aria-hidden="true">
			<div class="veil" bind:this={veilEl}>
				<p class="skip">{touch ? 'tap' : 'press any key'} to skip</p>
			</div>
			<canvas class="snap" bind:this={snapEl}></canvas>
			<div class="rig" bind:this={rigEl}>
				<div class="console" bind:this={consoleEl}>
					<span class="deck"><span class="slot"></span></span>
					<div class="face">
						<span class="joy"></span>
						<span class="bezel"><span class="tv" bind:this={tvEl}></span></span>
						<span class="buttons"><span></span><span></span></span>
						<span class="plate">vx-1 cosmic system<span class="led" class:lit></span></span>
					</div>
				</div>
				<div class="cart" bind:this={cartEl} class:inserted={reduced()}>
					<span class="shell">
						<span class="grip"></span>
						<span class="art"><canvas bind:this={cartArt}></canvas></span>
						<span class="name">cosmic arcade</span>
					</span>
					<span class="pins"></span>
				</div>
			</div>
			<canvas class="feed" bind:this={feedEl} width="0" height="0"></canvas>
		</div>
	{/if}
</dialog>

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

	.arcade[open] {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 0.75rem;
	}

	.arcade.touch[open]:not([data-phase='playing'], [data-phase='reveal']) {
		grid-template-rows: auto minmax(0, 1fr);
	}

	.arcade.touch:not([data-phase='playing'], [data-phase='reveal']) .foot { display: none; }

	.arcade::backdrop {
		background: var(--ground);
	}

	/* The reveal dims the page itself, so the arcade is see-through and its chrome waits until it lands. */
	.arcade[data-phase='reveal'],
	.arcade[data-phase='reveal']::backdrop {
		background: transparent;
	}

	.bar,
	.foot {
		transition: opacity 0.32s ease-out;
	}

	.arcade[data-phase='reveal'] :is(.bar, .foot) {
		opacity: 0;
		transition: none;
	}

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

	.arcade[data-phase='reveal'] .screen {
		opacity: 0;
	}

	/* The game's screen fades in over the reveal's veil, so the hand-off is seen rather than cut. */
	.arcade[data-phase='reveal'] .well {
		position: relative;
		z-index: 3;
	}

	.screen > canvas {
		display: block;
		width: 100%;
		height: 100%;
		cursor: default;
		image-rendering: auto;
	}

	/* The menu can use the cabinet's full height on a phone. The playfield keeps its 3:4 scale. */
	.arcade:is([data-phase='reveal'], [data-phase='title'], [data-phase='hangar'], [data-phase='tree'], [data-phase='scores'], [data-phase='initials'], [data-phase='results']) .screen {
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

	.arcade:is([data-phase='reveal'], [data-phase='title']) .screen > canvas {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: min(100%, 75cqh);
		height: auto;
		aspect-ratio: 3 / 4;
		transform: translateX(-50%);
	}

	.arcade:is([data-phase='hangar'], [data-phase='tree'], [data-phase='scores'], [data-phase='initials'], [data-phase='results']) .screen > canvas {
		visibility: hidden;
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

	/* Panels over a live field let the stars show through, dimmed, instead of painting a backdrop. */
	.panel:is(.title, .upgrade, .interruption) {
		background: color-mix(in srgb, var(--ground) 84%, transparent);
	}

	.panel > * { flex-shrink: 0; }

	.panel.title {
		--signal: color-mix(in srgb, var(--sage) 70%, var(--cream));
		display: grid;
		grid-template-areas: 'logo' 'art' 'menu' 'controls';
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

	.title-controls {
		grid-area: controls;
		width: min(100%, 27rem);
		color: var(--muted);
		font: 400 0.75rem/1.5 var(--display);
	}

	.title-controls > .dust { margin-block-end: 0.25rem; }

	.flight-note summary {
		width: fit-content;
		margin-inline: auto;
		color: var(--cream);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
	}

	.flight-note summary:hover { text-shadow: var(--glitch); }
	.touch .flight-note summary { min-height: 2.75rem; line-height: 2.75rem; }
	.flight-note summary:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }
	.flight-note p { margin: 0.23rem 0 0; }

	.menu-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.4em 0.8em;
		width: 100%;
		padding-block-end: 0.6em;
		border-block-end: 1px solid var(--rule);
		text-align: left;
		flex-wrap: wrap;
	}

	.menu-head .dust {
		font-size: 0.83em;
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: reduce) {
		.arcade[data-phase='title'] .panel { animation: none; }
		.bar, .foot { transition: none; }
	}

	.note.error {
		color: var(--coral);
	}

	.dust {
		margin: 0;
		color: var(--bright);
	}

	.dust span {
		color: var(--cream);
	}

	.panel.tree {
		--signal: var(--teal);
		display: grid;
		grid-template-areas: 'heading' 'branches' 'paths' 'skill' 'actions';
		grid-template-columns: minmax(0, 1fr);
		align-content: safe center;
		align-items: stretch;
		justify-content: normal;
		gap: clamp(0.75rem, 3cqw, 1.6rem);
		text-align: left;
	}

	.tree .menu-head { grid-area: heading; }

	.branch-tabs.menu {
		grid-area: branches;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		min-width: 0;
		gap: 0.2rem;
		margin: 0;
	}

	.branch-tabs.menu button {
		--upgrade-icon-size: 1.8rem;
		--upgrade-icon-glyph: 0.52rem;
		display: grid;
		place-items: center;
		gap: 0.1rem;
		height: 100%;
		padding: 0.25rem 0.1rem;
		border: 1px solid transparent;
		color: var(--muted);
		font: 400 clamp(0.72rem, 3.2cqw, 0.9rem)/1.1 var(--display);
		letter-spacing: 0.08em;
		text-align: center;
		text-transform: uppercase;
	}

	.branch-tabs.menu button[aria-pressed='true'] {
		border-color: var(--cream);
		color: var(--cream);
	}

	.tree-map { grid-area: paths; min-width: 0; }

	.tree-branches.menu {
		display: block;
		min-width: 0;
		margin: 0;
		--path-gap: clamp(0.4rem, 1.8cqw, 0.9rem);
	}

	.tree-branches > .node-line {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.55rem, 2.6cqw, 1.2rem);
	}

	.node-line {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.node {
		position: relative;
		min-width: 0;
	}

	.node .node { margin-block-start: var(--path-gap); }

	/* Paths between skills are drawn as glyph rules: solid once reachable, dotted while locked. */
	.node .node::before {
		content: '';
		position: absolute;
		bottom: 100%;
		left: 1.35rem;
		height: var(--path-gap);
		border-left: 1px solid var(--signal);
	}

	.node .node[data-state='locked']::before {
		border-color: var(--rule);
		border-left-style: dotted;
	}

	.tree-branches .node button {
		--upgrade-icon-size: clamp(1.8rem, 7.6cqw, 2.8rem);
		--upgrade-icon-glyph: clamp(0.46rem, 1.85cqw, 0.73rem);
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		column-gap: 0.5em;
		min-height: 3.2rem;
		padding: 0.32rem 0.42rem 0.32rem 0;
		border: 1px solid transparent;
		font: 400 clamp(0.75rem, 3.3cqw, 0.95rem)/1.15 var(--display);
		text-transform: lowercase;
	}

	.node-icon { grid-row: 1 / 3; }
	.node-name { overflow-wrap: anywhere; }

	.node .cost {
		grid-column: 2;
		color: var(--bright);
		font: 400 0.8em/1.3 var(--display);
		text-transform: none;
	}

	.node[data-state='locked'] > button { color: var(--muted); }
	.node[data-state='locked'] > button > .cost { color: var(--muted); }
	.node[data-state='owned'] > button > .cost { color: var(--signal); }

	.tree-branches .node button[aria-pressed='true'] {
		border-color: var(--cream);
		color: var(--cream);
	}

	.skill-details {
		grid-area: skill;
		display: grid;
		align-content: center;
		gap: 0.75em;
		min-width: 0;
		padding-block-start: clamp(0.75rem, 3cqw, 1.3rem);
		border-block-start: 1px solid var(--rule);
		color: var(--muted);
		font: 400 clamp(0.86rem, 3.9cqw, 0.95rem)/1.5 var(--display);
	}

	.skill-reading {
		--upgrade-icon-size: clamp(3rem, 13cqw, 4.5rem);
		--upgrade-icon-glyph: clamp(0.73rem, 2.8cqw, 1rem);
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.85em;
	}

	.skill-details h3,
	.hull-detail h3 {
		margin: 0;
		color: var(--cream);
		font: 400 clamp(0.95rem, 3.8cqw, 1.15rem)/1.25 var(--display);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		text-shadow: var(--glitch);
	}

	.skill-details p { margin: 0.3em 0 0; }

	.skill-details .skill-status,
	.hull-detail .skill-status {
		color: var(--bright);
		font-size: 0.9em;
	}

	.menu.skill-unlock { margin: 0; }

	@container (min-width: 40rem) {
		.panel.tree {
			grid-template-areas: 'heading heading' 'branches branches' 'paths skill' 'actions actions';
			grid-template-columns: minmax(0, 1.22fr) minmax(0, 0.78fr);
			column-gap: clamp(1.25rem, 4.2cqw, 2.6rem);
		}

		.skill-details {
			padding-block-start: 0;
			padding-inline-start: clamp(1.25rem, 4.2cqw, 2.6rem);
			border-block-start: 0;
			border-inline-start: 1px solid var(--rule);
		}

		.branch-tabs.menu button {
			grid-auto-flow: column;
			justify-content: center;
			gap: 0.42em;
		}

		.tree-branches .node button { min-height: 4.75rem; }
		.skill-reading { grid-template-columns: minmax(0, 1fr); }
	}

	[data-hull='basic'] { --signal: #acd6c9; }
	[data-hull='heavy'] { --signal: #e9b584; }
	[data-hull='swift'] { --signal: #a5d6e7; }
	[data-hull='twin'] { --signal: #e2aac9; }
	[data-hull='dodger'] { --signal: #c7b8f3; }

	.panel.hangar {
		display: grid;
		grid-template-areas: 'heading' 'bay' 'roster' 'details' 'actions';
		grid-template-columns: minmax(0, 1fr);
		align-content: safe center;
		justify-content: normal;
		gap: clamp(0.75rem, 3cqw, 1.6rem);
		text-align: left;
	}

	.hangar .menu-head { grid-area: heading; }

	/* The bay is open black space marked only at two corners, like a viewfinder. */
	.hull-bay {
		grid-area: bay;
		position: relative;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: clamp(9.8rem, 48cqw, 19rem);
	}

	.hull-bay::before,
	.hull-bay::after {
		content: '';
		position: absolute;
		width: 1.1rem;
		height: 1.1rem;
		border: 0 solid var(--rule);
	}

	.hull-bay::before { inset: 0 auto auto 0; border-width: 1px 0 0 1px; }
	.hull-bay::after { inset: auto 0 0 auto; border-width: 0 1px 1px 0; }

	.hull-portrait {
		display: block;
		width: clamp(10rem, 47cqw, 19rem);
		aspect-ratio: 1;
	}

	.hull-list.menu {
		grid-area: roster;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		min-width: 0;
		margin: 0;
		gap: 0.15rem;
	}

	.hull-list.menu button {
		display: grid;
		grid-template-rows: auto 1fr auto;
		justify-items: center;
		gap: 0.22rem;
		height: 100%;
		padding: 0.38rem 0.06rem;
		border: 1px solid transparent;
		color: var(--muted);
		font: 400 clamp(0.6rem, 2.6cqw, 0.88rem)/1.1 var(--display);
		text-align: center;
	}

	.hull-list.menu button[aria-pressed='true'] {
		border-color: var(--cream);
		color: var(--cream);
	}

	.hull-thumb {
		display: block;
		width: clamp(1.65rem, 9.5cqw, 3.6rem);
		aspect-ratio: 1;
	}

	.hull-label {
		text-wrap: balance;
		overflow-wrap: anywhere;
	}

	.hull-list small {
		color: var(--muted);
		font: 400 clamp(0.6rem, 2.6cqw, 0.76rem)/1.15 var(--display);
	}

	.hull-list [aria-pressed='true'] small { color: var(--signal); }

	@container (max-width: 24rem) {
		.hull-list.menu { grid-template-columns: 1.16fr 1.08fr 0.9fr 0.96fr 0.9fr; }
		.hull-list [data-hull='basic'] .hull-label {
			font-size: 0.62rem;
			white-space: nowrap;
		}
	}

	.hull-detail {
		grid-area: details;
		display: grid;
		align-content: center;
		gap: 0.6em;
		min-width: 0;
		color: var(--muted);
		font: 400 clamp(0.86rem, 3.9cqw, 0.95rem)/1.5 var(--display);
	}

	.hull-name {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25em 0.5em;
		flex-wrap: wrap;
	}

	.hull-detail p { margin: 0; }

	.hull-role, .active-hull {
		color: var(--signal);
		font-size: 0.86em;
	}

	.hull-detail .hull-role { margin-block-start: 0.35em; }
	.hull-detail > p { max-width: 34ch; }

	.menu.panel-controls {
		grid-area: actions;
		flex-direction: row;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.4rem 1rem;
		min-width: 0;
		margin: 0;
		padding-block-start: 0.6em;
		border-block-start: 1px solid var(--rule);
	}

	.panel-controls button { width: auto; }

	@container (min-width: 40rem) {
		.panel.hangar {
			grid-template-areas: 'heading heading' 'bay details' 'roster roster' 'actions actions';
			grid-template-columns: minmax(0, 1.22fr) minmax(0, 0.78fr);
			column-gap: clamp(1.6rem, 5cqw, 3rem);
		}

		.hull-name {
			align-items: flex-start;
			flex-direction: column;
			gap: 0.7em;
		}

		.hull-bay { min-height: clamp(17rem, 39cqw, 24rem); }
		.hull-portrait { width: clamp(16rem, 36cqw, 22rem); }
	}

	.panel.upgrade {
		--signal: var(--amber);
		gap: 0.75rem;
	}

	.upgrade .tag {
		font: 400 0.85rem/1.4 var(--display);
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

	.choices .level { color: var(--bright); font-size: 0.83em; }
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
	:is(.launch-menu, .title-settings, .outcome-menu, .panel-controls, .skill-unlock, .ledger .menu, .initials .menu) button {
		padding-inline-start: 1.6em;
	}

	:is(.launch-menu, .title-settings, .outcome-menu, .panel-controls, .skill-unlock, .ledger .menu, .initials .menu) button::before {
		content: '>' / '';
		position: absolute;
		left: 0.55em;
		opacity: 0;
	}

	:is(.launch-menu, .title-settings, .outcome-menu, .panel-controls, .skill-unlock, .ledger .menu, .initials .menu) button:is(:hover, :focus-visible, .primary):not(:disabled)::before {
		opacity: 1;
	}

	.menu.launch-menu {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		width: 100%;
		min-width: 0;
		gap: 0.15rem 0.75rem;
		margin: 0;
	}

	.launch-menu li:is(:first-child, :last-child) { grid-column: 1 / -1; }

	.menu.title-settings {
		flex-direction: row;
		flex-wrap: wrap;
		justify-content: center;
		min-width: 0;
		gap: 0.15em 0.5em;
		margin: 0.5em 0 0;
	}

	.title-settings button {
		color: var(--muted);
		font: 400 0.78rem/1.2 var(--display);
	}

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

	.launch-menu li:nth-child(2) button {
		flex-wrap: wrap;
		align-content: center;
		gap: 0.14em 0.5em;
	}

	@container (max-width: 29rem) {
		.launch-menu li:nth-child(2) small { flex-basis: 100%; text-align: left; }
	}

	.launch-menu button small {
		color: var(--muted);
		font: 400 clamp(0.65rem, 3cqw, 0.76rem)/1.2 var(--display);
		letter-spacing: 0;
		text-transform: none;
		text-align: right;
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

	.menu .back span { margin-inline-end: 0.25em; }

	.menu button:hover,
	.menu button:focus-visible {
		background: color-mix(in srgb, var(--cream) 7%, transparent);
		text-shadow: var(--glitch);
	}

	.hull-list.menu button:hover,
	.branch-tabs.menu button:hover,
	.tree-branches .node button:hover,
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

	.ledger {
		--rank-columns: 2.2rem 2.8rem minmax(4.25rem, 1fr) minmax(5rem, 0.82fr);
		gap: 0.6rem;
		text-align: left;
	}

	.ledger-head {
		--emblem-glyph: clamp(6px, 2cqw, 12px);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.45em;
		width: min(100%, 32rem);
		margin-block-end: 0.75rem;
	}

	.board,
	.rank-head,
	.empty-board {
		box-sizing: border-box;
		width: min(100%, 32rem);
		margin: 0;
		padding: 0;
		list-style: none;
		font-variant-numeric: tabular-nums;
	}

	.board li,
	.rank-head {
		display: grid;
		grid-template-columns: var(--rank-columns);
		align-items: baseline;
		gap: 0.28rem;
		padding: 0.55em 0.5em;
		text-align: left;
	}

	.rank-head {
		color: var(--muted);
		border-block-end: 1px solid var(--rule);
		font: 400 0.72rem/1.2 var(--display);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.rank-head :nth-child(3), .pts, .reach, .rank-head :last-child { text-align: right; }
	.board li { border: 1px solid transparent; }
	.board li.mine { border-color: var(--cream); text-shadow: var(--glitch); }
	.rank, .reach { color: var(--muted); }
	.mine .rank, .mine .reach { color: inherit; }
	.mine .pts { color: var(--bright); text-shadow: none; }
	.reach { font: 400 0.86em/1.15 var(--display); }

	.empty-board {
		padding-block: 1rem;
		border-block: 1px solid var(--rule);
		font-family: var(--display);
	}

	.ledger .menu {
		width: min(100%, 32rem);
		min-width: 0;
		margin: 0.4rem 0 0;
	}

	.ledger .menu button { width: auto; }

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

		.arcade[open] { gap: 0.45rem; }
		.panel { padding: 0.65rem; }

		.panel.title { gap: 0.55rem; }
		.panel h2.logo { font-size: clamp(9px, 3.9cqw, 15px); }
		.title-art { --eye-glyph: clamp(6.5px, 2.5cqw, 10px); }

		.panel.hangar, .panel.tree, .panel.transmission { gap: 0.55rem; }

		.hull-bay { min-height: 8.3rem; }
		.hull-portrait { width: 9rem; }
		.hull-thumb { width: 1.8rem; }
		.hull-list.menu button { letter-spacing: -0.035em; }
		.hull-list small { font-size: 0.58rem; }
		.hull-detail { font-size: 0.79rem; }

		.tree-branches.menu { --path-gap: 0.34rem; }
		.tree-branches .node button { min-height: 2.75rem; }
		.skill-details { font-size: 0.78rem; }
	}

	@media (max-height: 31rem) and (min-width: 31rem) {
		.arcade[data-phase='title'] .screen { width: min(100cqw, 55rem); }
		.panel.title {
			grid-template-areas: 'logo art' 'menu art' 'controls art';
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: center;
			gap: 0.5rem;
			padding: 0.75rem;
		}
		.panel h2.logo { font-size: min(1.5cqw, 12px); }
		.title-art { --eye-glyph: min(1.36cqw, 11px); }

		.panel.hangar, .panel.tree { padding: 0.7rem; gap: 0.45rem; }
		.panel.hangar {
			grid-template-areas: 'heading heading' 'bay details' 'roster actions';
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
			align-items: center;
		}
		.hull-bay { min-height: 8.25rem; }
		.hull-portrait { width: 8.25rem; }
		.hull-thumb { width: 1.8rem; }
		.hull-list.menu button { font-size: 0.67rem; }
		.hull-detail { font-size: 0.78rem; }
		.hull-name { align-items: baseline; gap: 0.3rem; }

		.panel.tree {
			grid-template-areas: 'heading heading' 'branches branches' 'paths skill' 'actions actions';
			grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		}
		.skill-details {
			padding-block-start: 0;
			padding-inline-start: 0.75rem;
			border-block-start: 0;
			border-inline-start: 1px solid var(--rule);
		}
		.branch-tabs.menu button { grid-auto-flow: column; justify-content: center; }
		.tree-branches.menu { --path-gap: 0.3rem; }
		.tree-branches .node button { min-height: 2.75rem; }
		.skill-reading {
			--upgrade-icon-size: 3.2rem;
			grid-template-columns: auto minmax(0, 1fr);
		}
		.skill-details { font-size: 0.77rem; }
		.skill-details h3 { overflow-wrap: anywhere; }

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
	.arcade.touch[open][data-phase='playing'] {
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
		.arcade.touch[open][data-phase='playing'] {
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

	/* Reveal: helmet to cartridge to console. */
	.reveal {
		position: fixed;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.veil {
		position: absolute;
		inset: 0;
		background: var(--ground);
	}

	.snap {
		position: fixed;
	}

	.rig {
		--k: 1;
		position: absolute;
		left: 50%;
		top: 50%;
		width: min(20rem, 86vw);
		transform: translate(-50%, -30%) scale(var(--k));
	}

	/* A console sized for a phone looks like a toy on a big screen. */
	@media (min-width: 48rem) and (min-height: 46rem) {
		.rig {
			--k: 1.15;
		}
	}

	@media (min-width: 64rem) and (min-height: 54rem) {
		.rig {
			--k: 1.3;
		}
	}

	/*
	 * The cartridge. Its box ends at the contact edge, and it rests with that edge on the slot's
	 * front lip, so clipping its bottom by as much as it moves down reads as sliding into the slot.
	 */
	.cart {
		--lip: calc(0.8rem + 1px);
		position: absolute;
		left: 50%;
		bottom: calc(100% - var(--lip));
		z-index: 3;
		width: 5.4rem;
		aspect-ratio: 9 / 11;
		margin-left: -2.7rem;
		clip-path: inset(-0.5rem -0.5rem 0 -0.5rem);
		filter: drop-shadow(1px 0 0 var(--coral)) drop-shadow(-1px 0 0 var(--teal));
		opacity: 0;
	}

	.cart.inserted {
		opacity: 1;
		transform: translateY(26%);
		clip-path: inset(-0.5rem -0.5rem 26% -0.5rem);
	}

	.shell {
		position: absolute;
		inset: 0 0 0.42rem;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.28rem;
		padding: 0.8rem 0.42rem 0.36rem;
		border: var(--chrome);
		border-radius: 0.3rem 0.3rem 0.16rem 0.16rem;
		background: linear-gradient(
			160deg,
			color-mix(in srgb, var(--cream) 14%, var(--charcoal)),
			var(--charcoal) 42%,
			color-mix(in srgb, #000 35%, var(--charcoal))
		);
		clip-path: polygon(0 0, calc(100% - 0.75rem) 0, 100% 0.75rem, 100% 100%, 0 100%);
	}

	/* The chamfer's edge, which the clip would otherwise leave unlined. */
	.shell::after {
		content: '';
		position: absolute;
		top: calc(0.375rem - 2px);
		right: calc(-0.155rem - 1px);
		width: 1.06rem;
		height: 2px;
		background: var(--cream);
		transform: rotate(45deg);
	}

	.grip {
		position: absolute;
		top: 0.22rem;
		left: 0.42rem;
		right: 1.05rem;
		height: 0.36rem;
		background: repeating-linear-gradient(
			180deg,
			color-mix(in srgb, var(--cream) 30%, transparent) 0 1px,
			transparent 1px 0.12rem
		);
	}

	.art {
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		border: 2px solid transparent;
		border-radius: 0.2rem;
		background:
			linear-gradient(var(--ground), var(--ground)) padding-box,
			var(--visor) border-box;
		overflow: hidden;
	}

	.art canvas {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.name {
		font-size: 0.42rem;
		line-height: 1;
		letter-spacing: 0.24em;
		text-align: center;
		text-transform: uppercase;
		text-shadow:
			1px 0 var(--coral),
			-1px 0 var(--teal);
	}

	/* Gold contacts on the edge that goes in first. */
	.pins {
		position: absolute;
		left: 15%;
		right: 15%;
		bottom: 0;
		height: calc(0.42rem + 1px);
		margin-top: -1px;
		box-sizing: border-box;
		padding: 0.06rem 0.12rem 0.1rem;
		border: var(--chrome);
		border-top: 0;
		border-radius: 0 0 0.14rem 0.14rem;
		background:
			repeating-linear-gradient(90deg, var(--amber) 0 0.13rem, transparent 0.13rem 0.24rem) content-box,
			color-mix(in srgb, #000 30%, var(--charcoal));
	}

	/* A bartop cabinet: a raised deck with the cartridge slot, then a portrait screen like the game's. */
	.console {
		position: relative;
		z-index: 2;
	}

	.deck {
		display: block;
		position: relative;
		height: 1.15rem;
		margin: 0 1.3rem;
		border: var(--chrome);
		border-bottom: 0;
		border-radius: 0.7rem 0.7rem 0 0;
		box-shadow:
			2px 0 var(--coral),
			-2px 0 var(--teal);
		background: linear-gradient(
			180deg,
			color-mix(in srgb, var(--cream) 16%, var(--charcoal)),
			color-mix(in srgb, var(--cream) 5%, var(--charcoal))
		);
	}

	.slot {
		position: absolute;
		left: 50%;
		top: 0.32rem;
		width: 6.2rem;
		height: 0.48rem;
		margin-left: -3.1rem;
		border-radius: 0.2rem;
		background: #000;
		box-shadow:
			inset 0 0.14rem 0.2rem #000,
			0 1px 0 color-mix(in srgb, var(--cream) 28%, transparent);
	}

	.face {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		row-gap: 0.55rem;
		margin-top: -1px;
		padding: 0.8rem 0.9rem 0.6rem;
		border: var(--chrome);
		border-radius: 0.55rem 0.55rem 1.1rem 1.1rem;
		background: linear-gradient(
			180deg,
			color-mix(in srgb, var(--cream) 9%, var(--charcoal)),
			color-mix(in srgb, #000 42%, var(--charcoal))
		);
		box-shadow:
			2px 0 var(--coral),
			-2px 0 var(--teal);
	}

	.bezel {
		grid-column: 2;
		padding: 0.32rem;
		border: 1px solid color-mix(in srgb, var(--cream) 22%, transparent);
		border-radius: 0.4rem;
		background: #0b0c10;
	}

	/* Dark glass until the feed powers on over it. */
	.tv {
		display: block;
		height: 7rem;
		aspect-ratio: 3 / 4;
		background:
			linear-gradient(155deg, color-mix(in srgb, var(--cream) 9%, transparent), transparent 38%),
			repeating-linear-gradient(0deg, transparent 0 2px, color-mix(in srgb, var(--cream) 4%, transparent) 2px 3px),
			#07080b;
	}

	/* The console's picture, laid over its glass and later flown to the game's screen. */
	.feed {
		position: fixed;
		left: 0;
		top: 0;
		opacity: 0;
	}

	/* A ball-top stick: the ball, its shaft, and the ring it sits in. */
	.joy {
		position: relative;
		justify-self: center;
		width: 1.2rem;
		height: 1.2rem;
		margin-bottom: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 35% 30%,
			color-mix(in srgb, var(--cream) 50%, var(--coral)),
			var(--coral) 45%,
			color-mix(in srgb, #000 35%, var(--coral))
		);
	}

	.joy::before,
	.joy::after {
		content: '';
		position: absolute;
		left: 50%;
	}

	.joy::before {
		top: calc(100% + 0.5rem);
		width: 1.7rem;
		height: 0.44rem;
		margin-left: -0.85rem;
		border: 1px solid color-mix(in srgb, var(--cream) 25%, transparent);
		border-radius: 50%;
		background: #0b0c10;
	}

	.joy::after {
		top: 100%;
		width: 0.2rem;
		height: 0.74rem;
		margin-left: -0.1rem;
		background: linear-gradient(90deg, #000, color-mix(in srgb, var(--cream) 45%, var(--charcoal)), #000);
	}

	.buttons {
		justify-self: center;
		display: flex;
		align-items: flex-start;
		gap: 0.3rem;
		margin-bottom: 0.6rem;
	}

	.buttons span {
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 35% 30%,
			color-mix(in srgb, var(--cream) 45%, var(--teal)),
			var(--teal) 50%,
			color-mix(in srgb, #000 40%, var(--teal))
		);
		box-shadow: 0 2px 0 color-mix(in srgb, #000 70%, var(--teal));
	}

	.buttons span + span {
		margin-top: -0.45rem;
		background: radial-gradient(
			circle at 35% 30%,
			color-mix(in srgb, var(--cream) 45%, var(--amber)),
			var(--amber) 50%,
			color-mix(in srgb, #000 40%, var(--amber))
		);
		box-shadow: 0 2px 0 color-mix(in srgb, #000 70%, var(--amber));
	}

	.plate {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 0.55rem;
		letter-spacing: 0.2em;
		color: var(--sage);
	}

	.led {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #2a1512;
		border: 1px solid color-mix(in srgb, var(--cream) 30%, transparent);
	}

	.led.lit {
		background: var(--coral);
		box-shadow: 0 0 0.6rem var(--coral);
	}

	.skip {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.5rem;
		margin: 0;
		text-align: center;
		font-size: 0.72rem;
		color: var(--sage);
	}
</style>
