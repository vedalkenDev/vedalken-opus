<script lang="ts">
	import source from '#lib/design/tokens.css?raw';
	import { components } from '#lib/design/components.ts';
	import { accents, grounds } from '#lib/edition/accent.ts';
	import Button from '#lib/components/Button.svelte';
	import CaseMetric from '#lib/components/CaseMetric.svelte';
	import Swap from '#lib/components/Swap.svelte';
	import Cover from '#lib/edition/Cover.svelte';

	// Read from the stylesheet itself, so this page can't disagree with the site.
	const groups = [...source.split(':root {')[1].matchAll(/\/\* (\w+): (.+?) \*\/([^/]*)/g)].map(([, name, note, body]) => ({
		name, note, tokens: [...body.matchAll(/(--[\w-]+): (.+);/g)].map(([, token, value]) => ({ token, value }))
	}));
	const group = (name: string) => groups.find((item) => item.name === name)!;

	let copied = $state(false);
	let run = $state(false);
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

{#snippet heading(name: string, title = name)}
	<h2>{title}</h2>
	<p class="note">{group(name).note}</p>
{/snippet}

<div class="archive-page">
	<h1>Design system</h1>
	<p class="lead">Every value and part this site is made of. The values come straight from tokens.css.</p>

	<section>
		{@render heading('Colour')}
		<div class="swatches">
			{#each group('Colour').tokens as { token, value }}<div><i style:background="var({token})"></i><code>{token}</code><small>{value}</small></div>{/each}
		</div>
	</section>

	<section>
		{@render heading('Visor')}
		<div class="swatches">
			{#each group('Visor').tokens as { token, value }}<div><i style:background="var({token})"></i><code>{token}</code><small>{value}</small></div>{/each}
		</div>
		<p class="note">{group('Light').note}</p>
		{#each group('Light').tokens as { token }}<div class="strip" style:background="var({token})"></div><code>{token}</code>{/each}
	</section>

	<section>
		<h2>Project colours</h2>
		<p class="note">Each project owns a ground for its poster and an accent for its text. They live in accent.ts. Put <code>paint(slug)</code> on an element’s style to use them inside it.</p>
		<div class="swatches">
			{#each Object.keys(accents) as slug}<div><i style:background={grounds[slug]}><b style:background={accents[slug]}></b></i><code>{slug}</code><small>{grounds[slug]} · {accents[slug]}</small></div>{/each}
		</div>
	</section>

	<section>
		{@render heading('Font')}
		{#each group('Font').tokens as { token }}<p class="face" style:font-family="var({token})">Check the plan before council does. <code>{token}</code></p>{/each}
	</section>

	<section>
		{@render heading('Text')}
		{#each group('Text').tokens.toReversed() as { token, value }}
			<div class="size"><span style:font-size="var({token})" class:display={/h\d$/.test(token)}>Neomedic</span><code>{token}</code><small>{value}</small></div>
		{/each}
	</section>

	<section>
		{@render heading('Ease', 'Motion')}
		<p class="note">{group('Time').note} Reduced motion removes movement and keeps fades.</p>
		<div class="track">
			{#each group('Ease').tokens as { token }}<div><code>{token}</code><span class:run><i style:transition-timing-function="var({token})"></i></span></div>{/each}
		</div>
		<Button onclick={() => run = !run}>Move them</Button>
		<dl>{#each [...group('Time').tokens, ...group('Radius').tokens, ...group('Size').tokens] as { token, value }}<div><dt><code>{token}</code></dt><dd>{value}</dd></div>{/each}</dl>
	</section>

	<section>
		<h2>Parts</h2>
		<div class="demo">
			<Button primary>Primary</Button><Button>Secondary</Button><Button disabled>Disabled</Button>
			<Button onclick={() => copied = !copied}><Swap text={copied ? 'Copied' : 'Copy email'} tick={copied} align="center" /></Button>
		</div>
		<div class="covers">{#each ['neomedic', 'ai-training', 'plancheck'] as slug}<Cover {slug} />{/each}</div>
		<CaseMetric title="Homepage load time" before={12} after={0.5} unit="seconds" context="An example of the before and after chart, using Toolmac’s reported figures." />
		<dl class="parts">{#each components as { name, use }}<div><dt>{name}</dt><dd>{use}</dd></div>{/each}</dl>
	</section>
</div>

<style>
	section { margin-top: clamp(3rem, 6vw, 5.5rem); border-top: 1px solid var(--line); }
	.lead { font-size: var(--text-lead); color: var(--muted); max-width: 46ch; }
	.note { color: var(--muted); max-width: 62ch; margin: 0 0 1.5rem; }
	code, small { font: var(--text-xs)/1.5 var(--mono); color: var(--muted); overflow-wrap: anywhere; }
	.swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: 1.25rem 1rem; }
	.swatches div { display: grid; }
	.swatches i { display: grid; place-items: end; height: 5.5rem; margin-bottom: .5rem; box-shadow: inset 0 0 0 1px var(--line); }
	.swatches b { width: 2.25rem; height: 2.25rem; }
	.swatches code { color: var(--cream); }
	.swatches + .note { margin-top: 2rem; }
	.strip { height: 1.25rem; margin-top: 1rem; }
	.face { font-size: var(--text-h2); margin: .6rem 0; }
	.size { display: flex; align-items: baseline; flex-wrap: wrap; gap: .25rem 1.25rem; padding: .6rem 0; border-bottom: 1px solid var(--line); line-height: 1.15; }
	.size span { margin-right: auto; }
	.size .display { font-family: var(--display); font-weight: 600; letter-spacing: -.045em; }
	.track { margin-bottom: 1.25rem; }
	.track div { display: grid; grid-template-columns: 8rem 1fr; align-items: center; min-height: var(--tap); }
	.track span { container-type: inline-size; height: 1.5rem; margin-right: 3rem; }
	.track i { display: block; width: 1.5rem; height: 1.5rem; background: var(--ice); }
	.track .run i { transform: translateX(calc(100cqw - 1.5rem)); }
	@media (prefers-reduced-motion: no-preference) { .track i { transition: transform 700ms; } }
	.demo { display: flex; flex-wrap: wrap; gap: .75rem; margin: 1.5rem 0; }
	.covers { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 1rem; margin-bottom: 2rem; }
	dl { margin: 1.5rem 0 0; }
	dl div { display: grid; grid-template-columns: minmax(8rem, 1fr) 3fr; gap: 1rem; padding: .7rem 0; border-top: 1px solid var(--line); }
	dt { font-weight: 600; }
	dd { margin: 0; color: var(--muted); }
</style>
