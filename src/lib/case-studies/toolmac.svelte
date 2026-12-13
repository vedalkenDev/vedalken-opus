<script lang="ts">
	import CaseMetric from '#lib/components/CaseMetric.svelte';
	import StoreDecisions from '#lib/components/StoreDecisions.svelte';
</script>

<article>
<dl>
<dt>Timeline</dt><dd>March to July 2025</dd>
<dt>Tools</dt><dd>Figma, WordPress, WooCommerce, Elementor, Woodmart theme, Slider Revolution, WP Fastest Cache</dd>
<dt>Team</dt><dd>I led design and development and worked directly with Toolmac</dd>
</dl>
<h2>The problem</h2>
<p>Toolmac Industrial Supplies has been selling tools since 1971, mostly to workshops and businesses. They wanted a store for retail customers too, where anyone could buy a heat gun or a set of hand taps online.</p>
<p>So the store had two jobs. Make a huge, technical catalogue easy for a retail shopper to browse. Keep a clear road open for the trade buyers it already had.</p>
<h2>Constraints</h2>
<ul>
<li>I was the only designer and developer on the project.</li>
<li>The stack was WordPress, WooCommerce and Elementor.</li>
<li>The catalogue is big. The project brief listed 119 power tools, 57 welding products and 57 in its Tools category, across 11 categories and 16 brands.</li>
<li>Speed. A theme, a page builder and a slider plugin all add weight, and the site runs a lot of plugins.</li>
</ul>
<h2 id="decisions">What would you do?</h2>
<p>Four decisions shaped the store. Pick an answer, then compare it with what I launched.</p>
<StoreDecisions />
<h2 id="layout">Why I dropped the symmetrical layout</h2>
<p>I designed the store in Figma and reviewed it with the client before building it in WordPress.</p>
<p>I started with a symmetrical heading section. When I revisited Toolmac’s brand principles, I realised symmetry was my assumption. I changed the layout to be asymmetrical so the heading felt more like Toolmac.</p>
<h2 id="navigation">How people look for tools</h2>
<p>Customers described the same purchase in two ways. Some knew the manufacturer. Others knew which tool they needed. I put brands and categories side by side in the menu and gave each brand a page.</p>
<p>Bulk buyers still needed to talk to a person. The homepage has a &quot;B2B customer?&quot; callout with a contact address, and the footer links to a credit application.</p>
<p>I built one template that picks the right banner for each brand and screen size.</p>
<p>The original palette had one orange. I kept orange as the anchor and built a palette around it, with a deeper second orange, warm greys and near-black.</p>
<p>I carried Toolmac’s sense of humour into the store copy, including the payment FAQ.</p>
<p>The theme and page builder sped up development but added weight. I configured caching to improve load time.</p>
<h2>What I built</h2>
<p>A WooCommerce store on the Woodmart theme, built in Elementor. At launch, the store included:</p>
<ul>
<li>search, account sign-in and registration, and a basket with a running total in rand</li>
<li>quick view on product cards, sale badges showing the percentage off, and an &quot;Online Only&quot; label</li>
<li>products with several variants and a price range, such as drill bits</li>
<li>best sellers, specials and recently viewed products</li>
<li>a newsletter sign-up, a store locator, and policy documents for returns, shipping and terms</li>
</ul>
<p>Images load lazily, so a long product grid doesn&#x27;t load everything at once.</p>
<p>For speed, I installed WP Fastest Cache and configured it around the site&#x27;s plugins, which are many and complex.</p>
<figure class="product-screens">
	<img src="/work/toolmac/catalogue.webp" width="1440" height="980" loading="lazy" alt="Power tools catalogue with price and brand filters beside the products." />
	<img src="/work/toolmac/product.webp" width="1280" height="950" loading="lazy" alt="Desktop drill bit product page showing the product, size selector and purchase buttons." />
</figure>
<h2 id="outcome">Outcome</h2>
<CaseMetric title="Homepage load time" before={12} after={0.5} unit="seconds" context="Reported homepage load time before and after cache configuration." />
<p>The store drew about 10,000 visits a month across the site while we managed it. I didn’t track conversions at launch, so I can’t say how the faster homepage affected sales.</p>
<p>The store launched in July 2025 and is live at toolmac.co.za.</p>
<h2>What I learned</h2>
<p>I&#x27;d plan for the catalogue at full scale from day one. A hundred products is easy. Seven hundred to a thousand, plus variations, is a different site, and I wish I&#x27;d mapped what that bulk addition would look like before I built for it.</p>
<p>Next time I&#x27;d set up measurement before launch, with Core Web Vitals on the key pages and conversion tracking in WooCommerce, so the result section has more than one number.</p>
<h3>How I work with AI agents</h3>
<p>My studio page has a separate scripted demo where you choose an agent's files, check its draft and send it back with changes. <a href="/studio#workbench">Try the agent workbench →</a></p>
</article>

<style>
	.product-screens { display: grid; gap: 0.75rem; margin: 1.5rem 0; }
	img { display: block; width: 100%; height: auto; }
</style>
