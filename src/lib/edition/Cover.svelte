<script lang="ts">
	import Blueprint from './Blueprint.svelte';
	import ProjectMotion from './ProjectMotion.svelte';

	let { slug }: { slug: string } = $props();
</script>

<div class="plate {slug}">
	{#if slug === 'plancheck'}
		<div class="plan"><Blueprint /></div>
		<div class="stamp">Drawing review　 /　 South Africa</div>
		<div class="word">PlanCheck</div>
	{:else if slug === 'toolmac'}
		<div class="stamp">Industrial supplies　 /　 Est. 1971</div>
		<div class="word">Toolmac</div>
		<div class="strip"></div>
	{:else if slug === 'ai-training'}
		<div class="stamp">Design team　 /　 Workshop 02</div>
		<div class="word">AI agents</div>
	{:else if slug === 'leaflet-to-feed'}
		<div class="stamp">Grocery offers　 /　 Social posts</div>
		<div class="word">Leaflet<br />to feed</div>
	{:else}
		<div class="word">Cosmic Archive<br /><span>ASCII</span></div>
		<div class="stamp">Print studio　 /　 Transit</div>
	{/if}
	<div class="part"><ProjectMotion {slug} featured /></div>
</div>

<style>
	.plate { content-visibility: auto; position: relative; overflow: hidden; isolation: isolate; container-type: inline-size; aspect-ratio: 1.15; color: #fff; }
	.stamp, .word, .part { position: absolute; }
	.stamp, .word { z-index: 1; }
	.stamp { left: 5%; top: 6%; font: clamp(9px,2.25cqw,15px)/1.3 var(--mono); letter-spacing: .07em; text-transform: uppercase; }
	.word { top: 15%; left: 4.3%; font: 600 13cqw/.93 var(--display); letter-spacing: -.075em; }
	.plancheck { background: #163b9a; }
	.plan { position: absolute; width: 85%; left: -16%; top: 35%; color: #c7e7ff; transform: rotate(-13deg); opacity: .75; mask-image: linear-gradient(90deg,black 40%,transparent 89%); }
	.plan :global(svg) { width: 100%; }
	.plancheck .part { width: 68%; right: -3%; bottom: -4%; mask-image: linear-gradient(90deg, transparent,black 24%); }
	.toolmac { background: #ff6322; color: #171411; aspect-ratio: 1.12; }
	.toolmac .word { font: 850 14.5cqw/.92 Inter, sans-serif; letter-spacing: -.07em; }
	.toolmac .part { width: 65%; right: 0; bottom: -1%; }
	.strip { position: absolute; left: 5%; bottom: 6%; width: 14%; height: 4%; background: repeating-linear-gradient(-60deg,#171411 0 .75cqw, transparent .75cqw 1.45cqw); }
	.ai-training { background: #b7a9ed; color: #221c32; aspect-ratio: 1.18; }
	.ai-training .part { width: 87%; right: 6.5%; bottom: -12%; }
	.leaflet-to-feed { background: #c4202e; aspect-ratio: 1; }
	.leaflet-to-feed .part { width: 80%; right: -4%; bottom: -7%; }
	.ascii-image-generator { aspect-ratio: 2.32; background: #000; }
	.ascii-image-generator .part { width: 61%; top: 50%; right: 0; transform: translateY(-50%); }
	.ascii-image-generator .word { top: 29%; left: 5%; font: 5.2cqw/1 var(--mono); letter-spacing: -.085em; }
	.ascii-image-generator .word span { font: 700 14cqw/.92 var(--display); }
	@media(min-width:761px) {
		.toolmac { aspect-ratio: 2.65; }
		.toolmac .word { top: 50%; transform: translateY(-50%); font-size: 9cqw; }
		.toolmac .stamp, .ascii-image-generator .stamp { top: 10%; font-size: clamp(10px,1.09cqw,15px); }
		.toolmac .part { width: 39%; right: 5%; bottom: 50%; transform: translateY(50%); }
		.strip { bottom: 10%; }
		.leaflet-to-feed { aspect-ratio: 2.32; }
		.leaflet-to-feed .stamp { top: 10%; font-size: clamp(10px,1.09cqw,15px); }
		.leaflet-to-feed .word { top: 50%; transform: translateY(-50%); font-size: 10cqw; }
		.leaflet-to-feed .part { width: 43%; right: 3%; bottom: 50%; transform: translateY(50%); }
	}
	@media(max-width:760px) {
		.ascii-image-generator { aspect-ratio: 1; }
		.ascii-image-generator .word { top: 14%; font-size: 7.5cqw; }
		.ascii-image-generator .word span { font-size: 20cqw; }
		.ascii-image-generator .part { width: 100%; top: 42%; transform: none; }
	}
</style>
