import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadProgress, saveProgress, PROGRESS_KEY } from '../src/lib/arcade/progress.ts';
import { loadBoard, saveBoard, SCORES_KEY, ANONYMOUS } from '../src/lib/arcade/scores.ts';

function damagedStorage(t: import('node:test').TestContext, key: string) {
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	const data = new Map([[key, '{']]);
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (id: string) => data.get(id) ?? null,
			setItem: (id: string, value: string) => data.set(id, value)
		}
	});
	t.after(() => {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	});
	return data;
}

test('new stardust persists after a truncated progress save', (t) => {
	const data = damagedStorage(t, PROGRESS_KEY);
	const progress = loadProgress();
	assert.equal(progress.dust, 0);
	assert.equal(saveProgress({ ...progress, dust: 55 }).persistent, true);
	assert.equal(JSON.parse(data.get(PROGRESS_KEY)!).dust, 55);
	assert.equal(loadProgress().dust, 55);
});

test('new high scores persist after a truncated scoreboard', (t) => {
	const data = damagedStorage(t, SCORES_KEY);
	assert.deepEqual(loadBoard().entries, []);
	const score = { initials: ANONYMOUS, score: 500, reached: 1, at: 1, victory: false, run: 5 as const };
	assert.equal(saveBoard([score]).persistent, true);
	assert.deepEqual(JSON.parse(data.get(SCORES_KEY)!), [score]);
	assert.deepEqual(loadBoard().entries, [score]);
});
