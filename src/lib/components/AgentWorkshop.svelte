<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { paint } from '#lib/edition/accent.ts';
	import { browser } from '$app/env';

	const lessons = [
		{ id: 'loop-title', name: 'Loop', title: 'How does an agent work?' },
		{ id: 'brief-title', name: 'Brief', title: 'Write a brief the agent can check' },
		{ id: 'context-demo-title', name: 'Context', title: 'Which files does the agent need?' },
		{ id: 'folders-title', name: 'Folders', title: 'Find your way around the job folder' },
		{ id: 'quiz-title', name: 'Quiz', title: 'Check your understanding' }
	];
	const lesson = $derived(browser ? Math.max(0, lessons.findIndex(item => '#' + item.id === page.url.hash)) : 0);
	const loop = [
		{ title: 'Observe', text: 'Read the client brief and find the three competitor sites it names.', result: 'Brief and sources' },
		{ title: 'Think', text: 'Choose what to compare across the three sites. Start with audience, pricing and positioning.', result: 'Comparison plan' },
		{ title: 'Act', text: 'Visit each site, record the evidence and write a one-page scan in research.md.', result: 'First draft' },
		{ title: 'Check', text: 'Check the draft against the brief. Can you back up each claim? Go back to the source for anything you missed.', result: 'Reviewed scan' }
	];
	let activeLoop = $state(0);
	let playing = $state(false);
	let timer: ReturnType<typeof setInterval> | undefined;
	function stopPlayback() {
		if (timer) clearInterval(timer);
		timer = undefined;
		playing = false;
	}
	function selectLoop(i: number) {
		stopPlayback();
		activeLoop = i;
	}
	function playLoop() {
		stopPlayback();
		if (activeLoop === loop.length - 1) activeLoop = 0;
		playing = true;
		timer = setInterval(() => {
			activeLoop += 1;
			if (activeLoop === loop.length - 1) stopPlayback();
		}, 4200);
	}
	$effect(() => {
		if (lesson !== 0) stopPlayback();
	});
	onDestroy(stopPlayback);
	const brief = [
		{ label: 'Goal', example: 'Create a one-page competitor scan.' },
		{ label: 'Inputs', example: 'Use the client brief and the three named competitor sites.' },
		{ label: 'Limits', example: 'Stay within one page and flag claims that need checking.' },
		{ label: 'Output', example: 'Save research.md in 02_research/.' },
		{ label: 'Done', example: 'A teammate can understand the brief, competitors and open questions in two minutes.' }
	];
	let briefPart = $state(0);
	const folders = [
		{ path: 'AGENTS.md', purpose: 'The map routes each task to the relevant stage instructions.' },
		{ path: '_brand/', purpose: 'Brand colours, fonts and tone, consulted when the task needs them.' },
		{ path: '01_inbox/', purpose: 'Raw client inputs. Copy files before working on them.' },
		{ path: '02_research/', purpose: 'Brief summaries, competitor scans and audience notes.' },
		{ path: '03_drafts/', purpose: 'Versioned drafts, outlines and scripts.' },
		{ path: '04_review/', purpose: 'Checks before a draft is handed over.' },
		{ path: '05_final/', purpose: 'Human-approved deliverables.' }
	];
	let folder = $state(0);
	let contextMode = $state<'chat' | 'folder'>('chat');
	const contextItems = [
		{ label: 'Current request', detail: 'The competitor-scan task', needed: true },
		{ label: 'Job map', detail: 'AGENTS.md', needed: true },
		{ label: 'Research instructions', detail: '02_research/CONTEXT.md', needed: true },
		{ label: 'Earlier conversation', detail: 'Previous, unrelated tasks', needed: false },
		{ label: 'Other job stages', detail: 'Drafts, review and final', needed: false },
		{ label: 'Unneeded tool menus', detail: 'Tools not used for this task', needed: false }
	];

	const questions = [
		{
			question: 'Where should the agent look for a competitor scan?',
			choices: ['02_research/CONTEXT.md', '05_final/', 'Every folder'],
			answer: 0,
			explanation: 'The job map routes competitor scans to the research stage.'
		},
		{
			question: 'What makes a brief easier to check?',
			choices: ['A longer chat', 'A clear definition of done', 'Access to every tool'],
			answer: 1,
			explanation: 'A definition of done gives the agent a finish line to check against.'
		},
		{
			question: 'An agent drafts a file for a client. What comes before handover?',
			choices: ['Skip straight to final', 'Review the draft', 'Overwrite the inbox'],
			answer: 1,
			explanation: 'The starter kit has a review stage before approved files reach final.'
		}
	];
	let answers = $state<(number | null)[]>(questions.map(() => null));
	let score = $derived(answers.filter((answer, i) => answer === questions[i].answer).length);
