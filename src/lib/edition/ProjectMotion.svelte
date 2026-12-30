<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { savesData } from '#lib/data-saver.ts';

	let { slug, featured = false }: { slug: string; featured?: boolean } = $props();
	let clip: HTMLVideoElement;
	let wanted = $state(false);

	onMount(() => {
		const link = clip.closest('a');
		const reduced = matchMedia('(prefers-reduced-motion: reduce)');
		const touch = matchMedia('(hover: none)');

		let visible = false;

		async function play() {
			if (reduced.matches || savesData() || !clip.paused) return;
			wanted = true;
			await tick();
			if (visible && !reduced.matches) void clip.play().catch(() => {});
		}

		function motionChanged() {
			if (reduced.matches) clip.pause();
		}

		const observer = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			if (!visible) clip.pause();
			else if (entry.intersectionRatio >= .55 && (featured || touch.matches)) play();
		}, { threshold: [0, .55] });

		observer.observe(clip);
		link?.addEventListener('mouseenter', play);
		link?.addEventListener('focus', play);
		reduced.addEventListener('change', motionChanged);
		return () => {
			observer.disconnect();
			link?.removeEventListener('mouseenter', play);
			link?.removeEventListener('focus', play);
			reduced.removeEventListener('change', motionChanged);
		};
	});
</script>

<div class="object {slug}" class:featured aria-hidden="true">
	<!-- A video poster can't load lazily, so the still is an image underneath. -->
	<img src="/work/objects/{slug}.webp" alt="" loading="lazy" decoding="async" />
	<video bind:this={clip} muted playsinline preload="none"
		src={wanted ? `/work/objects/${slug}.mp4` : undefined}></video>
</div>

<style>
	.object { width: 100%; aspect-ratio: 1.75; display: grid; place-items: center; overflow: hidden; }
	.featured { aspect-ratio: 1; }
	img, video { grid-area: 1 / 1; display: block; height: 100%; width: 100%; min-width: 0; min-height: 0; object-fit: contain; }
	/* Drop the layout's image placeholder stripes, the cover already has a colour. */
	.object img[src] { background: none; }
	.object { grid-template: minmax(0,1fr) / minmax(0,1fr); }
	.toolmac { background: #ff6322; }
	.toolmac :is(img, video) { mask-image: radial-gradient(circle closest-side, black 92%, transparent); }
	.plancheck { background: #191918; }
	.plancheck.featured { aspect-ratio: 910 / 658; }
	.ai-training { background: #b7a9ed; }
	/* Keep the fade on the square media edges even in wide project cards. */
	.ai-training :is(img, video) {
		width: auto;
		aspect-ratio: 1;
		mask-image:
			linear-gradient(to right, transparent, black 6% 94%, transparent),
			linear-gradient(to bottom, transparent, black 6% 94%, transparent);
		mask-composite: intersect;
	}
	.leaflet-to-feed { background: #c4202e; }
	/* Fade the still and clip together, or the still shows through the clip's edge. */
	.leaflet-to-feed.featured {
		background: none;
		mask-image:
			linear-gradient(to right, transparent, black 5% 95%, transparent),
			linear-gradient(to bottom, transparent, black 5% 95%, transparent);
		mask-composite: intersect;
	}
	.ascii-image-generator { background: #000; }
	.ascii-image-generator.featured { aspect-ratio: 5 / 3; }
	.bargain-xpress { background: #f35e4d; }
	.neomedic { background: #86c5d5; }
	.ah-grocers { background: #ffba52; }
	:is(.neomedic, .ah-grocers) :is(img, video) {
		width: auto;
		aspect-ratio: 1;
		mask-image:
			linear-gradient(to right, transparent, black 8% 92%, transparent),
			linear-gradient(to bottom, transparent, black 8% 92%, transparent);
		mask-composite: intersect;
	}
	.bargain-wholesalers { background: #a8c1f5; }
	.bargain-group { background: #789cef; }
	.mip-brands { background: #ef7f5c; }
	.mrbuild-landing { background: #ffcd26; }
	.ffs-refiners { background: #cc9d5f; }
	@media (max-width: 700px) { .object:not(.featured) { aspect-ratio: 1.35; } }
</style>
