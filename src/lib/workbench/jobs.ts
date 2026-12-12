export const stages = ['Brief', 'Context', 'Run', 'Review', 'Direct', 'Delivery'] as const;

type Job = {
	id: 'market' | 'radio' | 'trail';
	label: string;
	client: string;
	title: string;
	brief: string;
	spec: string;
	sources: [Source, Source];
	operations: [string, string, string];
	checks: [Check, Check];
	handoff: string;
};

type Source = { name: string; value: string; note: string };
type Check = { issue: string; reason: string; action: string };

export const jobs: Job[] = [
	{
		id: 'market', label: 'Catalogue', client: 'Orchard Grocer',
		title: 'A weekend offer',
		brief: 'Update the citrus special for the North Beach store. The buyer has changed the pack size. Shoppers need to know exactly what the price covers.',
		spec: 'Use the signed price sheet. Sell one 2 kg bag per offer. North Beach only.',
		sources: [
			{ name: 'buyer-signed.csv', value: '34.99', note: '12 June · North Beach · Navel oranges · 2 kg bag · R34.99' },
			{ name: 'last-week.csv', value: '22.99', note: '5 June · All stores · Navel oranges · 1 kg bag · R22.99' }
		],
		operations: ['Read the navel orange row', 'Place fruit in the weekly template', 'Set the price and carry over the footer'],
		checks: [
			{ issue: 'Rands per kilo?', reason: 'The template prices loose fruit. A shopper could read this as twice the advertised cost for a bag.', action: 'Price the 2 kg bag' },
			{ issue: 'The footer promises every store.', reason: 'Only North Beach has agreed to this offer. A previous campaign left its store list behind.', action: 'Limit to North Beach' }
		],
		handoff: 'The unit sits beside the price. The branch restriction stays on the artwork when someone shares it outside the catalogue.'
	},
	{
		id: 'radio', label: 'Social edit', client: 'Pier Radio',
		title: 'From poster to feed',
		brief: 'Turn a night market poster into a square social post. Keep the show name, the new start time and the venue legible on a phone.',
		spec: 'Square artwork · Pier Radio presents Night Swim · Friday at South Pier. Leave space around the lettering. No sponsor line.',
		sources: [
			{ name: 'running-order.txt', value: '19:30', note: 'Confirmed by the venue · Friday · South Pier · Doors at 19:30' },
			{ name: 'poster-copy.txt', value: '18:00', note: 'Original poster · Friday · South Pier · Doors at 18:00. Time pending.' }
		],
		operations: ['Read the event details', 'Crop the portrait print to a square', 'Fit the original lettering and set the doors time'],
		checks: [
			{ issue: 'The title runs off the print.', reason: 'A centre crop keeps the sun in frame but cuts the lettering. Recompose the title for the square.', action: 'Fit the title inside the margins' },
			{ issue: 'The venue is missing.', reason: 'The bottom of the poster fell outside the crop. The post still needs a location when shared without its caption.', action: 'Restore South Pier' }
		],
		handoff: 'The post carries its own venue and doors time. The title has room to breathe at feed size.'
	},
	{
		id: 'trail', label: 'Web direction', client: 'Ridge Walks',
		title: 'The booking banner',
		brief: 'Direct a homepage banner for guided walks in the Drakensberg. The operator wants visitors to check departures before they commit.',
		spec: 'Use the summer trail name. Keep the title clear of the peaks. The link opens a schedule, not checkout.',
		sources: [
			{ name: 'summer-routes.txt', value: 'High Pass', note: 'Current season · High Pass · Guided day walk · Departures vary' },
			{ name: 'winter-routes.txt', value: 'River Path', note: 'Retired winter banner · River Path · Morning departures only' }
		],
		operations: ['Read the route name', 'Place the landscape across the banner', 'Apply the previous headline and booking styles'],
		checks: [
			{ issue: 'The peaks cut through the title.', reason: 'The brightest part of the illustration competes with the words. Give the copy its own dark field.', action: 'Separate type from the landscape' },
			{ issue: 'The link promises a booking.', reason: 'The next page shows dates. A visitor still needs to choose a departure before booking.', action: 'Label the link “View dates”' }
		],
		handoff: 'The landscape keeps its detail, the lettering has a quiet background and the link describes the next page.'
	}
];

export function newRun() {
	return { stage: 0, source: 0, progress: 0, updated: false, layout: false, copy: false };
}
export type Run = ReturnType<typeof newRun>;

export function changesNeeded(run: Run) {
	return Number(run.source !== 0 && !run.updated) + Number(!run.layout) + Number(!run.copy);
}
