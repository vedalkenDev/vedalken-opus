import { GUN_IDS, WEAPONS, WEAPON_IDS, type Arsenal, type WeaponId } from './armory.ts';
import type { BossId } from './atlas.ts';
import { BOSSES } from './bosses.ts';
import type { CharmId } from './charms.ts';
import { equipment } from './progress.ts';
import { AFFIXES, MUTATIONS, empower, type Affix, type Mutation } from './rift-combat.ts';
import { riftMission } from './rift-maps.ts';
import { newWorld, type World } from './world.ts';

export const RIFT_KEY = 'cosmic-knight:rift:v1';
export type Legacy = { echoes: number; best: number; crowns: number; day: string; dailyBest: number };
export const blankLegacy = (): Legacy => ({ echoes: 0, best: 0, crowns: 0, day: '', dailyBest: 0 });
export const legacies = [
	{ at: 3, name: 'Pilgrim', line: 'Start with 15 gold.' },
	{ at: 10, name: 'Vanguard', line: 'Start with an extra heart.' },
	{ at: 24, name: 'Starborn', line: 'Start with an extra blaster cell.' },
	{ at: 45, name: 'Riftwalker', line: 'Start with a second air dash.' }
];
export function parseLegacy(text: string | null): Legacy {
	const value = blankLegacy();
	try {
		const raw = JSON.parse(text ?? '{}');
		for (const k of ['echoes', 'best', 'crowns', 'dailyBest'] as const)
			if (Number.isSafeInteger(raw?.[k]) && raw[k] >= 0) value[k] = raw[k];
		if (typeof raw?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.day)) value.day = raw.day;
	} catch {
		return value;
	}
	return value;
}

// Each decision has its own random stream. Opening a menu or replaying frames cannot reroll it.
function hash(key: string) {
	let n = 2166136261;
	for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
	n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
	n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
	return (n ^ (n >>> 16)) >>> 0;
}
export const today = () => new Date().toISOString().slice(0, 10);
export const dailySeed = (day: string) => hash('astral:' + day);
export const seedCode = (seed: number) => seed.toString(16).padStart(8, '0').toUpperCase();
function shuffle<T>(items: readonly T[], key: string): T[] {
	const deck = [...items];
	for (let i = deck.length - 1; i > 0; i--) {
		const j = hash(key + ':' + i) % (i + 1);
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}
	return deck;
}

type Fight = 'hunt' | 'elite' | 'curse' | 'boss' | 'miniboss';
type Visit = 'merchant' | 'shrine' | 'treasure';
type Room = { kind: Fight; boss?: BossId; affix?: Affix; gold: number };
type Stage =
	| { kind: 'route' }
	| { kind: Visit }
	| { kind: 'crown' }
	| { kind: 'retired' }
	| { kind: 'combat' | 'reward'; room: Room }
	| { kind: 'lost'; cause: string };
export type Run = {
	seed: number;
	day: string;
	weapon: WeaponId;
	arsenal: Arsenal;
	rank: number;
	depth: number;
	stage: Stage;
	gold: number;
	hp: number;
	hearts: number;
	blade: number;
	cells: number;
	reach: number;
	mutations: Mutation[];
	kills: number;
	score: number;
	seconds: number;
	cleared: number;
};
export const cycle = (r: Run) => Math.floor((r.depth - 1) / 18);
export const biome = (r: Run) => Math.floor((r.depth - 1) / 3) % 6;
export const ended = (r: Run) => r.stage.kind === 'lost' || r.stage.kind === 'retired';

export function begin(legacy: Legacy, weapon: WeaponId, seed: number, day = '', arsenal: Arsenal = { gun: 'bolter', mods: {} }): Run {
	const rank = day ? 0 : legacies.filter((l) => legacy.echoes >= l.at).length;
	if (day) {
		seed = dailySeed(day);
		weapon = WEAPON_IDS[seed % WEAPON_IDS.length];
		arsenal = { gun: GUN_IDS[hash(day + ':gun') % GUN_IDS.length], mods: {} };
	}
	const hearts = 6 + Number(rank >= 2);
	return {
		seed,
		day,
		weapon,
		arsenal,
		rank,
		depth: 1,
		stage: { kind: 'route' },
		gold: rank ? 15 : 0,
		hp: hearts,
		hearts,
		blade: 0,
		cells: Number(rank >= 3),
		reach: 0,
		mutations: [],
		kills: 0,
		score: 0,
		seconds: 0,
		cleared: 0
	};
}
const key = (r: Run) => r.seed + ':' + r.depth;
const keepers: BossId[] = ['marshal', 'vesper', 'kiln', 'orchid', 'castellan'];
const duelists: BossId[] = ['halberd', 'choir', 'piston', 'thorn', 'magister', 'shade'];
const battleGold = { hunt: 18, elite: 34, curse: 46, miniboss: 40, boss: 36 };

