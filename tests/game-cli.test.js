import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

function run(args, input = '') {
	const result = spawnSync(process.execPath, args, { input, encoding: 'utf8' });
	assert.ifError(result.error);
	assert.equal(result.stderr, '');
	return { code: result.status, rows: result.stdout.trim().split('\n').map(line => JSON.parse(line)) };
}

test('the direct launcher skips intermediate output and retains the old full trace on request', () => {
	for (const [game, commands] of [
		['arcade', ['equip flash:4 lava:2','hit','target','fire 18']],
		['knight', ['build 4 2 2','duel duelist','right 20','attack 30','wait 6']]
	]) {
		const trace = run(['scripts/' + game + '.ts', '--json', ...commands]);
		assert.equal(trace.code, 0);
		assert.equal(trace.rows.length, commands.length);
		assert.deepEqual(run(['play',game,'--json','--each',commands.join(';')]), trace);
		assert.deepEqual(run(['play',game,'--json', ...commands]), { code:0, rows:[trace.rows.at(-1)] });
	}
});

test('one process handles multiple batches with nested projections, checks and stateful inputs', () => {
	const result = run(['play','arcade','--json'], [
		'equip flash:4 lava:2; hit; get phases',
		'target; until lava=1 60 fire; get lava foes.0.hp',
		'expect phases=19 foes.0.hp<100',
		'reset; get phases lava',
		'quit'
	].join('\n'));
	assert.deepEqual(result, {code:0, rows:[{phases:19},{lava:1,'foes.0.hp':99},{ok:true},{phases:20,lava:0}]});
});

test('until stops on the first matching tick and consumes no extra ticks on an existing match', () => {
	const result = run(['play','knight','--pick','tick,hp','until x>50 120 right; until hp>0 30']);
	assert.deepEqual(result, {code:0, rows:[{tick:21,hp:5}]});
});

test('invalid queries fail explicitly and the next input line can inspect the world', () => {
	const result = run(['play','knight','--json'],'until hp=100 2\nget tick\nget missing\nexpect hp=0; reset\n');
	assert.equal(result.code, 1);
	assert.match(result.rows[0].error,/within 2 ticks/);
	assert.deepEqual(result.rows[1],{tick:2});
	assert.match(result.rows[2].error,/Missing field/);
	assert.match(result.rows[3].error,/got 5/);
});
