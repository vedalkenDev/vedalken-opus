<script lang="ts">
	import CvPage from '#lib/components/CvPage.svelte';
</script>

<CvPage
	role="Forward Deployed Engineer"
	lead="At Cerebro Creative, I built and maintained tools for recurring jobs like updating supermarket catalogues. I taught designers to use them on client work."
	pdf="/luqmaan-sayed-cv-fde.pdf"
	cases={[
		{
			title: 'Neomedic',
			meta: '38 packshots live in 49 minutes',
			summary: 'I set up Claude Code and Codex to update a medical supplier’s product photos on its live site. They mixed up two syringe types, so I wrote a rule to read the whole label. It saved me an estimated 12 hours a week.',
			href: '/work/more/neomedic',
			link: 'See the mistake and try the rule'
		},
		{
			title: 'AI agents',
			meta: '3 studio agents',
			summary: 'I built and maintained three agents. One helped update supermarket catalogues. My starter kit told the agent which brand files to use and where to leave a draft.',
			href: '/work/ai-training#job-folder',
			link: 'Inspect the starter kit'
		},
		{
			title: 'Agent training',
			meta: 'Two workshops',
			summary: 'We wrote briefs in the first workshop. In the second, we looked at what broke on real jobs. One designer’s system produced a video in 10 minutes. The manual estimate was three working days.',
			href: '/work/ai-training#sessions',
			link: 'See both workshops'
		},
		{
			title: 'Design automation',
			meta: '4+ hours to 15 minutes',
			summary: 'I made templates that let designers find product photos and edit documents in 15 minutes a day. The same work used to take each designer at least four hours.',
			href: '/ai#built',
			link: 'See the tools I built'
		},
		{
			title: 'PlanCheck',
			meta: 'Six private beta testers',
			summary: 'I built PlanCheck in Next.js. It reads scanned notes with OCR and links each failed check to the relevant part of SANS 10400.',
			href: '/work/plancheck',
			link: 'Try the PlanCheck demo'
		},
		{
			title: 'MIP Brands',
			meta: '32 products · WooCommerce',
			summary: 'I replaced a custom plugin with Divi components so the client could edit the catalogue tiles.',
			href: '/ai#catalogue',
			link: 'See what I changed'
		},
		{
			title: 'Toolmac',
			meta: '500+ products · WooCommerce',
			summary: 'I designed and built the entire store from the ground up. One template picked the banner for each brand and screen size. I configured caching that cut the reported homepage load time from 12 seconds to 0.5 seconds.',
			href: '/work/toolmac',
			link: 'See how I built the store'
		}
	]}
	skills={[
		{ label: 'Engineering', items: 'TypeScript, JavaScript, React, Next.js, Tailwind CSS, Supabase, WordPress, WooCommerce, Git, Vercel' },
		{ label: 'Applied AI', items: 'Claude Code, Codex, Cursor, workflow automation, agent training workshops, output review' }
	]}
	other={{ label: 'Web Designer & Developer CV', href: '/cv/web' }}
/>
