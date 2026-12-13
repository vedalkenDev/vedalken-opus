import { createInterface } from 'node:readline';
import { controls, type Control } from '../src/lib/knight/controls.ts';
import { MISSIONS } from '../src/lib/knight/missions.ts';
import { attackBox, STEP, TILE, T, blocks } from '../src/lib/knight/physics.ts';
import { beginning, outfitFor } from '../src/lib/knight/progress.ts';
import { stepWorld } from '../src/lib/knight/sim.ts';
import { BESTIARY, flies, newFoe, newWorld, type Mission } from '../src/lib/knight/world.ts';

const help = `Cosmic Knight · headless practice
missions                  List mission IDs
foes                      List enemy types
build <edge> <aegis> <flux>  Restart with practice ranks (0–4 each, 8 total)
duel <kind>               Practice against one enemy in First Watch
start <id>                Start with the sector's base gear
reset                     Restart this mission
state | map               Inspect the world or nearby tiles
right jump 12             Hold those inputs for 12 ticks, releasing all others
attack 1                  Tap the sword for one tick
wait 20                   Release all inputs and advance 20 ticks
quit                      End the session

Inputs: left right up down jump dash attack fire. One tick = 1/60 s, maximum 600 per command.
Map: @ knight, E enemy, ! wind-up, B boss, * projectile, > exit, # solid, = platform, ^ hazard.
Pass quoted commands as arguments or use stdin. --json emits one JSON object per command.`;

const args = process.argv.slice(2);
const json = args.includes('--json');
const commands = args.filter(arg => arg !== '--json');
const pad = controls();
const buttons: Control[] = ['left', 'right', 'up', 'down', 'jump', 'dash', 'attack', 'fire'];
let mastery = beginning().mastery;
function start(m: Mission) {
	pad.clear();
	return newWorld(m, outfitFor({ ...beginning(), mastery, stage: m.sector }, m));
}
type Enemy = keyof typeof BESTIARY;
let opponent: Enemy | undefined;

function duel(kind: Enemy) {
	const arena = start(MISSIONS[0]);
	const k = arena.knight;
	arena.foes = [newFoe({
		kind, x: k.x + k.w / 2 + 64, y: k.y + k.h - (flies(kind) ? 32 : 0),
		face: -1, vertical: false
	}, 0)];
	return arena;
}

let world = start(MISSIONS[0]);
let tick = 0;

function map() {
	const { terrain: t, knight: k } = world;
	const left = Math.max(0, Math.min(t.w - 49, Math.floor(k.x / TILE) - 18));
	const top = Math.max(0, Math.min(t.h - 15, Math.floor(k.y / TILE) - 7));
	const rows = Array.from({ length: Math.min(t.h, 15) }, (_, j) =>
		Array.from({ length: Math.min(t.w, 49) }, (_, i): string => {
			const x = left + i, y = top + j;
			const tile = t.tiles[y * t.w + x];
			if (tile === T.LAVA || tile === T.SPIKE) return '^';
			if (tile === T.ONEWAY) return '=';
			return blocks(t, x, y) ? '#' : ' ';
		})
	);
	function mark({ x, y }: { x: number; y: number }, symbol: string) {
		const row = rows[Math.floor(y / TILE) - top];
		const col = Math.floor(x / TILE) - left;
		if (row && col >= 0 && col < row.length) row[col] = symbol;
	}
	if (world.level.exit) mark(world.level.exit, '>');
	for (const foe of world.foes) mark(foe, foe.phase === 'tell' ? '!' : 'E');
	for (const bolt of world.bolts) mark(bolt, '*');
	if (world.boss) mark(world.boss, 'B');
	mark(k, '@');
	return rows.map(row => row.join('')).join('\n');
}

function state() {
	const k = world.knight;
	const { mission, mode, hp, cause, tally, task, boss } = world;
	const nearby = world.foes.filter(f => Math.hypot(f.x - k.x, f.y - k.y) <= 240);
	return {
		mission: mission.id, opponent, mastery, tick, mode, cause, hp, task, tally,
		x: k.x, y: k.y, vx: k.vx, vy: k.vy, facing: k.face, grounded: k.ground,
		dash: k.dash, dashCooldown: k.dashCool, cells: k.cells,
		attack: k.attack, hitbox: attackBox(k), boss,
		foes: nearby.map(({ id, kind, x, y, hp, phase, face, clock, target }) => ({
			id, kind, x, y, hp, phase, face, ticksLeft: Math.max(0, Math.ceil(clock / STEP)),
			target: phase === 'tell' || phase === 'strike' ? target : undefined
		})),
		projectiles: world.bolts.length
	};
}

