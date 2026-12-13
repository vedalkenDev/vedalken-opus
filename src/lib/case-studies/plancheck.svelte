<script lang="ts">
	import PlanDemo from '#lib/components/PlanDemo.svelte';
	import SampleReview from '#lib/components/SampleReview.svelte';
</script>

<article>
<PlanDemo />
<p>The demo follows a South African building plan from upload to the report. You can see which checks failed and what the architect needs to change.</p>
<dl>
<dt>Timeline</dt><dd>2026, ongoing</dd>
<dt>Tools</dt><dd>Next.js, shadcn/ui, Tailwind CSS, Vercel, Supabase, Cursor cloud agents</dd>
<dt>Team</dt><dd>Me, with Cursor coding agents and architects supplying drawings for testing</dd>
</dl>
<h2 id="sample">Review a sample plan</h2>
<p>This is a simulation. The house is fictional and I wrote its five findings for this page. Nothing is uploaded or checked. Open a finding, then mark it as fixed to see the correction on the sheet.</p>
<SampleReview />
<h2>What sends a plan back?</h2>
<p>In South Africa, building plans go to the local municipality for approval, and SANS 10400 is the national rulebook they&#x27;re checked against. If one item is missing, the plan comes back and the architect starts again.</p>
<p>PlanCheck is for the architects who prepare those plans. Many aren&#x27;t CAD power users, so the product can&#x27;t assume they know what a layer is. Its two jobs are to save them time and to check the plan against SANS 10400 before anyone else does.</p>
<h2>Constraints</h2>
<ul>
<li>SANS 10400 is copyrighted. I can&#x27;t paste the standard into the app or the database.</li>
<li>Plans arrive as PDFs, and some are scans, so the text and dimensions aren&#x27;t always machine-readable.</li>
<li>It can&#x27;t pretend to be approval. A registered competent person and the owner still sign the submission.</li>
<li>The sample drawings belong to real clients, so none of their details can appear anywhere public.</li>
<li>One person designs and builds it.</li>
</ul>
<h2 id="testing">Testing with architects</h2>
<p>Practising architects shared drawings for testing. I worked through the sections of SANS 10400 that apply to details on those sheets, including window dimensions and glass sizes.</p>
<h3>The pivot to PDF</h3>
<p>PlanCheck started with CAD files. I moved the core flow to scanning PDFs, and it still reads DWG and DXF files. Architects use different CAD programs, but every one of them has to export the plan to PDF for submission. A PDF works for every architect, whatever software drew it.</p>
<p>I replaced the default PDF viewer with my own, built on the PDF support that modern browsers already have.</p>
<h2 id="report">What makes a failed check useful?</h2>
<p>Each finding names the rule, explains the issue and tells the architect what to change on the drawing. Where a dimension matters, the report gives a number. I used words like “drawing” and “checklist” so the interface makes sense without CAD terminology.</p>
<h3>A medical office changed the checks</h3>
<p>One sample drawing turned out to be a medical office. Applying the rules for a house would have produced the wrong advice. I made occupancy a prerequisite for deciding which checks to run.</p>
<p>I also made the limits explicit on the sign-in and waitlist pages. The results are for review. The competent person and owner still sign the submission.</p>
<h2>What I built</h2>
<p>A Next.js app on Vercel, with shadcn/ui components, built with Cursor&#x27;s cloud agents.</p>
<ul>
<li>PDF scanning is the core flow. OCR reads scanned notes, and the app measures from dimensions on the sheet.</li>
<li>DWG and DXF files are read too, for layers, text, dimensions and blocks.</li>
<li>To respect the copyright, the app stores an index of SANS headings and opens the official PDF at the right page, through private storage and signed links in Supabase.</li>
<li>Sign-in is by work email, with a waitlist for anyone not on the list yet.</li>
<li>The sign-in page has an interactive &quot;Reading the sheet&quot; figure. You drag a read head, or use the arrow keys, across a drawing, and a dial shows the distance in millimetres.</li>
</ul>
<h2 id="outcome">Outcome</h2>
<p>Six people are testing PlanCheck in a private beta. The public demo above shows the upload and report without requiring an account. I don’t yet have an accuracy figure.</p>

<h2>What I learned and what&#x27;s next</h2>
<p>I caught myself adding features before asking whether an architect would use them. Now I take the next change back to the people testing the app.</p>
</article>
