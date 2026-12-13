import { additionalWork, selectedWork } from '#lib/projects.ts';

const origin = 'https://vedalken.dev';
const homeDescription = 'Luqmaan Sayed is a web designer and developer in Durban, designing and building websites, interfaces and tools.';

export const projectPages = new Map<string, { slug: string; title: string; summary: string }>([
	...selectedWork.map(({ slug, title, summary }) => [`/work/${slug}`, { slug, title, summary }] as const),
	...additionalWork.flatMap(({ slug, title, summary }) => slug ? [[`/work/more/${slug}`, { slug, title, summary }] as const] : [])
]);

const pages: Record<string, { title: string; description: string; image?: string }> = {
	'/': { title: 'Luqmaan Sayed · Web Designer & Developer', description: homeDescription },
	'/work/earlier': { title: 'Earlier websites · Luqmaan Sayed', description: 'A selection of retail, wholesale and industrial websites.', image: '/share/earlier.png' },
	'/work': { title: 'Work · Luqmaan Sayed', description: 'Selected websites, products and tools designed and built by Luqmaan Sayed.', image: '/share/work.png' },
	'/studio': { title: 'Studio practice · Luqmaan Sayed', description: 'How I review design work, teach designers and build internal tools.', image: '/share/studio.png' },
	'/ai': { title: 'Applied AI · Luqmaan Sayed', description: 'How Luqmaan Sayed used Claude Code to build a 32-product WooCommerce catalogue for MIP Brands, reviewed the layouts and removed an unnecessary plugin.', image: '/share/ai.png' },
	'/cv/web': { title: 'Web Designer & Developer CV · Luqmaan Sayed', description: 'Websites and products Luqmaan Sayed designed and built, with a CV to download.', image: '/share/cv-web.png' },
	'/cv/fde': { title: 'Forward Deployed Engineer CV · Luqmaan Sayed', description: 'AI agents, design automation and training by Luqmaan Sayed, with a CV to download.', image: '/share/cv-fde.png' },
	'/404': { title: 'Page missing · Cosmic Archive', description: 'Return to Luqmaan Sayed’s work.' },
	'/about': { title: 'About · Luqmaan Sayed', description: 'Luqmaan Sayed is a web designer and developer in Durban, working across design, development and AI systems.', image: '/share/about.png' },
	'/shelf': { title: 'My library · Luqmaan Sayed', description: 'A personal library of books collected by Luqmaan Sayed.', image: '/share/shelf.png' },
	'/work/for-recruiters': { title: 'For recruiters · Luqmaan Sayed', description: 'Web design, applied AI and product engineering projects, with CVs for web development and forward deployed engineering roles.', image: '/social-preview-recruiters.png?v=3' }
};
for (const [path, project] of projectPages) pages[path] = { title: `${project.title} · Luqmaan Sayed`, description: project.summary, image: `/share/${project.slug}.png` };

export const indexableUrls = Object.keys(pages).filter((path) => path !== '/404').map((path) => `${origin}${path}`);

export function metadataFor(pathname: string) {
	const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
	const page = pages[path] ?? pages['/'];
	const descriptions: Record<string, string> = {
		'/about': 'About Luqmaan, a web designer and developer in Durban. A star reflects in a space helmet.',
		'/shelf': 'Bookshelf with the covers of Dune, Dune Messiah and Children of Dune.',
		'/work': 'Selected work by Luqmaan Sayed, featuring PlanCheck, Toolmac and Cosmic Archive ASCII.',
		'/work/earlier': 'A gallery of earlier retail, wholesale and industrial websites by Luqmaan Sayed.',
		'/studio': 'Studio practice. The design concept and finished homepage for MIP Brands.',
		'/ai': 'Applied AI by Luqmaan Sayed. A microchip carries the Cosmic Archive pixel helmet.',
		'/cv/web': 'Luqmaan Sayed’s Web Designer & Developer CV with desktop and mobile views of the Toolmac store.',
		'/cv/fde': 'Luqmaan Sayed’s Forward Deployed Engineer CV with a terminal prompt on a stack of servers.',
		'/work/for-recruiters': 'Two floppy disks labelled Web CV and FDE CV for recruiters viewing Luqmaan Sayed’s work.',
		'/work/ascii-image-generator': 'Cosmic Archive ASCII Image Studio with a gold ringed planet rendered in characters.',
		'/work/ai-training': 'AI agents for designers. Two workshop decks, Chatbot to Co-worker and Show & Tell, by Luqmaan Sayed.'
	};
	const image = page.image ?? '/social-preview.png';
	const alt = descriptions[path] ?? (page.image ? page.title : 'Luqmaan Sayed, web designer and developer, with a pixel-art space helmet.');
	const version = ['/social-preview.png', '/share/ascii-image-generator.png', '/share/ai-training.png', '/share/studio.png'].includes(image) ? '?v=2' : '';
	return { ...page, alt, url: `${origin}${path}`, image: `${origin}${image}${version}` };
}
