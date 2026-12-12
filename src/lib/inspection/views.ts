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
			label: 'Chars',
			file: 'chars-80-columns.webp',
			alt: 'Visor rendered in rows of text glyphs, with a pattern picker and tuning controls on the right.',
			width: 1280, height: 900,
			columns: [1.2, 74, 76, 99], rows: [18, 43, 64, 82],
			notes: [
				[48, 49, 'Fit the glyph to the cell', 'At 80 columns the character grid uses 25 rows. Each mark stretches to its cell, so the image reaches the same right edge as the square version in Cells.'],
				[78, 35, 'Preview the actual marks', 'The pattern picker renders the same characters as the canvas. Look at the wide Scan strip to see the glyphs fill the entire row.'],
				[79, 70, 'Keep tuning optional', 'The column slider stays visible. Less common adjustments collapse into “Show tuning”, leaving the export formats within reach below.']
			]
		},
		{
			label: 'Cells',
			file: 'cells-80-columns.webp',
			alt: 'Visor rendered in square cells at 80 columns, with seven matching pattern previews.',
			width: 1280, height: 900,
			columns: [1.2, 74, 76, 99], rows: [18, 43, 64, 82],
			notes: [
				[48, 49, 'Double the row count', 'The square version fits 50 rows into the same height as 25 rows of characters. Switch between the two views to compare the edges of the preview.'],
				[78, 35, 'Compare patterns on the same image', 'Each thumbnail uses the loaded gradient. Visor breaks it into squares at the top, while Hatch cuts diagonal lines through the same colours.'],
				[78, 56, 'Separate mark from colour', 'The outlined Cells button sits above a separate row of palette swatches. Spectrum stays selected as the mark changes.']
			]
		}
	]
};
