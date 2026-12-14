<script lang="ts">
	import CaseMetric from '#lib/components/CaseMetric.svelte';
	import StoreDecisions from '#lib/components/StoreDecisions.svelte';
</script>

<article>
<dl>
<dt>Timeline</dt><dd>March to July 2025</dd>
<dt>Tools</dt><dd>Figma, WordPress, WooCommerce, Elementor, Woodmart theme, Slider Revolution, WP Fastest Cache</dd>
<dt>My role</dt><dd>I designed and built the entire store, working directly with Toolmac</dd>
</dl>
<h2>Selling one tool or a bulk order</h2>
<p>Toolmac Industrial Supplies has sold tools since 1971, mostly to workshops and businesses. Now they wanted someone buying a single heat gun to be able to order it online too.</p>
<p>I had to make the catalogue easy to browse and keep the sales team within reach for anyone ordering in bulk.</p>
<h2>Constraints</h2>
<ul>
<li>I was the only designer and developer on the project.</li>
<li>I needed to work in WordPress with WooCommerce and Elementor.</li>
<li>The brief covered 11 categories and 16 brands. It listed 119 power tools, 57 welding products and 57 in its Tools category.</li>
<li>The theme, page builder and slider all added to the load time.</li>
</ul>
<h2 id="decisions">What would you do?</h2>
<p>Pick how you’d build each part of the store. I’ll show you what I shipped and why.</p>
<StoreDecisions />
<h2 id="layout">Why I dropped the symmetrical layout</h2>
<p>I worked through the first layouts with Toolmac in Figma before I built the store in WordPress.</p>
<p>My first layout lined up perfectly. When I checked it against Toolmac’s brand guidelines, I couldn’t find a reason for the symmetry. That was my preference. I let the centre banner run longer than the ones on either side.</p>
<h2 id="navigation">How people look for tools</h2>
<p>I put Brands and Categories next to each other in the menu. Pick a brand and you get a page just for that manufacturer. Pick a category and you can compare tools across brands.</p>
<p>For bulk orders, the “B2B customer?” section on the homepage gives you the sales address. You can apply for credit from the footer.</p>
<p>I built one template that picks the right banner for each brand and screen size.</p>
<p>Toolmac gave me one orange. I added a deeper orange, warm greys and a near-black.</p>
<p>I kept a bit of Toolmac’s humour in the copy. Even the payment FAQ got some.</p>
<h2>What I built</h2>
<p>I built the shop in Elementor with WooCommerce and the Woodmart theme. Here’s what went live in July 2025.</p>
<ul>
<li>search, account sign-in and registration, and a basket with a running total in rand</li>
<li>quick view on product cards, sale badges showing the percentage off, and an &quot;Online Only&quot; label</li>
<li>products with several variants and a price range, such as drill bits</li>
<li>best sellers, specials and recently viewed products</li>
<li>a newsletter sign-up, a store locator, and policy documents for returns, shipping and terms</li>
</ul>
<p>Images load lazily, so a long product grid doesn&#x27;t load everything at once.</p>
<p>I set up WP Fastest Cache around the plugins the store needed.</p>
<figure class="product-screens">
	<img src="/work/toolmac/catalogue.webp" width="1440" height="980" loading="lazy" alt="Power tools catalogue with price and brand filters beside the products." />
	<img src="/work/toolmac/product.webp" width="1280" height="950" loading="lazy" alt="Desktop drill bit product page showing the product, size selector and purchase buttons." />
</figure>
<h2 id="outcome">Outcome</h2>
<CaseMetric title="Homepage load time" before={12} after={0.5} unit="seconds" context="Reported homepage load time before and after cache configuration." />
<p>While we managed the site, it drew about 10,000 visits a month. Did a faster homepage mean more sales? I didn’t track conversions at launch, so I can’t tell you.</p>
<p>You can still shop at toolmac.co.za.</p>
<h2>What I’d do before launch next time</h2>
<p>I’d plan the bulk upload before building the catalogue. A setup that works for 100 products gets awkward at 700 to 1,000, especially when one drill bit comes in several sizes.</p>
<p>I’d also set up WooCommerce conversion tracking and record Core Web Vitals on the main pages before launch. Then I could answer that sales question.</p>
<h3>How I work with AI agents</h3>
<p>In this studio exercise, you pick the files an agent can use and decide whether its draft is ready. <a href="/studio#workbench">Try the agent workbench →</a></p>
</article>

<style>
	.product-screens { display: grid; gap: 0.75rem; margin: 1.5rem 0; }
	img { display: block; width: 100%; height: auto; }
</style>
