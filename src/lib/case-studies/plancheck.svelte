<script lang="ts">
	import PlanDemo from '#lib/components/PlanDemo.svelte';
	import SampleReview from '#lib/components/SampleReview.svelte';
</script>

<article>
<PlanDemo />
<p>The film follows a staircase from a section drawing to a three-dimensional view. PlanCheck helps architects review PDF drawings against selected SANS 10400 requirements before council submission.</p>
<dl>
<dt>Timeline</dt><dd>2026, ongoing</dd>
<dt>Tools</dt><dd>Next.js, shadcn/ui, Tailwind CSS, Vercel, Supabase, Cursor cloud agents</dd>
<dt>Team</dt><dd>Me, with Cursor coding agents and architects supplying drawings for testing</dd>
</dl>
<h2 id="sample">Review a sample plan</h2>
<p>I wrote five sample findings for this fictional house. Pick a finding and mark it as fixed to see the drawing change. This is a simulation. It doesn’t upload or check a real plan.</p>
<SampleReview />
<h2>What sends a plan back?</h2>
<p>A missing dimension can mean another round of changes before a South African municipality approves a building plan. I wanted architects to catch those omissions while the drawing was still in front of them.</p>
<p>I started with SANS 10400, the standard architects work with here. The tricky part was turning a check into a useful note on a drawing, even for someone who rarely touches the CAD settings.</p>
<h2>Constraints</h2>
<ul>
<li>SANS 10400 is copyrighted. I can&#x27;t paste the standard into the app or the database.</li>
<li>Plans arrive as PDFs, and some are scans, so the text and dimensions aren&#x27;t always machine-readable.</li>
<li>A checklist can’t approve a plan. A registered competent person and the owner still sign the submission.</li>
<li>The sample drawings belong to real clients, so none of their details can appear anywhere public.</li>
<li>I’m the only designer and developer.</li>
</ul>
<h2 id="testing">Testing with architects</h2>
<p>Architects shared drawings with me for testing. I picked details I could check on the sheet, like the size of a pane of glass, and worked through the relevant sections of SANS 10400.</p>
<h3>Why I switched to PDF</h3>
<p>I started with CAD files. That meant dealing with a different setup for each drawing program. The architects already had a file in common, though. They all exported a PDF for council. That’s now the first file PlanCheck asks for. It still reads DWG and DXF.</p>
<p>I built my own viewer around the browser’s PDF support.</p>
<h2 id="report">What makes a failed check useful?</h2>
<p>“Failed” doesn’t tell you what to draw. The report names the rule and explains what to change. If a measurement matters, it gives you a number. I stuck to words architects already use, like “drawing” and “checklist”.</p>
<h3>A medical office changed the checks</h3>
<p>One of the test drawings was for a medical office. Running the checks for a house would have given the architect bad advice. Now PlanCheck needs to know how the building will be used before it picks the checks.</p>
<p>I spell out the limits on the sign-in and waitlist pages. A clear report doesn’t mean council has approved the plan.</p>
<h2>What I built</h2>
<p>I built the app in Next.js with shadcn/ui and Cursor’s cloud agents. It runs on Vercel.</p>
<ul>
<li>OCR reads notes on scanned PDFs. The app uses the dimensions marked on the drawing.</li>
<li>For DWG and DXF files, it reads layers, text, dimensions and blocks.</li>
<li>I indexed the SANS headings. A signed link opens the official PDF at the right page in private Supabase storage.</li>
<li>Testers sign in with a work email. Everyone else can join the waitlist.</li>
<li>On the sign-in page, drag across the drawing or use the arrow keys. A dial shows how far you’ve moved in millimetres.</li>
</ul>
<h2 id="outcome">Outcome</h2>
<p>Six people are testing PlanCheck privately. I don’t have an accuracy figure yet. Watch the <a href="/work/plancheck/demo.mp4">earlier upload and report demo (24 seconds)</a> without an account.</p>

<h2>What I’d change about my process</h2>
<p>I caught myself building features before I’d asked an architect if they’d use them. These days, the next change starts with the people testing the app.</p>
</article>
