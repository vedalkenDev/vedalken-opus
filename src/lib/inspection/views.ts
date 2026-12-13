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
				[16, 6, 'Five left', 'I put the count next to “What to change”. In this example, the architect has ticked off occupancy and has five fixes left.'],
				[18, 34, 'Which address is right?', 'Check the title block, the application and the drawings. The address needs to match on all three.'],
				[17, 68, 'The rule behind the fix', 'Under Stormwater you can see the reference and what to change on the drawing. I wanted both in the same place.']
			]
		},
		{
			label: 'Report',
			file: 'inspection.jpg',
			alt: 'Redacted plan alongside a report with Passed, Not approved and What to change sections.',
			width: 1240, height: 740,
			columns: [32.7, 34.4, 66.4], rows: [27, 84.5],
			notes: [
				[16, 80, 'The drawing stays open', 'You can check the report on the right without closing the plan. I’ve blurred this drawing for privacy.'],
				[68, 36, 'What’s missing?', 'Read across the row for the rule, the check and the missing detail. You can still tell what failed with the colour turned off.'],
				[61, 88, 'What to change', 'I turned the report into a checklist. Tick off a fix and the number beside the heading drops.']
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
				[21, 12, 'Brand or tool?', 'If you know the manufacturer, open Brands. If you just need a drill, Categories is right next door.'],
				[72, 44, 'The odd one out', 'Follow the bottom edge of the banners. I let the Kennedy offer hang lower than its neighbours.'],
				[87, 8, 'Finding search', 'I gave search a long white field against the black header. Look for the orange button at the end.']
			]
		},
		{
			label: 'Mobile',
			file: 'mobile.webp',
			alt: 'Mobile homepage with search below the logo, a bulk enquiry banner, and two columns of best sellers.',
			width: 780, height: 2600,
			columns: [4, 50, 96], rows: [9, 32, 50, 95.5],
			notes: [
				[62, 9, 'Typing on a phone', 'The menu fits in the top corner. Search gets a row to itself so you have room for a long product name.'],
				[78, 35, 'Buying in bulk?', 'I put the sales address between the brand banner and the best sellers. You can ask for a price without going through checkout.'],
				[49, 71, 'Two at a time', 'Compare the prices and discounts across a row. I kept both in orange so you can find them even when a name wraps.']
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
				[25, 42, 'Where the originals go', 'The team already works in folders. I used the label to show where the original files belong.'],
				[64, 50, 'Does the offer match?', 'Compare the winter campaign brief with the worksheet. Check the offer before you start on the artwork.'],
				[87, 30, 'How much are you buying?', 'The pack size sits beside the price. A price on its own doesn’t tell the agent which pack to put in the ad.']
			]
		},
		{
			label: 'Session 1',
			file: 'chatbot-to-coworker.webp',
			alt: 'Chatbot, a right arrow, then Co-worker in orange on the next line. AI agents for creative teams appears beneath.',
			width: 1920, height: 1080,
			columns: [6.3, 54.5], rows: [31, 45, 64, 76],
			notes: [
				[60, 29, 'Follow the arrow', 'I ended the first line with an arrow. It points you to the change I wanted to talk about, from chatbot to co-worker.'],
				[59, 57, 'Why orange?', 'Both lines are just as heavy. I used colour to draw your eye to the second one.'],
				[46, 85, 'Who’s this for?', 'I kept the audience in the small grey line. I could introduce the exercise myself.']
			]
		},
		{
			label: 'Session 2',
			file: 'show-and-tell.webp',
			alt: 'Show and Tell on one line with Tell in orange, followed by Your agents, live.',
			width: 1920, height: 1080,
			columns: [6.3, 42.5, 59], rows: [40, 54, 66.5],
			notes: [
				[64, 47, 'The same orange', 'Look back at “Co-worker” on the first slide. I used the same orange for “Tell” here.'],
				[32, 65, 'Time to show the work', '“Your agents, live” is the cue for the designers to show us what they built.'],
				[11, 29, 'The two covers', 'Switch between the workshops. The shorter title starts lower, but both titles and subtitles line up on the left.']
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
				[83, 51, 'Watch the rings', 'Compare Terminal and Amber CRT. Both use the same picture, so you can see exactly where the rings break up.'],
				[83, 22, 'Keep the colours', 'I liked the palette and wanted to try a different texture. Lock the palette and all six versions keep those colours.'],
				[41, 44, 'A closer look', 'Pick a thumbnail to see the print at a larger size. It opens in the editor too, so you can adjust it there.']
			]
		},
		{
			label: 'Press',
			file: 'riso.webp',
			alt: 'Riso turns the planet and rings into a coral and violet print with a visible dot pattern.',
			width: 1440, height: 960,
			columns: [1.7, 74, 75.5, 99], rows: [6.5, 17.5, 44, 54, 94],
			notes: [
				[36, 48, 'Back to the photo', 'Riso uses the original image. Switch back to Editor and your ASCII version is still there.'],
				[86, 29, 'Same crop, five presses', 'I kept the crop fixed across Photocopy, Riso, Dot matrix, Thermal and Teletext. Watch the shadow on the right of the planet.'],
				[86, 51, 'A little of the original', 'Use Keep original to bring back the centre or the edges of the photo. The soft mask blends the two versions.']
			]
		},
		{
			label: 'Motion',
			file: 'motion.webp',
			alt: 'The phone layout gives the Riso preview most of the screen, with playback and two collapsed menus beneath it.',
			width: 390, height: 844,
			columns: [3, 68, 97], rows: [12, 75, 84, 90, 95],
			notes: [
				[39, 45, 'More room on a phone', 'I tucked the source and export settings away so you can see the picture while you adjust the motion.'],
				[31, 80, 'Try Exposure wave', 'Press Play next to the effect and watch the light move across the picture.'],
				[77, 92, 'Before you export', 'You can check the clip length and see that it’s silent before you open the export settings.']
			]
		}
	]
};
