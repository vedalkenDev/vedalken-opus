export type View = {
	label: string;
	file: string;
	alt: string;
	width: number;
	height: number;
	// Percentage positions measured on the published image, independent of the product CSS.
	columns: number[];
	rows: number[];
	notes: [x: number, y: number, title: string, text: string][];
};

export const views: Record<string, View[]> = {
	plancheck: [
		{
			label: 'Checklist',
			file: 'checklist.jpg',
			alt: 'What to change, with occupancy checked and five corrections left. A still from the PlanCheck demo.',
			width: 1220, height: 700,
			columns: [1.8, 3.8], rows: [10, 28, 44, 59, 74, 90],
			notes: [
				[16, 6, 'Show the remaining work', 'The count sits beside “What to change”. In this demo frame, occupancy is ticked off and five items remain.'],
				[18, 34, 'Give a specific edit', 'The address entry asks for one consistent address on the title block, application and drawings. The architect knows which documents to revisit.'],
				[17, 68, 'Keep the reference with the task', 'The stormwater line puts the reference under the heading. The instruction below it gives the architect a change to make on the drawing.']
			]
		},
		{
			label: 'Report',
			file: 'inspection.jpg',
			alt: 'Redacted plan alongside a report with Passed, Not approved and What to change sections.',
			width: 1240, height: 740,
			columns: [32.7, 34.4, 66.4], rows: [27, 84.5],
			notes: [
				[16, 80, 'Review the drawing alongside the report', 'The left third holds the drawing while the report stays on the right. The drawing is blurred in this demo for privacy.'],
				[68, 36, 'Read across a finding', 'Each row starts with a rule reference, then names the check and the missing detail. The column headings and status labels still make sense without colour.'],
				[61, 88, 'Work through the fixes', '“What to change” turns the findings into a checklist. The count beside the heading shows how many fixes remain as the architect works down the list.']
			]
		}
	],
	toolmac: [
		{
			label: 'Desktop',
			file: 'storefront.webp',
			alt: 'Toolmac storefront with search, Categories and Brands menus, and six promotional panels.',
			width: 1440, height: 980,
			columns: [25, 74.5], rows: [14.4, 53.5, 61, 89],
			notes: [
				[21, 12, 'Two ways into the catalogue', 'Categories and Brands sit side by side. A shopper can start with “drill” or with the manufacturer printed on a tool they already own.'],
				[72, 44, 'Break the horizontal line', 'The Kennedy offer spans roughly half the page. Its lower edge falls below both neighbouring banners, giving the central offer more room without pushing other brands off the row.'],
				[87, 8, 'Give search the brightest strip', 'The long white field cuts across the black masthead. The orange search button and basket count pick out two small actions above the busy promotions.']
			]
		},
		{
			label: 'Mobile',
			file: 'mobile.webp',
			alt: 'Mobile homepage with search below the logo, a bulk enquiry banner, and two columns of best sellers.',
			width: 780, height: 2600,
			columns: [4, 50, 96], rows: [9, 32, 50, 95.5],
			notes: [
				[62, 9, 'Move search to its own row', 'The menu folds into the top left. Search keeps the full width underneath the logo, leaving room to enter a long product name.'],
				[78, 35, 'Make room for trade buyers', 'A bulk pricing enquiry appears between the brand banner and best sellers. The sales address sits directly in the offer.'],
				[49, 71, 'Compare products in pairs', 'Short product names wrap below the images. Orange prices and discount badges repeat across both columns, while Cart and Shop share the bottom bar.']
			]
		}
	],
	'ai-training': [
		{
			label: 'Job kit',
			file: 'intake.png',
			alt: 'An open Intake folder, a winter campaign brief and its offer worksheet in the interactive starter kit.',
			width: 1440, height: 900,
			columns: [52, 54, 76.5, 78, 97.5], rows: [6, 12.5, 22, 69, 93],
			notes: [
				[25, 42, 'Keep the originals intact', 'A folder gives the designers a familiar starting point. Its label tells them where to leave the original brief and attachments.'],
				[64, 50, 'Check the brief against the offer', 'The fictional winter campaign puts the audience, offer and required formats beside the source worksheet. The team can check a price before writing the copy.'],
				[87, 30, 'Keep quantities with prices', 'The worksheet groups each ingredient with its pack size and shelf price. An agent needs all three to describe the offer accurately.']
			]
		},
		{
			label: 'Session 1',
			file: 'chatbot-to-coworker.webp',
			alt: 'Chatbot, a right arrow, then Co-worker in orange on the next line. AI agents for creative teams appears beneath.',
			width: 1920, height: 1080,
			columns: [6.3, 54.5], rows: [31, 45, 64, 76],
			notes: [
				[60, 29, 'Let the arrow carry the verb', 'The first line ends in an arrow. The eye drops to the orange “Co-worker” for the destination, setting up the change in how the team briefs an agent.'],
				[59, 57, 'Emphasise one word', 'Both lines share the same heavy weight. Orange gives the second term emphasis without making it larger or breaking the common left edge.'],
				[46, 85, 'Keep the audience in the subtitle', 'The smaller grey line tells the room who the session is for. The speaker can introduce the exercise without competing with a paragraph on screen.']
			]
		},
		{
			label: 'Session 2',
			file: 'show-and-tell.webp',
			alt: 'Show and Tell on one line with Tell in orange, followed by Your agents, live.',
			width: 1920, height: 1080,
			columns: [6.3, 42.5, 59], rows: [40, 54, 66.5],
			notes: [
				[64, 47, 'Keep the orange ending', '“Tell” takes the same orange as “Co-worker” in the opening session. This shorter title fits on one line and keeps the emphasis at the end.'],
				[32, 65, 'Signal a live demo', '“Your agents, live” gives the team a cue to show their own work. The heading still carries the larger share of the visual weight.'],
				[11, 29, 'Keep the left edge fixed', 'Compare the two covers. The shorter title block starts lower on the slide, but the title and subtitle still line up with the first session’s left margin.']
			]
		}
	],
	'ascii-image-generator': [
		{
			label: 'Proofs',
			file: 'proofs.webp',
			alt: 'A ringed planet beside eight proofs of the same image, from full colour to stippled dots.',
			width: 1440, height: 960,
			columns: [1.7, 74, 75.5, 87.5], rows: [6.5, 29.5, 83.5, 94],
			notes: [
				[83, 51, 'Compare the same detail', 'Look at the rings in Terminal and Amber CRT. Each proof uses the open image, so you can judge how much of that fine line survives.'],
				[83, 22, 'Hold one choice steady', 'Lock the palette before generating variations and all six studies keep your colours. I wanted to change the texture without losing a colour combination I liked.'],
				[41, 44, 'Keep one proof large', 'Choosing a thumbnail updates this print and the editor. You can go back to adjust a single value without rebuilding the effect.']
			]
		},
		{
			label: 'Press',
			file: 'riso.webp',
			alt: 'Riso turns the planet and rings into a coral and violet print with a visible dot pattern.',
			width: 1440, height: 960,
			columns: [1.7, 74, 75.5, 99], rows: [6.5, 17.5, 44, 54, 94],
			notes: [
				[36, 48, 'Start with the source', 'Riso works from the original image. Switching back to Editor brings back the ASCII treatment you were working on.'],
				[86, 29, 'Compare five presses', 'I kept the same crop when switching between Photocopy, Riso, Dot matrix, Thermal and Teletext. Watch what happens to the shadow on the right of the planet.'],
				[86, 51, 'Let the photograph through', 'Keep original lets you preserve the centre or edges of the photo. The soft mask can move with the subject off centre.']
			]
		},
		{
			label: 'Motion',
			file: 'motion.webp',
			alt: 'The phone layout gives the Riso preview most of the screen, with playback and two collapsed menus beneath it.',
			width: 390, height: 844,
			columns: [3, 68, 97], rows: [12, 75, 84, 90, 95],
			notes: [
				[39, 45, 'Leave room for the picture', 'On a phone I collapsed the source and export settings so the preview stays in view while you try a movement.'],
				[31, 80, 'Pair movement with playback', 'Choose Exposure wave and press Play beside it. You can see the light change across a single still before exporting anything.'],
				[77, 92, 'Set expectations before export', 'The closed export row shows the duration and tells you the clip is silent. Open it to choose a format.']
			]
		}
	]
};
