import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	parseScores,
	qualifies,
	insert,
	loadBoard,
	saveBoard,
	toInitials,
	reachLabel,
	ANONYMOUS,
	MAX_SCORES,
	SCORES_KEY,
	type ScoreEntry
} from '../src/lib/arcade/scores.ts';

const RUN = [1, 2, 3, 'sentinel', 4, 5, 6, 'manta', 7, 8, 9, 'unwritten'];
const checkpoint = (value: string | number) => RUN.indexOf(value) + 1;

const entry = (score: number, at: number, initials = 'ABC'): ScoreEntry => ({
	initials: toInitials(initials) ?? ANONYMOUS,
	score,
	reached: 3,
	victory: false,
	at,
	run: 9
});

test('scores reject malformed storage and keep the best entries', () => {
	assert.deepEqual(parseScores('nope'), []);
	assert.deepEqual(parseScores(null), []);
	const raw = [
		entry(10, 1),
		{ initials: 'abc', score: 5, reached: 1, victory: false, at: 1 },
		{ initials: 'TOOLONG', score: 5, reached: 1, victory: false, at: 1 },
		{ initials: 'XYZ', score: -1, reached: 1, victory: false, at: 1 },
		{ initials: 'XYZ', score: 1.5, reached: 1, victory: false, at: 1 },
		{ initials: 'XYZ', score: 9, reached: 9, victory: false, at: 1 },
		{ initials: '---', score: 40, reached: 6, victory: true, at: 2 },
		7
	];
	const parsed = parseScores(raw);
	assert.deepEqual(
		parsed.map((e) => [e.initials, e.score]),
		[
			['---', 40],
			['ABC', 10]
		]
	);
});

test('classic five-wave scores still load beside nine-wave ones, and each says how far it got', () => {
	const legacy = (reached: number, victory = false) => ({ initials: 'OLD', score: 100 + reached + (victory ? 50 : 0), reached, victory, at: reached });
	const parsed = parseScores([
		legacy(3),
		legacy(6),
		legacy(6, true),
		legacy(7),
		{ ...legacy(2), run: 5 },
		{ initials: 'NEW', score: 900, reached: RUN.length, victory: true, at: 1, run: 9 },
		{ initials: 'NEW', score: 800, reached: checkpoint('sentinel'), victory: false, at: 2, run: 9 },
		{ initials: 'NEW', score: 700, reached: checkpoint(5), victory: false, at: 3, run: 9 },
		{ initials: 'BAD', score: 600, reached: RUN.length + 1, victory: false, at: 4, run: 9 },
		{ initials: 'BAD', score: 600, reached: 2, victory: false, at: 4, run: 7 },
		{ initials: 'BAD', score: 600, reached: 2, victory: false, at: 4, run: '9' }
	]);
	assert.deepEqual(
		parsed.map((e) => [e.initials, e.run, reachLabel(e)]),
		[
			['NEW', 9, '★'],
			['NEW', 9, 'sentinel'],
			['NEW', 9, 'wave 5'],
			['OLD', 5, '★ classic'],
			['OLD', 5, 'classic boss'],
			['OLD', 5, 'classic w3'],
			['OLD', 5, 'classic w2']
		]
	);
});

test('saving a nine-wave score preserves an existing five-wave entry under the same storage key', () => {
	const legacy = { initials: 'OLD', score: 15000, reached: 6, victory: true, at: 1 };
	let stored = JSON.stringify([legacy]);
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem(key: string) {
				assert.equal(key, SCORES_KEY);
				return stored;
			},
			setItem(key: string, value: string) {
				assert.equal(key, SCORES_KEY);
				stored = value;
			}
		}
	});
	try {
		const latest = { ...entry(20000, 2, 'NEW'), reached: checkpoint('manta') };
		const { entries } = insert(loadBoard().entries, latest);
		assert.equal(saveBoard(entries).persistent, true);
		assert.deepEqual(loadBoard().entries, [latest, { ...legacy, run: 5 }]);
	} finally {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	}
});

test('initials accept three letters or digits only', () => {
	assert.equal(toInitials(' a1z '), 'A1Z');
	assert.equal(toInitials('ab'), null);
	assert.equal(toInitials('a-b'), null);
	assert.equal(toInitials('abcd'), null);
});

test('a full board only admits a better score', () => {
	let board: ScoreEntry[] = [];
	for (let i = 0; i < MAX_SCORES; i++) board = insert(board, entry(100 * (i + 1), i)).entries;
	assert.equal(board.length, MAX_SCORES);
	assert.equal(qualifies(board, 100), false);
	assert.equal(qualifies(board, 101), true);
	assert.equal(qualifies([], 0), false);
	const { entries, place } = insert(board, entry(450, 99));
	assert.equal(entries.length, MAX_SCORES);
	assert.equal(place, MAX_SCORES - 4);
});

test('a planet defeat can name its boss while legacy score checkpoints retain their meaning', () => {
	const template = { initials: 'NEW', score: 1000, at: 2, victory: false, run: 9, reached: checkpoint(5) };
	const entries = parseScores([
		{ ...template, planet: 'haze' }, { ...template, at: 3 },
		{ ...template, at: 4, reached: checkpoint('manta'), planet: 'glass' },
		{ initials: 'OLD', score: 900, at: 1, victory: true, reached: 6 }
	]);
	assert.deepEqual(entries.map(reachLabel), ['pale bell', 'wave 5', 'manta', '★ classic']);
	assert.equal(entries[0].planet, 'haze');
	assert.equal(entries[2].planet, undefined);
});

test('legacy and new flights can share one scoreboard without losing assist and mode labels', () => {
	const modern = { ...entry(900, 4), run: 90, sector: 'salvage', reached: 10, victory: true, assist: true, mode: 'campaign' };
	const scores = parseScores([modern, entry(200, 3), { ...modern, sector: 'bogus' }, { ...modern, reached: 101 }]);
	assert.deepEqual(scores.map(reachLabel), ['Salvage Orbit ★ +assist', 'wave 3']);
});
