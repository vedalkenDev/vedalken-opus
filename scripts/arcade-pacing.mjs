import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Pass one or more sim.ts paths to compare revisions with identical pilots and seeds.
const paths = process.argv.slice(2);
const sources = await Promise.all(
	(paths.length ? paths : ['src/lib/arcade/sim.ts']).map(async (path) => {
		const source = pathToFileURL(resolve(path));
		return { path, sim: await import(source.href), hazards: await import(new URL('./hazards.ts', source).href) };
	})
);
const seeds = [7, 21, 42, 73, 101];

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function aim(g, sim) {
	const s = g.ship;
	if (g.stage.kind === 'boss') {
		const boss = g.stage.boss;
		if (boss.id === 'sentinel') {
			const down = Math.sin(boss.spin) >= 0 ? boss.spin : boss.spin + Math.PI;
			return boss.x + Math.cos(down) * sim.RING_R * 0.8;
		}
		return boss.x;
	}
	let tx = sim.W / 2;
	let best = Infinity;
	for (const e of g.enemies) {
		const d = Math.abs(e.x - s.x) + (e.y < 0 ? 999 : 0);
		if (d >= best) continue;
		best = d;
		tx = e.x;
	}
	return tx;
}

const directions = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y })));
const predictionTimes = [0.02, 0.06, 0.11, 0.19, 0.29, 0.43, 0.62];

function flySafely(g, sim, hazards, tx) {
	const ship = g.ship;
	const ty = sim.ZONE_TOP + 46;
	const boss = g.stage.kind === 'boss' ? g.stage.boss : null;
	const goal = { x: clamp((tx - ship.x) / 10, -1, 1), y: clamp((ty - ship.y) / 10, -1, 1) };
	const threats = predictionTimes.map((time) => {
		const spots = [];
		for (const b of g.bullets) {
			if (b.from === 'enemy' && Math.abs(b.y - ship.y) < 160) spots.push([b.x + b.vx * time, b.y + b.vy * time, 11]);
		}
		for (const r of g.hazards.rocks) {
			if (Math.abs(r.y - ship.y) < 100) spots.push([r.x + r.vx * time, r.y + r.vy * time, hazards.ROCK_R[r.size] + 8]);
		}
		for (const e of g.enemies) {
			if (e.motion.kind !== 'diving') continue;
			const { path, t } = e.motion;
			const u = (t + time) / path.dur;
			if (u > 1) continue;
			const v = 1 - u;
			const at = (axis) => v ** 3 * path.a[axis] + 3 * v * v * u * path.b[axis] + 3 * v * u * u * path.c[axis] + u ** 3 * path.d[axis];
			spots.push([at('x'), at('y'), 17]);
		}
		return spots;
	});

	let best = Infinity;
	let motion = goal;
	for (const direction of [...directions, goal]) {
		const norm = Math.max(1, Math.hypot(direction.x, direction.y));
		const vx = direction.x * sim.SHIP_SPEED / norm;
		const vy = direction.y * sim.SHIP_SPEED / norm;
		const dx = Math.abs(clamp(ship.x + vx * 0.24, sim.SHIP_EDGE, sim.W - sim.SHIP_EDGE) - tx);
		const dy = Math.abs(clamp(ship.y + vy * 0.24, sim.ZONE_TOP, sim.ZONE_BOTTOM) - ty);
		let cost = dx + dy * 0.5;
		for (const [i, time] of predictionTimes.entries()) {
			const x = clamp(ship.x + vx * time, sim.SHIP_EDGE, sim.W - sim.SHIP_EDGE);
			const y = clamp(ship.y + vy * time, sim.ZONE_TOP, sim.ZONE_BOTTOM);
			for (const [cx, cy, radius] of threats[i]) {
				const distance = Math.hypot(cx - x, cy - y);
				if (distance < radius) cost += 75 + (radius - distance) * 20;
			}
			for (const comet of g.hazards.comets) {
				const age = hazards.wakeAge(comet, y) + time;
				if (age >= -0.12 && age <= hazards.WAKE_BURN + 0.06 && Math.abs(hazards.cometX(comet, y) - x) < 16) cost += 300;
			}
			if (boss?.id === 'sentinel' && (boss.move.kind === 'aim' || boss.move.kind === 'lance')) {
				const ahead = boss.move.kind === 'aim' ? boss.move.t + time - sim.AIM : boss.move.t + time;
				if (ahead > -0.18 && ahead < sim.LANCE && boss.move.lanes.some((lane) => Math.abs(lane - x) < 16)) cost += 300;
			}
			if (boss?.id === 'manta' && 'lane' in boss.move && Math.abs(boss.move.lane - y) < sim.SWEEP_HALF + 6) cost += 300;
			if (boss?.id === 'unwritten') {
				for (const tc of boss.tentacles) {
					if (tc.lash.kind === 'idle') continue;
					const u = (y - boss.y - 14) / (sim.H - 8 - boss.y - 14);
					const lx = (boss.x + tc.root) * (1 - u) + tc.lash.targetX * u;
					if (Math.abs(lx - x) < 23 || Math.abs(tc.lash.targetX - x) < 16) cost += 250;
				}
			}
		}
		if (cost >= best) continue;
		best = cost;
		motion = direction;
	}
	return { ...motion, fire: true };
}

