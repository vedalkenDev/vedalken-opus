/** Pixel heraldry for the mastery tree. Each blazon is painted as one SVG path per colour. */
export type Blazon = { w: number; h: number; inks: { fill: string; d: string }[] };

/** The knight's own steel, plume and gold, with an azure field for the shield. */
export const tinctures = {
	o: '#100d29', s: '#302455', v: '#6f659f', l: '#aeb0e2', h: '#e2ebff', w: '#fffefa',
	t: '#11baeb', a: '#72ffff', y: '#ffce67', g: '#ca6938', r: '#ae204c', f: '#ff4955', p: '#ff9662',
	n: '#142a66', b: '#2458ae', c: '#3f92e6', d: '#8fd0ff'
};
/** Rank marks take the hue of their path from the page. */
const signals = { o: '#0a1020', d: '#0d1830', m: 'var(--deep)', h: 'var(--hue)', w: '#fffefa', s: '#8090ad', x: '#1d2840' };
/** Light falls from the left, so the far half of a mirrored charge sits one tone lower. */
const shade: Record<string, string> = { w: 'h', h: 'l', l: 'v', v: 's', y: 'g', p: 'f', f: 'r', d: 'c', c: 'b', b: 'n' };

export const mirrored = (rows: string[]) => rows.map((row) => row + [...row].reverse().map((x) => shade[x] ?? x).join(''));

export function blazon(rows: string[], dyes: Record<string, string>): Blazon {
	const inks = new Map<string, string>();
	rows.forEach((row, y) => {
		for (let x = 0, end; x < row.length; x = end) {
			for (end = x + 1; row[end] === row[x];) end++;
			const fill = dyes[row[x]];
			if (fill) inks.set(fill, `${inks.get(fill) ?? ''}M${x} ${y}h${end - x}v1H${x}z`);
		}
	});
	return { w: Math.max(...rows.map((row) => row.length)), h: rows.length, inks: [...inks].map(([fill, d]) => ({ fill, d })) };
}

export const knight = blazon(mirrored([
	'..................of',
	'.................off',
	'................orfp',
	'................orfp',
	'..o............orffp',
	'.oho...........orffp',
	'.olho.........oorrfp',
	'.ovlho.......ohhorfy',
	'..ovlhoo....ohwhhory',
	'oo.ovlhhoo.ohwhhhlgy',
	'ohoosvlhhhoohwhhllgy',
	'olhoosvlllohhhhlllgy',
	'.ovlhoossvvohhllllgy',
	'..osvlhhoooolllvvvgy',
	'...oosvvloyyyyyyyygy',
	'.....ooooogggggggggy',
	'.........osoooooooyy',
	'.........osoattaaogy',
	'.........ovotaawwogy',
	'.........ovooooooogy',
	'.........ovlolvolvoh',
	'.........osvolvolvoh',
	'..........osvlvolvlh',
	'...oooooo..osvvlvovl',
	'.oohhhhhhoo.oosvvlvl',
	'ohhwwhhhlllo..oossvv',
	'ohwhhhlllvvoyyoooooo',
	'olhhlyylvvvoggyyyyoo',
	'ollhyffyvvsoohhlyyyy',
	'ovllgffgvvsolwhhllgy',
	'osvvvggvvso.ohhlllgy',
	'.osvvvvvsso.ollllvgy',
	'..ossvvsso..ovllvvgy',
	'...ooooo.....osvvvsg',
	'..............osssoo'
]), tinctures);

export const crests = {
	edge: blazon(mirrored([
		'.........oo',
		'........ogy',
		'........oyw',
		'........ogy',
		'.........rf',
		'.........fp',
		'.........rf',
		'.........fp',
		'.oo.....oyy',
		'oyho...oyyf',
		'ogyyoooyyfp',
		'.oggyyyyyff',
		'..oogggggyf',
		'....ooooogy',
		'.......ohwa',
		'...a...ohwt',
		'..aw...ohwa',
		'.awww..ohwt',
		'..aw...ohwa',
		'...a...olha',
		'.......olht',
		'.......olha',
		'........oha',
		'........olh',
		'.........oh',
		'..........o'
	]), tinctures),
	aegis: blazon(mirrored([
		'.oo......oo',
		'oyyooooooyw',
		'oyhyyyyyyyy',
		'oyhwhhhhhhl',
		'oyhcccccccb',
		'oyhcdddcccy',
		'oyhcddcccoy',
		'oghcdccccyw',
		'oghcdccccyw',
		'oghcccoooyw',
		'oghcooyyyyw',
		'oghccogyyyw',
		'ogvcccogyyy',
		'ogvccccoyyy',
		'.oglcccyygy',
		'.oglbccygoo',
		'.ogvbbcgobb',
		'..oglbbobbb',
		'..ogvbbbbbb',
		'...ogvbbbbb',
		'....ogvbbbb',
		'.....ogvbbb',
		'......oggvb',
		'.......oogy',
		'.........og',
		'..........o'
	]), tinctures),
	flux: blazon([
		'.........oooo.............',
		'....oooooolhoooooooo......',
		'...ohwwwwwwwwwwwwwhhoooo..',
		'..olhhhhhhhhhhhhhhhhovhho.',
		'..ollooooooooolllllloslho.',
		'..ovloaattttaoyyyllvovllo.',
		'..ovlowwaaataoggyvvvosvvo.',
		'..osvoooooooooggvvvsovlho.',
		'..osssvvvvvvvvvssssoosvvo.',
		'...oooooyooyoohllvso.ooo..',
		'...orffoyooyo.ohllvso..a..',
		'..orffpooyyo..ohllvso..w..',
		'..orffo.ooo...ohggvsoawwwa',
		'.orffpo.......ohllvso..w..',
		'.orffo........oovvsoo..a..',
		'.orrro..........oooo......',
		'..ooo.....................'
	], tinctures)
};

export const ranks = {
	learned: blazon([
		'......o......',
		'.....oho.....',
		'.....owo.....',
		'....ohwmo....',
		'..ooohwmooo..',
		'.ohhhwwhhhmo.',
		'ohwwwwwwwwhmo',
		'.ommhhwhmmmo.',
		'..ooohwmooo..',
		'....ohwmo....',
		'.....ohm.....',
		'.....omo.....',
		'......o......'
	], signals),
	next: blazon([
		'......h......',
		'.....hdh.....',
		'....hdddh....',
		'...hdddddh...',
		'..hdddwdddh..',
		'.hddddwddddh.',
		'hdddwwwwwdddh',
		'.hddddwddddh.',
		'..hdddwdddh..',
		'...hdddddh...',
		'....hdddh....',
		'.....hdh.....',
		'......h......'
	], signals),
	locked: blazon([
		'.............',
		'....ooooo....',
		'...oosssoo...',
		'...osoooso...',
		'...osoooso...',
		'..ossssssso..',
		'..osxxxxxso..',
		'..osxxwxxso..',
		'..osxxwxxso..',
		'..osxxxxxso..',
		'..ossssssso..',
		'..ooooooooo..',
		'.............'
	], signals)
};
