<script lang="ts">
	import CvPage from '#lib/components/CvPage.svelte';
</script>

<CvPage
	role="Forward Deployed Engineer"
	lead="I build AI agents and tools for a design team, then teach the team to use them on client work."
	pdf="/luqmaan-sayed-cv-fde.pdf"
	cases={[
		{
			title: 'MIP Brands',
			meta: '32 products · WooCommerce',
			summary: 'I directed Claude Code from a client’s Figma file through launch. I switched to scripted imports and removed a plugin so the client could edit category tiles in Divi.',
			href: '/ai#catalogue',
			link: 'See what I changed'
		},
		{
			title: 'AI agents',
			meta: '3 studio agents',
			summary: 'I built and maintain three AI agents. One helps update supermarket catalogues. My starter kit tells agents which brand files to use and where to put drafts for review.',
			href: '/work/ai-training#job-folder',
			link: 'Inspect the starter kit'
		},
		{
			title: 'Agent training',
			meta: 'Two workshops',
			summary: 'I taught designers how to brief an agent, then we worked through what went wrong on their own jobs. One designer built a system that produces a video in 10 minutes. By hand it would have taken an estimated three working days.',
			href: '/work/ai-training#sessions',
			link: 'See both workshops'
		},
		{
			title: 'Design automation',
			meta: '4+ hours to 15 minutes',
			summary: 'Designers used to spend hours each day gathering product photos and adjusting documents. I built reusable templates with controls for finding and editing content. The work now takes each designer 15 minutes a day.',
			href: '/ai#built',
			link: 'See the tools I built'
		},
		{
			title: 'PlanCheck',
			meta: 'Six private beta testers',
			summary: 'I built PlanCheck in Next.js to check building plans against SANS 10400. OCR reads the scanned notes, and each failed check links to the rule it cites.',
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
