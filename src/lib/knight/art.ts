import type { EnemyKind } from './levels.ts';
import type { Knight } from './physics.ts';
import type { Foe, King } from './sim.ts';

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

const armor: Record<string, string> = {
	o: '#241928',
	s: '#573542',
	b: '#9b5f39',
	g: '#d99c4b',
	h: '#f9d578',
	w: '#fff0ba',
	r: '#a33148',
	c: '#e45655',
	v: '#29364a',
	t: '#52ddd8',
	a: '#b7ffed'
};
function sprite(c: Ink, palette: Record<string, string>, rows: string[], x: number, y: number) {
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
const helm = [
	'......rrccr....',
	'...rrcchcrr....',
	'..rcroooggbo...',
	'..r..oghhggbo..',
	'....oghwhghgbo.',
	'....ohgghhhhgo.',
	'....ogbsvvvvsoo',
	'....obggttttbo.',
	'.....ogbbbghgo.',
	'.....osggbggbo.',
	'......osbgbo...'
];
const torso = [
	'....orrro.....',
	'..obgghgghho..',
	'.oghwhgghggbo.',
	'ohggbgwghggsbo',
	'obbgssghgggbbo',
	'.osrsohgbggso.',
	'..rrobghbbso..',
	'..rsoobbbbo...',
	'..osggwhhgo...',
	'...obbssbbo...'
];
export function knightArt(c: Ink, k: Knight, time: number, invincible: boolean, reduced: boolean) {
	c.save();
	c.translate(Math.round(k.x + k.w / 2), Math.round(k.y + k.h));
	c.scale(k.face, 1);
	const running = k.ground && Math.abs(k.vx) > 12,
		air = !k.ground;
	const stride = running ? Math.sin(time * 18) : 0;
	const lift = running ? Math.round(Math.abs(stride)) : 0;
	const drift = k.dash > 0 ? 13 : running || air ? 7 : 2;
	const flick = reduced ? 0 : Math.round(Math.sin(time * 6) * 1.4);
	poly(c, '#53283d', [-4, -18, -8, -17, -12 - drift, -6 + flick, -15 - drift, -1, -9, -3, -8, -1, -2, -5]);
	poly(c, '#b53446', [-4, -18, -8, -16, -11 - drift, -5 + flick, -8 - drift, -6, -9, -3, -3, -6]);
	line(c, '#ed6456', -6, -16, -10 - drift, -5 + flick);
	for (const side of [-1, 1]) {
		const foot = air ? (side > 0 ? 5 : -5) : Math.round(side * stride * 4);
		const up = air && side < 0 ? 3 : 0;
		rect(c, '#383243', side * 2 - 2, -8, 4, 5);
		rect(c, '#c38948', foot - 2, -7 - up, 4, 4);
		rect(c, '#ffe5a0', foot, -7 - up, 2, 2);
		rect(c, '#6b453d', foot - 2, -3 - up, 4, 3);
		rect(c, '#edbd69', foot - 2, -2 - up, 6, 2);
	}
	sprite(c, armor, torso, -7, -17 - lift);
	sprite(c, armor, helm, -7, -25 - lift);
	const attacking = k.attack;
	let tx = 19,
		ty = -27;
	if (attacking?.kind === 'up') {
		tx = 3;
		ty = -40;
	} else if (attacking?.kind === 'plunge') {
		tx = 4;
		ty = 11;
	} else if (attacking) {
		const swing = Math.min(1, attacking.t / 0.18);
		const angle = (-1.28 + swing * 2.24) * (attacking.combo === 1 ? -1 : 1);
		tx = 7 + Math.cos(angle) * 24;
		ty = -12 + Math.sin(angle) * 24;
		if (attacking.t > 0.03 && attacking.t < 0.15) poly(c, '#45a9bb', [7, -12, tx - 3, ty - 5, tx, ty, tx - 3, ty + 4]);
	}
	const sx = 6,
		sy = -10 - lift;
	line(c, '#24526c', sx, sy, tx, ty, 3);
	line(c, '#61e9e2', sx + 1, sy, tx + 1, ty, 2);
	line(c, '#d9fff2', sx + 1, sy, tx + 1, ty);
	rect(c, '#563946', sx - 2, sy - 1, 6, 3);
	rect(c, '#ffd582', sx - 1, sy - 2, 5, 2);
	sprite(c, armor, ['oggho', 'ohwgo', 'obgbo', 'ovtto'], -1, -14 - lift);
	if (k.charge > 0.2) rect(c, '#bdfff2', 4, -12, 3, 3);
	if (invincible) {
		rect(c, '#ffe8a1', -8, -15, 1, 6);
		rect(c, '#ffe8a1', 7, -21, 1, 4);
	}
	c.restore();
}

const shapes: Record<EnemyKind, string[]> = {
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
	const sway = Math.abs(f.vx) > 3 && Math.sin(time * 13 + f.id) > 0.55 ? 1 : 0;
	sprite(
		c,
		{ g: f.flash > 0 ? '#ffe9cc' : g, h, b: '#4e4454', s: '#343048', w, r: '#b95065', x: '#b9aa96' },
		rows,
		-Math.ceil(rows[0].length / 2),
		-rows.length - sway
	);
	if (f.phase === 'tell') {
		rect(c, '#ffca72', -1, -rows.length - 5, 2, 3);
		rect(c, '#fff1ad', -1, -rows.length - 1, 2, 1);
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

export function kingArt(c: Ink, b: King, time: number) {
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
