/** Text colours, light enough to read on the ground. */
export const accents: Record<string, string> = {
	plancheck: '#ff8853',
	toolmac: '#ff935b',
	'ai-training': '#c8b4ff',
	'leaflet-to-feed': '#ffd75e',
	neomedic: '#86c5d5',
	'ah-grocers': '#ffba52',
	'ascii-image-generator': '#79dec6'
};

/** Poster colours. Each 3D object was rendered on its own, so changing one means rendering it again. */
export const grounds: Record<string, string> = {
	plancheck: '#191918',
	toolmac: '#ff6322',
	'ai-training': '#b7a9ed',
	'leaflet-to-feed': '#c4202e',
	neomedic: '#86c5d5',
	'ah-grocers': '#ffba52',
	'ascii-image-generator': '#000',
	'bargain-xpress': '#f35e4d',
	'bargain-wholesalers': '#a8c1f5',
	'bargain-group': '#789cef',
	'mip-brands': '#ef7f5c',
	'mrbuild-landing': '#ffcd26',
	'ffs-refiners': '#cc9d5f'
};

/** Type on a poster colour. White unless it's listed. */
const inks: Record<string, string> = {
	plancheck: '#f5f4ef',
	toolmac: '#171411',
	'ai-training': '#221c32',
	neomedic: '#14264f',
	'ah-grocers': '#2a1a10'
};

/** Put on an element's style to use a project's colours inside it: var(--plate), var(--ink) and var(--accent). */
export const paint = (slug: string) =>
	`--plate: ${grounds[slug]}; --ink: ${inks[slug] ?? '#fff'}; --accent: ${accents[slug] ?? 'var(--ice)'}`;
