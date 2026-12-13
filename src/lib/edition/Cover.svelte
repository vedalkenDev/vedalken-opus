<script lang="ts">
	import Blueprint from './Blueprint.svelte';
	import Bearing from './Bearing.svelte';

	let { slug }: { slug: string } = $props();
</script>

<div class="plate {slug}" aria-hidden="true">
	{#if slug === 'plancheck'}
		<div class="plan"><Blueprint /></div>
		<div class="leader"></div>
		<div class="border"></div>
		<div class="stamp">A–01　 /　 Illustration</div>
		<div class="word">PlanCheck</div>
		<div class="sub">Drawing review　 /　 South Africa</div>
	{:else if slug === 'toolmac'}
		<div class="stamp">Industrial supplies　 /　 Est. 1971</div>
		<div class="word">Toolmac</div>
		<div class="part"><Bearing /></div>
		<div class="strip"></div>
	{:else if slug === 'ai-training'}
		<div class="stamp">AI agents　 /　 Workshop archive</div>
		<div class="stack">
			<div class="slide one"><img loading="lazy" decoding="async" fetchpriority="low" src="/work/ai-training/chatbot-to-coworker.webp" alt="" /></div>
			<div class="slide two"><img loading="lazy" decoding="async" fetchpriority="low" src="/work/ai-training/show-and-tell.webp" alt="" /></div>
		</div>
	{:else}
		<img loading="lazy" decoding="async" fetchpriority="low" class="sky" src="/work/ascii-image-generator/before-seahorse.webp" alt="" />
		<img loading="lazy" decoding="async" fetchpriority="low" class="sky cells" src="/work/ascii-image-generator/after-seahorse.webp" alt="" />
		<div class="shade"></div>
		<div class="word">Cosmic Archive<br /><span>ASCII</span></div>
		<div class="stamp">Seahorse　 /　 Large Magellanic Cloud</div>
	{/if}
</div>

<style>
	.plate { content-visibility: auto; position: relative; overflow: hidden; isolation: isolate; container-type: inline-size; aspect-ratio: 2.32; color: #fff; }
	.plate :global(svg), img { display: block; width: 100%; }
	.stamp, .sub, .word { position: absolute; margin: 0; }
	.stamp, .sub { font: clamp(10px,1.09cqw,15px)/1.3 var(--mono); letter-spacing: .07em; text-transform: uppercase; }
	.stamp { left: 5%; top: 10%; }
	.word { font: 600 8.8cqw/.93 var(--display); letter-spacing: -.075em; }
	.plancheck { aspect-ratio: 1.15; background-color: #163b9a; background-image: linear-gradient(100deg, #102c7aaa, transparent 75%),linear-gradient(90deg,#a6d9ff1c 1px,transparent 1px); background-size: auto, 2.1% 100%; }
	.plancheck::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(#a6d9ff20 0 1px,transparent 1px 2.1cqw); }
	.border { position: absolute; inset: 4% 1.8%; border: 1px solid #d4ecff60; }
	.plan { position: absolute; width: 92%; right: -11%; top: -6%; color: #c7e7ff; transform: rotate(-13deg); }
	.plancheck .word { bottom: 15%; left: 4.7%; font-weight: 550; font-size: 14cqw; text-shadow: 0 0 12px #133485; }
	.plancheck .sub { bottom: 7%; left: 5%; font-size: 2.6cqw; }
	.plancheck .stamp { top: 6%; background: #133485; padding: .2em; font-size: 2.5cqw; }
	.leader { position: absolute; width: 1px; top: 0; left: 57%; height: 100%; background: #ffce8c; opacity: 0; }
	.toolmac { background: #ff6322; color: #171411; aspect-ratio: 1.13; }
	.toolmac .word { top: 16%; left: 3.6%; font: 950 21.3cqw/.88 Inter, sans-serif; letter-spacing: -.063em; transform-origin: left top; transform: scaleY(1.21); }
	.toolmac .stamp, .ai-training .stamp { top: 6%; font-size: clamp(9px,1.85cqw,14px); }
	.part { position: absolute; width: 83%; right: -6%; top: 35%; filter: drop-shadow(-2cqw 4cqw 2cqw #4b170455); }
	.strip { position: absolute; left: 5%; bottom: 6%; width: 14%; height: 4%; background: repeating-linear-gradient(-60deg,#171411 0 .75cqw, transparent .75cqw 1.45cqw); }
	.ai-training { background: #b7a9ed; aspect-ratio: 1.18; color: #221c32; }
	.stack { position: absolute; inset: 17% 17% auto; }
	.slide { aspect-ratio: 16 / 9; position: relative; box-shadow: 0 1px #f7f5ed,0 3px #898698,0 5px #faf8eb,0 7px #9896a8,0 9px #d8d4cb, 0 3cqw 5cqw #1e142b70; background: #161319; }
	.one { transform: rotate(-6deg) translate(-10%,-5%); }
	.two { position: absolute; inset: 0; transform: rotate(5deg) translate(14%,77%); }
	.ascii-image-generator { background: #111; }
	.sky { position: absolute; inset: 0; height: 100%; object-fit: cover; object-position: 50% 52%; }
	.cells { clip-path: inset(0 0 0 53%); }
	.shade { position: absolute; inset: 0; background: linear-gradient(90deg,#04050bd9,transparent 76%); }
	.ascii-image-generator .word { top: 29%; left: 5%; font: 5.5cqw/1 var(--mono); letter-spacing: -.085em; }
	.ascii-image-generator .word span { font: 700 14cqw/.92 var(--display); }
	@media (prefers-reduced-motion:no-preference) {
		.plan, .slide, .part, .sky { transition: transform .65s cubic-bezier(.2,.7,.2,1); }
		:global(a:is(:hover,:focus-visible)) .plan { transform: rotate(-9deg) scale(1.04); }
		:global(a:is(:hover,:focus-visible)) .leader { animation: sweep 1.5s ease-out; }
		@keyframes sweep { 0% { left: 45%; } 12%,80% { opacity: .8; } to { left: 97%; } }
		:global(a:is(:hover,:focus-visible)) .two { transform: rotate(7deg) translate(15%,82%); }
		:global(a:is(:hover,:focus-visible)) .one { transform: rotate(-11deg) translate(-10%,-4%); }
		:global(a:is(:hover,:focus-visible)) .sky { transform: scale(1.06); }
	}
	@media(min-width:761px) {
		.toolmac { aspect-ratio: 2.32; }
		.toolmac .word { top: 33%; left: 4.4%; font-size: 11.8cqw; }
		.toolmac .stamp { top: 10%; }
		.part { width: 53%; right: -10%; top: 5%; }
		.strip { bottom: 10%; }
	}
	@media(max-width:700px) {
		.ascii-image-generator { aspect-ratio: 1.25; }
		.ascii-image-generator .word { top: 43%; font-size: 9cqw; }
		.ascii-image-generator .word span { font-size: 24cqw; }
		.stamp { font-size: 2.5cqw; }
	}
</style>
