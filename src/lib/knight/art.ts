import type { BossId, EnemyKind } from './atlas.ts';
import type { Foe, Boss } from './world.ts';

export type Ink = CanvasRenderingContext2D;
export function rect(c: Ink, color: string, x: number, y: number, w: number, h: number) {
	c.fillStyle = color;
	c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/** Horizontal scanlines keep silhouettes on the same pixel grid as the tiles. */
export function poly(c: Ink, color: string, points: number[]) {
	c.fillStyle = color;
	let lo = Infinity,
		hi = -Infinity;
	for (let i = 1; i < points.length; i += 2) {
		lo = Math.min(lo, points[i]);
		hi = Math.max(hi, points[i]);
	}
	for (let y = Math.floor(lo); y < hi; y++) {
		const row: number[] = [];
		for (let i = 0; i < points.length; i += 2) {
			const j = (i + 2) % points.length,
				y0 = points[i + 1],
				y1 = points[j + 1],
				mid = y + 0.5;
			if ((y0 <= mid && mid < y1) || (y1 <= mid && mid < y0))
				row.push(points[i] + ((mid - y0) * (points[j] - points[i])) / (y1 - y0));
		}
		row.sort((a, b) => a - b);
		for (let i = 0; i < row.length; i += 2)
			c.fillRect(Math.round(row[i]), y, Math.round(row[i + 1]) - Math.round(row[i]), 1);
	}
}
export function line(c: Ink, color: string, x: number, y: number, ex: number, ey: number, size = 1) {
	const steps = Math.max(1, Math.abs(ex - x), Math.abs(ey - y));
	for (let i = 0; i <= steps; i++) rect(c, color, x + ((ex - x) * i) / steps, y + ((ey - y) * i) / steps, size, size);
}

export function sprite(c: Ink, palette: Record<string, string>, rows: string[], x: number, y: number) {
	rows.forEach((row, i) => {
		for (let col = 0; col < row.length;) {
			const key = row[col];
			let end = col + 1;
			while (row[end] === key) end++;
			if (palette[key]) rect(c, palette[key], x + col, y + i, end - col, 1);
			col = end;
		}
	});
}

const shapes: Record<EnemyKind, string[]> = {
	bulwark: ['...hgh....','..hgggg...','..gswwg.hx','.ggssggxhg','hggrrggxgg','gggggggxwg','.gbbbggxgg','.gs..gsxgg','ggg..gg.xx'],
	burrower: ['....h...','...whh..','..hhggh.','.gwwsgg.','xgggbggx','..g.s.g.'],
	caster: ['....xh...','...hgg...','..hgggg..','..swwsg.x','..gbbgg.x','.gggrgggx','..rrrgg.x','.grrgrg.x','ggggggggx'],
	bomber: ['x..hhh..x','x.hgwwg.x','ghggggghg','.bbsgsbb.','...sgs...','..rwwrr..','...rrr...'],
	slag: ['....r....','..rhwgr..','.hggghgh.','ggwwsgggg','.gbbrbgg.','gg..gg.gg'],
	cinder: ['..r..','.rhw.','ghwwg','.ggg.','g...g'],
	puffer: ['x...x...x','.ghhhg.g.','.hggggh..','xggwwgggx','.hgrrgh..','..gbbg...','x...x...x'],
	prism: ['...h...','..ghg..','.hgggh.','gwwwwwg','.gbwbg.','..gbg..','...x...'],
	acolyte: ['..hhhh...','.h....h..','..hghg...','x.gswwg.x','xggssgggx','.ggwwgg..','..gbbg...','..gsbg...','.g...gg..'],
	sentry: ['...x....', '..hggg..', '..ggssg.', '..swws..', '.hggrgh.', 'ggssgggx', '..gsbg.x', '..gbsg.x', '.bg..bgx'],
	duelist: [
		'...rrr...',
		'..rhggg..',
		'...gssg..',
		'...swws..',
		'.hggggg.x',
		'gggrsggxx',
		'..rrgb.x.',
		'..gsbg...',
		'.bg..bg..'
	],
	golem: [
		'...hgggh...',
		'..ggssggg..',
		'..gswwssg..',
		'.hgggsgggh.',
		'ggggsbggggg',
		'gssggwwggsg',
		'ggsgbssgsgg',
		'.g.ggggg.g.',
		'...gb.bg...',
		'..ggb.bgg..'
	],
	gargoyle: ['x.......x', 'gx.g.g.xg', 'ggxgwgxgg', 'gsgwwgssg', '.sgggggs.', '..sgbgs..', '...g.g...'],
	crawler: ['..x...x..', '...hhh...', '.ggggggg.', 'gsswwbssg', '.bgggggb.', 'xg.x.x.gx'],
	wisp: ['....h...', '..hhgh..', '.hgwwgh.', '.gwwwwg.', '..gwwg..', '..sggs..', '...gs...', '..g.....'],
	phantom: ['...hh...', '..hggg..', '.gsswwg.', '.ggssgg.', '..gsbg..', '.gbsbsg.', 'gsb..sbg', 'g.....sg'],
	turret: ['..hh...', 'hhgghh.', 'gwswwgg', 'ggbsggg', '..gsg..', '.sgggs.', 'gggbggg'],
	spitter: [
		'...rr....',
		'.rhwhrr..',
		'rhwwwbrr.',
		'.ssgswwg.',
		'...gs....',
		'.g.gsgg..',
		'..ggsg...',
		'...bsg...',
		'..sgbgs..'
	],
	moth: ['x.....x..', 'hg...gwh.', 'wwg.grwwg', 'ghwggwwhg', '.grwwrg..', 'hggbbggh.', 'sgg..ggs.'],
	spark: ['...x...', '..g.g..', '.gwwgg.', 'xwwhwwx', '.ggwwg.', '..g.g..', '...x...'],
	stalker: ['..g....g.', '..ghgghg.', '...wwgg..', '.gssssgg.', 'gggbbbggg', 'g.gggsg.g', '..g..sg..', '.gg..ggg.'],
	sentinel: ['ggggggg', 'sggsggs', '..ggg..', '.gwwgg.', 'gwwswwg', '.ggggg.', '..xsx..']
};
const swatches: Record<EnemyKind, string[]> = {
	bulwark: ['#5c6196','#bdcfff','#ff723c'],
	burrower: ['#997258','#efbb8b','#d3ff68'],
	caster: ['#69478e','#df96ff','#adffea'],
	bomber: ['#da6245','#ffcf7e','#ffe0a0'],
	slag: ['#945769','#ff7842','#fff59f'],
	cinder: ['#de5f30','#ff9a20','#fff8ae'],
	puffer: ['#879747','#c7ff85','#ff8bb4'],
	prism: ['#8553b3','#bd96ff','#ff5876'],
	acolyte: ['#486ec3','#eca971','#78ebff'],
	sentry: ['#687a9e', '#b1bdd4', '#eea36c'],
	duelist: ['#a36198', '#e9b8cc', '#ff865e'],
	golem: ['#8c6459', '#cfa76e', '#ffad49'],
	gargoyle: ['#6578a6', '#aab6e6', '#ffc391'],
	crawler: ['#5b9589', '#a5d3a0', '#f3ac91'],
	wisp: ['#46b5ae', '#86e5d2', '#d2ffde'],
	phantom: ['#8a65af', '#c39bee', '#7effdd'],
	turret: ['#8d776e', '#cfb58b', '#ff8e71'],
	spitter: ['#73974e', '#bbde6e', '#ff98b1'],
	moth: ['#937fb3', '#ddd3ec', '#ffa49a'],
	spark: ['#d78852', '#ffcb72', '#ffffb3'],
	stalker: ['#66856d', '#bbbc7e', '#ffc385'],
	sentinel: ['#7e6b9c', '#d9a6c9', '#ffb342']
};
export function foeArt(
	c: Ink,
	f: Pick<Foe, 'x' | 'y' | 'w' | 'h' | 'kind' | 'face' | 'vx' | 'flash' | 'id' | 'phase'>,
	time: number,
	magnify = 1
) {
	const [g, h, w] = swatches[f.kind];
	const rows = shapes[f.kind];
	c.save();
	c.translate(Math.round(f.x + f.w / 2), Math.round(f.y + f.h));
	c.scale(f.face, 1);
	const scale = f.kind === 'golem' ? 2.5 : 2;
	c.scale(scale * magnify, scale * magnify);
	const tell = f.phase === 'tell', strike = f.phase === 'strike', stunned = f.phase === 'stagger';
	const beat = Math.sin(time * 13 + f.id);
	const stride = Math.abs(f.vx) > 3 && beat > .55 ? 1 : 0;
	const top = -rows.length;
	const crouch = tell || stunned || f.phase === 'rest';
	const shift = stunned ? -2 : tell ? -1 : strike ? 1 : 0;
	const lit = tell ? '#ffb65c' : h;
	const winged = f.kind === 'gargoyle' || f.kind === 'moth' || f.kind === 'bomber';
	const guard = f.kind === 'duelist' || f.kind === 'sentry' || f.kind === 'bulwark';
	const beast = f.kind === 'stalker' || f.kind === 'crawler' || f.kind === 'slag' || f.kind === 'burrower';
	c.save();
	c.translate(shift, crouch ? 1 : -stride);
	if (winged) {
		const tip = tell ? -12 : strike ? -4 : -7 + Math.round(beat * 3);
		for (const d of [-1, 1]) {
			poly(c, g, [d, -4, d * 8, tip, d * 6, tip + 4, d * 5, tip + 3, d * 3, -2]);
			line(c, lit, d * 2, -5, d * 7, tip);
			rect(c, w, d * 5, tip + 2, 1, 1);
		}
	} else if (guard) {
		const tail = strike ? -6 : top + Math.round(beat);
		poly(c, '#962a51', [0, top, -7, tail, -4, tail + 2, -6, tail + 3, 0, top + 2]);
		line(c, '#ff765b', -6, tail, -1, top);
	} else if (beast) {
		for (const side of [-1, 1]) {
			const claw = side * (strike ? 7 : 5);
			line(c, g, side * 2, -4, claw, tell ? -5 : -2, 2);
			line(c, lit, claw, tell ? -5 : -2, claw + 1, tell ? -3 : -1);
		}
	} else if (f.kind === 'phantom' || f.kind === 'wisp' || f.kind === 'cinder') {
		for (let j = 0; j < 3; j++) {
			const tail = -4 - j * 2 + Math.round(beat);
			line(c, g, 0, -5 + j, strike ? -9 : -5, tail);
			rect(c, lit, strike ? -11 : -7, tail, 1, 1);
		}
	}
	// Compress the lower body during anticipation while keeping the feet planted.
	const body = crouch ? rows.slice(0, -2).concat(rows[rows.length - 1]) : rows;
	sprite(c, { g: f.flash > 0 ? '#ffe9cc' : g, h: lit, b: '#4e4454', s: '#343048',
		w: tell ? '#fff5ba' : w, r: '#b95065', x: '#b9aa96' }, body, -Math.ceil(rows[0].length / 2), top);
	if (guard && f.kind !== 'bulwark') {
		const tipX = tell ? -2 : strike ? 9 : 5, tipY = tell ? -12 : strike ? -4 : -9;
		line(c, '#322643', 2, -4, tipX, tipY, 2);
		line(c, strike ? '#fff1ad' : lit, 3, -4, tipX, tipY);
		rect(c, '#ffc373', 2, -5, 2, 2);
	} else if (f.kind === 'golem' || f.kind === 'bulwark') {
		const lift = tell ? -10 : strike ? -4 : -6;
		const x = strike ? 4 : 2;
		rect(c, '#29203e', x, lift, 4, 5);
		rect(c, g, x, lift, 3, 4);
		rect(c, lit, x, lift, 3, 1);
		rect(c, w, x + 1, lift + 2, 2, 1);
	} else if (!winged && !beast && (tell || strike)) {
		const x = strike ? 5 : 3;
		rect(c, '#ff755a', x - 1, -6, 3, 3);
		rect(c, '#fff1ad', x, -5, 1, 1);
	}
	c.restore();
	if (tell && magnify === 1) {
		rect(c, '#381c39', -2, top - 6, 3, 6);
		rect(c, '#ffca72', -1, top - 5, 1, 3);
		rect(c, '#fff1ad', -1, top - 1, 1, 1);
	} else if (stunned) {
		line(c, '#ffca72', -4, top - 2, 1, top - 2);
		rect(c, '#fff1ad', -3, top - 3, 1, 3);
	}
	c.restore();
}
const royalMetal = {
	o: '#261d31',
	s: '#4a354b',
	b: '#85574c',
	g: '#b58a67',
	h: '#e5bf89',
	w: '#fff0bc',
	v: '#484460',
	i: '#87809a',
	r: '#813c57',
	c: '#c86771',
	a: '#91e9e2',
	t: '#59a8bc'
};

const crown = [
	'...........w.......',
	'.....h.....h....h..',
	'.....hg...gh...gh..',
	'.....bgh..wh..hg...',
	'.....bghghghghgb...',
	'.....owghhhahhgo...',
	'.....obwhwgtghgo...',
	'......ogbhhhgbgo...',
	'......ogivvsiigs...',
	'......obstaaaaso...',
	'......ogiissggo....',
	'.......gihgghbo....',
	'.......obgibgbo....',
	'........osbgbo.....'
];

const cuirass = [
	'.........ossssoo.........',
	'......obghhhgghgbo.......',
	'....ohwhhghhhhhghhbo.....',
	'...ghggbbhgwggghwwhbo....',
	'.oghwhggsghhhhhhbbghgo...',
	'oghghhgbshwwghgbghwhgbo..',
	'osbgghgssghgatahssghgbo..',
	'..osgbssbgghataghbssgbo..',
	'...obgssbgwhgtghhgbso....',
	'...ovisbghgggghhghso.....',
	'...oiisbghghhhhggbso.....',
	'...osvssbghgwwhgbso......',
	'....ovssbgghghgbgso......',
	'....osssggbhhgbhso.......',
	'......oshgsbbgghso.......',
	'......oghghwwhghgo.......',
	'.....obgghhggghggbo......',
	'.....osgbggrcgbggso......',
	'....obghgsrrcrbghgbo.....',
	'....osbgbsrccrsbgbso.....'
];

export function kingArt(c: Ink, b: Boss, time: number) {
	c.save();
	c.translate(Math.round(b.x + b.w / 2), Math.round(b.y + b.h));
	c.scale(b.face, 1);
	const wave = Math.round(Math.sin(time * 4) * 2);
	const lunge = b.pattern === 'lance' && b.phase === 'strike';
	// The mantle is anchored under the pauldrons; its train trails the lunge.
	const train = lunge ? -25 : -20;
	poly(c, '#332239', [-6, -31, -13, -24, train, -3, train - 2, 0, -13, -2, -11, 0, -4, -3, 6, -3, 9, -24]);
	poly(c, '#81384f', [-8, -28, -13, -20, train + 1, -4 + wave, -13, -7, -8, -3, 2, -15]);
	line(c, '#cc766d', -11, -23, train + 2, -5 + wave);
	line(c, '#ab555f', -7, -22, -12, -5);
	for (const x of [-6, 4]) {
		sprite(
			c,
			royalMetal,
			['.obggbo.', 'oghwhgbo', '.ohggbo.', '.osibso.', '.oghgbo.', '.ohgibo.', '.ogibbo.', 'osggggho', 'obhhhghg'],
			x - 3,
			-9
		);
	}
	sprite(c, royalMetal, cuirass, -13, -29);
	sprite(c, royalMetal, crown, -9, -41);
	const raised = b.phase === 'tell' && (b.pattern === 'crown' || b.pattern === 'comet');
	const tipX = raised ? 16 : lunge ? 39 : 29;
	const tipY = raised ? -41 : lunge ? -15 : -21;
	poly(c, '#684760', [8, -14, 11, -17, tipX, tipY, tipX - 5, tipY + 4, 11, -12]);
	line(c, '#e6a77b', 10, -16, tipX, tipY, 2);
	line(c, '#fff0b5', 11, -16, tipX, tipY);
	line(c, '#a97966', 7, -18, 12, -11, 2);
	sprite(c, royalMetal, ['.ohggbo', 'ogwhhgo', 'osghbso', '.oibso.'], 5, -17);
	c.restore();
}

const regalia: Record<Exclude<BossId, 'king'>, [EnemyKind, string]> = {
	marshal: ['bulwark', '#ff9166'],
	vesper: ['phantom', '#a696ff'],
	kiln: ['golem', '#ff824c'],
	orchid: ['stalker', '#9dfd79'],
	castellan: ['duelist', '#bfaaff'],
	halberd: ['sentry', '#ffc576'],
	choir: ['caster', '#b4fff2'],
	piston: ['slag', '#ffb736'],
	thorn: ['spitter', '#ff81b7'],
	magister: ['prism', '#94dfff'],
	shade: ['acolyte', '#d891ff']
};

export function bossArt(c: Ink, b: Boss, time: number) {
	if (b.furious) {
		const cx = Math.round(b.x + b.w / 2), cy = Math.round(b.y + b.h / 2);
		for (let n = 0; n < 6; n++) {
			const angle = time * 1.8 + n * Math.PI / 3;
			const x = cx + Math.cos(angle) * (b.w / 2 + 12), y = cy + Math.sin(angle) * (b.h / 2 + 8);
			rect(c, '#e44262', x - 1, y - 1, 3, 3);
			rect(c, '#fff1ab', x, y, 1, 1);
		}
	}
	if (b.id === 'king') return kingArt(c, b, time);
	const [kind, color] = regalia[b.id];
	const x = Math.round(b.x + b.w / 2);
	const y = Math.round(b.y);
	const crest = b.furious ? '#ff5b72' : color;
	const scale = b.h / (shapes[kind].length * (kind === 'golem' ? 2.5 : 2));
	for (const d of [-1, 1]) {
		const spread = b.phase === 'tell' ? 10 : b.phase === 'recover' ? 1 : 5;
		const wing = x + d * (b.w / 2 + spread);
		const flutter = Math.round(Math.sin(time * 5) * 2);
		if (kind === 'caster' || kind === 'phantom' || kind === 'prism' || kind === 'acolyte') {
			const tip = y - 6 + flutter;
			poly(c, '#392a59', [x, y + 9, wing, tip, wing + d * 4, y + 11, x, y + b.h]);
			line(c, crest, x, y + 6, wing, tip, 2);
			line(c, crest, wing, tip, wing + d * 4, y + 11);
			rect(c, '#fff4ba', wing - 1, tip - 1, 3, 3);
			continue;
		}
		if (kind === 'golem' || kind === 'slag') {
			rect(c, '#34223b', wing - 5, y + 3, 11, 18);
			for (let j = 0; j < 3; j++) {
				rect(c, '#895349', wing - 4, y + 4 + j * 5, 9, 4);
				rect(c, crest, wing - 4, y + 4 + j * 5, 9, 1);
			}
			continue;
		}
		if (kind === 'spitter' || kind === 'stalker') {
			for (const k of [0, 1, 2]) {
				const tip = wing + d * (5 - k * 2);
				poly(c, crest, [x, y + 12, tip, y - 7 + k * 10 + flutter, x + d * 7, y + 22]);
			}
			continue;
		}
		poly(c, '#321f4f', [x, y + 6, wing, y - 3, wing - d * 6, y + b.h - 4, x, y + b.h]);
		line(c, crest, x, y + 7, wing, y - 3, 2);
		line(c, crest, wing, y - 3, wing - d * 4, y + 8);
	}
	foeArt(c, { ...b, kind, vx: 0, id: 0, phase: b.phase === 'recover' ? 'rest' : b.phase }, time, scale);
	// A fixed-size crown replaces the enlarged minion warning on bosses.
	const raised = b.phase === 'tell';
	const crownY = y - (raised ? 4 : 0);
	rect(c, '#20172e', x - 10, crownY - 2, 20, 5);
	rect(c, crest, x - 9, crownY - 1, 18, 2);
	if (raised) {
		rect(c, '#fff6b6', x - 1, crownY - 16, 2, 5);
		rect(c, '#ff9863', x - 1, crownY - 10, 2, 2);
	}
	for (let i = -1; i <= 1; i++) {
		const n = x + i * 6;
		const top = crownY - (i === 0 ? 7 : 5);
		poly(c, crest, [n - 3, crownY, n, top, n + 3, crownY]);
		rect(c, '#fffbcc', n, top, 1, 3);
	}
}
