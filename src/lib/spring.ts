/** Springs described by duration and bounce. A new target keeps the current velocity. */
type Spring = { value: number; target: number; velocity: number; set: (target: number, kick?: number) => void };

const moving = new Set<(seconds: number) => void>();
let last = 0;

function frame(now: number) {
	const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.032);
	last = now;
	if (seconds) for (const step of moving) step(seconds);
	// Nothing runs once every spring has settled.
	if (moving.size) requestAnimationFrame(frame);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function spring(value: number, draw: (value: number) => void, duration = 0.45, bounce = 0.25): Spring {
	const stiffness = (2 * Math.PI / duration) ** 2;
	const damping = 4 * Math.PI * (1 - bounce) / duration;
	const step = (seconds: number) => {
		const count = Math.ceil(seconds / 0.004);
		const slice = seconds / count;
		for (let i = 0; i < count; i++) {
			self.velocity += ((self.target - self.value) * stiffness - self.velocity * damping) * slice;
			self.value += self.velocity * slice;
		}
		if (Math.abs(self.target - self.value) < 0.002 && Math.abs(self.velocity) < 0.02) {
			self.value = self.target;
			self.velocity = 0;
			moving.delete(step);
		}
		draw(self.value);
	};
	const self: Spring = {
		value,
		target: value,
		velocity: 0,
		set(target, kick = 0) {
			if (target === self.target && !kick) return;
			self.target = target;
			if (reducedMotion()) {
				moving.delete(step);
				self.value = target;
				self.velocity = 0;
				draw(target);
				return;
			}
			self.velocity += kick;
			if (!moving.size) {
				last = performance.now();
				requestAnimationFrame(frame);
			}
			moving.add(step);
		}
	};
	return self;
}
