import type { GunId, ModId } from './armory.ts';
import { rect, sprite, type Ink } from './art.ts';

export const modColors: Record<ModId, string> = {
	ember: '#ff9769', frost: '#85e9ff', seek: '#8df5b2', echo: '#d4a0ff'
};

// Shared by the wrist sprite, shot trails and Armory portraits.
export const gunArt = {
	bolter: {
		colors: ['#1b4fae', '#22c5ee', '#8ff6ff'], kick: 1,
		rows: [
			'...ooooo.....ooo',
			'.oowwhhhooooohgo',
			'ohgyhhvvwwwwhvyoo',
			'ovgyoaaobbvvvogyc',
			'obgyoacotttttogyc',
			'obgysbbosssssogo.',
			'.ooobbbbooooooo..',
			'...ossooo........',
			'...ooo...........'
		]
	},
	scatter: {
		colors: ['#5635a2', '#a16eff', '#ebcfff'], kick: 1.34,
		rows: [
			'...........ooo..',
			'....ooooo.ohoo..',
			'..oowwlhhoyvvgo.',
			'.ohgvvvoobgohwyo',
			'ohgyoayobgootttc',
			'ovgyacatvyyyyyyo',
			'obgyotgosgoollvc',
			'.oobbbbsobgoobvo',
			'..obvvooooyvbgo.',
			'.osboo....ohoo..',
			'.ooo.......ooo..'
		]
	},
	rail: {
		colors: ['#115a77', '#16deb4', '#b3ffdf'], kick: .65,
		rows: [
			'.....oooo................',
			'...oowhhgo...........oo..',
			'.ooyhvvboooooooooyooohyo.',
			'ohhygbbowhwhwhwhwhhhhhvvo',
			'ovbgyaatooooooooooooootac',
			'obbsgooocaaaaaaaaaaaacooo',
			'.ooobvvosbsbsbsbboooooyo.',
			'...osbooooooooooo....oo..',
			'...ooo...................'
		]
	},
	wisp: {
		colors: ['#3260ac', '#69acff', '#fdf3ad'], kick: .46,
		rows: [
			'.......ooo........',
			'......owygo....oo.',
			'.....ohgoboooooyh.',
			'..ooohbo.ogygvbo..',
			'.ohwvygo..ooo..a..',
			'ohgyvtbo....oto...',
			'ovgyacato..otcao..',
			'obgyvtoo....oao...',
			'.oobvygbo......a..',
			'..osobbo.ogygvbo..',
			'..oo.ohgoboooooyh.',
			'......ovggo....oo.',
			'.......ooo........'
		]
	},
	disc: {
		colors: ['#31469e', '#768aff', '#c8eeff'], kick: .84,
		rows: [
			'.........ooooo.....',
			'.......oowwhhvoo...',
			'......ohhoyyyovvo..',
			'....oohogyotoyogvo.',
			'..oowvogotacatogbo.',
			'.ohgvbgottototogooo',
			'ohgyyyycaaacaaacyyc',
			'obgvsbgottototogooo',
			'.oooobogotatatogbo.',
			'..osoohoogotogobo..',
			'..oo..obboyyyobo...',
			'.......oovvvvoo....',
			'.........oooo......'
		]
	}
} as const;

const metal = { o: '#0b0b24', s: '#272043', b: '#514882', v: '#8981ba', l: '#bac2ec', h: '#d9dcfc', w: '#ffffff', y: '#ffe59c', g: '#b36934' };

export function drawGun(c: Ink, id: GunId, mods: ModId[], x: number, y: number, angle: number, slide: number, heat: number) {
	const { colors, rows } = gunArt[id];
	const [deep, body, light] = colors;
	const offset = -4 - Math.round(slide);
	c.save();
	c.translate(Math.round(x), Math.round(y));
	c.rotate(angle);
	sprite(c, { ...metal, t: deep, a: heat > .5 ? light : body, c: heat > .5 ? metal.w : light }, rows, offset, -Math.floor(rows.length / 2));
	for (const [i, mod] of mods.entries()) rect(c, modColors[mod], offset + 2 + 3 * i, -2, 2, 2);
	c.restore();
	const tip = rows[Math.floor(rows.length / 2)].length + offset;
	return [x + Math.cos(angle) * tip, y + Math.sin(angle) * tip];
}
