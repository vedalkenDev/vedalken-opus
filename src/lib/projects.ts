import { cartCovers, type CartCover } from '#lib/cart-covers.ts';

export type ProjectStill = {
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
		result: 'Reported homepage load time fell from 12 seconds to 0.5 seconds',
		preview: '/work/toolmac/storefront.webp',
		cover: cartCovers.toolmac,
		liveUrl: 'https://toolmac.co.za/',
		liveLabel: 'Visit the Toolmac store'
	},
	{
		slug: 'ascii-image-generator',
		title: 'Cosmic Archive ASCII',
		year: '2026',
		summary: 'I built a web and desktop tool that previews each effect on your own image before you choose it.',
		role: 'Design & engineering',
		result: 'Hover preview fell from 19.4 to 2.0 ms per frame in my benchmark',
		preview: '/work/ascii-image-generator/cells-80-columns.webp',
		cover: cartCovers['ascii-image-generator'],
		liveUrl: 'https://vedalkendev.github.io/ascii-image-generator/',
		githubUrl: 'https://github.com/vedalkenDev/ascii-image-generator',
		stills: [
			{
				before: '/work/ascii-image-generator/before-eagle.webp',
				after: '/carts/ascii-image-generator.webp',
				caption:
					'Pinterest pin of a Pixabay Eagle Nebula still, then Visor in the generator.'
			},
			{
				before: '/work/ascii-image-generator/before-seahorse.webp',
				after: '/work/ascii-image-generator/after-seahorse.webp',
				caption:
					'Pinterest pin of NASA APOD 2014 Nov 30 (Seahorse of the LMC), then Visor in the generator.'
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
		summary: 'Designed and built a retail site in WordPress and Divi with Cerebro Creative’s senior director.'
	},
	{
		slug: 'bargain-wholesalers',
		title: 'Bargain Wholesalers',
		url: 'https://bargainwholesalers.co.za/',
		image: '/work/additional/bargain-wholesalers.webp',
		summary: 'Designed and built a wholesale site in WordPress and Divi with Cerebro Creative’s senior director.'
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
		summary: 'Built internal AI agents and a content repurposing system for Cerebro Creative, including catalogue maintenance for supermarket websites.'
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
		summary: 'Designed and built a retail site in WordPress and Divi with Cerebro Creative’s senior director.'
	}
];

export const selectedWork = [
	{ ...getProject('plancheck')!, discipline: 'Product design', plate: 'Plan review · Beta', width: 1920, height: 1080, alternate: null },
	{ ...getProject('toolmac')!, discipline: 'E-commerce', plate: 'Storefront', width: 1440, height: 980, alternate: { label: 'Catalogue', src: '/work/toolmac/catalogue.webp' } },
	{
		slug: 'ai-training', title: 'Cerebro Creative', discipline: 'AI systems & training', plate: 'Workshop 02', width: 1920, height: 1080, alternate: { label: 'Workshop 01', src: '/work/ai-training/chatbot-to-coworker.webp' },
		summary: 'I taught two sessions on AI agents. For the second, the designers brought back what they’d built and showed us where it broke.',
		preview: '/work/ai-training/show-and-tell.webp'
	},
	{ ...getProject('ascii-image-generator')!, discipline: 'Creative coding', plate: 'Cells', width: 1280, height: 900, alternate: { label: 'Characters', src: '/work/ascii-image-generator/chars-80-columns.webp' } }
];
