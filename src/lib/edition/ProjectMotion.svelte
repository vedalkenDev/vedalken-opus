<script lang="ts">
	import { onMount } from 'svelte';

	let { slug, featured = false }: { slug: string; featured?: boolean } = $props();
	let clip: HTMLVideoElement;

	onMount(() => {
		const link = clip.closest('a')!;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)');
		const touch = matchMedia('(hover: none)');

		function play() {
			if (reduced.matches || !clip.paused) return;
			void clip.play().catch(() => {});
		}

		function motionChanged() {
			if (reduced.matches) clip.pause();
		}

		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) clip.pause();
			else if (entry.intersectionRatio >= .55 && (featured || touch.matches)) play();
		}, { threshold: [0, .55] });

		observer.observe(clip);
		link.addEventListener('mouseenter', play);
		link.addEventListener('focus', play);
		reduced.addEventListener('change', motionChanged);
		return () => {
			observer.disconnect();
			link.removeEventListener('mouseenter', play);
			link.removeEventListener('focus', play);
			reduced.removeEventListener('change', motionChanged);
		};
	});
</script>

<div class="object {slug}" class:featured aria-hidden="true">
	<video bind:this={clip} muted playsinline preload="none"
		poster="/work/objects/{slug}.webp" src="/work/objects/{slug}.mp4"></video>
</div>

<style>
	.object { width: 100%; aspect-ratio: 1.75; display: grid; place-items: center; overflow: hidden; }
	.featured { aspect-ratio: 1; }
	video { display: block; height: 100%; width: 100%; min-width: 0; min-height: 0; object-fit: contain; }
	.object { grid-template: minmax(0,1fr) / minmax(0,1fr); }
	.toolmac { background: #ff6322; }
	.toolmac video { mask-image: radial-gradient(circle closest-side, black 92%, transparent); }
	.plancheck { background: #163b9a; }
	.ai-training { background: #b7a9ed; }
	.ascii-image-generator { background: #000; }
	.ascii-image-generator.featured { aspect-ratio: 5 / 3; }
	.bargain-xpress { background: #f35e4d; }
	.bargain-wholesalers { background: #a8c1f5; }
	.bargain-group { background: #789cef; }
	.mip-brands { background: #ef7f5c; }
	.mrbuild-landing { background: #ffcd26; }
	.ffs-refiners { background: #cc9d5f; }
	@media (max-width: 700px) { .object:not(.featured) { aspect-ratio: 1.35; } }
</style>
