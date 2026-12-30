import assert from 'node:assert/strict';
import test from 'node:test';
import { firstLuer, listings, wholeLabel } from '../src/lib/label-match.ts';

const at = (index: number | null) => index === null ? null : listings[index];

test('the first match puts a 3ml lock on the 10ml slip listing', () => {
	const match = firstLuer('3ml LUER LOCK Single Use');
	assert.equal(at(match.index), '10ml Syringe Luer Slip (2part)');
	assert.match(match.why, /Wrong size and type/);
});

test('the whole label finds the right listing for every box', () => {
	for (const name of listings) assert.equal(at(wholeLabel(name.toUpperCase()).index), name);
});

test('3ml is not mistaken for part of a longer number', () => {
	assert.equal(at(wholeLabel('60 ml Luer Lock').index), '60ml Syringe Luer Lock (3part) Latex Free');
	assert.equal(wholeLabel('0ml Luer Lock').index, null);
});

test('a missing size or type is held, and says how many could fit', () => {
	assert.deepEqual(wholeLabel('LUER LOCK Single Use'), { index: null, why: 'Held. The size isn’t visible, so 3 listings could fit.' });
	assert.deepEqual(wholeLabel('3ml Single Use'), { index: null, why: 'Held. The type isn’t visible, so 2 listings could fit.' });
	assert.notEqual(firstLuer('LUER LOCK Single Use').index, null);
});

test('a size the shop does not sell is held', () => {
	assert.deepEqual(wholeLabel('50ml Luer Lock'), { index: null, why: 'Held. No listing fits.' });
});