function compare(sim, hazards, seed, pilot) {
	const g = sim.createGame(seed);
	const duration = { waves: 0, bosses: 0, banners: 0 };
	const waveSeconds = new Map();
	const bosses = new Map();
	let clears = 0;
	let kills = 0;
	let downs = 0;
	const powered = pilot === 'permanent stacked powers';
	const survival = pilot === 'unshielded evasive pilot';
	// Force the same weapon state each frame. Offers and chance pickups cannot change the clock.
	const levels = { rapid: powered ? 3 : 0, spread: powered ? 3 : 0, dash: 0 };
	while (g.time < 1200 && g.stage.kind !== 'ended') {
		const st = g.stage;
		if (st.kind === 'wave') {
			duration.waves += sim.STEP;
			waveSeconds.set(st.wave, (waveSeconds.get(st.wave) ?? 0) + sim.STEP);
		} else if (st.kind === 'boss') {
			duration.bosses += sim.STEP;
			bosses.set(st.boss.id, (bosses.get(st.boss.id) ?? 0) + sim.STEP);
		} else duration.banners += sim.STEP;
		if (!survival && g.ship.kind === 'alive') g.ship.invuln = 1;
		g.drops.length = 0;
		for (const power of sim.POWERS) {
			g.powers[power].level = levels[power];
			g.powers[power].remaining = levels[power] ? 1 : 0;
		}
		const tx = aim(g, sim);
		const input = survival ? flySafely(g, sim, hazards, tx) : { x: clamp((tx - g.ship.x) / 6, -1, 1), y: 0, fire: true };
		sim.step(g, input, sim.STEP);
		for (const event of g.events) {
			if (event.kind === 'formationCleared') clears++;
			if (event.kind === 'kill') kills++;
			if (event.kind === 'down') downs++;
		}
		g.events.length = 0;
	}
	const rounded = (seconds) => Math.round(seconds);
	return {
		seed,
		outcome: g.stage.kind === 'ended' ? g.stage.outcome : 'timeout',
		clears,
		kills,
		downs,
		reached: g.reached,
		total: rounded(g.time),
		...Object.fromEntries(Object.entries(duration).map(([key, seconds]) => [key, rounded(seconds)])),
		waveSeconds: [...waveSeconds.values()].map(rounded),
		bossSeconds: [...bosses.values()].map(rounded)
	};
}

for (const pilot of ['basic weapons', 'permanent stacked powers', 'unshielded evasive pilot']) {
	for (const seed of seeds) {
		for (const { path, sim, hazards } of sources) {
			console.log(JSON.stringify({ path, pilot, ...compare(sim, hazards, seed, pilot) }));
		}
	}
}
