/** What already exists. Look here before building anything. `npm run design` checks that every file is real.
 * Props are typed in each file, so they aren’t repeated here. */
export const components = [
	{ name: 'Button', file: 'src/lib/components/Button.svelte', use: 'Any button, or a link that should look like one. Primary once per view.' },
	{ name: 'Swap', file: 'src/lib/components/Swap.svelte', use: 'One short text replacing another, such as Copy to Copied.' },
	{ name: 'Cover', file: 'src/lib/edition/Cover.svelte', use: 'A project’s poster, with its colour and 3D object.' },
	{ name: 'ProjectMotion', file: 'src/lib/edition/ProjectMotion.svelte', use: 'Just the 3D object, moving when it’s in view or hovered.' },
	{ name: 'Gallery', file: 'src/lib/components/Gallery.svelte', use: 'Groups of project cards. Content comes from projects.ts.' },
	{ name: 'Frontispiece', file: 'src/lib/edition/Frontispiece.svelte', use: 'The opening of every case study.' },
	{ name: 'Inspector', file: 'src/lib/inspection/Inspector.svelte', use: 'A screenshot with numbered design notes.' },
	{ name: 'Compare', file: 'src/lib/edition/Compare.svelte', use: 'Drag between a photo and its ASCII version.' },
	{ name: 'CaseMetric', file: 'src/lib/components/CaseMetric.svelte', use: 'A before and after number. Say where it came from.' },
	{ name: 'PackshotMotion', file: 'src/lib/components/PackshotMotion.svelte', use: 'One agent batch, step by step.' },
	{ name: 'LabelMatch', file: 'src/lib/components/LabelMatch.svelte', use: 'The Neomedic label rule, working. Its logic is in label-match.ts.' },
	{ name: 'WorkshopQuote', file: 'src/lib/components/WorkshopQuote.svelte', use: 'Zakes’s testimonial. His words stay as he wrote them.' },
	{ name: 'CvPage', file: 'src/lib/components/CvPage.svelte', use: 'An online CV.' },
	{ name: 'Contact', file: 'src/lib/components/Contact.svelte', use: 'The fill-in-the-blanks letter.' },
	{ name: 'GameMenu', file: 'src/lib/components/GameMenu.svelte', use: 'The site index on Ctrl/⌘K. New pages need a row here.' },
	{ name: 'Missing', file: 'src/lib/components/Missing.svelte', use: 'The 404 and error page.' }
];
