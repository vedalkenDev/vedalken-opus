// What a visitor does, step by step. Each journey starts at home on a new visit.
// `needs` lists the files a journey is really about: a change to one, or to anything it imports, runs it.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const primary = (p, name) => p.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name });
const button = (p, name) => p.getByRole('button', { name, exact: true });
const dialog = p => p.getByRole('dialog');

export const journeys = {
	navigation: { run: navigation, needs: ['src/lib/components/GameMenu.svelte', 'src/routes/about', 'src/routes/work/for-recruiters'] },
	studio: { run: studio, needs: ['src/routes/studio', 'src/routes/work/more', 'src/routes/work/ai-training'] },
	workbench: { run: workbench, needs: ['src/lib/workbench'] },
	work: { run: work, needs: ['src/lib/components/Gallery.svelte', 'src/routes/work', 'src/lib/case-studies'] },
	inspection: { run: inspection, needs: ['src/lib/components/Gallery.svelte', 'src/lib/inspection', 'src/lib/components/ClosingHelmet.svelte'] },
	shelf: { run: shelf, needs: ['src/routes/shelf'] },
	contact: { run: contact, needs: ['src/lib/components/Contact.svelte', 'api'] },
	arcade: { run: arcade, needs: ['src/lib/components/Arcade.svelte', 'src/lib/components/Helmet.svelte'] },
	lost: { run: lost, needs: ['src/lib/components/Missing.svelte', 'src/routes/+error.svelte'] }
};

async function navigation({ p, shot, touch, still, save }) {
	const sound = p.getByRole('button', { name: /^Interface sounds (on|off)$/i });
	assert.equal(await sound.getAttribute('aria-pressed'), 'false');
	await sound.click();
	assert.equal(await sound.getAttribute('aria-pressed'), 'true');
	await shot('sound-on');
	await sound.click();
	assert.equal(await sound.getAttribute('aria-pressed'), 'false');
	await primary(p, 'About').click();
	await p.waitForURL('**/about');
	await p.getByRole('heading', { name: 'About me' }).waitFor();
	await shot('about');
	await p.getByRole('link', { name: 'Vedalken.Dev home' }).click();
	await p.waitForURL(url => url.pathname === '/');
	for (const entry of ['button', 'keyboard']) {
		if (entry === 'button') await button(p, 'Index').click();
		else await p.keyboard.press('Control+k');
		await dialog(p).waitFor();
		await p.waitForLoadState('networkidle');
		await shot(entry + '-index');
		if (entry === 'button') {
			await p.keyboard.press('Escape');
			await dialog(p).waitFor({ state: 'hidden' });
			await button(p, 'Index').click();
			await dialog(p).getByRole('option', { name: /^Shelf/ }).click();
			await p.waitForURL('**/shelf');
			await dialog(p).waitFor({ state: 'hidden' });
			await p.getByRole('link', { name: 'Vedalken.Dev home' }).click();
			await p.waitForURL(url => url.pathname === '/');
		} else {
			const search = dialog(p).getByRole('combobox'), chosen = dialog(p).getByRole('option', { selected: true });
			assert(await search.evaluate(el => el === document.activeElement));
			await p.keyboard.press('ArrowUp');
			await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
			await p.keyboard.press('Enter');
			await dialog(p).getByRole('status').getByText('Copied').waitFor();
			assert.equal(await p.evaluate(() => navigator.clipboard.readText()), 'hello@vedalken.dev');
			await shot('index-wrapped');
			await search.fill('about');
			assert.match(await chosen.innerText(), /^About/);
			await p.waitForLoadState('networkidle');
			await shot('index-page');
			await search.fill('zzzz');
			await dialog(p).getByText('Nothing for “zzzz”').waitFor();
			await shot('index-empty');
			await button(dialog(p), 'Clear search').click();
			await search.fill('hiring');
			assert.match(await chosen.innerText(), /For recruiters/);
			await p.keyboard.press('Enter');
			await dialog(p).waitFor({ state: 'hidden' });
			await p.waitForURL('**/work/for-recruiters');
			const cv = p.getByRole('link', { name: /Download CV/ });
			await cv.waitFor();
			const pdf = await p.request.get(await cv.getAttribute('href'));
			assert.equal((await pdf.body()).subarray(0,5).toString(), '%PDF-');
			await shot('recruiter-cv');
		}
	}
}

