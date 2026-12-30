<script lang="ts">
	import ProjectMotion from './ProjectMotion.svelte';

	let { slug }: { slug: string } = $props();
</script>

<div class="plate {slug}">
	{#if slug === 'plancheck'}
		<img class="lockup" src="/work/plancheck/lockup-signal.svg" alt="PlanCheck" />
		<div class="stamp">Drawing review　 /　 South Africa</div>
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
	{:else if slug === 'neomedic'}
		<div class="stamp">Medical supplies　 /　 Packshots</div>
		<div class="word">Neomedic</div>
	{:else if slug === 'ah-grocers'}
		<div class="stamp">Online grocer　 /　 Packshots</div>
		<div class="word">AH Grocers</div>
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
	.plancheck { background: #191918; color: #f5f4ef; }
	.plancheck .lockup { position: absolute; top: 7%; left: 7%; width: 58%; background: none; }
	.plancheck .stamp { top: auto; bottom: 5%; left: 7%; width: 86%; padding-top: 2%; border-top: 1px solid #f5f4ef40; }
	.plancheck .part { width: 76%; left: 12%; top: 22%; }
	.toolmac { background: #ff6322; color: #171411; aspect-ratio: 1.12; }
	.toolmac .word { font: 850 14.5cqw/.92 Inter, sans-serif; letter-spacing: -.07em; }
	.toolmac .part { width: 65%; right: 0; bottom: -1%; }
	.strip { position: absolute; left: 5%; bottom: 6%; width: 14%; height: 4%; background: repeating-linear-gradient(-60deg,#171411 0 .75cqw, transparent .75cqw 1.45cqw); }
	.ai-training { background: #b7a9ed; color: #221c32; }
	.ai-training .part { width: 87%; right: 6.5%; bottom: -12%; }
	.leaflet-to-feed { background: #c4202e; aspect-ratio: 1; }
	.leaflet-to-feed .part { width: 80%; right: -4%; bottom: -7%; }
	.ascii-image-generator { aspect-ratio: 1; background: #000; }
	.ascii-image-generator .word { top: 14%; left: 5%; font: 7.5cqw/1 var(--mono); letter-spacing: -.085em; }
	.ascii-image-generator .word span { font: 700 20cqw/.92 var(--display); }
	.ascii-image-generator .part { width: 100%; top: 42%; right: 0; }
	.neomedic { background: #86c5d5; color: #14264f; }
	.ah-grocers { background: #ffba52; color: #2a1a10; aspect-ratio: 1; }
	:is(.neomedic, .ah-grocers) .part { width: 76%; right: 2%; bottom: -5%; }
	@media(min-width:761px) {
		.toolmac { aspect-ratio: 2.65; }
		.toolmac .word { top: 50%; transform: translateY(-50%); font-size: 9cqw; }
		.toolmac .stamp { top: 10%; font-size: clamp(10px,1.09cqw,15px); }
		.toolmac .part { width: 39%; right: 5%; bottom: 50%; transform: translateY(50%); }
		.strip { bottom: 10%; }
		.leaflet-to-feed { aspect-ratio: 2.65; }
		.leaflet-to-feed .word { top: 50%; transform: translateY(-50%); font-size: 9cqw; }
		.leaflet-to-feed .stamp { top: 10%; font-size: clamp(10px,1.09cqw,15px); }
		.leaflet-to-feed .part { width: 44%; right: 4%; bottom: 50%; transform: translateY(50%); }
	}
</style>