function roomFor(r: Run, kind: Fight): Room {
	const pool = r.seed + ':' + cycle(r);
	let boss: BossId | undefined;
	if (kind === 'boss') boss = biome(r) === 5 ? 'king' : shuffle(keepers, pool)[biome(r)];
	if (kind === 'miniboss') boss = shuffle(duelists, pool + ':duel')[biome(r)];
	const affix = kind === 'hunt' ? undefined : shuffle(Object.keys(AFFIXES) as Affix[], key(r) + kind)[0];
	return { kind, boss, affix, gold: battleGold[kind] };
}

export function enter(r: Run): World {
	if (r.stage.kind !== 'combat') throw new Error('Choose a combat room first');
	const { kind, boss, affix } = r.stage.room;
	const mission = riftMission(hash(key(r) + kind), r.depth, biome(r), kind, boss);
	const gear = equipment({ stage: cycle(r) ? 5 : biome(r), upgrades: [] });
	gear.hearts = r.hearts;
	gear.blade += r.blade;
	gear.cells += r.cells;
	gear.reach += r.reach;
	gear.dashes += Number(r.rank >= 4);
	gear.loadout = { weapon: r.weapon, runes: [], arsenal: r.arsenal };
	const w = newWorld(mission, { gear, keep: { ward: false, upgrades: [], beacon: -1 }, charms: [] });
	w.hp = r.hp;
	empower(w, { depth: r.depth, mutations: r.mutations, affix, elite: kind === 'elite' || kind === 'curse' });
	return w;
}

export function resolve(r: Run, w: World, legacy: Legacy) {
	if (r.stage.kind !== 'combat' || w.mode === 'play') throw new Error('No completed encounter');
	const room = r.stage.room;
	const won = w.mode === 'clear';
	const gold = room.gold + w.taken.length * 3;
	const kills = w.tally.kills;
	const score = r.score + 10 * kills + (won ? 100 + room.gold * 5 + Math.max(0, 60 - Math.floor(w.time)) : 0);
	const next: Run = {
		...r,
		score,
		kills: r.kills + kills,
		seconds: r.seconds + w.time,
		hp: w.hp,
		gold: r.gold + (won ? gold : 0),
		cleared: r.cleared + Number(won),
		stage: won ? { kind: 'reward', room: { ...room, gold } } : { kind: 'lost', cause: w.cause }
	};
	const record = recordScore(legacy, next);
	record.echoes += won ? (room.boss ? 3 : 1) : 0;
	record.crowns += Number(won && room.boss === 'king');
	return { run: next, legacy: record };
}

export function recordScore(legacy: Legacy, r: Run): Legacy {
	const record = { ...legacy, best: Math.max(legacy.best, r.score) };
	if (r.day && r.day >= legacy.day) {
		record.day = r.day;
		record.dailyBest = Math.max(r.score, legacy.day === r.day ? legacy.dailyBest : 0);
	}
	return record;
}

type Icon = CharmId | 'gate';
export type Choice = { name: string; line: string; tag: string; icon: Icon; next: Run; disabled?: boolean };
const advance = (r: Run): Run =>
	r.depth % 18 === 0 ? { ...r, stage: { kind: 'crown' } } : { ...r, depth: r.depth + 1, stage: { kind: 'route' } };
const fightNames = { hunt: 'Hunting ground', elite: 'Elite patrol', curse: 'Blood pact', miniboss: 'Duel', boss: 'Warden' };
function route(r: Run, kind: Fight): Choice {
	const room = roomFor(r, kind);
	const affix = room.affix && AFFIXES[room.affix];
	const cost = kind === 'curse' ? 1 : 0;
	const heal = kind === 'miniboss' ? Math.min(2, r.hearts - r.hp) : 0;
	const entry = heal ? `Heal ${heal} ${heal === 1 ? 'heart' : 'hearts'} before the duel. ` : cost ? 'Pay 1 heart. ' : '';
	return {
		name: room.boss ? BOSSES[room.boss].name : fightNames[kind],
		tag: (room.boss ? fightNames[kind] + ' · ' : '') + '+' + room.gold + ' gold',
		icon: room.boss ? 'gate' : kind === 'curse' ? 'siphon' : kind === 'elite' ? 'thorns' : 'reach',
		line: entry + (affix ? affix.name + ' · ' + affix.line : 'Clear the room and reach the arch.'),
		next: { ...r, hp: r.hp - cost + heal, stage: { kind: 'combat', room } },
		disabled: r.hp <= cost
	};
}

