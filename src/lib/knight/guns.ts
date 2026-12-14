import type { GunId } from './armory.ts';
import type { Point } from './atlas.ts';
import { buried } from './foes.ts';
import { STEP, type Rect } from './physics.ts';
import { brand } from './runes.ts';
import { relayBox } from './tasks.ts';
import { burst, cue, middle, shoot, type Bolt, type Status, type World } from './world.ts';

const FLIGHT: Record<GunId, { speed: number; life: number }> = {
	bolter: { speed: 235, life: 2.8 },
	scatter: { speed: 260, life: .48 },
	rail: { speed: 480, life: 2.8 },
	wisp: { speed: 165, life: 3 },
	disc: { speed: 260, life: 2 }
};

export function fireGun(w: World, muzzle: Point) {
	const k = w.knight;
	const arsenal = k.gear.loadout?.arsenal;
	const gun = arsenal?.gun ?? 'bolter';
	const mods = arsenal?.mods[gun];
	const flux = k.gear.mastery?.flux ?? 0;
	const heavy = k.fired === 'charged' || (flux === 4 && k.cells === 0);
	const damage = (heavy ? 5 : 2) + Number(flux >= 3);
	const { speed, life } = FLIGHT[gun];
	function launch(vy: number, power: number, pace = 1) {
		shoot(w, 'knight', heavy ? 'arc' : 'bolt', muzzle, { vx: k.face * speed * pace, vy }, {
			gun: arsenal?.gun, mods, damage: power, life: heavy && gun === 'scatter' && !vy ? 2.8 : life
		});
	}
	launch(0, damage);
	const weak = Math.floor(damage / 2);
	if (gun === 'scatter') {
		launch(-76, weak);
		launch(76, weak);
	}
	if (mods?.includes('echo')) launch(0, weak, .75);
}

export function recall(b: Bolt) {
	b.returning = true;
	b.spin = 0;
	b.hits.length = 0;
}

export function steer(w: World, b: Bolt) {
	if (b.gun === 'disc' && b.life <= 1.4 && !b.returning) recall(b);
	const seek = b.mods?.includes('seek');
	if (!b.returning && !seek && b.gun !== 'wisp') return;
	const c = middle(b);
	if (b.returning) {
		const k = middle(w.knight);
		const distance = Math.hypot(k.x - c.x, k.y - c.y);
		if (distance <= 320 * STEP) {
			b.life = 0;
			return;
		}
		b.vx = 320 * (k.x - c.x) / distance;
		b.vy = 320 * (k.y - c.y) / distance;
		return;
	}
	// Keep a clear horizontal aim at a switch even if a foe is closer.
	const task = w.task;
	if (task.kind === 'relays' && b.vy === 0 && w.level.relays.some((p, i) => {
		const r = relayBox(p);
		return !task.lit.includes(i) && (p.x - c.x) * b.vx > 0 && c.y >= r.y && c.y <= r.y + r.h;
	})) return;
	let nearest = 180;
	let turn = 0;
	function consider(target: Rect) {
		const p = middle(target);
		const dx = p.x - c.x;
		const dy = p.y - c.y;
		const dot = b.vx * dx + b.vy * dy;
		const distance = Math.hypot(dx, dy);
		if (dot <= 0 || distance >= nearest) return;
		nearest = distance;
		turn = Math.atan2(b.vx * dy - b.vy * dx, dot);
	}
	for (const f of w.foes) if (f.hp > 0 && !buried(f) && !b.hits.includes(f.id)) consider(f);
	if (w.boss && !b.hits.includes(-1)) consider(w.boss);
	const limit = b.gun === 'wisp' ? (seek ? 12 : 6) : 3;
	b.spin = Math.max(-limit, Math.min(limit, turn / STEP));
}

export function onHit(w: World, b: Bolt, target: Rect & Status) {
	if (w.astral) brand(w, target, middle(target));
	if (b.mods?.includes('ember') && !w.astral?.powers.has('ember')) {
		target.burn = 1.3;
		burst(w, middle(target), 'ember', 5);
	}
	if (b.mods?.includes('frost') && !w.astral?.powers.has('frost')) {
		if (!target.chill) cue(w, 'frost');
		target.chill = 1.5;
		burst(w, middle(target), 'ice', 5);
	}
}
