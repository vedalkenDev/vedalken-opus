// Keeps the site on its own design system. Run with `npm run design`.
// It fails on things that don't exist, brand values typed by hand, and new one-off colours or text sizes.
// One-offs that were here before, and real artwork, are counted in baseline.json. `--accept` records new ones on purpose.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { components } from '../src/lib/design/components.ts';

const file = 'src/lib/design/baseline.json', tokenFile = 'src/lib/design/tokens.css';
const games = /arcade|knight|cosmic(?!-archive)|mastery|relic|rift|weapon|skilltracks|upgradeicon|cartridge|cartshot/i;
const sources = readdirSync('src', { recursive: true }).map(f => 'src/' + f.replaceAll('\\', '/')).filter(f => /\.(svelte|css|ts|js)$/.test(f));
const read = Object.fromEntries(sources.map(f => [f, readFileSync(f, 'utf8')]));
const pages = sources.filter(f => f.endsWith('.svelte') && !games.test(f));

const tokens = Object.fromEntries([...read[tokenFile].matchAll(/(--[\w-]+): (.+);/g)].map(m => [m[1], m[2]]));
const byHex = new Map(Object.entries(tokens).filter(([, v]) => /^#\w+$/.test(v)).map(([k, v]) => [v, k]));
const byEase = new Map(Object.entries(tokens).filter(([, v]) => v.startsWith('cubic')).map(([k, v]) => [v.replace(/\s/g, ''), k]));
// A name counts if anything sets it: a stylesheet, a style: directive or a script.
const known = new Set(Object.values(read).flatMap(s => [...s.matchAll(/(?:^|[^(\w-])(--[\w-]+)['"]?\s*(?:[:=,}])/gm)].map(m => m[1])));

const problems = [], counts = {};
const line = (text, index) => text.slice(0, index).split('\n').length;
for (const path of pages) {
	const text = read[path], start = text.lastIndexOf('<style'), css = start < 0 ? '' : text.slice(start);
	const at = m => `${path}:${line(text, start + m.index)}`;
	for (const m of text.matchAll(/var\((--[\w-]+)/g)) if (!known.has(m[1])) problems.push(`${path}:${line(text, m.index)} uses ${m[1]}, which doesn’t exist`);
	let loose = 0;
	for (const m of css.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
		const token = byHex.get(m[0].toLowerCase());
		if (token) problems.push(`${at(m)} types ${m[0]} by hand. Use var(${token})`);
		// Black and white only cut masks and cast shadows here.
		else if (!/^#(0{3}|f{3})[0-9a-f]?$|^#(0{6}|f{6})([0-9a-f]{2})?$/i.test(m[0])) loose++;
	}
	for (const m of css.matchAll(/cubic-bezier\([^)]*\)/g)) {
		const token = byEase.get(m[0].replace(/\s/g, ''));
		if (token) problems.push(`${at(m)} types an easing by hand. Use var(${token})`);
		else loose++;
	}
	// Lettering sized in cqw is drawn to its artwork.
	loose += [...css.matchAll(/font(?:-size)?:[^;}]*?(?<![\w.])\d*\.?\d+(?:rem|px)\b[^;}]*/g)].filter(m => !m[0].includes('cqw')).length;
	if (loose) counts[path] = loose;
}
const used = Object.entries(read).filter(([f]) => f !== tokenFile).map(([, s]) => s).join('\n');
for (const name of Object.keys(tokens)) if (!used.includes(`var(${name})`)) problems.push(`${tokenFile} has ${name}, but nothing uses it. Delete it`);
for (const { name, file } of components) if (!existsSync(file)) problems.push(`components.ts lists ${name}, but ${file} is gone`);

if (process.argv.includes('--accept')) writeFileSync(file, JSON.stringify(counts, null, '\t') + '\n');
const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
for (const [path, n] of Object.entries(counts)) if (n > (before[path] ?? 0)) problems.push(`${path} has ${n - (before[path] ?? 0)} new one-off colour, easing or text size. Use a token, or run with --accept if it’s artwork`);

for (const problem of problems) console.error('✗ ' + problem);
console.log(problems.length ? `${problems.length} to fix` : `✓ ${pages.length} files follow the design system`);
process.exit(problems.length ? 1 : 0);
