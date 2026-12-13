import { projectPages } from '#lib/metadata.ts';

type AnalyticsEvent =
	| { name: 'cv_download'; data: { role: 'web' | 'fde' } }
	| { name: 'project_open'; data: { project: string } }
	| { name: 'contact_intent'; data: { method: 'email' | 'linkedin' | 'contact_section' } };

declare global {
	interface Window {
		va?: (type: 'event', event: AnalyticsEvent) => void;
	}
}

function eventFor(link: HTMLAnchorElement): AnalyticsEvent | undefined {
	if (link.href === 'mailto:hello@vedalken.dev') return { name: 'contact_intent', data: { method: 'email' } };
	if (link.href === 'https://www.linkedin.com/in/ml-sayed') return { name: 'contact_intent', data: { method: 'linkedin' } };
	if (link.origin !== location.origin) return;
	if (link.pathname === '/' && link.hash === '#contact') return { name: 'contact_intent', data: { method: 'contact_section' } };
	if (link.pathname === '/luqmaan-sayed-cv.pdf') return { name: 'cv_download', data: { role: 'web' } };
	if (link.pathname === '/luqmaan-sayed-cv-fde.pdf') return { name: 'cv_download', data: { role: 'fde' } };
	const project = projectPages.get(link.pathname);
	if (project && link.pathname !== location.pathname) return { name: 'project_open', data: { project: project.slug } };
}

export function trackLink({ target }: MouseEvent) {
	const link = target instanceof Element && target.closest('a');
	const event = link instanceof HTMLAnchorElement && eventFor(link);
	if (event) window.va?.('event', event);
}