async function studio({ p, shot, touch, still, save }) {
	await primary(p, 'Studio').click();
	await p.waitForURL('**/studio');
	await p.getByRole('heading', { name: 'Studio practice', exact: true }).waitFor();
	await shot('overview');
	for (const name of ['Supplied Figma', 'Live site']) {
		const control = button(p, name);
		if (touch) await control.tap();
		else await control.press('Enter');
		assert.equal(await control.getAttribute('aria-pressed'), 'true');
		const image = p.locator('figure').first().locator('img[aria-hidden=false]');
		await image.evaluate(img => img.decode());
		assert((await image.getAttribute('src')).endsWith(name === 'Live site' ? 'live-desktop.webp' : 'figma-hero.webp'));
		await p.locator('figure').first().evaluate(async figure => {
			await Promise.allSettled(figure.getAnimations({ subtree: true }).map(a => a.finished));
		});
		await shot(name.replace(' ', '-'));
	}
	await p.getByRole('link', { name: /Read my review notes/ }).click();
	await p.waitForURL('**/work/more/mip-brands#decisions');
	await p.locator('#decisions').waitFor();
	await shot('decisions');
	await primary(p, 'Studio').click();
	await p.getByRole('link', { name: /Open the kit/ }).click();
	await p.waitForURL('**/work/ai-training#job-folder');
	await p.locator('#job-folder').waitFor();
	await shot('kit');
}

