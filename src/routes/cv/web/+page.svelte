<script lang="ts">
	import CvPage from '#lib/components/CvPage.svelte';
</script>

<CvPage
	role="Web Designer & Developer"
	lead="I led web design and development at Cerebro Creative. I worked with clients on the first Figma layouts and took each site through to launch."
	pdf="/luqmaan-sayed-cv.pdf"
	cases={[
		{
			title: 'Toolmac',
			meta: '500+ products · WooCommerce',
			summary: 'I designed and built the entire store from the ground up. I gave shoppers two ways into the catalogue, by brand or by tool. The site drew about 10,000 visits a month while we managed it. Caching cut the reported homepage load time from 12 seconds to 0.5 seconds.',
			href: '/work/toolmac',
			link: 'Read the Toolmac case study'
		},
		{
			title: 'MIP Brands',
			meta: '32-product catalogue',
			summary: 'I led the launch and kept the enquiry button visible with a full-width banner.',
			href: '/work/more/mip-brands#decisions',
			link: 'See the design decisions'
		},
		{
			title: 'PlanCheck',
			meta: 'Private beta',
			summary: 'I built PlanCheck so architects can spot missing details in the same PDF they send to council.',
			href: '/work/plancheck',
			link: 'Try the PlanCheck demo'
		},
		{
			title: 'Document templates',
			meta: 'Internal design tool',
			summary: 'Finding product photos and editing documents took each designer at least four hours a day. With my templates, it took 15 minutes.',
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
