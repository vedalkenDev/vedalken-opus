/** A small rebuild of the Neomedic matching rule, for the case study. Listing names are from neomedic.net, in the shop's own order. */
export const listings = [
	'10ml Syringe Luer Slip (2part)',
	'20ml Syringe Luer Lock (3part) Latex Free',
	'3ml Syringe Luer Lock Latex Free',
	'3ml Syringe Luer Slip (2part)',
	'5ml Syringe Luer Slip (2part)',
	'60ml Syringe Luer Lock (3part) Latex Free'
];

export type Match = { index: number | null; why: string };

const size = (text: string) => text.match(/\b\d+ ?ml\b/i)?.[0].replace(' ', '').toLowerCase();
const type = (text: string) => text.match(/\bluer (slip|lock)\b/i)?.[1].toLowerCase();

/** Before the rule: take the first listing that shares the word "Luer". */
export function firstLuer(label: string): Match {
	const index = listings.findIndex((name) => /luer/i.test(name) && /luer/i.test(label));
	if (index < 0) return { index: null, why: 'Nothing on the label says Luer.' };
	const name = listings[index];
	const wrong = [size(label) !== size(name) && 'size', type(label) !== type(name) && 'type'].filter(Boolean);
	if (!wrong.length) return { index, why: 'Right, but only because it was first in the list.' };
	if (!size(label)) return { index, why: 'It took the first Luer listing without knowing the size.' };
	return { index, why: `Wrong ${wrong.join(' and ')}. It took the first Luer listing.` };
}

/** After the rule: size and type both have to be on the label, and exactly one listing has to fit. */
export function wholeLabel(label: string): Match {
	const [ml, kind] = [size(label), type(label)];
	const fits = listings.flatMap((name, i) => (!ml || size(name) === ml) && (!kind || type(name) === kind) ? [i] : []);
	if (!ml || !kind) return { index: null, why: `Held. The ${ml ? 'type' : 'size'} isn’t visible, so ${fits.length} listings could fit.` };
	if (fits.length !== 1) return { index: null, why: fits.length ? `Held. ${fits.length} listings fit.` : 'Held. No listing fits.' };
	return { index: fits[0], why: 'The size and type both match.' };
}
