import { additionalWork, selectedWork } from '#lib/projects.ts';

const origin = 'https://vedalken.dev';
const homeDescription = 'Luqmaan Sayed is a web designer and developer in Durban, designing and building websites, interfaces and tools.';

export function metadataFor(pathname: string) {
	const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
	const pages: Record<string, { title: string; description: string; image?: string }> = {
		'/': { title: 'Luqmaan Sayed · Web Designer & Developer', description: homeDescription },
		'/work/earlier': { title: 'Earlier websites · Luqmaan Sayed', description: 'A selection of retail, wholesale and industrial websites.' },
		'/work': { title: 'Work · Luqmaan Sayed', description: 'Selected websites, products and tools designed and built by Luqmaan Sayed.' },
		'/studio': { title: 'Studio practice · Luqmaan Sayed', description: 'How I review design work, teach designers and build internal tools.', image: '/share/studio.png' },
		'/404': { title: 'Page missing · Cosmic Archive', description: 'Return to Luqmaan Sayed’s work.' },
		'/about': { title: 'About · Luqmaan Sayed', description: 'Luqmaan Sayed is a web designer and developer in Durban, working across design, development and AI systems.' },
		'/shelf': { title: 'My library · Luqmaan Sayed', description: 'A personal library of books collected by Luqmaan Sayed.' },
		'/work/for-recruiters': { title: 'For recruiters · Luqmaan Sayed', description: 'Figma files, WordPress sites, creative range and CV for UI/UX and brand design roles.', image: '/social-preview-recruiters.png' }
	};
	for (const project of selectedWork) pages[`/work/${project.slug}`] = { title: `${project.title} · Luqmaan Sayed`, description: project.summary, image: `/share/${project.slug}.png` };
	for (const project of additionalWork) if (project.slug) pages[`/work/more/${project.slug}`] = { title: `${project.title} · Luqmaan Sayed`, description: project.summary, image: `/share/${project.slug}.png` };
	const page = pages[path] ?? pages['/'];
	const alt = path === '/work/ai-training'
		? 'AI agents for designers. Two workshop decks, Chatbot to Co-worker and Show & Tell, by Luqmaan Sayed.'
		: page.image?.startsWith('/share/') ? page.title : 'Luqmaan Sayed, web designer and developer, with a pixel-art space helmet.';
	const image = page.image ?? '/social-preview.png';
	const version = image === '/social-preview.png' || image === '/share/ai-training.png' ? '?v=2' : '';
	return { ...page, alt, url: `${origin}${path}`, image: `${origin}${image}${version}` };
}
