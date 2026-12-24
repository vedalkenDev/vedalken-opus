<script lang="ts">
	import './contact-utilities.css';
	import { onDestroy, tick } from 'svelte';
	import { selectedWork } from '#lib/projects.ts';
	import ClosingHelmet from './ClosingHelmet.svelte';
	import LetterChoice from './LetterChoice.svelte';
	import Swap from './Swap.svelte';
	import { reducedMotion } from '#lib/spring.ts';
	import { spectrum } from './helmet-light';

	let { project }: { project: string } = $props();

	const address = 'hello@vedalken.dev';
	let copyState = $state<'idle' | 'copied' | 'manual'>('idle');
	let timer: ReturnType<typeof setTimeout>;
	// The film passes over the address that was copied.
	let sweep = $state<'' | 'in' | 'out'>('');
	let sweepTimer: ReturnType<typeof setTimeout>;
	async function copyEmail() {
		try {
			await navigator.clipboard.writeText(address);
			copyState = 'copied';
			sweep = 'in';
			clearTimeout(sweepTimer);
			sweepTimer = setTimeout(() => sweep = 'out', 650);
		} catch {
			copyState = 'manual';
		}
		clearTimeout(timer);
		timer = setTimeout(() => { copyState = 'idle'; sweep = ''; }, 3500);
	}
	onDestroy(() => { clearTimeout(timer); clearTimeout(sweepTimer); });

	type Field = 'name' | 'email' | 'company' | 'detail' | 'idea';
	type Blank = Field | 'intent' | 'work';
	/** `ends` marks a blank that closes its sentence. */
	type Piece = string | { at: Blank; ends?: boolean };

	// The API caps a message at 2000 characters. These limits plus the fixed wording stay under it.
	const fields: Record<Field, { label: string; placeholder: string; missing: string; max: number; autocomplete: 'name' | 'email' | 'organization' | 'off' }> = {
		name: { label: 'Your name', placeholder: 'your name', missing: 'Please add your name.', max: 80, autocomplete: 'name' },
		email: { label: 'Your email address', placeholder: 'you@example.com', missing: 'Please add your email address.', max: 120, autocomplete: 'email' },
		company: { label: 'Your company', placeholder: 'your company', missing: 'Please add your company.', max: 80, autocomplete: 'organization' },
		detail: { label: 'What it involves', placeholder: 'a booking site', missing: 'Please say what it involves.', max: 160, autocomplete: 'off' },
		idea: { label: 'What you have in mind', placeholder: 'tell me anything', missing: 'Please say what you have in mind.', max: 500, autocomplete: 'off' }
	};
	const NOTE_MAX = 1000;

	type Intent = { lead: string; label: string; join?: string; blank?: Field | 'work' };
	const intents = {
		team: { lead: 'I’d like to', label: 'bring you onto our team', join: 'at', blank: 'company' },
		project: { lead: 'I’d like to', label: 'discuss a project involving', blank: 'detail' },
		collaborate: { lead: 'I’d like to', label: 'collaborate with you on', blank: 'detail' },
		work: { lead: 'I’d like to', label: 'talk about', blank: 'work' },
		hello: { lead: 'I’d like to', label: 'just say hello' },
		other: { lead: 'I have', label: 'something else', join: 'in mind:', blank: 'idea' }
	} satisfies Record<string, Intent>;
	type IntentId = keyof typeof intents;

	const emptyValues = (): Record<Field, string> => ({ name: '', email: '', company: '', detail: '', idea: '' });
	let values = $state(emptyValues());
	let intent = $state<IntentId>('team');
	let work = $state(selectedWork[0].title);
	let note = $state<string | null>(null);
	let website = $state('');

	// One list of pieces renders the editable letter and writes the submitted one.
	const letter = $derived.by((): Piece[] => {
		const { lead, join, blank }: Intent = intents[intent];
		return [
			'Hey Luqmaan, I’m ', { at: 'name', ends: true }, ` ${lead} `, { at: 'intent', ends: !blank },
			...(blank ? [join ? ` ${join} ` : ' ', { at: blank, ends: true }] : []),
			' Let’s talk at ', { at: 'email', ends: true }
		];
	});
	const intentOptions = Object.entries(intents).map(([value, { label }]) => ({ value, label }));
	const workOptions = selectedWork.map(({ title }) => ({ value: title, label: title }));

	// Changing a choice moves the rest of the sentence to its new place.
	let letterNode: HTMLDivElement;
	function parts() {
		const seen = new Map<string, number>();
		return new Map([...letterNode.querySelectorAll<HTMLElement>('[data-part]')].map((node) => {
			const name = node.dataset.part!;
			const count = seen.get(name) ?? 0;
			seen.set(name, count + 1);
			return [`${name} ${count}`, node] as const;
		}));
	}
	async function reflow(chosen: Blank, update: () => void) {
		const before = new Map([...parts()].map(([key, node]) => [key, node.getBoundingClientRect()]));
		for (const node of parts().values()) for (const animation of node.getAnimations()) if (animation.id === 'reflow') animation.cancel();
		update();
		await tick();
		const moves = [...parts()].filter(([, node]) => node.dataset.part !== chosen)
			.map(([key, node]) => ({ node, from: before.get(key), to: node.getBoundingClientRect() }));
		for (const { node, from, to } of moves) {
			if (from && Math.abs(from.top - to.top) < 4) {
				const x = from.left - to.left;
				if (Math.abs(x) > .5 && !reducedMotion()) node.animate([{ transform: `translateX(${x}px)` }, { transform: 'none' }], { id: 'reflow', duration: 240, easing: 'cubic-bezier(.23, 1, .32, 1)' });
			} else {
				node.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], { id: 'reflow', duration: 220, easing: 'ease' });
			}
		}
	}
	const isField = (at: Blank): at is Field => at in fields;
	const visible = $derived(letter.flatMap((piece) => typeof piece !== 'string' && isField(piece.at) ? [piece.at] : []));

	function read(at: Blank) {
		if (at === 'intent') return intents[intent].label;
		if (at === 'work') return work;
		return values[at].trim().replace(/\s+/g, ' ');
	}
	/** Skips the full stop when the visitor already typed closing punctuation. */
	const stop = (piece: Exclude<Piece, string>) => piece.ends && !/[.!?…]$/.test(read(piece.at)) ? '.' : '';
	const message = $derived([
		letter.map((piece) => typeof piece === 'string' ? piece : read(piece.at) + stop(piece)).join(''),
		note?.trim()
	].filter(Boolean).join('\n\n'));

	function problem(at: Field) {
		const value = read(at);
		const { label, missing, max } = fields[at];
		if (!value) return missing;
		if (value.length > max) return `${label} can be up to ${max} characters.`;
		// The same test the API applies.
		if (at === 'email' && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)) return 'Please enter a valid email address.';
		return '';
	}
	let attempted = $state(false);
	const errors = $derived(attempted ? visible.map((at) => ({ at, text: problem(at) })).filter(({ text }) => text) : []);

	const directSend = import.meta.env.VITE_CONTACT_DIRECT_SEND === 'true';
	let status = $state<'idle' | 'sending' | 'sent' | 'error' | 'mail-app'>('idle');
	let form: HTMLFormElement;
	let submitButton: HTMLButtonElement;
	let noteInput = $state<HTMLTextAreaElement>();
	let noteButton = $state<HTMLButtonElement>();

	async function addNote() {
		note = '';
		await tick();
		noteInput?.focus();
	}
	async function removeNote() {
		note = null;
		if (status !== 'sending') status = 'idle';
		await tick();
		noteButton?.focus();
	}
	function submitOnEnter(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		form.requestSubmit();
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (status === 'sending') return;
		attempted = true;
		if (errors.length) {
			const first = errors[0].at;
			status = 'idle';
			await tick();
			form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
			return;
		}
		const name = read('name');
		if (!directSend) {
			status = 'mail-app';
			window.location.href = `mailto:${address}?subject=${encodeURIComponent(`Cosmic Archive — ${name}`)}&body=${encodeURIComponent(message)}`;
			return;
		}
		// The letter locks while sending, so keep focus on something that stays enabled.
		submitButton.focus({ preventScroll: true });
		status = 'sending';
		try {
			const response = await fetch('/api/contact', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify({ name, email: read('email'), message, website })
			});
			if (!response.ok) throw new Error('Submission failed');
			values = emptyValues();
			intent = 'team';
			work = selectedWork[0].title;
			note = null;
			website = '';
			attempted = false;
			status = 'sent';
		} catch {
			status = 'error';
		}
	}

	// The film's end stops are too dark to read as a focus line.
	const film = $derived(spectrum(project).slice(1, 6).join(', '));
	const shared = (at: Field) => ({
		name: at,
		placeholder: fields[at].placeholder,
		maxlength: fields[at].max,
		autocomplete: fields[at].autocomplete,
		required: true,
		'aria-label': fields[at].label,
		'aria-invalid': errors.some((error) => error.at === at),
		'aria-describedby': errors.some((error) => error.at === at) ? `error-${at}` : undefined
	});