function execute(line: string) {
	const words = line.toLowerCase().trim().split(/\s+/);
	const [cmd, id] = words;
	if (line === '--help' || cmd === 'help') return { help };
	if (cmd === 'foes') return { kinds: Object.keys(BESTIARY) };
	if (cmd === 'duel') {
		if (!Object.hasOwn(BESTIARY, id)) throw Error('Unknown enemy. Use foes to list types.');
		opponent = id as Enemy;
		world = duel(opponent);
		tick = 0;
		return state();
	}
	if (cmd === 'build') {
		const [edge, aegis, flux] = words.slice(1).map(Number);
		if (words.length !== 4 || ![edge, aegis, flux].every(n => Number.isInteger(n) && n >= 0 && n <= 4) || edge + aegis + flux > 8)
			throw Error('Use three ranks from 0 to 4, with at most 8 points total.');
		mastery = { edge, aegis, flux };
		world = opponent ? duel(opponent) : start(world.mission);
		tick = 0;
		return state();
	}
	if (cmd === 'missions') return { missions: MISSIONS.map(m => ({ id: m.id, name: m.name })) };
	if (cmd === 'map') return { map: map() };
	if (cmd === 'state') return state();
	if (cmd === 'start' || cmd === 'reset') {
		const mission = cmd === 'reset' ? world.mission : MISSIONS.find(m => m.id === id);
		if (!mission) throw Error('Unknown mission. Use missions to list IDs.');
		if (cmd === 'start') opponent = undefined;
		world = opponent ? duel(opponent) : start(mission);
		tick = 0;
		return state();
	}
	const frames = /^\d+$/.test(words.at(-1)!) ? Number(words.pop()) : 1;
	if (!Number.isInteger(frames) || frames < 1 || frames > 600) throw Error('Use 1 to 600 ticks.');
	if (cmd === 'wait' && words.length === 1) words.pop();
	else if (!words.length || words.some(key => !buttons.some(b => b === key))) throw Error('Unknown input. Use help.');
	for (const button of buttons) pad.set(button, words.includes(button) ? button : undefined);
	const cues = new Set<string>();
	for (let i = 0; i < frames && world.mode === 'play'; i++) {
		stepWorld(world, pad.sample(world.knight));
		tick++;
		for (const event of world.events) cues.add(event.cue);
	}
	return { ...state(), cues: [...cues] };
}

function run(line: string) {
	const data = execute(line);
	if (json) console.log(JSON.stringify(data));
	else if ('help' in data) console.log(data.help);
	else if ('map' in data) console.log(data.map);
	else if ('kinds' in data) console.log(data.kinds.join(' '));
	else if ('missions' in data) console.log(data.missions.map(m => m.id + '  ' + m.name).join('\n'));
	else {
		const { mission, tick, mode, hp, x, y, grounded, facing, attack, hitbox, dash, cells, foes, tally } = data;
		const stroke = attack ? attack.kind + (attack.kind === 'slash' ? ' ' + (attack.combo + 1) : '') : 'ready';
		console.log(`${opponent ? "duel/" + opponent : mission} #${tick} ${mode}  [${mastery.edge}/${mastery.aegis}/${mastery.flux}] HP ${hp}  (${x.toFixed(1)}, ${y.toFixed(1)}) ${dash > 0 ? 'dash' : grounded ? 'ground' : 'air'}  ${facing < 0 ? '←' : '→'} ${stroke}${hitbox ? ' active' : ''}  cells ${cells}  kills ${tally.kills}`);
		if (foes.length) console.log(foes.map(f => `${f.kind} ${f.hp}hp ${f.face < 0 ? '←' : '→'} ${f.phase} ${f.ticksLeft}t Δx=${Math.round(f.x-x)}`).join(' | '));
		if ('cues' in data && data.cues.length) console.log(data.cues.join(' '));
	}
}

const interactive = !commands.length && process.stdin.isTTY && !json;
const reader = commands.length ? null : createInterface({ input: process.stdin, output: process.stdout, terminal: interactive, prompt: 'knight> ' });
if (interactive) { console.log(help); reader?.prompt(); }
for await (const line of reader ?? commands) {
	if (line.trim() === 'quit') break;
	try {
		if (line.trim()) run(line.trim());
	} catch (e) {
		const error = e instanceof Error ? e.message : String(e);
		if (json) console.log(JSON.stringify({ error }));
		else console.error(error);
		if (!interactive) { process.exitCode = 1; break; }
	}
	if (interactive) reader?.prompt();
}
