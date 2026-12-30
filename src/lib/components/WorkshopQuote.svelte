<script lang="ts">
	import { onMount } from 'svelte';
	import { paint } from '#lib/edition/accent.ts';
	import ProjectMotion from '#lib/edition/ProjectMotion.svelte';
	import { reducedMotion } from '#lib/spring.ts';

	// Zakes's own words, shortened where there's an ellipsis. Don't reword them.
	const lead = 'honestly reignited my passion'.split(' ');
	const bright = ['reignited', 'my', 'passion'];
	let plate: HTMLElement;
	let state = $state<'still' | 'dim' | 'lit'>('still');

	// The words start readable, and only dim while the plate is still off screen.
	onMount(() => {
		if (reducedMotion() || plate.getBoundingClientRect().top < innerHeight) return;
		state = 'dim';
		const watch = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			state = 'lit';
			watch.disconnect();
		}, { rootMargin: '0px 0px -30% 0px' });
		watch.observe(plate);
		return () => watch.disconnect();
	});
</script>

<figure class={state} style={paint('ai-training')} bind:this={plate}>
	<div class="stamp">Design team　 /　 After the workshops</div>
	<blockquote>
		<p class="lead">“{#each lead as word, i}<span class="word" class:bright={bright.includes(word)} style:--i={i}>{word}</span>{i < lead.length - 1 ? ' ' : ''}{/each}”</p>
		<p class="more">“It gave us a whole new perspective on how we can leverage AI agents to transfer our design processes, automate repetitive tasks, and work smarter and more efficiently. … It has helped me expand my creative abilities, discover new ways of working & has honestly reignited my passion for the day to day work procedures.”</p>
	</blockquote>
	<div class="keys"><ProjectMotion slug="ai-training" featured /></div>
	<figcaption><strong>Zakes Zama</strong>Mid-Level Designer, Cerebro Creative</figcaption>
</figure>

<style>
	figure { container-type: inline-size; position: relative; isolation: isolate; overflow: hidden; margin: 3rem 0; padding: clamp(1.25rem, 3.4vw, 2.5rem); background: var(--plate); color: var(--ink); }
	.stamp { font: var(--text-xs)/1.3 var(--mono); letter-spacing: .07em; text-transform: uppercase; }
	blockquote { margin: 0; }
	p { margin: 0; max-width: none; color: inherit; }
	/* Repeated class: outranks the loose line height the layout sets on running text. */
	.lead.lead.lead { margin-top: clamp(1.25rem, 3cqw, 2.25rem); font: 600 11.2cqw/.94 var(--display); letter-spacing: -.07em; text-wrap: balance; }
	.word { line-height: inherit; }
	.bright { color: var(--violet); }
	.more { width: 52%; margin-top: clamp(1.75rem, 5cqw, 3.75rem); font-size: var(--text-base); line-height: 1.55; text-wrap: pretty; }
	figcaption { margin-top: 1.75rem; font: var(--text-sm)/1.5 var(--mono); }
	strong { display: block; font: 600 var(--text-h3)/1.25 var(--display); letter-spacing: -.035em; }
	.keys { position: absolute; z-index: -1; width: 47cqw; right: -1cqw; bottom: -9cqw; }
	@media (prefers-reduced-motion: no-preference) {
		.dim .word { opacity: .2; }
		.lit .word { animation: ignite .7s calc(var(--i) * 140ms) var(--ease-out) backwards; }
		@keyframes ignite {
			from { opacity: .2; }
			45% { opacity: 1; color: #fff; }
		}
	}
	@media (max-width: 700px) {
		.lead.lead.lead { font-size: 16cqw; }
		.more { width: auto; }
		.keys { position: relative; width: 104cqw; margin: -13cqw -12cqw -17cqw; right: auto; bottom: auto; }
		figcaption { margin-top: 0; }
	}
</style>