async function workbench({ p, shot, touch, still, save }) {
	await primary(p, 'Studio').click();
	await p.getByRole('link', { name: 'Try the agent workbench ↓' }).click();
	await p.waitForURL('**/studio#workbench');
	const bench = p.locator('#workbench');
	const control = name => bench.getByRole('button', { name });
	const activate = async name => {
		const target = control(name);
		if (touch) await target.tap();
		else await target.press('Enter');
	};
	const proofs = [
		[/Catalogue/, /last-week/, 'market', 'PER 2 KG BAG', 'NORTH BEACH ONLY', '34.99'],
		[/Social edit/, /poster-copy/, 'radio', 'SOUTH PIER', 'NIGHT', '19:30'],
		[/Web direction/, /winter-routes/, 'trail', 'View dates', 'Guided day walk', 'High Pass']
	];
	for (const [job, old, id, first, second, current] of proofs) {
		await activate(job);
		await activate(/Inspect files/);
		await activate(old);
		await activate(/Run simulation/);
		if (!still) await activate(/^Pause$/);
		await activate(/Step forward/);
		if (id === 'market') {
			await activate(/Social edit/);
			await control(/Inspect files/).waitFor();
			await activate(job);
			await control(/^Play$/).waitFor();
		}
		await activate(/Finish run/);
		await activate(/Review draft/);
		await bench.getByText(/Outdated source/).waitFor();
		await activate(/^1 \//);
		assert.equal(await control(/^1 \//).getAttribute('aria-pressed'), 'true');
		await bench.locator('svg [stroke-dasharray]').waitFor();
		await shot(id + '-review');
		await activate(/Direct revisions/);
		const checks = bench.getByRole('checkbox');
		assert.equal(await checks.count(), 3);
		const approve = control(/Approve proof/);
		for (let i = 0; i < 3; i++) {
			assert(await approve.isDisabled());
			await checks.nth(i).check();
		}
		assert(await approve.isEnabled());
		await activate(/Approve proof/);
		await activate(/^First draft$/);
		assert(await control(/Save corrected SVG/).isDisabled());
		await shot(id + '-draft');
		await activate(/^Corrected$/);
		await shot(id + '-final');
		const [download] = await Promise.all([p.waitForEvent('download'), activate(/Save corrected SVG/)]);
		assert.equal(download.suggestedFilename(), id + '-proof.svg');
		const path = save(download.suggestedFilename());
		await download.saveAs(path);
		const svg = await readFile(path, 'utf8');
		for (const phrase of [first, second, current]) assert(svg.includes(phrase), phrase);
		const size = await p.evaluate(async markup => {
			const img = new Image();
			img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
			await img.decode();
			return img.naturalWidth;
		}, svg);
		assert(size > 0);
	}
	await activate(/Catalogue/);
	await control(/Save corrected SVG/).waitFor();
	await activate(/Reset job/);
	await activate(/Inspect files/);
	await activate(/Run simulation/);
	if (still) await activate(/^Play$/);
	await control(/Review draft/).waitFor();
	await activate(/Review draft/);
	assert.equal(await bench.getByText(/Outdated source/).count(), 0);
	await activate(/Direct revisions/);
	assert.equal(await bench.getByRole('checkbox').count(), 2);
}

async function work({ p, shot, touch, still, save }) {
	const lead = p.locator('#ai article').first();
	await lead.scrollIntoViewIfNeeded();
	assert.match(await lead.innerText(), /Neomedic/);
	await lead.getByRole('button', { name: 'Check', exact: true }).click();
	await lead.getByText('live', { exact: true }).waitFor();
	await p.waitForTimeout(still ? 0 : 2500);
	await shot('lead');
	await lead.getByRole('link', { name: /See the fix/ }).click();
	await p.waitForURL('**/work/more/neomedic#mix-up');
	const picked = p.locator('.match li.picked');
	assert.equal(await picked.innerText(), '10ml Syringe Luer Slip (2part)');
	await button(p, 'After my rule').click();
	assert.equal(await picked.innerText(), '3ml Syringe Luer Lock Latex Free');
	await p.getByRole('checkbox', { name: 'Hide the size' }).check();
	assert.equal(await picked.innerText(), 'Held for me');
	await p.locator('.match').scrollIntoViewIfNeeded();
	await shot('matcher');
	await p.goBack();
	await lead.waitFor();
	for (const slug of ['ai-training', 'leaflet-to-feed']) {
		await p.locator('#feature-' + slug).evaluate(el => el.scrollIntoView());
		await p.waitForTimeout(700);
		await shot(slug + '-card');
	}
	assert.match(await p.getByRole('link', { name: /Read case study/i }).first().innerText(), /^Neomedic/);
	const card = p.getByRole('link', { name: /^PlanCheck.*Read case study/is });
	await card.scrollIntoViewIfNeeded();
	await shot('selected');
	await p.getByRole('link', { name: /Play film .*PlanCheck/ }).click();
	await p.waitForFunction(() => document.querySelector('#feature-plancheck video[controls]')?.currentTime > 0);
	await p.locator('#feature-plancheck video[controls]').evaluate(player => player.pause());
	for (const name of ['Catalogue', 'Workshop 01', 'Proofs']) {
		const control = button(p, name);
		if (touch) await control.tap();
		else await control.press('Enter');
		assert.equal(await control.getAttribute('aria-pressed'), 'true');
		await control.locator('xpath=ancestor::figure').locator('img.second').evaluate(img => img.decode());
		await shot(name.replace(' ', '-'));
	}
	await card.click();
	await p.waitForURL('**/work/plancheck');
	await p.getByRole('heading', { level: 1, name: 'PlanCheck' }).waitFor();
	await shot('plancheck');
	await p.getByRole('link', { name: /The report/ }).click();
	await p.waitForURL('**/work/plancheck#report');
	await p.locator('#report').waitFor();
	await shot('report');
	await primary(p, 'Work').click();
	await p.waitForURL('**/work');
	await p.getByRole('link', { name: /^AI agents for designers/ }).click();
	await p.waitForURL('**/work/ai-training');
	const viewer = p.getByRole('region', { name: 'Design inspection' });
	for (const label of ['Job kit', 'Session 1', 'Session 2']) {
		await button(viewer, label).click();
		const fits = await viewer.locator('.board img').evaluate(async image => {
			await image.decode();
			const frame = image.parentElement.getBoundingClientRect();
			const rect = image.getBoundingClientRect();
			return rect.left >= frame.left - 1 && rect.right <= frame.right + 1 &&
				rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1 &&
				Math.abs(rect.height - rect.width * image.naturalHeight / image.naturalWidth) < 2;
		});
		assert.ok(fits, label + ' should fit the inline viewer without cropping or stretching');
		await shot(label.replace(' ', '-'));
	}
	await p.getByRole('link', { name: /Try the context demonstration/ }).click();
	const folder = button(p, '02 / Focused folder');
	await folder.click();
	assert.equal(await folder.getAttribute('aria-pressed'), 'true');
	await shot('focused-folder');
}

async function inspection({ p, shot, touch, still, save }) {
	const activate = el => touch ? el.tap() : el.press('Enter');
	const projects = [
		['plancheck', 'Report'], ['toolmac', 'Mobile'], ['ai-training', 'Session 2'], ['ascii-image-generator', 'Press']
	];
	for (const [slug, alternate] of projects) {
		const artwork = p.locator('#feature-' + slug + ' .art');
		await artwork.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
		const y = await p.evaluate(() => scrollY);
		await shot(slug + '-cover');
		if (touch) await artwork.tap();
		else await artwork.click();
		await p.waitForURL('**/work/' + slug);
		const inline = p.getByRole('region', { name: 'Design inspection' });
		await inline.waitFor();
		const image = inline.locator('.board img');
		await image.scrollIntoViewIfNeeded();
		await image.evaluate(img => img.decode(), undefined, { timeout: 10000 });
		await shot(slug + '-entry');
		const title = inline.locator('.title').first();
		const before = await title.innerText();
		await activate(button(p, 'Next note'));
		assert.notEqual(await title.innerText(), before);
		await activate(button(p, alternate));
		assert.equal(await button(p, alternate).getAttribute('aria-pressed'), 'true');
		await activate(button(p, 'Expand'));
		const expanded = p.getByRole('dialog', { name: 'Design inspection' });
		await expanded.waitFor();
		await activate(button(expanded, 'Grid'));
		await expanded.locator('.column').first().waitFor();
		await activate(button(expanded, 'Zoom in'));
		await expanded.getByText('2×', { exact: true }).waitFor();
		await activate(button(expanded, 'Next note'));
		await expanded.locator('img').evaluate(img => img.decode());
		assert(await expanded.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
		await shot(slug + '-expanded');
		await activate(button(expanded, 'Notes'));
		assert.equal(await expanded.locator('.pin').count(), 0);
		await activate(button(expanded, 'Zoom out'));
		if (touch) await button(expanded, 'Close ×').tap();
		else await p.keyboard.press('Escape');
		await expanded.waitFor({ state: 'hidden' });
		if (slug === 'ascii-image-generator') {
			await activate(button(inline, 'Motion'));
			await inline.locator('.board img').evaluate(img => img.decode());
			await shot('motion-controls');
			const clip = p.locator('article video');
			await clip.scrollIntoViewIfNeeded();
			await clip.evaluate(video => video.play());
			await p.waitForFunction(() => document.querySelector('article video').currentTime > .15);
			await clip.evaluate(video => video.pause());
			await shot('motion-clip');
			const slider = p.getByRole('slider', { name: 'Show original photo' });
			await slider.press('End');
			assert.equal(await slider.inputValue(), '100');
			await slider.press('Home');
			assert.equal(await slider.inputValue(), '0');
		}
		await p.goBack();
		await p.waitForURL(url => url.pathname === '/');
		await artwork.waitFor();
		await p.waitForFunction(prev => Math.abs(scrollY - prev) < 5, y);
		await shot(slug + '-return');
	}
	await primary(p, 'Contact').click();
	await p.locator('[data-closing-helmet][data-painted]').waitFor({state:'attached'});
	await shot('closing');
}

async function shelf({ p, shot, touch, still, save }) {
	await primary(p, 'Shelf').click();
	await p.waitForURL('**/shelf');
	const author = p.getByRole('combobox', { name: /author/i });
	const covers = p.getByRole('button', { name: /^Toggle ASCII cover/ });
	await covers.first().waitFor();
	const total = await covers.count();
	const [value] = await author.selectOption({ index: 1 });
	await p.waitForURL(url => url.searchParams.get('author') === value);
	await button(p, 'Clear filters ×').waitFor();
	const count = await covers.count();
	assert(count > 0 && count < total, 'Need several authors in the library');
	await shot('filtered');
	await p.reload();
	await button(p, 'Clear filters ×').waitFor();
	assert.equal(await author.inputValue(), value);
	assert.equal(await covers.count(), count);
	const cover = covers.first();
	if (touch) await cover.tap();
	else await cover.press('Enter');
	await cover.locator('.ascii-cover').evaluate(img => img.decode());
	assert.equal(await cover.getAttribute('aria-pressed'), 'true');
	await shot('ascii');
	await button(p, 'Clear filters ×').click();
	await p.waitForURL(url => !url.search);
	await button(p, 'Clear filters ×').waitFor({ state: 'hidden' });
	assert.equal(await covers.count(), total);
	await shot('cleared');
}

async function contact({ p, shot, reply }) {
	await primary(p, 'Contact').click();
	await p.waitForURL(url => url.hash === '#contact');
	const send = p.getByRole('button', { name: /^(Send message|Open email app)$/ });
	await send.scrollIntoViewIfNeeded();
	await shot('empty');
	// Every reason with the letter still blank. What has been typed moves the words, so this fits differently from later.
	const reasons = p.locator('#contact').getByRole('combobox').first(), before = await reasons.inputValue();
	for (const option of await reasons.getByRole('option').all()) {
		await reasons.selectOption(await option.getAttribute('value'));
		await shot('blank-' + await option.getAttribute('value'));
	}
	await reasons.selectOption(before);
	await send.click();
	const fields = p.getByRole('textbox').and(p.locator('[required]'));
	assert.equal(await fields.count(), 3);
	assert.equal(await p.locator('#contact [aria-invalid=true]').count(), 3);
	assert(await fields.first().evaluate(el => el === document.activeElement));
	await shot('required');
	await p.getByRole('textbox', { name: /email/i }).fill('invalid');
	await p.getByText('Please enter a valid email address.', { exact: true }).waitFor();
	await shot('invalid-email');
	assert.equal(await p.locator('#contact a[href^="mailto:"]').getAttribute('href'), 'mailto:hello@vedalken.dev');
	const section = p.locator('#contact');
	const reason = section.getByRole('combobox').first();
	await section.getByRole('heading', { name: 'What shall we make?' }).waitFor();
	await section.getByRole('textbox', { name: /your name/i }).fill('Avery');
	await section.getByRole('textbox', { name: /company/i }).fill('Example Studio');
	await section.getByRole('button', { name: /add a personal note/i }).click();
	await section.locator('textarea').fill('Could we talk next week?');
	await shot('personal-note');
	for (const label of [/discuss a project/i, /collaborate/i, /talk about/i, /just say hello/i, /something else/i]) {
		const option = reason.getByRole('option', { name: label });
		await reason.selectOption({ label: await option.textContent() });
		assert.equal(await section.getByRole('textbox', { name: /company/i }).count(), 0);
		assert.equal(await section.getByRole('textbox', { name: /email/i }).inputValue(), 'invalid');
		assert(await section.getByText('Please enter a valid email address.').isVisible());
		// The words move to make room, so look once they have landed.
		await shot('reason-' + label.source.replaceAll(' ', '-'));
	}
	await button(section, 'Remove note').click();
	assert.equal(await section.getByRole('textbox', { name: /personal note/i }).count(), 0);

	// The message itself. Nothing leaves this computer: the driver answers in place of the mail service.
	await section.getByRole('textbox', { name: /email/i }).fill('avery@example.com');
	for (const blank of await section.getByRole('textbox').and(p.locator('[required]')).all())
		if (!await blank.inputValue()) await blank.fill('a small test');
	reply('/api/contact', 500);
	await button(section, 'Send message').click();
	await section.getByText(/That didn’t go through/).waitFor();
	assert.equal(await section.getByRole('textbox', { name: /your name/i }).inputValue(), 'Avery', 'A failed send must keep what was typed');
	await shot('failed-send');
	const sent = reply('/api/contact', 200);
	await button(section, 'Send message').click();
	await section.getByText('Thanks, your message went through.').waitFor();
	assert.equal(sent.body().email, 'avery@example.com');
	assert.match(sent.body().message, /a small test/);
	assert.equal(await section.getByRole('textbox', { name: /your name/i }).inputValue(), '');
	await shot('sent');
}

async function lost({ p, shot }) {
	const response = await p.goto('/an/old/link');
	assert.equal(response.status(), 404);
	await p.getByRole('heading', { level: 1, name: 'I can’t find that page' }).waitFor();
	const drawn = () => p.locator('vedalken-dish canvas').evaluate(c =>
		c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v));
	await p.locator('vedalken-dish canvas').waitFor();
	await p.waitForTimeout(1500);
	assert(await drawn(), 'The dish is blank');
	await shot('dish');
	await p.getByRole('link', { name: /Browse projects/ }).click();
	await p.waitForURL('**/work');
	await p.goBack();
	await p.getByRole('link', { name: 'Back home' }).click();
	await p.waitForURL(url => url.pathname === '/');
}

async function arcade({ p, shot, touch, still, save }) {
	const upright = p.viewportSize();
	const helmet = p.getByRole('button', { name: /Space helmet/ });
	const activate = () => touch ? helmet.tap() : helmet.press('Enter');
	for (let i = 0; i < 3; i++) await activate();
	assert.equal(await dialog(p).count(), 0);
	await shot('three-signals');
	const chunks = '**/_app/immutable/**';
	await p.route(chunks, route => ['script', 'stylesheet'].includes(route.request().resourceType())
		? route.abort() : route.fallback());
	try {
		await activate();
		await p.getByRole('dialog', { name: 'Vedalken.Dev games' }).waitFor();
	} finally {
		await p.unroute(chunks);
	}
	await shot('selector');
	for (const game of ['Cosmic Arcade', 'Cosmic Knight']) {
		await button(p, 'Play ' + game).click();
		await button(p, 'Back to arcade').waitFor();
		const label = game.replace(' ', '-');
		await shot(label);
		const shooter = game === 'Cosmic Arcade';
		const start = shooter ? button(p, 'Start') : p.getByRole('button', { name: /^Enter the ramparts/ });
		await start.click();
		const pause = button(p, 'Pause');
		await pause.waitFor();
		const canvas = dialog(p).locator('canvas:visible');
		await canvas.waitFor();
		if (touch && !shooter) await button(p, 'Jump').tap();
		else if (!touch) await p.keyboard.down('ArrowRight');
		await shot(label + '-playing');
		if (touch) {
			const measure = async () => {
				const rect = await canvas.boundingBox();
				assert(rect && rect.width > 0 && rect.height > 0);
				return rect;
			};
			await measure();
			if (!shooter) {
				await p.setViewportSize({ width: 844, height: 390 });
				await button(p, 'Resume').click();
				await button(p, 'Jump').tap();
				await shot(label + '-landscape');
				assert.deepEqual(await measure(), { x: 0, y: 0, width: 844, height: 390 });
				await p.setViewportSize(upright);
				await button(p, 'Resume').click();
			}
		}
		if (!touch) await p.keyboard.up('ArrowRight');
		if (touch) await pause.tap();
		else await p.keyboard.press('Escape');
		const resume = p.getByRole('button', { name: /^Resume/ });
		await resume.waitFor();
		await shot(label + '-paused');
		await resume.click();
		await resume.waitFor({ state: 'hidden' });
		await pause.waitFor();
		await shot(label + '-resumed');
		await pause.click();
		if (shooter) await button(p, 'Leave run').click();
		else {
			await button(p, 'Exit to star chart').click();
			await button(p, 'First Watch').waitFor();
			assert.equal(await dialog(p).getByRole('navigation', { name: 'Sectors' }).getByRole('button').count(), 6);
			await shot(label + '-chart');
			await dialog(p).getByRole('button', { name: /^Forge/ }).click();
			await button(p, '← Star chart').waitFor();
			await shot(label + '-forge');
			await button(p, '← Star chart').click();
			await button(p, 'First Watch').click();
			await dialog(p).getByRole('button', { name: /^Launch mission/ }).click();
			await pause.click();
			await resume.waitFor();
		}
		await button(p, 'Back to arcade').click();
		await button(p, 'Play ' + game).waitFor();
		if (game === 'Cosmic Arcade') await button(p, 'Next game').click();
	}
	await button(p, '← Return to site').click();
	await dialog(p).waitFor({ state: 'hidden' });
	await shot('returned');
}
