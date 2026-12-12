<script lang="ts">
	import { onDestroy } from 'svelte';
	const loop = [
		{ title: 'Observe', text: 'Read the brief and the files needed for the job.', signal: 'BRIEF + CLIENT FILES', result: 'Context gathered' },
		{ title: 'Think', text: 'Decide on a plan and the next useful action.', signal: 'GOAL → PLAN', result: 'Next step chosen' },
		{ title: 'Act', text: 'Use tools to carry out the work, such as drafting or editing.', signal: 'TOOLS → DRAFT', result: 'Work in progress' },
		{ title: 'Check', text: 'Compare the result with the goal. If it falls short, continue the loop.', signal: 'DRAFT ↔ BRIEF', result: 'Review before handover' }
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
		activeLoop = 0;
		playing = true;
		timer = setInterval(() => {
			if (activeLoop >= loop.length - 1) { stopPlayback(); return; }
			activeLoop += 1;
		}, 1800);
	}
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

<section class="workshop" aria-labelledby="workshop-title">
	<h2 id="workshop-title">Try the training</h2>
	<p>These are the exercises from the two sessions. Work through them in order, or jump to the part you need.</p>

	<section class="lesson" aria-labelledby="loop-title">
		<div class="label">Session one · Agent loop</div>
		<h3 id="loop-title">What does an agent actually do?</h3>
		<p>Follow a brief as it becomes a reviewed draft. Play the sequence or select any step.</p>
		<div class="options steps" role="group" aria-label="Explore the agent loop">
			{#each loop as step, i}
				<button type="button" aria-pressed={activeLoop === i} onclick={() => selectLoop(i)}>
					<span aria-hidden="true">{i + 1}</span>{step.title}
				</button>
			{/each}
		</div>
		<div class="track" aria-hidden="true"><div style:transform="scaleX({(activeLoop + 1) / loop.length})"></div></div>
		<div class="split process">
			{#key activeLoop}
				<svg class="process-graphic" viewBox="0 0 220 92" aria-hidden="true">
					{#if activeLoop === 0}
						<path class="draw" d="M42 14h49l12 12v50H42z M91 14v13h12 M53 39h38 M53 48h38 M53 57h27"/><path class="signal" d="M117 47h48m-9-8 9 8-9 8"/><rect x="174" y="32" width="28" height="30" rx="2"/>
					{:else if activeLoop === 1}
						<rect x="13" y="31" width="44" height="30" rx="2"/><path class="draw" d="M57 46h35m0 0 22-23h37m-59 23 22 23h37"/><rect x="152" y="10" width="55" height="26" rx="2"/><rect x="152" y="56" width="55" height="26" rx="2"/>
					{:else if activeLoop === 2}
						<path class="draw" d="M49 12h96v68H49z M61 28h43 M61 39h69 M61 50h52 M61 61h34"/><path class="signal" d="M137 66l29-29 9 9-29 29-13 4z M159 44l9 9"/>
					{:else}
						<path class="draw" d="M37 12h88v68H37z M49 28h45 M49 39h55 M49 50h33"/><circle cx="153" cy="51" r="25"/><path class="signal" d="m141 51 8 8 17-18"/>
					{/if}
				</svg>
			{/key}
			<div class="readout" aria-live="polite">
				<span>{loop[activeLoop].signal}</span>
				<strong>{loop[activeLoop].result}</strong>
				<p>{loop[activeLoop].text}</p>
			</div>
		</div>
		<button class="action" type="button" onclick={playing ? stopPlayback : playLoop}>{playing ? 'Pause sequence' : 'Play sequence'} <span aria-hidden="true">{playing ? 'Ⅱ' : '→'}</span></button>
	</section>

	<section class="lesson" aria-labelledby="brief-title">
		<div class="label">Session one · Briefing</div>
		<h3 id="brief-title">Brief it like a contract</h3>
		<p>A useful brief names the goal, inputs, limits, output and what “done” means. Select each part to see a worked example.</p>
		<div class="split">
			<div class="list" role="group" aria-label="Explore a sample brief">
				{#each brief as part, i}
					<button type="button" aria-pressed={briefPart === i} onclick={() => (briefPart = i)}>{part.label}</button>
				{/each}
			</div>
			<div class="readout" aria-live="polite">
				<span>{brief[briefPart].label}</span>
				<strong>{brief[briefPart].example}</strong>
			</div>
		</div>
	</section>

	<section class="lesson" aria-labelledby="context-demo-title">
		<div class="label">Session two · Context</div>
		<h3 id="context-demo-title">Give the agent a map, not the whole history</h3>
		<p>Try the same competitor scan two ways and watch which files stay in front of the agent.</p>
		<div class="options" role="group" aria-label="Compare approaches">
			<button type="button" aria-pressed={contextMode === 'chat'} onclick={() => (contextMode = 'chat')}>01 / Long chat</button>
			<button type="button" aria-pressed={contextMode === 'folder'} onclick={() => (contextMode = 'folder')}>02 / Focused folder</button>
		</div>
		<ul class="context">
			{#each contextItems as item}
				{@const aside = contextMode === 'folder' && !item.needed}
				<li class:aside>
					<div><strong>{item.label}</strong><small>{item.detail}</small></div>
					<span>{aside ? 'set aside' : 'in context'}</span>
				</li>
			{/each}
		</ul>
		<div class="readout" aria-live="polite">
			<strong>{contextMode === 'chat' ? 'The context can keep growing' : 'Read what this task needs'}</strong>
			<p>{contextMode === 'chat' ? 'A long conversation and unused tool definitions can add context to later requests. What gets sent depends on the tool and session.' : 'Start a fresh task, consult the job map, then load the research instructions and relevant inputs. Less unnecessary context can reduce token use.'}</p>
		</div>
		<p class="note">This is a conceptual comparison. Actual savings depend on the tool, conversation and files used.</p>
	</section>

	<section class="lesson" aria-labelledby="folders-title">
		<div class="label">Session two · Job folders</div>
		<h3 id="folders-title">Give each job a map</h3>
		<p>Select a folder from the starter kit to see what goes in it.</p>
		<div class="split">
			<div class="list files" role="group" aria-label="Starter kit folders">
				{#each folders as item, i}
					<button type="button" aria-pressed={folder === i} onclick={() => (folder = i)}>{item.path}</button>
				{/each}
			</div>
			<div class="readout" aria-live="polite">
				<span>{folders[folder].path}</span>
				<strong>{folders[folder].purpose}</strong>
			</div>
		</div>
	</section>

	<section class="lesson" aria-labelledby="quiz-title">
		<div class="label">Three questions</div>
		<h3 id="quiz-title">Check your understanding</h3>
		<p>You can change an answer at any point.</p>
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
	</section>
</section>

<style>
	.workshop { margin-top: clamp(4rem,8vw,6.5rem); }
	h2 { margin: 0 0 1rem; }
	h3 { margin: .75rem 0; font-size: clamp(1.45rem,2.6vw,1.9rem); line-height: 1.15; max-width: 26ch; }
	p { max-width: 60ch; margin: 0; color: #c7d3e5; }
	.lesson { margin-top: clamp(2.5rem,5vw,4rem); padding-top: 1.25rem; border-top: 1px solid var(--line); }
	.label, .readout > span { font: .8rem/1.5 var(--mono); color: var(--accent); }

	button { min-height: 48px; padding: .6rem 1rem; border: 1px solid var(--line); background: none; color: var(--muted); font: .88rem/1.4 var(--mono); text-align: left; cursor: pointer; }
	button:hover { color: var(--cream); border-color: var(--muted); }
	button[aria-pressed=true] { color: var(--cream); border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
	.action { margin-top: 1.5rem; color: var(--cream); }
	.action span { margin-left: .5rem; }

	.options { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,11rem),1fr)); gap: .75rem; margin-top: 1.75rem; }
	.options.steps { grid-template-columns: repeat(4,minmax(0,1fr)); }
	.steps span { margin-right: .75rem; color: var(--accent); }
	.track { height: 2px; margin-top: .75rem; background: var(--line); }
	.track div { height: 100%; background: var(--accent); transform-origin: left; }

	.split { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 1.5rem clamp(1.5rem,5vw,3rem); margin-top: 1.75rem; }
	.process { align-items: center; }
	.process-graphic { display: block; width: 100%; max-height: 10rem; fill: none; stroke: var(--muted); stroke-width: 1.3; }
	.process-graphic .signal { stroke: var(--accent); stroke-width: 2; }
	.list { display: grid; }
	.list button { border-width: 1px 0 0; border-color: var(--line); padding-inline: .75rem; overflow-wrap: anywhere; }
	.list button:last-child { border-bottom-width: 1px; }
	.list button[aria-pressed=true] { box-shadow: inset 2px 0 var(--accent); }

	.readout { display: grid; align-content: start; gap: .6rem; }
	.readout > span { overflow-wrap: anywhere; }
	.readout strong { font: 550 clamp(1.15rem,2vw,1.4rem)/1.35 var(--display); letter-spacing: -.02em; text-wrap: pretty; }
	.process .readout { min-height: 11rem; align-content: center; }

	.context { list-style: none; margin: 1.75rem 0; padding: 0; border-bottom: 1px solid var(--line); }
	.context li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .85rem 0; border-top: 1px solid var(--line); line-height: 1.5; }
	.context strong, .context small { display: block; }
	.context strong { font-weight: 550; }
	.context small, .context span { font: .8rem/1.5 var(--mono); color: var(--muted); }
	.context small { overflow-wrap: anywhere; }
	.context span { flex-shrink: 0; color: var(--accent); }
	.context .aside { opacity: .65; }
	.context .aside span { color: var(--muted); }
	.note { margin-top: 1rem; font-size: .88rem; color: var(--muted); }

	fieldset { min-width: 0; margin: 2rem 0 0; padding: 0; border: 0; }
	legend { padding: 0 0 .75rem; font: 550 1.15rem/1.4 var(--display); }
	label { display: flex; align-items: center; gap: .9rem; min-height: 48px; border-top: 1px solid var(--line); cursor: pointer; }
	label:hover { color: var(--accent); }
	input { flex-shrink: 0; width: 1.15rem; height: 1.15rem; margin: 0; accent-color: var(--accent); }
	.feedback { padding: .85rem 0 0; border-top: 1px solid var(--line); }
	.feedback strong { color: var(--accent); }
	.score { margin-top: 2rem; font: 550 1.4rem var(--display); color: var(--cream); }

	@media (max-width: 600px) {
		.options.steps { grid-template-columns: repeat(2,minmax(0,1fr)); }
		.split { grid-template-columns: minmax(0,1fr); }
		.process-graphic { max-height: 8rem; }
		.process .readout { min-height: 9.5rem; align-content: start; }
	}
	@media (prefers-reduced-motion: no-preference) {
		.track div { transition: transform 500ms cubic-bezier(.16,1,.3,1); }
		.context li { transition: opacity 220ms; }
		.process-graphic .draw { stroke-dasharray: 400; stroke-dashoffset: 400; animation: trace-draw 700ms ease-out forwards; }
		.process-graphic .signal { animation: signal-in 500ms 180ms ease-out both; }
		@keyframes trace-draw { to { stroke-dashoffset: 0; } }
		@keyframes signal-in { from { opacity: 0; } to { opacity: 1; } }
	}
</style>