</script>

<section class="workshop" style={paint('ai-training')} aria-labelledby="workshop-title">
	<h2 id="workshop-title">Try the training</h2>
	<p>Your brief is to compare three competitors. Start with any exercise.</p>

	<div class="book">
		<nav aria-label="Training exercises">
			{#each lessons as item, i}
				<a href="#{item.id}" id={item.id} aria-current={lesson === i ? 'step' : undefined}>
					<span>0{i + 1}</span>{item.name}
				</a>
			{/each}
		</nav>

		<section class="lesson" aria-labelledby="exercise">
			<div class="label">{lesson < 2 ? 'Session one' : lesson < 4 ? 'Session two' : 'Both sessions'} <span>/</span> {lesson === 4 ? 'Three questions' : 'Exercise 0' + (lesson + 1)}</div>
			<h3 id="exercise">{lessons[lesson].title}</h3>
			{#if lesson === 0}
				<div class="stage">
					<div class="art" aria-hidden="true">
						<svg viewBox="0 0 360 230" fill="none" stroke="#211c39" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
							<g transform="rotate(-10 160 112)">
								<rect x="101" y="42" width="142" height="168" fill="#211c39"/>
								<rect x="94" y="34" width="142" height="168" fill="#8365dd"/>
							</g>
							<g transform="rotate(5 180 114)">
								<path d="M120 24h107l31 31v144H120z" fill="#fff9e8"/>
								<path d="M227 24v31h31" fill="#ff9965"/>
								<path d="M139 49h56" stroke-width="8"/>
								<path d="M139 67h77m-77 12h96" stroke-width="4"/>
								{#if activeLoop < 2}
									<path d="M139 103h74m-74 22h94m-94 22h66m-66 22h87" stroke="#928ba9"/>
								{:else}
									<path d="M139 103h100v72H139zM139 127h100m-100 24h100m-64-48v72"/>
									<path d="M147 115h18m-18 24h11m-11 24h17" stroke="#7950ca" stroke-width="5"/>
								{/if}
							</g>
							{#key activeLoop}
								<g class="tool">
									{#if activeLoop === 0}
										<path d="m133 139-54 54" stroke-width="24"/><path d="m130 142-51 51" stroke="#ff995a" stroke-width="16"/>
										<circle cx="161" cy="112" r="47" fill="#b0a0ff" stroke-width="5"/>
										<circle cx="161" cy="112" r="37" fill="#edfcff"/>
										<path d="M130 112q31-37 62 0-31 37-62 0" fill="white"/>
										<circle cx="161" cy="112" r="13" fill="#211c39"/><circle cx="165" cy="108" r="4" fill="white" stroke="none"/>
									{:else if activeLoop === 1}
										<path d="M98 117h42v-17h61m-61 17v47h61" stroke-width="5"/>
										<rect x="52" y="96" width="61" height="42" fill="#ff995a"/>
										<rect x="182" y="81" width="94" height="37" fill="#b6faaf"/>
										<rect x="182" y="145" width="94" height="37" fill="#c5b4ff"/>
										<path d="M197 100h61m-61 64h45"/>
									{:else if activeLoop === 2}
										<g transform="rotate(38 234 118)">
											<path d="M220 42h30v128l-15 34-15-34z" fill="#ff995a"/>
											<path d="M220 165h30l-15 39z" fill="#fff0cc"/>
											<path d="M220 42h30v22h-30z" fill="#ff8baf"/>
											<path d="M235 64v101m-5 27h10l-5 12z" fill="#211c39"/>
										</g>
									{:else}
										<circle cx="237" cy="142" r="51" fill="#211c39"/>
										<circle cx="232" cy="137" r="51" fill="#b6faaf"/>
										<path d="m208 137 16 16 33-36" stroke-width="10"/>
									{/if}
								</g>
							{/key}
							<path d="m62 45 5 15 15 5-15 5-5 15-5-15-15-5 15-5zM300 111l3 10 11 3-11 4-3 10-4-10-10-4 10-3z" fill="#fff9e8"/>
						</svg>
					</div>
					<div class="copy">
						<div aria-live="polite" aria-atomic="true">
							<span class="label">Step 0{activeLoop + 1} / 0{loop.length}</span>
							<strong>{loop[activeLoop].title}</strong>
							<div class="descriptions">
								{#each loop as step, i}
									<p aria-hidden={i !== activeLoop}>{step.text}</p>
								{/each}
							</div>
						</div>
						<button class="action" type="button" onclick={playing ? stopPlayback : playLoop}>
							<span aria-hidden="true">{playing ? 'Ⅱ' : '▶'}</span>
							{playing ? 'Pause sequence' : activeLoop === loop.length - 1 ? 'Replay sequence' : activeLoop ? 'Resume sequence' : 'Play sequence'}
						</button>
					</div>
				</div>
				<div class="steps" role="group" aria-label="Explore the agent loop">
					{#each loop as step, i}
						<button type="button" aria-pressed={activeLoop === i} onclick={() => selectLoop(i)}>
							{step.title}<small>{step.result}</small>
						</button>
					{/each}
				</div>
			{:else if lesson === 1 || lesson === 3}
				{@const isBrief = lesson === 1}
				{@const index = isBrief ? briefPart : folder}
				<p>{isBrief ? 'Pick a section to see how I’d write it.' : 'Select a file or folder to see when the agent should use it.'}</p>
				<div class="split">
					<div class="list" role="group" aria-label={isBrief ? 'Explore a sample brief' : 'Starter kit folders'}>
						{#each (isBrief ? brief : folders) as item, i}
							<button type="button" aria-pressed={index === i} onclick={() => { if (isBrief) briefPart = i; else folder = i; }}>
								{'label' in item ? item.label : item.path}
							</button>
						{/each}
					</div>
					<div class="paper" aria-live="polite">
						<span>{isBrief ? brief[briefPart].label : folders[folder].path}</span>
						<strong>{isBrief ? brief[briefPart].example : folders[folder].purpose}</strong>
					</div>
				</div>
			{:else if lesson === 2}
				<div class="modes" role="group" aria-label="Compare approaches">
					<button type="button" aria-pressed={contextMode === 'chat'} onclick={() => (contextMode = 'chat')}>01 / Long chat</button>
					<button type="button" aria-pressed={contextMode === 'folder'} onclick={() => (contextMode = 'folder')}>02 / Focused folder</button>
				</div>
				<div class="split">
					<ul>
						{#each contextItems as item}
							{@const aside = contextMode === 'folder' && !item.needed}
							<li class:aside><div>{item.label}<small>{item.detail}</small></div><span>{aside ? 'Set aside' : 'In context'}</span></li>
						{/each}
					</ul>
					<div class="paper" aria-live="polite">
						<span>Competitor scan</span>
						<strong>{contextItems.filter(item => contextMode === 'chat' || item.needed).length} items in context</strong>
						<p>{contextMode === 'chat' ? 'An ongoing chat can carry earlier tasks and unused tools into the next request.' : 'A fresh task starts with the request, the job map and the research instructions.'}</p>
						<small>These counts illustrate the example. Actual token use depends on the tool and files.</small>
					</div>
				</div>
			{:else}
				<p>Pick an answer. You can change your mind.</p>
				{#each questions as question, i}
					<fieldset>
						<legend>{question.question}</legend>
						{#each question.choices as choice, j}
							<label>
								<input type="radio" name="question-{i}" value={j} checked={answers[i] === j} onchange={() => (answers[i] = j)} />
								<span>{choice}</span>
							</label>
						{/each}
						{#if answers[i] !== null}
							<p class="feedback" aria-live="polite"><strong>{answers[i] === question.answer ? 'Correct.' : 'Not quite.'}</strong> {question.explanation}</p>
						{/if}
					</fieldset>
				{/each}
				{#if answers.every((answer) => answer !== null)}
					<p class="score" aria-live="polite">{score} of {questions.length} correct</p>
					<button class="action" type="button" onclick={() => (answers = questions.map(() => null))}>Try again</button>
				{/if}
			{/if}
		</section>
		<div class="turn">
			{#if lesson > 0}<a href="#{lessons[lesson-1].id}">← {lessons[lesson-1].name}</a>{/if}
			{#if lesson < lessons.length - 1}
				<a href="#{lessons[lesson+1].id}">Next · {lessons[lesson+1].name} →</a>
			{:else}
				<a href="#job-folder">Explore the starter kit →</a>
			{/if}
		</div>
	</div>
</section>

<style>
	.workshop h2 { margin: 0 0 .75rem; }
	.workshop p { margin: 0; color: var(--prose); line-height: 1.55; }
	.book { margin-top: 1.75rem; background: var(--panel); border: 1px solid var(--line); }
	nav { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); border-bottom: 1px solid var(--line); }
	.book a { color: var(--cream); text-decoration: none; display: flex; align-items: center; min-height: 48px; }
	.book nav a { gap: .7rem; justify-content: center; min-height: 62px; font: 550 var(--text-h4) var(--display); scroll-margin-top: 1.5rem; }
	nav a + a { border-left: 1px solid var(--line); }
	nav span, .label, .paper span, .turn, li span, small { font: var(--text-xs)/1.45 var(--mono); }
	nav span { color: var(--accent); }
	.book nav [aria-current], .action { background: var(--accent); color: var(--ink); }
	nav [aria-current] span { color: inherit; }
	.lesson { padding: clamp(1rem, 3.6vw, 2.75rem); }
	.label { color: var(--accent); text-transform: uppercase; letter-spacing: .09em; }
	.label span { margin-inline: .45rem; color: var(--muted); }
	.lesson h3 { margin: .6rem 0 1.5rem; font: 550 var(--text-h2)/1.1 var(--display); letter-spacing: -.04em; }
	button { background: transparent; color: inherit; min-height: 46px; border: 0; padding: .7rem 1rem; font: inherit; text-align: left; cursor: pointer; }
	button:focus-visible, a:focus-visible { outline: 3px solid var(--ice); outline-offset: -3px; }
	.stage, .split { display: grid; grid-template-columns: 1.1fr 1fr; gap: clamp(1.2rem, 4vw, 3.5rem); }
	.art { display: grid; place-items: center; background: radial-gradient(color-mix(in srgb, var(--violet) 18%, transparent) 1px,transparent 1.3px) 0 0/15px 15px, var(--plate); }
	.art svg { width: 100%; max-height: 300px; }
	.copy { display: flex; flex-direction: column; align-items: start; justify-content: center; gap: 1.25rem; padding: 1rem 0; }
	.copy strong, .paper strong { display: block; font: 550 var(--text-h2)/1.14 var(--display); letter-spacing: -.04em; margin: .4rem 0 .6rem; }
	.descriptions { display: grid; }
	.descriptions p { grid-area: 1 / 1; }
	.descriptions [aria-hidden=true] { visibility: hidden; }
	.action { font-weight: 600; font-size: var(--text-md); }
	.action span { font-size: var(--text-xs); margin-right: .5rem; }
	.steps, .modes { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); margin-top: 1.6rem; }
	.steps button { border-top: 3px solid var(--line); font-weight: 550; }
	.steps small, li small { display: block; color: var(--muted); margin-top: .3rem; }
	button[aria-pressed=true] { color: var(--accent); background: var(--selected); border-color: var(--accent); }
	.turn { border-top: 1px solid var(--line); display: flex; justify-content: space-between; padding: .25rem clamp(1rem,3.6vw,2.75rem); }
	.turn a:last-child { margin-left: auto; color: var(--accent); }
	.split { margin-top: 1.5rem; gap: 1.5rem; }
	.list { display: grid; align-content: center; }
	.list button { border-bottom: 1px solid var(--line); border-left: 3px solid transparent; font: var(--text-md) var(--mono); }
	.list [aria-pressed=true] { border-left-color: var(--accent); }
	.paper { padding: clamp(1rem, 3.5vw, 2.5rem); background: color-mix(in srgb, var(--accent) 55%, white); color: var(--ink); display: grid; align-content: center; overflow-wrap: anywhere; }
	.paper span { text-transform: uppercase; letter-spacing: .08em; }
	.paper strong { font-size: var(--text-h3); }
	.workshop .paper p { color: inherit; }
	.paper small { margin-top: 1rem; }
	.modes { grid-template-columns: 1fr 1fr; }
	.modes button { border-bottom: 2px solid var(--line); text-align: center; }
	.modes [aria-pressed=true] { border-color: var(--accent); }
	ul { padding: 0; margin: 0; list-style: none; }
	.workshop li { display: flex; justify-content: space-between; align-items: center; gap: .5rem; border-top: 1px solid var(--line); padding: .7rem 0; line-height: 1.25; }
	li span { white-space: nowrap; color: var(--done); }
	li.aside, li.aside span { color: var(--muted); }
	fieldset { min-width: 0; margin: 1.75rem 0 0; padding: 0; border: 0; }
	legend { padding: 0 0 .75rem; font: 550 var(--text-h4)/1.4 var(--display); }
	label { display: flex; align-items: center; gap: .9rem; min-height: 48px; padding-inline: .7rem; border-top: 1px solid var(--line); cursor: pointer; }
	label:has(:checked) { background: var(--selected); }
	input { flex-shrink: 0; width: 1.15rem; height: 1.15rem; margin: 0; accent-color: var(--accent); }
	.feedback { padding-top: .85rem; }
	.feedback strong { color: var(--accent); }
	.workshop .score { margin: 2rem 0 1rem; font: 550 var(--text-h3) var(--display); }
	@media (hover:hover) {
		.book nav a:not([aria-current]):hover, button:not(.action):hover, label:hover { background: var(--charcoal); }
		.action:hover { background: var(--cream); }
		.turn a:hover { text-decoration: underline; }
	}
	@media (max-width: 760px) {
		.book nav a { flex-direction: column; font-size: var(--text-sm); gap: .15rem; }
		.stage, .split { grid-template-columns: minmax(0,1fr); gap: 1rem; }
		.art svg { max-height: 190px; }
		.copy { gap: .75rem; padding: 0; }
		.steps { grid-template-columns: 1fr 1fr; gap: .35rem; margin-top: 1rem; }
		.steps button, .modes button { padding: .6rem .35rem; font-size: var(--text-md); }
		.steps small { display: none; }
		.list { display: flex; flex-wrap: wrap; gap: .3rem; }
		.list button { padding: .4rem; font-size: var(--text-sm); }
		.paper { min-height: 9rem; }
		.workshop li { font-size: var(--text-md); }
		li small, li span { font-size: var(--text-xs); overflow-wrap: anywhere; }
		.turn { font-size: var(--text-xs); }
	}
	@media (prefers-reduced-motion: no-preference) {
		.tool { animation: enter .28s ease-out both; }
		@keyframes enter { from { opacity: 0; transform: translateY(6px); } }
	}
</style>
