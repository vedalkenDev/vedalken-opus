import { createInterface } from 'node:readline';

type Snapshot = Record<string, unknown>;

function read(data: Snapshot, path: string) {
	let value: unknown = data;
	for (const key of path.split('.')) {
		if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key))
			throw Error('Missing field: ' + path);
		value = (value as Snapshot)[key];
	}
	return value ?? null;
}

function condition(test: string) {
	const match = /^([\w.]+)(!=|>=|<=|=|>|<)(.+)$/.exec(test);
	if (!match) throw Error('Invalid check: ' + test);
	const [, path, op, expected] = match;
	return (data: Snapshot) => {
		const actual = read(data, path);
		if (op === '=' || op === '!=') return (String(actual) === expected) === (op === '=');
		const n = Number(expected);
		if (typeof actual !== 'number' || !Number.isFinite(n)) throw Error('Expected numbers: ' + test);
		return op === '>' ? actual > n : op === '<' ? actual < n : op === '>=' ? actual >= n : actual <= n;
	};
}

export type Stop = (state: Snapshot) => boolean;

export async function cli<T extends Snapshot>(
	name: string, help: string, execute: (line: string, report: boolean, stop?: Stop) => T | undefined,
	print: (data: T) => void
) {
	const args = process.argv.slice(2);
	const json = args.includes('--json') || args.includes('--pick');
	const last = (args.includes('--last') || args.includes('--pick')) && !args.includes('--each');
	const commands: string[] = [];
	let fields: string[] = [];
	for (let i=0; i<args.length; i++) {
		if (args[i] === '--pick') {
			fields = (args[++i] ?? '').split(',');
			if (fields.some(field => !/^[\w]+(\.\w+)*$/.test(field))) {
				console.log(JSON.stringify({error: 'Use --pick field,field'}));
				process.exitCode = 1;
				return;
			}
		}
		else if (!['--json','--each','--last'].includes(args[i])) commands.push(args[i]);
	}
	const interactive = !commands.length && process.stdin.isTTY && !json;
	const reader = commands.length ? null : createInterface({
		input: process.stdin, output: process.stdout, terminal: interactive, prompt: name + '> '
	});
	const guide = help + `
--last prints just the final result per batch. --each prints every result.
--pick x,foes.length selects JSON fields. Use expect x>0 to check a result.
get x y returns only those fields. until x>50 120 right stops after at most 120 ticks.
Separate commands with semicolons. Each stdin line is a batch in the same game.`;
	if (interactive) { console.log(guide); reader?.prompt(); }
	// Keep piped sessions alive after a bad request, but signal any failure at EOF.
	for await (const raw of reader ?? [commands.join(';')]) {
		const batch = raw.split(';').map(s => s.trim()).filter(Boolean);
		const quit = batch.indexOf('quit');
		if (quit >= 0) batch.length = quit;
		try {
			for (const [i,line] of batch.entries()) {
				const report = !last || i === batch.length - 1;
				if (line === 'help' || line === '--help') {
					if (report) console.log(json ? JSON.stringify({help:guide}) : guide);
					continue;
				}
				if (/^expect(?:\s|$)/.test(line)) {
					const tests = line.split(/\s+/).slice(1);
					if (!tests.length) throw Error('Use expect field=value');
					const data = execute('state', true)!;
					for (const test of tests) {
						if (!condition(test)(data)) {
							const actual = read(data, test.split(/[!=<>]/)[0]);
							throw Error(`Expected ${test}, got ${JSON.stringify(actual)}`);
						}
					}
					if (report) console.log(json ? '{"ok":true}' : 'ok');
					continue;
				}
				let data: T | undefined;
				let pick = fields;
				if (/^until(?:\s|$)/.test(line)) {
					const [, test, limit, ...inputs] = line.split(/\s+/);
					if (!test || !/^\d+$/.test(limit) || inputs.some(k => !/^(left|right|up|down|jump|attack|dash|fire|special|alt|wait)$/.test(k)))
						throw Error('Use until field=value maxTicks [controls]');
					const stop = condition(test);
					data = execute('state', true)!;
					if (!stop(data)) {
						data = execute([...(inputs.length ? inputs : ['wait']),limit].join(' '), true, stop)!;
						if (!stop(data)) throw Error(`Did not reach ${test} within ${limit} ticks`);
					}
				} else if (/^get(?:\s|$)/.test(line)) {
					pick = line.split(/\s+/).slice(1);
					if (!pick.length) throw Error('Use get field [field...]');
					data = execute('state',true);
				} else data = execute(line, report);
				if (!report || !data) continue;
				if (pick.length) console.log(JSON.stringify(Object.fromEntries(pick.map(f => [f,read(data,f)]))));
				else if (json) console.log(JSON.stringify(data));
				else print(data);
			}
		} catch (e) {
			const error = e instanceof Error ? e.message : String(e);
			if (json) console.log(JSON.stringify({error}));
			else console.error(error);
			if (!interactive) process.exitCode = 1;
		}
		if (quit >= 0) break;
		if (interactive) reader?.prompt();
	}
}
