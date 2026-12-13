import { cartCovers, type CartCover } from '#lib/cart-covers.ts';

export type ProjectStill = {
	subject: string;
	before: string;
	after: string;
	caption: string;
};

export type Project = {
	slug: string;
	title: string;
	year: string;
	summary: string;
	role?: string;
	result?: string;
	preview?: string;
	cover: CartCover;
	liveUrl?: string;
	liveLabel?: string;
	githubUrl?: string;
	features?: string[];
	stills?: ProjectStill[];
};

export const projects: Project[] = [
	{
		slug: 'plancheck',
		title: 'PlanCheck',
		year: '2026',
		summary: 'I built PlanCheck to catch missing details in building plans. Architects can upload the same PDF they send to council.',
		role: 'Founder, product design & development',
		result: 'Private beta with six testers',
		preview: '/work/plancheck/inspection.jpg',
		liveUrl: 'https://plancheck.vedalken.dev/waitlist',
		liveLabel: 'Join the PlanCheck waitlist',
		cover: cartCovers.plancheck
	},
	{
		slug: 'toolmac',
		title: 'Toolmac',
		year: '2025',
		summary: 'Some customers asked for a brand. Others just needed a drill. I made room for both in Toolmac’s catalogue.',
		role: 'Research, design & development',
		result: 'Reported homepage load time fell from 12 seconds to 0.5 seconds after caching.',
		preview: '/work/toolmac/storefront.webp',
		cover: cartCovers.toolmac,
		liveUrl: 'https://toolmac.co.za/',
		liveLabel: 'Visit the Toolmac store'
	},
	{
		slug: 'ascii-image-generator',
		title: 'Cosmic Archive ASCII',
		year: '2026',
		summary: 'I built a print studio around my ASCII generator. Try eight treatments on one image, save a print or turn it into a short loop.',
		role: 'Design & engineering',
		result: 'Prints up to 2,400 px, silent clips and editable project files',
		preview: '/work/ascii-image-generator/riso.webp',
		liveLabel: 'Open the studio',
		cover: cartCovers['ascii-image-generator'],
		liveUrl: 'https://vedalkendev.github.io/ascii-image-generator/',
		githubUrl: 'https://github.com/vedalkenDev/ascii-image-generator',
		stills: [
			{
				subject: 'Eagle Nebula',
				before: '/work/ascii-image-generator/before-eagle.webp',
				after: '/carts/ascii-image-generator.webp',
				caption:
					'Eagle Nebula, from a Pixabay photograph shared on Pinterest. The right image uses the original Visor treatment.'
			}
		]
	}
];

export function getProject(slug: string) {
	return projects.find((project) => project.slug === slug);
}

// Additional work from Luqmaan's CV.
export const additionalWork = [
	{
		slug: 'bargain-xpress',
		title: 'Bargain Xpress',
		url: 'https://bargainxpress.co.za/',
		image: '/work/additional/bargain-xpress.webp',
		summary: 'Designed and built a retail site in WordPress and Divi with a senior director.'
	},
	{
		slug: 'bargain-wholesalers',
		title: 'Bargain Wholesalers',
		url: 'https://bargainwholesalers.co.za/',
		image: '/work/additional/bargain-wholesalers.webp',
		summary: 'Designed and built a wholesale site in WordPress and Divi with a senior director.'
	},

	{
		slug: 'mip-brands',
		title: 'MIP Brands',
		image: '/work/additional/mip-brands.webp',
		summary: 'I directed the WordPress build and reviewed it against the client’s Figma file.',
		url: 'https://mipbrands.co.za/'
	},
	{
		title: 'AI agents and studio tools',
		graphic: 'agents',
		summary: 'Built internal AI agents and a content repurposing system, including catalogue maintenance for supermarket websites.'
	},
	{
		slug: 'mrbuild-landing',
		title: 'Mr Build Landing',
		url: 'https://vedalkendev.github.io/mrbuild-landing/index.html',
		image: '/work/additional/mrbuild-landing.webp',
		summary: 'Landing page design concept for a construction and hardware supplier.'
	},
	{
		slug: 'ffs-refiners',
		title: 'FFS Refiners',
		url: 'https://ffs-refiners.com/',
		image: '/work/additional/ffs-refiners.webp',
		summary: 'WordPress site built for a refining and precious metals business.'
	},
	{
		slug: 'bargain-group',
		title: 'Bargain Group',
		url: 'https://bargaingroup.co.za/',
		image: '/work/additional/bargain-group.webp',
		summary: 'Designed and built a retail site in WordPress and Divi with a senior director.'
	}
];

export const selectedWork = [
	{ ...getProject('toolmac')!, discipline: 'E-commerce', plate: 'Storefront', width: 1440, height: 980, alternate: { label: 'Catalogue', src: '/work/toolmac/catalogue.webp' } },
	{ ...getProject('plancheck')!, discipline: 'Product design', plate: 'Plan review · Beta', width: 1920, height: 1080, alternate: null },
	{
		slug: 'ai-training', title: 'AI agents for designers', discipline: 'AI systems & training', plate: 'Workshop 02', width: 1920, height: 1080, alternate: { label: 'Workshop 01', src: '/work/ai-training/chatbot-to-coworker.webp' },
		summary: 'I taught two sessions on AI agents. For the second, the designers brought back what they’d built and showed us where it broke.',
		result: 'One designer now makes a video in 10 minutes. The manual estimate was three working days.',
		preview: '/work/ai-training/show-and-tell.webp'
	},
	{ ...getProject('ascii-image-generator')!, result: 'In the original editor, caching cut render time on hover from 19.4 ms to 2 ms per frame.', discipline: 'Creative coding', plate: 'Riso', width: 1440, height: 960, alternate: { label: 'Proofs', src: '/work/ascii-image-generator/proofs.webp' } }
];