function rewards(r: Run): Choice[] {
	const picks: Choice[] = [];
	const add = (name: string, line: string, icon: Icon, change: Partial<Run>, tag = 'Blessing') => {
		picks.push({ name, line, icon, tag, next: advance({ ...r, ...change }) });
	};
	const remaining = shuffle(
		(Object.keys(MUTATIONS) as Mutation[]).filter((id) => !r.mutations.includes(id)),
		key(r) + ':power'
	);
	const icons: Record<Mutation, CharmId> = {
		ember: 'ember',
		frost: 'feather',
		storm: 'overclock',
		void: 'magnet',
		crescent: 'reach',
		fork: 'twin',
		prism: 'survey',
		comet: 'echo',
		salvo: 'thorns',
		flux: 'second',
		surge: 'siphon',
		mirror: 'mirror'
	};
	for (const id of remaining.slice(0, 2)) {
		const power = MUTATIONS[id];
		add(power.name, power.line, icons[id], { mutations: [...r.mutations, id] }, 'Mutation');
	}
	if (r.hearts < 12)
		add('Lionheart', 'Gain one max heart and heal two.', 'second', {
			hearts: r.hearts + 1,
			hp: Math.min(r.hearts + 1, r.hp + 2)
		});
	if (r.blade < 4 + cycle(r) * 2) add('Star steel', 'Add 1 damage to every melee hit.', 'reach', { blade: r.blade + 1 });
	if (r.cells < 5) add('Arc battery', 'Gain one blaster cell.', 'overclock', { cells: r.cells + 1 });
	if (r.reach < 12) add('Long arm', 'Extend melee reach by four pixels.', 'twin', { reach: r.reach + 4 });
	if (r.hp < r.hearts) add('Mend', 'Recover up to four hearts.', 'siphon', { hp: Math.min(r.hearts, r.hp + 4) });
	add('Golden wake', 'Collect 30 gold for the next merchant.', 'magnet', { gold: r.gold + 30 });
	add('Record of stars', 'Gain 300 points.', 'survey', { score: r.score + 300 });
	add('Crown tithe', 'Gain 100 points and 12 gold.', 'mirror', { score: r.score + 100, gold: r.gold + 12 });
	const forced = remaining.length ? 1 : 0;
	return [...picks.slice(0, forced), ...shuffle(picks.slice(forced), key(r) + ':loot').slice(0, 3 - forced)];
}

function offering(r: Run): Choice {
	if (r.mutations.length < Object.keys(MUTATIONS).length) return rewards(r)[0];
	return {
		name: 'Tempered star',
		line: 'Gain 1 melee damage.',
		tag: 'Blessing',
		icon: 'reach',
		next: advance({ ...r, blade: r.blade + 1 })
	};
}

export function choices(r: Run): Choice[] {
	const kind = r.stage.kind;
	if (kind === 'route') {
		if (r.depth % 3 === 0) return [route(r, 'boss')];
		if (r.depth % 3 === 1) return [route(r, 'hunt'), route(r, 'elite'), route(r, 'curse')];
		const visits: Record<Visit, [string, string, Icon]> = {
			merchant: ['Night market', 'Buy a power, a repair or a new weapon.', 'magnet'],
			shrine: ['Moon shrine', 'Heal or trade a heart for power.', 'second'],
			treasure: ['Lost reliquary', 'Claim one of three gifts for free.', 'survey']
		};
		const paths = shuffle(Object.keys(visits) as Visit[], key(r) + ':visits').slice(0, 2);
		return [
			route(r, 'miniboss'),
			...paths.map((visit) => {
				const [name, line, icon] = visits[visit];
				return { name, line, icon, tag: 'Sanctuary', next: { ...r, stage: { kind: visit } } };
			})
		];
	}
	if (kind === 'reward' || kind === 'treasure') return rewards(r);
	if (kind === 'shrine') {
		const gift = offering(r);
		return [
			{
				name: 'Moon spring',
				line: 'Restore every heart.',
				tag: 'Free',
				icon: 'second',
				next: advance({ ...r, hp: r.hearts })
			},
			{ ...gift, tag: 'Pay 1 heart', disabled: r.hp <= 1, next: { ...gift.next, hp: r.hp - 1 } }
		];
	}
	if (kind === 'merchant') {
		const weapon = shuffle(
			WEAPON_IDS.filter((id) => id !== r.weapon),
			key(r) + ':weapon'
		)[0];
		const power = offering(r);
		const wares: Choice[] = [
			{ ...power, tag: '30 gold', disabled: r.gold < 30, next: { ...power.next, gold: r.gold - 30 } },
			{
				name: WEAPONS[weapon].name,
				line: WEAPONS[weapon].line,
				tag: '15 gold',
				icon: 'reach',
				disabled: r.gold < 15,
				next: advance({ ...r, weapon, gold: r.gold - 15 })
			},
			{
				name: 'Repair',
				line: 'Restore up to four hearts.',
				tag: '12 gold',
				icon: 'second',
				disabled: r.gold < 12 || r.hp === r.hearts,
				next: advance({ ...r, hp: Math.min(r.hearts, r.hp + 4), gold: r.gold - 12 })
			}
		];
		return [...wares, { name: 'Pass through', line: 'Keep your gold.', tag: 'Free', icon: 'gate', next: advance(r) }];
	}
	if (kind === 'crown')
		return [
			{
				name: 'Enter the next cycle',
				line: 'Keep your build. Face stronger enemies in six new sectors.',
				tag: 'Endless',
				icon: 'gate',
				next: { ...r, depth: r.depth + 1, stage: { kind: 'route' } }
			},
			{
				name: 'Return crowned',
				line: 'End this run and keep your echoes.',
				tag: 'Victory',
				icon: 'survey',
				next: { ...r, stage: { kind: 'retired' } }
			}
		];
	return [];
}
