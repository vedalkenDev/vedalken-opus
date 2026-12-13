<script lang="ts">
	import CvPage from '#lib/components/CvPage.svelte';
</script>

<CvPage
	role="Forward Deployed Engineer"
	lead="I work with designers on jobs they have to repeat, like updating a supermarket catalogue. I build the tools, teach the team to use them and maintain them afterwards."
	pdf="/luqmaan-sayed-cv-fde.pdf"
	cases={[
		{
			title: 'MIP Brands',
			meta: '32 products · WooCommerce',
			summary: 'Browser edits kept stopping for permission. I had Claude Code generate layouts I could import into WordPress. I also cut a plugin so the client could edit category tiles in Divi.',
			href: '/ai#catalogue',
			link: 'See what I changed'
		},
		{
			title: 'AI agents',
			meta: '3 studio agents',
			summary: 'I built three agents and still maintain them. One helps update supermarket catalogues. My starter kit tells the agent which brand files to use and where to leave a draft.',
			href: '/work/ai-training#job-folder',
			link: 'Inspect the starter kit'
		},
		{
			title: 'Agent training',
			meta: 'Two workshops',
			summary: 'We wrote briefs in the first workshop. In the second, we looked at what broke on real jobs. One designer’s system makes a video in 10 minutes. The manual estimate was three working days.',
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
		}
	]}
	skills={[
		{ label: 'Engineering', items: 'TypeScript, JavaScript, React, Next.js, Tailwind CSS, Supabase, Git, Vercel' },
		{ label: 'Applied AI', items: 'Workflow automation, agent training workshops, output review, Claude Code, Cursor' }
	]}
	other={{ label: 'Web Designer & Developer CV', href: '/cv/web' }}
/>