</script>

{#snippet wrapping(at: 'detail' | 'idea')}
	<textarea {...shared(at)} rows="1" enterkeyhint="send" onkeydown={submitOnEnter} bind:value={() => values[at], (value) => values[at] = value.replace(/\s*[\r\n]+\s*/g, ' ')}></textarea>
{/snippet}

<section id="contact" aria-labelledby="contact-title" style:--film={film}>
	<h2 id="contact-title">What shall we make?</h2>
	<div class="desk">
		<form bind:this={form} onsubmit={send} oninput={() => { if (status !== 'sending') status = 'idle'; }} aria-labelledby="contact-title" aria-busy={status === 'sending'} novalidate>
			<fieldset class="tw:min-w-0 tw:m-0 tw:p-0 tw:border-0" disabled={status === 'sending'}>
				<legend class="unseen">Your letter</legend>
				<div class="letter" bind:this={letterNode}>
					{#each letter as piece, i (typeof piece === 'string' ? i : piece.at)}
						{#if typeof piece === 'string'}{#each piece.split(/( +)/) as word}{#if word.trim()}<span class="word" data-part={word}>{word}</span>{:else}{word}{/if}{/each}{:else}{@const at = piece.at}{@const wraps = at === 'detail' || at === 'idea'}<span class="keep"><span class="blank" class:wraps data-part={at}>
							{#if at === 'intent'}
								<LetterChoice name="intent" label="What you’d like to do" options={intentOptions} bind:value={intent} choose={(update) => reflow('intent', update)} />
							{:else if at === 'work'}
								<LetterChoice name="work" label="Which project" options={workOptions} bind:value={work} choose={(update) => reflow('work', update)} />
							{:else}
								<span class="size" aria-hidden="true">{values[at] || fields[at].placeholder}{#if wraps}<span class="stop">{stop(piece)}</span>{/if}</span>
								{#if at === 'email'}
									<input type="email" {...shared(at)} bind:value={values.email} />
								{:else if at === 'detail' || at === 'idea'}
									{@render wrapping(at)}
								{:else}
									<input type="text" {...shared(at)} bind:value={values[at]} />
								{/if}
							{/if}
						</span>{#if !wraps && stop(piece)}<span class="word" data-part="{at}.">{stop(piece)}</span>{/if}</span>{/if}
					{/each}
				</div>
				{#if errors.length}
					<ul class="errors">
						{#each errors as { at, text } (at)}<li id="error-{at}">{text}</li>{/each}
					</ul>
				{/if}
				{#if note === null}
					<button class="quiet" type="button" bind:this={noteButton} onclick={addNote}><span aria-hidden="true">+</span> Add a personal note</button>
				{:else}
					<div class="note">
						<div class="note-head">
							<label for="contact-note">Personal note (optional)</label>
							<button class="quiet" type="button" onclick={removeNote}>Remove note</button>
						</div>
						<span class="blank wraps">
							<span class="size" aria-hidden="true">{note + ' '}</span>
							<textarea id="contact-note" name="note" rows="1" maxlength={NOTE_MAX} bind:this={noteInput} bind:value={note}></textarea>
						</span>
					</div>
				{/if}
			</fieldset>
			<div class="trap" aria-hidden="true">
				<label>Website <input name="website" tabindex="-1" autocomplete="off" bind:value={website} /></label>
			</div>
			<div class="send">
				<button type="submit" class:sent={status === 'sent'} bind:this={submitButton} aria-disabled={status === 'sending'}><Swap align="center" tick={status === 'sent'} text={status === 'sending' ? 'Sending…' : status === 'sent' ? 'Sent' : directSend ? 'Send message' : 'Open email app'} /></button>
				<p class="status" role="status">{status === 'sent' ? 'Thanks, your message went through.' : status === 'error' ? `That didn’t go through. Your message is still here. Try again or email me at ${address}.` : status === 'mail-app' ? 'Send the draft in your email app. If it didn’t open, your message is still here.' : ''}</p>
			</div>
			{#if !directSend && status === 'idle'}<p class="hint">This opens a draft in your email app. You decide when to send it.</p>{/if}
		</form>
		<aside class:nod={status === 'sent'} aria-label="Other ways to reach me">
			<ClosingHelmet {project} />
			<p>I’m open to remote roles across EMEA.</p>
			<div class="address">
				<a class="mail" href="mailto:{address}">{address}<span class="film {sweep}" aria-hidden="true">{address}</span></a>
				<button class="copy" type="button" onclick={copyEmail} aria-label="Copy email address">
					<span class="icons" class:done={copyState === 'copied'} aria-hidden="true">
						<svg viewBox="0 0 20 20"><path d="M7 7H18V18H7Z M3 13H2V2H13V3" /></svg>
						<svg viewBox="0 0 20 20"><path d="M2 10l5 5L18 4" /></svg>
					</span>
					<span aria-live="polite"><Swap text={copyState === 'copied' ? 'Copied' : 'Copy'} /></span>
				</button>
			</div>
			{#if copyState === 'manual'}<p role="status">Select the email address to copy it manually.</p>{/if}
			<a href="https://www.linkedin.com/in/ml-sayed">LinkedIn ↗</a>
			<a href="/work/for-recruiters">CV and design files</a>
			<a href="https://portfolios.here/luqmaan-sayed">On portfolios.here</a>
		</aside>
	</div>
</section>

<style>
	section { margin-top: 5rem; padding-top: clamp(2.5rem, 5vw, 4.5rem); border-top: 1px solid var(--line); scroll-margin-top: 1rem; }
	h2 { margin: 0 0 clamp(2.25rem, 5vw, 4.25rem); font: 600 clamp(3rem, 9.3vw, 8.55rem)/.9 var(--display); letter-spacing: -.058em; }
	.desk { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 3fr); gap: clamp(2rem, 5vw, 4.5rem); align-items: start; }

	.letter {
		--leading: 1.6;
		--drop: .17em;
		font: 400 clamp(1.7rem, 3.05vw, 2.6rem)/var(--leading) var(--display);
		letter-spacing: -.035em;
	}
	/* Keeps a full stop attached to the blank before it. */
	.keep { white-space: nowrap; }
	.word { display: inline-block; }
	/* The hidden copy sets the size and baseline. The control sits exactly over it. */
	.blank {
		--row: calc(var(--leading) * 1em);
		position: relative;
		display: inline-block;
		box-sizing: border-box;
		min-width: 2.5ch;
		max-width: calc(100% - .4em);
		border-radius: 2px;
	}
	.size { display: block; overflow: clip; visibility: hidden; padding: 0 .14em 0 .06em; white-space: pre; }
	.wraps .size { padding-right: .42em; white-space: pre-wrap; overflow-wrap: anywhere; }
	/* Follows the last typed word without taking width, so both copies wrap alike. */
	.stop { position: absolute; visibility: visible; }
	.blank :is(input, textarea) {
		position: absolute;
		inset: 0;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		min-width: 0;
		margin: 0;
		padding: 0 .06em;
		border: 0;
		border-radius: 0;
		outline: 0;
		background: none;
		color: var(--cream);
		font: inherit;
		letter-spacing: inherit;
	}
	.blank textarea { padding-right: .36em; overflow: hidden; resize: none; white-space: pre-wrap; overflow-wrap: anywhere; }
	.blank ::placeholder { color: var(--muted); opacity: .72; }
	.blank :autofill { -webkit-text-fill-color: var(--cream); caret-color: var(--cream); box-shadow: inset 0 0 0 100vmax var(--ground); }

	/* One rule under every row, including wrapped ones. */
	.blank::before, .blank::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		mask: repeating-linear-gradient(transparent 0 calc(var(--row) - var(--drop)), #000 0 calc(var(--row) - var(--drop) + var(--rule)), transparent 0 var(--row));
	}
	.blank::before { --rule: 2px; background: color-mix(in srgb, var(--cream) 62%, transparent); }
	.blank::after {
		--rule: 3px;
		background:
			linear-gradient(100deg, transparent 42%, #fff 50%, transparent 58%) 0 0 / 250% 100% no-repeat,
			linear-gradient(90deg, var(--film));
		clip-path: inset(0 100% 0 0);
	}
	.blank:hover::before { background: var(--cream); }
	.blank:focus-within { background: color-mix(in srgb, var(--ice) 9%, transparent); }
	.blank:focus-within::after { clip-path: inset(0); }
	.blank:has([aria-invalid='true'])::before { background: #ffb3a5; }

	.errors { margin: 1.1rem 0 0; padding: 0; list-style: none; color: #ffb3a5; font-size: .95rem; }
	.quiet { min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: .85rem var(--mono); }
	.quiet:hover { color: var(--ice); }
	fieldset > .quiet { margin-top: 1.1rem; }
	.note { margin-top: 1.5rem; }
	.note-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 1rem; color: var(--muted); font: .85rem var(--mono); }
	.note .blank { --leading: 1.9; --drop: .3em; display: block; max-width: none; font: 1.125rem/var(--leading) Inter, Arial, sans-serif; }
	.note .blank::before, .note .blank::after { --rule: 1px; }
	.note .size { min-height: calc(var(--row) * 2); }

	.send { display: flex; flex-wrap: wrap; align-items: center; gap: .8rem 1.1rem; margin-top: 1.4rem; }
	[type='submit'] { min-width: 12.5rem; min-height: 48px; padding: .4rem 1.15rem; border: 1px solid var(--ice); border-radius: 0; background: transparent; color: var(--cream); font: .9rem var(--mono); }
	[type='submit']:not([aria-disabled='true']):is(:hover, :focus-visible) { background: var(--ice); color: var(--ground); }
	[type='submit'].sent { background: var(--ice); color: var(--ground); }
	.status, .hint { margin: 0; color: var(--muted); font-size: .9rem; }
	.status { flex: 1 1 16rem; min-height: 1.6em; }
	.status:empty { position: absolute; min-height: 0; }
	.hint { margin-top: .6rem; }
	.unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	.trap { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }

	aside :global(.orbit) { width: min(100%, 250px); margin: 0 0 1.25rem; perspective: 600px; }
	/* The helmet is centred by its own transform, so this origin is its neck. */
	aside :global(.orbit > :is(img, canvas)) { transform-origin: 0 32%; }
	aside p { margin: 0 0 .4rem; color: var(--muted); }
	aside a { display: block; width: fit-content; padding: .55rem 0; color: var(--ice); }
	.address { display: flex; flex-wrap: wrap; align-items: center; gap: 0 .9rem; }
	.address a { user-select: all; }
	.copy { display: flex; align-items: center; gap: .45rem; min-width: 5.4rem; min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: .8rem var(--mono); }
	.copy:hover { color: var(--ice); }
	.copy svg { grid-area: 1 / 1; width: 1rem; fill: none; stroke: currentColor; stroke-width: 1.6; }
	.icons { display: grid; }
	.icons:not(.done) svg:last-child, .icons.done svg:first-child { opacity: 0; filter: blur(2px); }
	.mail { position: relative; }
	.film { position: absolute; inset: 0; padding: inherit; background: linear-gradient(90deg, #8a5ce0, var(--film)) text; color: transparent; filter: brightness(1.2); clip-path: inset(0 100% 0 0); pointer-events: none; user-select: none; }
	.film.in { clip-path: inset(0); }
	.film.out { clip-path: inset(0 0 0 100%); }

	@media (max-width: 760px) {
		section { margin-top: 3rem; padding-top: 2.25rem; }
		h2 { font-size: clamp(3rem, 15.5vw, 6rem); }
		.desk { grid-template-columns: minmax(0, 1fr); gap: 3rem; }
		.letter { --leading: 1.75; --drop: .24em; font-size: clamp(1.6rem, 6.9vw, 2.2rem); }
		aside :global(.orbit) { width: min(62%, 210px); }
	}

	@media (prefers-reduced-motion: no-preference) {
		.icons svg { transition: opacity .18s, filter .18s, transform .18s cubic-bezier(.23, 1, .32, 1); }
		.icons:not(.done) svg:last-child, .icons.done svg:first-child { transform: scale(.8); }
		.film.in { transition: clip-path 280ms cubic-bezier(.23, 1, .32, 1); }
		.film.out { transition: clip-path 220ms cubic-bezier(.23, 1, .32, 1); }
		.quiet, .copy, [type='submit'] { transition: color .18s, background-color .18s, transform .16s cubic-bezier(.23, 1, .32, 1); }
		:is(.quiet, .copy, [type='submit']):active { transform: scale(.97); }
		.blank { transition: background-color .18s; }
		.blank::after { transition: clip-path 320ms cubic-bezier(.22, 1, .36, 1); }
		.blank:focus-within::after { animation: glint 760ms ease-out; }
		aside :global(.orbit > :is(img, canvas)) { transition: rotate 520ms cubic-bezier(.22, 1, .36, 1); }
		form:focus-within + aside :global(.orbit > :is(img, canvas)) { rotate: -4deg; }
		aside.nod :global(.orbit > :is(img, canvas)) { animation: nod 820ms ease-in-out; }
		@keyframes glint { from { background-position: 100% 0, 0 0; } to { background-position: 0 0, 0 0; } }
		@keyframes nod {
			32% { rotate: x -20deg; translate: 0 5px; }
			60% { rotate: x 4deg; translate: 0 -1px; }
			80% { rotate: x -7deg; translate: 0 2px; }
		}
	}

	@media (forced-colors: active) {
		.blank { border-bottom: 1px solid CanvasText; }
		.blank:focus-within { outline: 2px solid Highlight; }
	}
</style>
