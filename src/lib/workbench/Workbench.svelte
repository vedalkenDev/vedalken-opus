<script lang="ts">
	import { tick } from 'svelte';
	import { jobs, stages, changesNeeded, newRun } from './jobs.ts';
	import Proof from './Proof.svelte';

	let selected = $state(0);
	let runs = $state(jobs.map(() => newRun()));
	let run = $derived(runs[selected]);
	let job = $derived(jobs[selected]);
	let source = $derived(job.sources[run.source]);
	let playing = $state(false);
	let original = $state(false);
	let note = $state(-1);
	let proof: HTMLDivElement;
	let panel: HTMLDivElement;
	let remaining = $derived(changesNeeded(run));
	const revised = $derived(run.stage >= 4 && !original);
	const layer = $derived(run.stage === 2 ? run.progress : 3);
	const value = $derived(revised && run.updated ? job.sources[0].value : source.value);
	const caption = $derived(run.stage < 2 ? 'Reference template' : run.stage === 2 && layer < 3 ? 'In progress' :
		revised ? (remaining ? 'Revision' : 'Corrected proof') : 'First draft');

	$effect(() => {
		if (!playing || run.stage !== 2 || run.progress === 3) return;
		const timer = setTimeout(advance, 950);
		return () => clearTimeout(timer);
	});

	function advance() {
		if (run.progress < 3) run.progress++;
		if (run.progress === 3) playing = false;
	}

	function choose(index: number) {
		playing = false;
		original = false;
		note = -1;
		selected = index;
	}

	function locate(index: number) {
		note = note === index ? -1 : index;
		if (note >= 0 && proof.getBoundingClientRect().top < 0) proof.scrollIntoView({ block: 'center' });
	}

	async function go(stage: number) {
		playing = false;
		original = false;
		note = -1;
		run.stage = stage;
		await tick();
		panel.focus({ preventScroll: true });
		if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
	}

	function launch() {
		run.progress = 0;
		void go(2);
		playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function download() {
		const svg = proof.querySelector('svg');
		if (!svg || original || remaining) return;
		const file = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
		const link = document.createElement('a');
		link.href = URL.createObjectURL(file);
		link.download = job.id + '-proof.svg';
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	}
</script>

<section id="workbench" aria-labelledby="bench-heading">
	<div class="heading">
		<h2 id="bench-heading">Agent workbench</h2>
		<p>Pick a file for the agent to work from. Then check the draft before you sign it off. These jobs are fictional and run in your browser without calling an AI service.</p>
	</div>
	<div class="bench">
		<div class="jobs" role="group" aria-label="Choose a job">
			{#each jobs as item, i}
				<button aria-pressed={selected === i} onclick={() => choose(i)}>
					<span class="number" aria-hidden="true">0{i+1}</span> {item.label}
					{#if runs[i].stage === 5}<span aria-label="Completed" class="done">✓</span>{/if}
				</button>
			{/each}
		</div>
		<div class="panel" bind:this={panel} tabindex="-1" role="group" aria-label="{job.label} · {stages[run.stage]}">
			<ol class="stages" aria-label="Job progress">
				{#each stages as label, i}
					<li aria-current={run.stage === i ? 'step' : undefined} class:past={run.stage > i}>{label}</li>
				{/each}
			</ol>
			<div class="surface">
				<div class="desk">
					<div class="proof" class:square={job.id === 'radio'} bind:this={proof}>
						{#key job.id}
							<Proof {job} {value} {layer} {note} layout={revised && run.layout} copy={revised && run.copy} />
						{/key}
						{#if layer < 2}
							<div class="extract">
								<small>{source.name}</small>
								{#if layer === 0}
									<strong>Ready to read</strong>
								{:else}
									<strong>{job.id === 'market' ? 'R' : ''}{source.value}</strong>
									<span>{source.note}</span>
								{/if}
							</div>
						{/if}
					</div>
					<div class="label"><span>{job.client}</span><span>{caption}</span></div>
				</div>
				<div class="controls">
					{#if run.stage === 0}
						<h3>{job.title}</h3>
						<p>{job.brief}</p>
						<p class="note">{job.spec}</p>
						<button class="primary" onclick={() => go(1)}>Inspect files →</button>
					{:else if run.stage === 1}
						<h3>Choose the source</h3>
						<p>Both files contain a {job.id === 'market' ? 'price' : job.id === 'radio' ? 'time' : 'route'}. Which should the agent use?</p>
						{#each job.sources as file, i}
							<button class="file" aria-pressed={run.source === i} onclick={() => {
								if (run.source !== i) runs[selected] = { ...newRun(), stage: 1, source: i };
							}}>
								<strong>{file.name}</strong>
								<span>{file.note}</span>
							</button>
						{/each}
						<button class="primary" onclick={launch}>Run simulation →</button>
					{:else if run.stage === 2}
						<h3>Assemble the draft</h3>
						<p class="filename">{source.name}</p>
						<ol class="log" aria-live="polite">
							{#each job.operations as line, i}
								<li class:complete={run.progress > i}><span>{run.progress > i ? '✓' : '0'+(i+1)}</span>{line}</li>
							{/each}
						</ol>
						{#if run.progress === 3}
							<button class="primary" onclick={() => go(3)}>Review draft →</button>
						{:else}
							<button class="primary" onclick={() => playing = !playing}>{playing ? 'Pause' : 'Play'}</button>
							<button onclick={() => { playing = false; advance(); }}>Step forward</button>
							<button onclick={() => { playing = false; run.progress = 3; }}>Finish run</button>
						{/if}
					{:else if run.stage === 3}
						<h3>Review notes</h3>
						{#if run.source !== 0}
							<p class="warning">Outdated source. The draft uses {source.value}. The current file says {job.sources[0].value}.</p>
						{/if}
						{#each job.checks as check, i}
							<button class="annotation" aria-pressed={note === i} onclick={() => locate(i)}>
								<strong>{i+1} / {check.issue}</strong>
								<span>{check.reason}</span>
								<small>{note === i ? 'Hide on proof' : 'Locate on proof'}</small>
							</button>
						{/each}
						<button class="primary" onclick={() => go(4)}>Direct revisions →</button>
					{:else if run.stage === 4}
						<h3>Make the corrections</h3>
						<p>Turn a change on or off to see what it does to the proof.</p>
						{#if run.source !== 0}
							<label><input type="checkbox" bind:checked={run.updated} />Use {job.sources[0].name}</label>
						{/if}
						<label><input type="checkbox" bind:checked={run.layout} />{job.checks[0].action}</label>
						<label><input type="checkbox" bind:checked={run.copy} />{job.checks[1].action}</label>
						<p class="result" role="status">{remaining ? remaining + (remaining === 1 ? ' change left' : ' changes left') : 'Ready to sign off'}</p>
						<button class="primary" disabled={remaining > 0} onclick={() => go(5)}>Approve proof →</button>
					{:else}
						<h3>Ready for handover</h3>
						<div class="compare" role="group" aria-label="Compare proofs">
							<button aria-pressed={original} onclick={() => original = true}>First draft</button>
							<button aria-pressed={!original} onclick={() => original = false}>Corrected</button>
						</div>
						<p>{job.handoff}</p>
						{#if run.updated}<p class="note">Source corrected from {source.value} to {job.sources[0].value}.</p>{/if}
						<button class="primary" disabled={original} onclick={download}>Save corrected SVG ↓</button>
						{#if original}<p class="note">Select Corrected to save the final artwork.</p>{/if}
					{/if}
					<div class="utilities">
						{#if run.stage > 0}
							<button onclick={() => go(run.stage - 1)}>← {stages[run.stage - 1]}</button>
							<button onclick={() => { runs[selected] = newRun(); void go(0); }}>Reset job</button>
						{/if}
					</div>
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	section { margin-top: clamp(3.5rem, 7vw, 7rem); scroll-margin-top: 1.25rem; }
	.heading, .jobs, .label, .utilities, .compare { display: flex; align-items: center; }
	.heading { justify-content: space-between; gap: 1rem; margin-bottom: 1.8rem; }
	h2 { margin: 0; font: 550 clamp(2rem, 4.3vw, 4rem)/1.03 var(--display); letter-spacing: -.055em; }
	p { color: var(--muted); line-height: 1.5; margin: .9rem 0; }
	.heading p { max-width: 43ch; margin: 0; }
	.bench { border: 1px solid #384151; background: var(--ground); }
	.panel { scroll-margin-top: 1rem; }
	.panel:focus { outline: none; }
	button { background: transparent; color: var(--muted); border: 0; padding: .5rem .8rem; min-height: 44px; font: var(--text-sm)/1.4 var(--mono); cursor: pointer; }
	button:enabled:is(:hover,:focus-visible) { color: white; background-color: #17212b; }
	button:disabled { opacity: .5; cursor: default; }
	.jobs { border-bottom: 1px solid #384151; }
	.jobs button { flex: 1; position: relative; min-height: 64px; font: 500 clamp(1rem,1.6vw,1.3rem)/1.25 var(--display); letter-spacing: -.025em; }
	.jobs button + button { border-left: 1px solid #384151; }
	button[aria-pressed=true] { background: #111a23; color: var(--cream); }
	.jobs button[aria-pressed=true]::before { content: ''; position: absolute; inset: 0 0 auto; height: 3px; background: var(--visor); }
	.number, .done { font: var(--text-xs) var(--mono); color: var(--ice); margin-right: .65rem; }
	.done { color: #84e2bc; margin-inline: .5rem 0; }
	ol { list-style: none; padding: 0; }
	.stages { display: flex; align-items: center; margin: 0; padding: 1.15rem 3%; gap: .75rem; border-bottom: 1px solid var(--line); font: var(--text-xs) var(--mono); color: var(--muted); }
	.stages li { display: flex; align-items: center; gap: .75rem; }
	.stages li:not(:last-child) { flex: 1; }
	.stages li:not(:last-child)::after { content: ''; height: 1px; background: var(--line); flex: 1; }
	.stages .past::after { background: var(--teal); }
	.stages [aria-current] { color: var(--ice); text-decoration: underline; text-underline-offset: .4em; }
	.surface { display: grid; grid-template-columns: minmax(0,1.35fr) minmax(0,1fr); }
	.desk { position: relative; display: grid; place-items: center; min-height: 475px; padding: 3rem 7%; background: radial-gradient(#35404b 0.8px, transparent 1px) center / 14px 14px, #0b1017; }
	.label { position: absolute; background: #0b1017; inset: auto 0 0; justify-content: space-between; gap: .6rem; padding: .6rem 1.2rem; font: var(--text-xs)/1.3 var(--mono); color: var(--muted); }
	.label span:last-child { color: var(--ice); }
	.extract { position: absolute; inset: 0; padding: 8%; background: #0c1622; border: 1px solid #36445a; display: grid; align-content: center; gap: .8rem; color: var(--ice); font: var(--text-sm)/1.4 var(--mono); }
	.extract strong { color: var(--cream); font: 550 clamp(1.5rem,4vw,3rem)/1 var(--display); }
	.extract span { color: var(--muted); }
	.annotation { display: grid; text-align: left; width: 100%; gap: .4rem; padding: .8rem 0; border-bottom: 1px solid var(--line); font: var(--text-md)/1.4 Inter, sans-serif; }
	.annotation strong, .annotation span, .annotation small { padding-inline: .4rem; }
	.annotation small { font: var(--text-xs) var(--mono); color: var(--ice); }
	.annotation[aria-pressed=true] { box-shadow: inset 2px 0 #8efcff; }
	.proof { position: relative; width: 100%; max-width: 560px; box-shadow: 0 8px 24px #0008; }
	.proof.square { max-width: 405px; }
	.proof :global(svg) { display: block; width: 100%; height: auto; }
	.controls { border-left: 1px solid var(--line); padding: clamp(1.6rem,3vw,3rem); align-self: stretch; }
	.controls h3 { margin: 0; font: 550 clamp(1.6rem,2.6vw,2.2rem)/1.08 var(--display); letter-spacing: -.045em; }
	.controls p { font-size: clamp(.95rem,1.15vw,1.05rem); }
	.controls .note, .controls .filename, .controls .result { font: var(--text-sm)/1.6 var(--mono); color: var(--ice); }
	.controls .warning { color: #ffca84; }
	.controls strong { color: var(--cream); }
	.primary { margin-top: .75rem; padding-inline: 1.15rem; color: #07101a; background: var(--cream); }
	.primary:enabled:is(:hover,:focus-visible) { background: var(--ice); color: var(--ground); }
	.file { display: grid; gap: .4rem; width: 100%; text-align: left; padding: .8rem; border-left: 2px solid var(--line); }
	.file span { font: var(--text-md)/1.4 Inter,sans-serif; color: var(--muted); }
	.file[aria-pressed=true] { border-color: var(--ice); }
	.file[aria-pressed=true] strong::before { content: '✓ '; color: var(--ice); }
	.log li, label { display: flex; align-items: center; gap: .8rem; padding: .6rem 0; border-top: 1px solid var(--line); min-height: 44px; font-size: var(--text-md); }
	.log li { color: var(--muted); }
	.log li span { min-width: 2ch; font: var(--text-sm) var(--mono); }
	.log li.complete { color: var(--cream); }
	.log li.complete span { color: #84e2bc; }
	label { cursor: pointer; }
	input { width: 1.2rem; height: 1.2rem; margin: 0; accent-color: var(--ice); flex-shrink: 0; }
	.compare { margin-top: 1rem; }
	.compare button[aria-pressed=true] { box-shadow: inset 0 -2px var(--ice); }
	.utilities { justify-content: space-between; margin: 1rem -.6rem 0; }
	.utilities:empty { display: none; }
	@media(prefers-reduced-motion:no-preference) {
		button { transition: background-color .16s ease, color .16s ease; }
		.proof :global(svg) { animation: print .26s ease-out; }
		@keyframes print { from { clip-path: inset(0 0 100%); } to { clip-path: inset(0); } }
	}
	@media(max-width: 850px) {
		.heading { display: grid; }
		.surface { grid-template-columns: 1fr; }
		.desk { min-height: 0; padding: 1.35rem 7% 3rem; }
		.proof { max-width: 390px; }
		.proof.square { max-width: 290px; }
		.controls { border-left: 0; border-top: 1px solid var(--line); padding: 1.35rem; }
		.jobs button { align-self: stretch; }
		.number { display: none; }
	}
	@media(max-width: 550px) {
		section { margin-inline: -2.5vw; }
		.heading { margin-inline: 2.5vw; }
		.stages { gap: 0; font-size: clamp(.64rem, 2.8vw, .77rem); justify-content: space-between; }
		.stages li:not(:last-child) { flex: none; gap: 0; }
		.stages li:not(:last-child)::after { display: none; }
		.done { position: absolute; top: 1px; right: 4px; font-size: .65rem; }
		.jobs button { font-size: clamp(.85rem, 3.7vw, 1rem); padding: .45rem; min-height: 58px; }
		.label { padding-inline: .85rem; font-size: .67rem; }
		.controls { padding: 1.1rem; }
	}
</style>
