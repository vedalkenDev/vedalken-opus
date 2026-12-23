import { cli, type Stop } from './game-cli.ts';
import { CAMPAIGN_IDS, isCampaign } from '../src/lib/arcade/campaigns.ts';
import { hatch } from '../src/lib/arcade/foes.ts';
import { setGoal } from '../src/lib/arcade/goals.ts';
import type { Mission } from '../src/lib/arcade/missions.ts';
import { IDLE } from '../src/lib/arcade/pilot.ts';
import { collection, relicIds, relics } from '../src/lib/arcade/relics.ts';
import { isShip, SHIP_IDS, type ShipId } from '../src/lib/arcade/ships.ts';
import { createGame, stepGame } from '../src/lib/arcade/sim.ts';
import { fire } from '../src/lib/arcade/world.ts';

const forms = relicIds.flatMap(id => relics[id].forms.map((name, branch) => ({
	id, branch, name: name.toLowerCase().replaceAll(' ', '-')
})));
const help = `Cosmic Arcade · headless practice, no browser save changes
ship <id>               ${SHIP_IDS.join(' ')}
equip flash:4 lava:2    Up to two forms, levels 1–4. Empty equip clears both.
                        ${forms.map(f => f.name).join(' ')}
start <sector> <1–10>   Play a wave with a fixed seed. Wave 10 is the guardian.
                        ${CAMPAIGN_IDS.join(' ')}
range | reset           Empty test arena or restart current wave
hit | target            Inject a bullet at the ship or a target ahead in the range
right fire 60           Hold inputs for 1–3600 ticks (60 ticks/sec)
                        left right up down fire alt special wait
state | quit            Inspect or exit. Ship and equip restart the simulation.
Pass quoted commands or use stdin. --json emits one object per command.`;
let ship: ShipId = 'basic';
let kit = collection(null, 24);
let mission: Mission | undefined;
function start() {
	const g = createGame({ ship, seed: 1, pool: [], relics: kit,
		mission: mission ?? { kind: 'single', campaign: 'salvage', wave: 0 } });
	if (!mission) {
		g.stage = { kind: 'play', t: 0 };
		g.wave = { name: 'Range', brief: '', goal: { k: 'survive', time: Infinity }, par: 0 };
		g.goal = setGoal(g, g.wave.goal);
		g.ship.safe = 0;
	}
	return g;
}
let g = start();
const round = (x: number) => Math.round(x * 100) / 100;
function state() {
	return { ship, wave:g.wave.name, stage:g.stage.kind, seconds:round(g.t), x:round(g.ship.x), y:round(g.ship.y),
		lives:g.lives, hits:g.tally.hits, kills:g.tally.kills, charge:round(g.ship.charge),
		forms:g.relics?.names ?? [], phases:g.relics?.charges ?? 0, immunity:round(g.relics?.ghost ?? 0),
		lava:g.relics?.pools.length ?? 0, shots:g.shots.length, get damage() { return g.shots.map(s=>round(s.damage)); },
		get foes() { return g.foes.map(f=>({kind:f.kind,hp:round(f.hp),x:round(f.x),y:round(f.y)})); }, score:g.score };
}
function run(line: string, report: boolean, stop?: Stop) {
	const words = line.split(/\s+/);
	const [cmd,a,b] = words;
	switch (cmd) {
		case 'state': break;
		case 'ship':
			if (!isShip(a)) throw Error('Unknown hull');
			ship = a;
			g = start();
			break;
		case 'equip': {
			const next = collection(null,24);
			for (const token of words.slice(1)) {
				const [name, level = '1', ...extra] = token.split(':');
				const form = forms.find(f=>f.name === name);
				if (!form || extra.length || !/^[1-4]$/.test(level) || next.slots.includes(form.id) || next.slots.length === 2)
					throw Error('Use up to two distinct relics at levels 1–4');
				next.slots.push(form.id);
				next.ranks[form.id] = Number(level)-1;
				if (form.branch) next.mutations.push(form.id);
			}
			kit = next;
			g = start();
			break;
		}
		case 'start':
			if (!isCampaign(a) || !/^([1-9]|10)$/.test(b)) throw Error('Expected a sector and wave 1–10');
			mission = { kind:'single', campaign:a, wave:b === '10' ? 'boss' : Number(b)-1 };
			g = start();
			break;
		case 'range': mission = undefined; g = start(); break;
		case 'reset': g = start(); break;
		case 'hit': case 'target':
			if (mission) throw Error('Use range first');
			if (cmd === 'hit') {
				fire(g,g.ship.x,g.ship.y,0,0);
				stepGame(g,IDLE);
			} else hatch(g,'drone',{x:g.ship.x,y:g.ship.y-48},{k:'hold'},{cool:1000,hp:100,max:100});
			break;
		default: {
			const ticks = Number(words.pop());
			if (!words.length || words.some(w=>!['left','right','up','down','fire','alt','special','wait'].includes(w)) ||
				!Number.isInteger(ticks) || ticks<1 || ticks>3600) throw Error('Expected controls and 1–3600 ticks');
			const held = new Set(words);
			const input = { ...IDLE, x:+held.has('right') - +held.has('left'), y:+held.has('down') - +held.has('up'),
				fire:held.has('fire'), alt:held.has('alt'), special:held.has('special') };
			for (let i=0; i<ticks && g.stage.kind!=='ended'; i++) {
				stepGame(g,input);
				input.special = false;
				g.events.length = 0;
				if (stop?.(state())) break;
			}
		}
	}
	g.events.length = 0;
	return report ? state() : undefined;
}

await cli('arcade', help, run, s => {
	console.log(`${ship} ${s.wave} ${s.stage} ${s.seconds}s · ${s.forms.join('+') || 'bare'} · lives ${s.lives} · phases ${s.phases} (${s.immunity}s) · shots ${s.shots} · lava ${s.lava} · foes ${g.foes.length} · kills ${s.kills}`);
});
