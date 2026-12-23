import { constellation } from './world.ts';
import type { GunId, WeaponId } from './armory.ts';
import { hitSeal } from './finales.ts';
import { harmBoss } from './bosses.ts';
import { harmFoe } from './foes.ts';
import { blocks, DASH_TIME, overlaps, STEP, T, TILE, type Rect } from './physics.ts';
import { onHit, recall, shotDamage, steer } from './guns.ts';
import { strikeFixtures } from './tasks.ts';
import { burst, charge, cue, harmCharge, hurt, middle, near, shoot, type Bolt, type World } from './world.ts';

/** Opens every tile of one breakable kind inside the box. A reactor plate takes its whole column with it. */
export function breakTiles(w: World, box: Rect, code: number, weapon?: WeaponId | GunId) {
	const t = w.terrain;
	const x1 = Math.min(t.w - 1, Math.floor((box.x + box.w - 0.01) / TILE));
	const y1 = Math.min(t.h - 1, Math.floor((box.y + box.h - 0.01) / TILE));
	for (let y = Math.max(0, Math.floor(box.y / TILE)); y <= y1; y++) {
		for (let x = Math.max(0, Math.floor(box.x / TILE)); x <= x1; x++) {
			const i = y * t.w + x;
			if (t.gone[i] || t.tiles[i] !== code) continue;
			t.gone[i] = 1;
			if (code === T.PLATE) {
				for (const step of [-t.w, t.w]) for (let j = i + step; t.tiles[j] === T.PLATE; j += step) t.gone[j] = 1;
			}
			burst(w, { x: x * TILE + 8, y: y * TILE + 8 }, 'stone', 7, 'spark', weapon);
			cue(w, 'blast');
		}
	}
}

/** What is left when a bomb lands or a mine runs out. */
function burstOpen(w: World, b: Bolt) {
	const c = middle(b);
	if (b.shape === 'bomb') {
		burst(w, c, 'ember', 14, 'ring');
		cue(w, 'blast');
		if (near(c, middle(w.knight), 20)) hurt(w, 'Caught in a blast. Dash clear of the landing point.');
		const ward = charge(w);
		if (ward && near(c, middle(ward), 24)) harmCharge(w);
	} else if (b.shape === 'mine') {
		for (let i = 0; i < 6; i++) {
			const a = (i * Math.PI) / 3;
			shoot(w, 'foe', 'spore', c, { vx: Math.cos(a) * 92, vy: Math.sin(a) * 92 }, { life: 0.7 });
		}
		cue(w, 'blast');
	}
}

function land(w: World, b: Bolt) {
	const ward = charge(w);
	if (b.owner === 'foe') {
		const k = w.knight;
		if (overlaps(b, k)) {
			const parry = !w.countered && k.dash >= DASH_TIME - 4 * STEP && b.vx * k.dashDir < -1;
			if ((parry || w.brace >= 1) && b.shape !== 'bomb' && b.shape !== 'mine') {
				const direction = parry ? k.dashDir : -Math.sign(b.vx);
				if (parry) w.countered = true;
				else w.brace = 0;
				constellation(w, 'aegis4');
				const at = middle(b);
				b.life = 0;
				shoot(w, 'knight', 'blade', at, { vx: direction * 300, vy: -b.vy }, { damage: 4, life: .7, reflected: true });
				burst(w, at, 'gold', 12, 'ring');
				cue(w, 'counter');
				return;
			}
			if (b.shape !== 'bomb') hurt(w, b.shape === 'mine'
				? 'Mine contact. Leave room for the burst.'
				: 'Hit by a projectile. Dash into approaching shots to counter.');
			b.life = 0;
		} else if (ward && overlaps(b, ward)) {
			if (b.shape !== 'bomb') harmCharge(w);
			b.life = 0;
		}
		return;
	}
	const pierces = b.shape === 'arc' || b.gun === 'rail' || w.astral?.powers.has('prism');
	if (strikeFixtures(w, b)) b.life = 0;
	for (const f of w.foes) {
		if (f.hp <= 0 || b.hits.includes(f.id) || !overlaps(b, f) || (f.kind === 'burrower' && f.phase === 'patrol')) continue;
		b.hits.push(f.id);
		if (harmFoe(w, f, shotDamage(b, f), { x: b.x - b.vx * STEP * 2, y: b.y }, pierces)) onHit(w, b, f);
		if (!pierces && b.gun !== 'disc') {
			b.life = 0;
			return;
		}
	}
	if (w.boss && b.life > 0 && !b.hits.includes(-1) && overlaps(b, w.boss)) {
		const counter = !!b.reflected;
		const boss = w.boss;
		if (harmBoss(w, shotDamage(b, boss), pierces || counter, counter ? 'counter' : 'shot')) onHit(w, b, boss);
		if (b.gun === 'disc') b.hits.push(-1);
		else b.life = 0;
	}
}

export function stepBolts(w: World) {
	// Bursts add bolts as this runs. They start moving on the next step.
	const count = w.bolts.length;
	for (let n = 0; n < count; n++) {
		const b = w.bolts[n];
		if (b.life <= 0) continue;
		if (b.gun) steer(w, b);
		if (b.life <= 0) continue;
		if (b.spin) {
			const c = Math.cos(b.spin * STEP);
			const s = Math.sin(b.spin * STEP);
			[b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
		}
		b.vy += b.weight * STEP;
		b.x += b.vx * STEP;
		b.y += b.vy * STEP;
		b.life -= STEP;
		if (b.shape === 'arc') breakTiles(w, b, T.PLATE, b.gun);
		const c = middle(b);
		if (blocks(w.terrain, Math.floor(c.x / TILE), Math.floor(c.y / TILE))) {
			if (b.gun) burst(w, c, 'stone', 6, 'spark', b.gun);
			if (b.gun === 'disc' && !b.returning) {
				b.x -= b.vx * STEP;
				b.y -= b.vy * STEP;
				recall(b);
			} else b.life = 0;
		} else if (b.owner === 'foe' && b.shape !== 'mine' && hitSeal(w, b, 1)) b.life = 0;
		else land(w, b);
		if (b.life <= 0 && b.owner === 'foe') burstOpen(w, b);
	}
	w.bolts = w.bolts.filter((b) => b.life > 0);
}
