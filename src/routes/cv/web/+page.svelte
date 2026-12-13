<script lang="ts">
	import CvPage from '#lib/components/CvPage.svelte';
</script>

<CvPage
	role="Web Designer & Developer"
	lead="I design websites in Figma, review them with the client, then build and launch them."
	pdf="/luqmaan-sayed-cv.pdf"
	cases={[
		{
			title: 'Toolmac',
			meta: 'WooCommerce store',
			summary: 'I designed and built the store so customers could browse by brand or tool. It drew about 10,000 visits a month while we managed it. Caching cut the reported homepage load time from 12 seconds to 0.5 seconds.',
			href: '/work/toolmac',
			link: 'Read the Toolmac case study'
		},
		{
			title: 'MIP Brands',
			meta: '32-product catalogue',
			summary: 'I led the launch. I rejected two layouts from Claude Code because they hid the button and chose a full-width banner instead.',
			href: '/work/more/mip-brands#decisions',
			link: 'See the design decisions'
		},
		{
			title: 'PlanCheck',
			meta: 'Private beta',
			summary: 'I designed and built a tool for architects. They upload a building plan and see what to change before they submit it to council.',
			href: '/work/plancheck',
			link: 'Try the PlanCheck demo'
		},
		{
			title: 'Document templates',
			meta: 'Internal design tool',
			summary: 'I built templates with controls for finding and editing content. Gathering packshots and adjusting documents went from 4+ hours to 15 minutes a day per designer.',
			href: '/ai#built',
			link: 'See the tools I built'
		}
	]}
	skills={[
		{ label: 'Design', items: 'Figma, wireframes, user flows, prototyping, responsive design' },
		{ label: 'Development', items: 'HTML, CSS, JavaScript, TypeScript, React, Next.js, Tailwind CSS, GSAP' },
		{ label: 'E-commerce', items: 'WordPress, WooCommerce, Elementor, Divi' }
	]}
	other={{ label: 'Forward Deployed Engineer CV', href: '/cv/fde' }}
/>
