import assert from 'node:assert/strict';
import test from 'node:test';
import { THEMES, type Point } from '../src/lib/knight/atlas.ts';
import { harmBoss } from '../src/lib/knight/bosses.ts';
import { controls } from '../src/lib/knight/controls.ts';
import { blocks, NO_INPUT, STEP, stepKnight, stroke, TILE } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { riftMission } from '../src/lib/knight/rift-maps.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { BESTIARY, middle, newWorld, type Mission, type World } from '../src/lib/knight/world.ts';

const start = (m: Mission) => newWorld(m, outfitFor(beginning(), m));

test('rift rooms replay independently of other draws and vary by seed and biome', () => {
	const m = riftMission(42, 7, 0, 'hunt');
	assert.equal(m.level(), m.level());
	const maps = new Set<string>();
	for (let seed = 0; seed < 20; seed++) maps.add(riftMission(seed, 7, 0, 'hunt').level().tiles.join());
	assert.ok(maps.size > 10);
	assert.deepEqual(riftMission(42, 7, 0, 'hunt').level(), m.level());
	const entrances = new Set<string>();
	for (const [sector, theme] of THEMES.entries()) {
		const level = riftMission(42, 7, sector, 'hunt').level();
		assert.equal(level.theme, theme);
		const entry = level.tiles.filter((_, i) => i % level.w < 12);
		const shards = level.shards.filter(p => p.x < 12 * TILE);
		entrances.add(JSON.stringify([entry, level.tracks, level.lamps, shards]));
	}
	assert.equal(entrances.size, THEMES.length);
});

function stepAhead(w: World, dx: number) {
	const k = w.knight;
	const x = middle(k).x + Math.sign(dx) * (k.w / 2 + 3);
	return blocks(w.terrain, Math.floor(x / TILE), Math.floor((k.y + k.h - 1) / TILE));
}

// Walk until blocked, jump the step, then drop through any gallery above the target.
function reach(w: World, target: Point) {
	const k = w.knight;
	for (let tick = 0; tick < 420; tick++) {
		const dx = target.x - middle(k).x;
		const here = Math.abs(dx) < 4;
		if (here && k.ground && k.y + k.h === target.y) return;
		const drop = here && k.ground && k.y + k.h < target.y;
		const jump = k.ground ? !k.prev.jump && (drop || (!here && stepAhead(w, dx))) : k.rising;
		stepKnight(w.terrain, k, { ...NO_INPUT, x: here ? 0 : dx > 0 ? 1 : -1, jump, y: drop ? 1 : 0 }, STEP);
		assert.equal(k.hazard, null);
	}
	assert.fail(`${w.mission.id}: stuck at ${middle(k).x},${k.y + k.h} heading for ${target.x},${target.y}`);
}

test('the starter can reach every enemy position and backtrack through every join', () => {
	for (const sector of THEMES.keys()) {
		for (const [seed, depth] of [1, 2, 4, 9, 13, 40, 1000, 2 ** 32 + 1].entries()) {
			for (const kind of ['hunt', 'elite', 'curse'] as const) {
				const w = start(riftMission(seed, depth, sector, kind));
				const { spawns, exit, start: origin } = w.level;
				assert.equal(w.task.kind, 'purge');
				assert.ok(exit && spawns.length);
				if (kind === 'elite') assert.ok(spawns.some(s => BESTIARY[s.kind].speed > 0));
				const route = [...spawns].sort((a, b) => a.x - b.x);
				for (const s of route) {
					assert.ok(s.x - origin.x > BESTIARY[s.kind].range);
					assert.ok(blocks(w.terrain, Math.floor(s.x / TILE), s.y / TILE));
					reach(w, s);
				}
				reach(w, exit);
				for (const s of route.reverse()) reach(w, s);
				reach(w, origin);
			}
		}
	}
});

test('early hunts can be cleared with the starting sword', () => {
	for (const sector of THEMES.keys()) {
		for (let seed = 0; seed < 10; seed++) {
			const w = start(riftMission(seed, 1, sector, 'hunt'));
			const pad = controls();
			const k = w.knight;
			for (let tick = 0; tick < 1500 && w.mode === 'play'; tick++) {
				const target = w.foes.toSorted((a, b) => a.x - b.x)[0];
				const dx = (target ? middle(target).x : w.level.exit!.x) - middle(k).x;
				const drop = target && Math.abs(dx) < 24 && k.ground && target.y > k.y + k.h;
				pad.set('down', drop ? 'down' : undefined);
				pad.set('walk', drop ? undefined : dx > 0 ? 'right' : 'left');
				pad.set('sword', (!k.attack || k.attack.t + STEP >= stroke(k.attack).gap) && target && Math.abs(dx) < 38 ? 'attack' : undefined);
				pad.set('leap', drop || k.rising || (k.ground && stepAhead(w, dx)) ? 'jump' : undefined);
				stepWorld(w, pad.sample(k));
			}
			assert.equal(w.mode, 'clear', w.mission.id);
		}
	}
});

test('duels seal around the requested guardian and reopen the route to the arch', () => {
	for (const [kind, boss] of [['miniboss', 'choir'], ['boss', 'king']] as const) {
		const w = start(riftMission(65, 20, 1, kind, boss));
		const right = { ...NO_INPUT, x: 1 } as const;
		for (let i = 0; i < 200 && !w.boss; i++) stepWorld(w, right);
		assert.equal(w.arena, 'sealed');
		assert.ok(w.boss);
		assert.equal(w.boss.id, boss);
		harmBoss(w, w.boss.max, true);
		for (let i = 0; i < 400 && w.mode === 'play'; i++) stepWorld(w, right);
		assert.equal(w.mode, 'clear');
	}
});
