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
			'..oo.....ooo......',
			'..oyo..oowyo...ooo',
			'..ohyoowhbgoooohyo',
			'.owwhyygohhhhlvggo',
			'ohvbgoaotovbvbvoyo',
			'ovbgaawaatcccccygc',
			'obsgotatogtttttogo',
			'.ooogbbbgoyvvvooo.',
			'..obvsooo.ogoo....',
			'.oyvso....oo......',
			'.ooo..............'
		]
	},
	scatter: {
		colors: ['#5635a2', '#a16eff', '#ebcfff'], kick: 1.34,
		rows: [
			'..........oo.....',
			'.........owyo....',
			'..oo...oohvgyoo..',
			'..oyo.ohvtooywc..',
			'.owwhyvtaacooo...',
			'ohvvgoaotyggoyhyo',
			'ovbgaacaatcccaygc',
			'obsgotatogssogvgo',
			'.ooogvbtaaaooo...',
			'..obsoobvtoogyc..',
			'.oyso..oobvgyoo..',
			'.ooo.....oggo....',
			'..........oo.....'
		]
	},
	rail: {
		colors: ['#115a77', '#16deb4', '#b3ffdf'], kick: .65,
		rows: [
			'......ooo................',
			'.....owhyo..........oo...',
			'..ooohlvgo.........ohyo..',
			'.owyggggoooooooooyohvgo..',
			'ohhvgotoywhwhwhwhwlygvooo',
			'ovbgtaaatcccccccccccccaac',
			'obsggotogbtbtbtbtbvgvgooo',
			'.ooovbbbooooooooogobvgo..',
			'..oybsoo...........oggo..',
			'.ogso...............oo...',
			'.ooo.....................'
		]
	},
	wisp: {
		colors: ['#3260ac', '#69acff', '#fdf3ad'], kick: .46,
		rows: [
			'.......ooo........',
			'......owyo......o.',
			'.....ohgbo....oyho',
			'....ohbo...ooyvgo.',
			'..oohyo...oygboo..',
			'.ohvgo.....oo..a..',
			'ohvgoato....oao...',
			'ovbgaacat..otwto..',
			'obvgoato....oao...',
			'.obbyo.....oo..a..',
			'..ovvgo...oygboo..',
			'.ogsoobo...oogvgo.',
			'.ooo.ogvgo....ogvo',
			'......ogyo......o.',
			'.......ooo........'
		]
	},
	disc: {
		colors: ['#31469e', '#768aff', '#c8eeff'], kick: .84,
		rows: [
			'........ooooo......',
			'......oowwhyvoo....',
			'.....ohvygoggvbo...',
			'....ohyotacatoybo..',
			'...ohgottooottoybo.',
			'.oohvotaooyooatovo.',
			'ohvggotoyoaoyotogo.',
			'ovbycacaacwcacaaygc',
			'obsggotogoaogotogo.',
			'.ooobotaoolooatobo.',
			'..ovsoottooottogbo.',
			'.oysoogotacatogbo..',
			'.ooo.obbygoggvso...',
			'......oobvvbsoo....',
			'........ooooo......'
		]
	}
} as const;

const metal = { o: '#0b0b24', s: '#272043', b: '#514882', v: '#8981ba', l: '#bac2ec', h: '#d9dcfc', w: '#ffffff', y: '#ffe59c', g: '#b36934' };

const sigils = {
	ember: ['...o...', '..oao.o', '.oaaoga', 'oagwaao', 'ooayaoo', '..ogo..'],
	frost: ['...o...', '..oco..', 'ooacaoo', 'ocawaco', '..oao..', '..ogo..'],
	seek:  ['......o', '...ooco', '..oacao', '.owcao.', 'oaaao..', '.ogo...'],
	echo:  ['.oo.oo.', '.oc.oco', '..oaoao', '.ococo.', 'oaaao..', '.ogo...']
};

export function drawGun(c: Ink, id: GunId, mods: ModId[], x: number, y: number, angle: number, slide: number, heat: number, time = 0) {
	const { colors, rows } = gunArt[id];
	const [deep, body, light] = colors;
	const offset = -4 - Math.round(slide);
	const phase = time * 5;
	const lit = heat > .5 || Math.sin(phase) > .55;
	c.save();
	c.translate(Math.round(x), Math.round(y));
	c.rotate(angle);
	c.translate(offset, 0);
	sprite(c, { ...metal, t: deep, a: lit ? light : body, c: lit ? metal.w : light }, rows, 0, -Math.floor(rows.length / 2));
	const spark = mods[0] ? modColors[mods[0]] : light;
	switch (id) {
		case 'bolter':
			rect(c, spark, 9 + Math.floor(time * 9) % 5, -1, 2, 2);
			break;
		case 'scatter':
			for (let i = -1; i <= 1; i++)
				rect(c, Math.sin(phase + i * 2) > 0 ? metal.w : spark, 13 - Math.abs(i), i * 3, 2, 1);
			break;
		case 'rail':
			for (let i = 0; i < 3; i++)
				rect(c, i ? spark : metal.w, 9 + (Math.floor(time * 16) + 14 - i) % 14, 0, 1, 1);
			break;
		case 'wisp':
			for (const side of [-1, 1])
				rect(c, spark, 13 + side * Math.cos(phase) * 3, side * Math.sin(phase) * 2, 1, 1);
			rect(c, metal.w, 13, 0, lit ? 2 : 1, 1);
			break;
		case 'disc':
			for (let i = 0; i < 3; i++) {
				const turn = time * 2 + i * Math.PI * 2 / 3;
				rect(c, spark, 10 + Math.cos(turn) * 4, Math.sin(turn) * 4, 2, 1);
			}
	}
	for (const [i, mod] of mods.entries()) {
		const color = modColors[mod];
		c.save();
		if (i) c.scale(1, -1);
		sprite(c, { ...metal, a: color, c: lit ? metal.w : color }, sigils[mod], 3, -7);
		rect(c, color, 5, -1, 2, 1);
		c.restore();
	}
	c.restore();
	const tip = rows[Math.floor(rows.length / 2)].length + offset;
	return [x + Math.cos(angle) * tip, y + Math.sin(angle) * tip];
}
