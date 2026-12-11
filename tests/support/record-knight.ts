/**
 * Flies every mission and writes the winning tapes the tests replay, plus the par times.
 * Run after changing a map or a rule: node tests/support/record-knight.ts [mission or sector name ...]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { MISSIONS } from '../../src/lib/knight/missions.ts';
import { equipment } from '../../src/lib/knight/progress.ts';
import type { Mission } from '../../src/lib/knight/world.ts';
import { fly, toTape } from './knight-pilot.ts';

export const TAPES = fileURLToPath(new URL('../fixtures/knight-tapes.txt', import.meta.url));
const PARS = fileURLToPath(new URL('../../src/lib/knight/pars.ts', import.meta.url));

type Tape = { id: string; proof: 'feat' | 'clear'; seconds: number; tape: string };
/** The kit a player has at least by the time the sector opens, with no keep upgrades and no charms. */
const baseGear = (m: Mission) => equipment({ stage: m.sector, upgrades: [] });

function record(m: Mission): Tape | null {
	const gear = baseGear(m);
	const tries = [
		{ feat: m.feat, width: 130 },
		{ feat: m.feat, width: 360 },
		{ feat: null, width: 130 },
		{ feat: null, width: 420 }
	];
	for (const { feat, width } of tries) {
		const run = fly(m, gear, feat, { width, cell: width > 200 ? 14 : 8, seconds: m.goal.kind === 'keep' ? 260 : 110 });
		if (run) return { id: m.id, proof: feat ? 'feat' : 'clear', seconds: run.time, tape: toTape(run.inputs) };
	}
	return null;
}

export function readTapes(): Tape[] {
	if (!existsSync(TAPES)) return [];
	return readFileSync(TAPES, 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((line) => {
			const [id, proof, seconds, tape] = line.split('|');
			return { id, proof: proof as Tape['proof'], seconds: Number(seconds), tape };
		});
}

if (!isMainThread) {
	const mission = MISSIONS.find((m) => m.id === workerData)!;
	parentPort!.postMessage(record(mission));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const wanted = process.argv.slice(2);
	const queue = MISSIONS.filter((m) => !wanted.length || wanted.includes(m.id) || wanted.includes(m.theme));
	const tapes = new Map(readTapes().map((t) => [t.id, t]));
	const lost: string[] = [];
	const next = async (): Promise<void> => {
		const m = queue.shift();
		if (!m) return;
		const began = Date.now();
		const tape = await new Promise<Tape | null>((done, fail) => {
			const worker = new Worker(fileURLToPath(import.meta.url), { workerData: m.id });
			worker.once('message', done);
			worker.once('error', fail);
		});
		const wall = `${((Date.now() - began) / 1000).toFixed(0)}s`;
		if (tape) {
			tapes.set(m.id, tape);
			console.log(`${m.id.padEnd(22)} ${tape.proof === 'feat' ? m.feat : `clear only, no ${m.feat}`} in ${tape.seconds.toFixed(1)}s (${wall})`);
		} else {
			tapes.delete(m.id);
			lost.push(m.id);
			console.log(`${m.id.padEnd(22)} NOT WON (${wall})`);
		}
		return next();
	};
	await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, next));
	const kept = MISSIONS.flatMap((m) => tapes.get(m.id) ?? []);
	writeFileSync(TAPES, kept.map((t) => `${t.id}|${t.proof}|${t.seconds.toFixed(2)}|${t.tape}`).join('\n') + '\n');
	const par = (s: number) => Math.ceil((s * 1.9) / 5) * 5;
	writeFileSync(
		PARS,
		`/** Seconds to beat for each mission's time mark. Written by tests/support/record-knight.ts. */\nexport const PARS: Record<string, number> = {\n${kept.map((t) => `\t'${t.id}': ${par(t.seconds)}`).join(',\n')}\n};\n`
	);
	if (lost.length) {
		console.log(`Not won: ${lost.join(', ')}`);
		process.exitCode = 1;
	}
}
