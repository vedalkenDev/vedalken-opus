# Portfolio handoff

Updated 14 December 2026. The public portfolio is [vedalken.dev](https://vedalken.dev/). Luqmaan Sayed is a web designer and developer in Durban, South Africa, open to remote work across EMEA. His work at Cerebro Creative ended in December 2026.

## Hiring paths

- The homepage introduces Luqmaan as a Forward Deployed Engineer and leads with the Neomedic packshot agent, then AI agents for designers, AH Grocers, Leaflet to feed, PlanCheck, Cosmic Archive ASCII and Toolmac. Luqmaan doesn’t want Toolmac to lead, because it’s older work. Keep the project links visible above the helmet on phones. The gallery also offers screenshots and a working demo.
- [For recruiters](https://vedalken.dev/work/for-recruiters) links to both online CVs, PDF downloads, Figma work, live sites and contact. Share [the web CV](https://vedalken.dev/cv/web) for web roles and [the engineering CV](https://vedalken.dev/cv/fde) for automation roles. Check both PDFs when editing career dates.
- [Applied AI](https://vedalken.dev/ai) explains why Luqmaan removed the generated plugin from MIP Brands. The client supplied the design. The catalogue exercise uses the fictional Orchard Grocer job in [the workbench](../src/lib/workbench/jobs.ts). Only replace it with a real example when the input, incorrect output and correction are cleared for publication.
- Keep results tied to their sources. The reported 12 s to 0.5 s load time applies to Toolmac’s homepage after caching. The 15 minutes a day per designer applies to document templates. PlanCheck had six private beta testers.
- [The hiring scorecard](portfolio-scorecard.html) records a local editorial review. Its defaults and browser-saved edits are separate. It does not predict hiring outcomes.

## Site behavior

Keep the ASCII helmet, its four-tap arcade entrance, and the contact dock. Leave out the removed visor crack and hyperspace sequence. Both arcade games should pause and resume. Shelf filters survive direct links and reloads. Keyboard and touch users can toggle the ASCII covers. Check reduced motion after changing transitions.

## Release checks

Run `npm run check`, `node --test tests/*.test.*` and `npm run build`. Follow [the browser verification guide](../.agents/skills/verify-cosmic-archive/SKILL.md) at 390 and 1280 pixels. Keep traces under the ignored media/verification directory. Confirm both CV downloads are PDFs, the sitemap serves canonical pages, and invalid contact submissions stay blocked. See [contact configuration](../docs/contact-form.md) for delivery checks.

The December review covered the homepage, AI, recruiter, PlanCheck and both CV pages with keyboard navigation and a virtual screen reader. Native assistive technology and physical phone testing remain separate. LinkedIn required sign-in and Figma blocked anonymous automated requests. Those responses leave public sharing permissions unconfirmed.
