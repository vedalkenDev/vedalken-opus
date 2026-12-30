import { cartCovers, type CartCover } from '#lib/cart-covers.ts';

export type ProjectStill = {
	subject: string;
	before: string;
	after: string;
	caption: string;
};

export type PackshotBatch = {
	date: string;
	minutes: number;
	packs: string[];
	cutout: boolean;
	held: number;
	steps: { label: string; tool: string; count: number; noun: string }[];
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
		summary: 'Miss a detail on a building plan and council can send it back. I built PlanCheck so architects can check the PDF before they submit it.',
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
		summary: 'I designed and built Toolmac’s WooCommerce store from the ground up. Customers could browse 500+ products by brand or tool.',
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
		summary: 'I built a browser editor that draws your photo in characters. Try eight styles, save a print or make a short loop.',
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

export const additionalWork = [
	{
		slug: 'neomedic',
		title: 'Neomedic',
		url: 'https://neomedic.net/',
		image: '/work/additional/neomedic.webp',
		summary: 'I designed the look and feel of the entire Neomedic site. I also set up AI agents to automate product packshot updates, saving me an estimated 12 hours a week.',
		contribution: 'Website design and packshot automation',
		caption: 'Neomedic’s homepage and medical product categories.',
		agent: {
			summary: 'Updating Neomedic’s product photos by hand took me hours every week. I set up AI agents that matched them, cut them out, uploaded them and checked the live pages.',
			discipline: 'Packshot agents',
			result: 'They saved me an estimated 12 hours a week on photo prep, uploads and live checks. At their fastest they uploaded 28 packshots in about eight minutes.',
			batch: {
				date: '10 November',
				minutes: 49,
				packs: ['box', 'roll', 'tape', 'tall'],
				cutout: true,
				held: 1,
				steps: [
					{ label: 'Sort', tool: 'Photo folders', count: 133, noun: 'photos' },
					{ label: 'Match', tool: 'WooCommerce', count: 38, noun: 'matched' },
					{ label: 'Prep', tool: 'PhotoCraft', count: 38, noun: 'cut out' },
					{ label: 'Upload', tool: 'WordPress', count: 38, noun: 'uploaded' },
					{ label: 'Check', tool: 'Live site', count: 38, noun: 'live' }
				]
			},
			figures: [
				{ value: '27 packshots', detail: 'prepared in under 15 minutes' },
				{ value: '28 packshots', detail: 'uploaded in about 8 minutes' },
				{ value: '38 live pages', detail: 'checked in about 7 minutes' },
				{ value: '422 images', detail: 'replaced in the first rollout' }
			]
		}
	},
	{
		slug: 'ah-grocers',
		title: 'AH Grocers',
		url: 'https://ahgrocers.co.za/',
		image: '/work/additional/ah-grocers.webp',
		summary: 'I used to update product photos by hand for AH Grocers. I set up an agent to automate those packshot updates, saving me an estimated 20 hours a week.',
		contribution: 'Packshot automation',
		caption: 'The AH Grocers homepage with a featured rice packshot.',
		agent: {
			summary: 'The agent matched product photos to product codes, converted them, uploaded them and checked them in the shop.',
			discipline: 'Packshot agent',
			result: 'It saved me an estimated 20 hours a week on matching, converting and uploading. At its fastest it worked through 16 photos in 12 minutes.',
			batch: {
				date: '11 November',
				minutes: 12,
				packs: ['bottle', 'can', 'bag'],
				cutout: false,
				held: 3,
				steps: [
					{ label: 'Collect', tool: 'Photo folder', count: 16, noun: 'photos' },
					{ label: 'Match', tool: 'WooCommerce', count: 13, noun: 'matched' },
					{ label: 'Convert', tool: 'Python script', count: 13, noun: 'converted' },
					{ label: 'Upload', tool: 'WordPress', count: 13, noun: 'uploaded' },
					{ label: 'Check', tool: 'WooCommerce', count: 13, noun: 'checked' }
				]
			},
			figures: [
				{ value: '13 photos', detail: 'matched and converted in about 5 minutes' },
				{ value: '12 photos', detail: 'uploaded and checked in about 2 minutes' },
				{ value: '16 photos', detail: 'from first match to review list in 12 minutes' }
			]
		}
	},
	{
		slug: 'bargain-xpress',
		title: 'Bargain Xpress',
		url: 'https://bargainxpress.co.za/',
		image: '/work/additional/bargain-xpress.webp',
		summary: 'I worked with our senior director to design and build this retail site in WordPress and Divi.'
	},
	{
		slug: 'bargain-wholesalers',
		title: 'Bargain Wholesalers',
		url: 'https://bargainwholesalers.co.za/',
		image: '/work/additional/bargain-wholesalers.webp',
		summary: 'Our senior director and I designed and built the wholesale site in WordPress with Divi.'
	},

	{
		slug: 'mip-brands',
		title: 'MIP Brands',
		image: '/work/additional/mip-brands.webp',
		summary: 'MIP supplied the Figma design. I led the WordPress build and checked the catalogue against their file before launch.',
		url: 'https://mipbrands.co.za/'
	},
	{
		title: 'AI agents and studio tools',
		graphic: 'agents',
		summary: 'I built tools that helped designers update supermarket catalogues and adapt the same content for different formats.'
	},
	{
		slug: 'mrbuild-landing',
		title: 'Mr Build Landing',
		url: 'https://vedalkendev.github.io/mrbuild-landing/index.html',
		image: '/work/additional/mrbuild-landing.webp',
		summary: 'I designed this landing page as a concept for a construction and hardware supplier.'
	},
	{
		slug: 'ffs-refiners',
		title: 'FFS Refiners',
		url: 'https://ffs-refiners.com/',
		image: '/work/additional/ffs-refiners.webp',
		summary: 'The WordPress site for FFS Refiners covers their refining and precious metals business.'
	},
	{
		slug: 'bargain-group',
		title: 'Bargain Group',
		url: 'https://bargaingroup.co.za/',
		image: '/work/additional/bargain-group.webp',
		summary: 'I shared the design and build of Bargain Group’s retail site with our senior director. We used WordPress and Divi.'
	}
];

// Toolmac's card spans the full row, so it closes this group.
const webWork = [
	{ ...getProject('plancheck')!, discipline: 'Product design', plate: 'Plan review · Beta', width: 1920, height: 1080, alternate: null },
	{ ...getProject('ascii-image-generator')!, result: 'In the original editor, caching cut render time on hover from 19.4 ms to 2 ms per frame.', discipline: 'Creative coding', plate: 'Riso', width: 1440, height: 960, alternate: { label: 'Proofs', src: '/work/ascii-image-generator/proofs.webp' } },
	{ ...getProject('toolmac')!, discipline: 'E-commerce', plate: 'Storefront', width: 1440, height: 980, alternate: { label: 'Catalogue', src: '/work/toolmac/catalogue.webp' } }
];

const aiWork = [
	{
		slug: 'ai-training', title: 'AI agents for designers', discipline: 'AI systems & training', plate: 'Workshop 02', width: 1920, height: 1080, alternate: { label: 'Workshop 01', src: '/work/ai-training/chatbot-to-coworker.webp' },
		summary: 'I built three AI agents for our design team and ran two workshops so designers could brief an agent on their own work and check what came back.',
		quote: { text: 'It gave us a whole new perspective on how we can leverage AI agents…', name: 'Zakes Zama, designer' },
		result: 'One designer made a video in 10 minutes. The manual estimate was three working days.',
		preview: '/work/ai-training/show-and-tell.webp'
	},
	{
		slug: 'leaflet-to-feed', title: 'Leaflet to feed', discipline: 'AI design workflow', plate: 'Posts', width: 1920, height: 1080, alternate: { label: 'Sizes', src: '/work/leaflet-to-feed/sizes.webp' },
		summary: 'I set up an AI agent to turn grocery leaflet offers into social posts. Designers get an editable draft with the photo, price and pack size already in place.',
		result: 'The last five rounds took the agent about 10 minutes each and left four to seven editable layouts.',
		preview: '/work/leaflet-to-feed/posts.webp'
	}
];

const agentWork = additionalWork.flatMap(({ slug, title, agent }) => slug && agent
	? [{ slug, title, summary: agent.summary, result: agent.result, batch: agent.batch, discipline: agent.discipline, href: `/work/more/${slug}`, preview: undefined, plate: '', alternate: null }]
	: []);

export const selectedWork = [...aiWork, ...webWork];

const [training, leaflet] = aiWork.map((item) => ({ ...item, href: `/work/${item.slug}` }));
const [neomedic, ahGrocers] = agentWork;

const caseStudy = <T extends { slug: string }>(item: T) => ({ ...item, href: `/work/${item.slug}` });

// Shipped AI work leads. The first and last AI cards span the full row.
/** The ids are public anchors: /#ai and /work#ai. The AI group also has its own page at /work/ai. */
export const workGroups = [
	{ id: 'ai', title: 'AI', items: [neomedic, training, ahGrocers, leaflet] },
	{ id: 'web', title: 'Web', items: webWork.map(caseStudy) }
];

/** The short list beside the homepage helmet. */
export const introWork = [neomedic, training, leaflet, ...webWork.map(caseStudy)];
