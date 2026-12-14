import { dashRemaining, NO_INPUT, STEP, stroke, type Action, type Input, type Knight } from './physics.ts';

export type Direction = 'left' | 'right' | 'up' | 'down';
export type Control = Direction | Action;

export const keys: Record<string, Control> = {
	ArrowLeft: 'left', KeyA: 'left',
	ArrowRight: 'right', KeyD: 'right',
	ArrowDown: 'down', KeyS: 'down',
	ArrowUp: 'up', KeyW: 'up',
	Space: 'jump', KeyZ: 'jump',
	KeyJ: 'attack', KeyX: 'attack',
	KeyK: 'fire', KeyC: 'fire',
	ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash'
};

export function direction(x: number, y: number) {
	const threshold = Math.max(.18, Math.max(Math.abs(x), Math.abs(y)) * .45);
	return {
		x: Math.abs(x) < threshold ? undefined : x < 0 ? 'left' : 'right',
		y: Math.abs(y) < threshold ? undefined : y < 0 ? 'up' : 'down'
	} as const;
}

const DOUBLE_TAP_MS = 240;

export function controls() {
	const held = new Map<string, Control>();
	const suppressed = new Set<string>();
	// Keep even a tap that begins and ends between two simulation ticks.
	const taps = new Map<string, Control>();

	let lastTap: { key: string; time: number } | null = null;
	let dashDirection: Input['x'] = 0;

	function set(source: string, control?: Control, keyTime?: number) {
		if (held.get(source) === control) return;
		suppressed.delete(source);
		held.delete(source);
		if (control) {
			if (keyTime !== undefined && (control === 'left' || control === 'right')) {
				if (lastTap?.key === source && keyTime - lastTap.time <= DOUBLE_TAP_MS) {
					dashDirection = control === 'left' ? -1 : 1;
					dash = 6;
					lastTap = null;
				} else lastTap = { key: source, time: keyTime };
			}
			held.set(source, control);
			taps.set(source, control);
		}
	}

	let queuedAim: Pick<Input, 'x' | 'y'> | null = null;
	let dash = 0;
	let queuedFire: Input['x'] | null = null;
	let queuedJump = false;
	let queuedTurn: Input['x'] = 0;

	function sample(k: Knight): Input {
		const pressed = new Set<Action>();
		const input: Input = { ...NO_INPUT, pressed };
		function apply(control: Control, tap: boolean) {
			switch (control) {
				case 'left':
				case 'right':
					input.x = control === 'left' ? -1 : 1;
					if (tap) queuedTurn = input.x;
					break;
				case 'up': input.y = -1; break;
				case 'down': input.y = 1; break;
				default:
					input[control] = true;
					if (tap) pressed.add(control);
			}
		}
		for (const control of taps.values()) apply(control, true);
		// Map insertion order lets the newest direction win until that finger or key lifts.
		for (const [source, control] of held) if (!suppressed.has(source)) apply(control, false);
		taps.clear();

		// Keep a single follow-up through hit stop, recovery, or the end of a dash.
		if (pressed.has('attack')) queuedAim = { x: input.x, y: input.y };
		if (pressed.has('dash')) {
			lastTap = null;
			dashDirection = 0;
			dash = 6;
		}
		if (pressed.has('fire')) queuedFire = input.x;
		if (k.laden) {
			queuedAim = null;
			queuedFire = null;
		}
		input.dash = dash > 0 && canDash(k);
		if (input.dash) {
			if (dashDirection) input.x = dashDirection;
			dash = 0;
		} else if (dash) dash--;

		// Movement runs before attacks. A jump needs the first free movement tick.
		const dashing = input.dash || k.dash > 0;
		if (!dashing) {
			input.turn = queuedTurn !== 0 && queuedTurn === input.x;
			queuedTurn = 0;
		}
		if (dashing && pressed.has('jump')) queuedJump = true;
		const busy = input.dash || dashRemaining(k.dash, STEP) > 0 || (dashing && queuedJump);
		const ready = !k.attack || k.attack.t + STEP >= stroke(k.attack).gap;
		input.meleeHeld = input.attack;
		input.attack = !busy && ready && !k.laden && queuedAim !== null;
		// Keep an existing hold continuous. Mask only fresh taps until the dash releases them.
		input.fire = !k.laden && (busy ? input.fire && k.prev.fire && queuedFire === null : input.fire || queuedFire !== null);
		input.jump = dashing ? input.jump && k.prev.jump && !queuedJump : input.jump || queuedJump;
		if (input.jump) queuedJump = false;
		if (input.fire) {
			input.attackFacing = input.x || queuedFire || k.face;
			queuedFire = null;
		}
		if (input.attack) {
			input.attackFacing = input.x || queuedAim?.x || k.face;
			input.y = queuedAim?.y ?? input.y;
			queuedAim = null;
		}
		return input;
	}

	function clear(k?: Knight) {
		held.clear();
		suppressed.clear();
		resetBuffers(k);
	}

	// Keep track of physical holds so polling a gamepad cannot recreate a press.
	function recover(k: Knight) {
		for (const source of held.keys()) suppressed.add(source);
		resetBuffers(k);
	}

	function resetBuffers(k?: Knight) {
		lastTap = null;
		dashDirection = 0;
		taps.clear();
		queuedAim = null;
		queuedJump = false;
		queuedTurn = 0;
		queuedFire = null;
		dash = 0;
		if (!k) return;
		k.prev = NO_INPUT;
		k.buffer = k.charge = k.meleeCharge = 0;
		k.queued = false;
	}

	function cancel(source: string, k?: Knight) {
		if (held.get(source) === 'attack') {
			queuedAim = null;
			if (k) k.meleeCharge = 0;
		}
		suppressed.delete(source);
		taps.delete(source);
		held.delete(source);
	}

	function gamepad(device?: Pick<Gamepad, 'axes' | 'buttons'>) {
		const pressed = (index: number) => device?.buttons[index]?.pressed;
		const aim = direction(device?.axes[0] ?? 0, device?.axes[1] ?? 0);
		set('padX', pressed(14) ? 'left' : pressed(15) ? 'right' : aim.x);
		set('padY', pressed(12) ? 'up' : pressed(13) ? 'down' : aim.y);
		set('padA', pressed(0) ? 'jump' : undefined);
		set('padXButton', pressed(2) ? 'attack' : undefined);
		set('padYButton', pressed(3) ? 'fire' : undefined);
		set('padB', pressed(1) || pressed(5) ? 'dash' : undefined);
	}

	return { held, set, cancel, sample, clear, recover, gamepad };
}

