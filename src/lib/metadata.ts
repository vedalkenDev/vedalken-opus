import { additionalWork, selectedWork } from '#lib/projects.ts';

const origin = 'https://vedalken.dev';
const homeDescription = 'I’m Luqmaan Sayed, a forward deployed engineer in Durban. At Cerebro Creative, I built AI agents for the design team and led web design.';

export const projectPages = new Map<string, { slug: string; title: string; summary: string }>([
	...selectedWork.map(({ slug, title, summary }) => [`/work/${slug}`, { slug, title, summary }] as const),
	...additionalWork.flatMap(({ slug, title, summary }) => slug ? [[`/work/more/${slug}`, { slug, title, summary }] as const] : [])
]);

const pages: Record<string, { title: string; description: string; image?: string }> = {
	'/': { title: 'Luqmaan Sayed · Forward Deployed Engineer', description: homeDescription },
	'/work/earlier': { title: 'Earlier websites · Luqmaan Sayed', description: 'Earlier retail, wholesale and industrial sites I worked on, with screenshots and credits.', image: '/share/earlier.png' },
	'/work': { title: 'Work · Luqmaan Sayed', description: 'See how I built Toolmac’s store, what I’m testing with architects and how I turn photos into ASCII prints.', image: '/share/work.png' },
	'/work/ai': { title: 'AI work · Luqmaan Sayed', description: 'I set up AI agents that update product packshots and turn grocery leaflets into social posts. See how fast they work.', image: '/share/work-ai.png' },
	'/studio': { title: 'Studio practice · Luqmaan Sayed', description: 'See why I changed the MIP Brands homepage, then try reviewing a draft in the studio workbench.', image: '/share/studio.png' },
	'/ai': { title: 'Applied AI · Luqmaan Sayed', description: 'I used Claude Code to build a 32-product WooCommerce catalogue. Here’s what I asked it to change and what I took out.', image: '/share/ai.png' },
	'/cv/web': { title: 'Web Designer & Developer CV · Luqmaan Sayed', description: 'Read my web design CV and see the work behind it, including Toolmac and PlanCheck.', image: '/share/cv-web.png' },
	'/cv/fde': { title: 'Forward Deployed Engineer CV · Luqmaan Sayed', description: 'Read my engineering CV and see how I taught designers to use the AI tools I built.', image: '/share/cv-fde.png' },
	'/design': { title: 'Design system · Luqmaan Sayed', description: 'The colours, type, motion and parts this site is built from.' },
	'/404': { title: 'Page missing · Vedalken.Dev', description: 'Return to Luqmaan Sayed’s work.' },
	'/about': { title: 'About · Luqmaan Sayed', description: 'I’m Luqmaan. I led web design and development at Cerebro Creative in Durban. Here’s how I work and what I’d do differently next time.', image: '/share/about.png' },
	'/shelf': { title: 'My library · Luqmaan Sayed', description: 'Browse my books by author, series or category. Open a cover to see it in ASCII.', image: '/share/shelf.png' },
	'/work/for-recruiters': { title: 'For recruiters · Luqmaan Sayed', description: 'Hiring for forward deployed engineering or web design? Pick a CV, open the Figma files or see what went live.', image: '/social-preview-recruiters.png' }
};
for (const [path, project] of projectPages) pages[path] = { title: `${project.title} · Luqmaan Sayed`, description: project.summary, image: `/share/${project.slug}.png` };

export const indexableUrls = Object.keys(pages).filter((path) => !['/404', '/design'].includes(path)).map((path) => `${origin}${path}`);

export function metadataFor(pathname: string) {
	const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
	const page = pages[path] ?? pages['/404'];
	const descriptions: Record<string, string> = {
		'/about': 'About Luqmaan, a web designer and developer in Durban. A star reflects in a space helmet.',
		'/shelf': 'Bookshelf with the covers of Dune, Dune Messiah and Children of Dune.',
		'/work': 'Selected work by Luqmaan Sayed, featuring PlanCheck, Toolmac and Cosmic Archive ASCII.',
		'/work/ai': 'AI work by Luqmaan Sayed. Three grocery social posts above a row of product packshots.',
		'/work/earlier': 'A gallery of earlier retail, wholesale and industrial websites by Luqmaan Sayed.',
		'/studio': 'Studio practice. The design concept and finished homepage for MIP Brands.',
		'/ai': 'Applied AI by Luqmaan Sayed. A microchip carries the Vedalken.Dev pixel helmet.',
		'/cv/web': 'Luqmaan Sayed’s Web Designer & Developer CV with desktop and mobile views of the Toolmac store.',
		'/cv/fde': 'Luqmaan Sayed’s Forward Deployed Engineer CV with a terminal prompt on a stack of servers.',
		'/work/for-recruiters': 'Two floppy disks labelled Web CV and FDE CV for recruiters viewing Luqmaan Sayed’s work.',
		'/work/ascii-image-generator': 'Cosmic Archive ASCII Image Studio with a gold ringed planet rendered in characters.',
		'/work/ai-training': 'AI agents for designers. Two workshop decks, Chatbot to Co-worker and Show & Tell, by Luqmaan Sayed.',
		'/work/leaflet-to-feed': 'Leaflet to feed by Luqmaan Sayed. Jeyes, Yum Yum and lotion offers redesigned as social posts.'
	};
	const image = page.image ?? '/social-preview.png';
	const alt = descriptions[path] ?? (page.image ? page.title : 'Luqmaan Sayed, forward deployed engineer, with a pixel-art space helmet.');
	// Raise this when the cards are redrawn, so link previews fetch the new image.
	const version = image === '/share/ascii-image-generator.png' ? '?v=2' : image === '/social-preview.png' ? '?v=5' : '?v=4';
	return { ...page, alt, url: `${origin}${path}`, image: `${origin}${image}${version}` };
}
