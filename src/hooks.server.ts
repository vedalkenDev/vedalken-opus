import type { Handle } from '@sveltejs/kit/hooks';

// Let the first screen's images and fonts load ahead of hydration on the homepage.
export const handle: Handle = ({ event, resolve }) => {
	if (event.url.pathname !== '/') return resolve(event);
	return resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replaceAll('rel="modulepreload"', 'rel="modulepreload" fetchpriority="low"')
	});
};