// Keep a held direction through small thumb movements near a diagonal or centre.
export function steerThumb(x: number, y: number, horizontal?: Control, vertical?: Control) {
	const extent = Math.max(Math.abs(x), Math.abs(y));
	function axis(value: number, negative: Direction, positive: Direction, previous?: Control) {
		const next = value < 0 ? negative : positive;
		const threshold = previous === next ? Math.max(.13, extent * .35) : Math.max(.21, extent * .5);
		return Math.abs(value) >= threshold ? next : undefined;
	}
	return { x: axis(x, 'left', 'right', horizontal), y: axis(y, 'up', 'down', vertical) };
}

export const canDash = (k: Knight) => k.dash <= 0 && k.dashCool <= STEP && (k.ground || k.coyote > 0 || k.airDashes > 0);

// Normalized coordinates within the two-by-two action pad. Bridge the gutter
// and require a deliberate crossing before changing the held action.
export function slideAction(x: number, y: number, previous?: Action): Action | undefined {
	if (x < -.08 || x > 1.08 || y < -.08 || y > 1.08) return;
	const right = previous === 'jump' || previous === 'fire';
	const bottom = previous === 'attack' || previous === 'jump';
	const column = x > (previous ? right ? .44 : .56 : .5);
	const row = y > (previous ? bottom ? .39 : .51 : .45);
	return row ? column ? 'jump' : 'attack' : column ? 'fire' : 'dash';
}
