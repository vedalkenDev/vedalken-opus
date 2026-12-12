<script lang="ts">
	const balls = Array.from({ length: 12 }, (_, i) => i * 30);
</script>

<svg viewBox="0 0 540 540" aria-hidden="true">
	<defs>
		<radialGradient id="chrome" cx=".28" cy=".23" r=".84">
			<stop stop-color="white"/><stop offset=".19" stop-color="#ece7d6"/>
			<stop offset=".38" stop-color="#999595"/><stop offset=".47" stop-color="#111618"/>
			<stop offset=".62" stop-color="#393631"/><stop offset=".85" stop-color="#e6baa5"/><stop offset="1" stop-color="#3b3029"/>
		</radialGradient>
		<linearGradient id="steel" x1="0" y1="0" x2=".87" y2=".6">
			<stop stop-color="#262724"/><stop offset=".11" stop-color="#eeeae3"/><stop offset=".22" stop-color="#858583"/>
			<stop offset=".33" stop-color="#f9f7eb"/><stop offset=".51" stop-color="#95928c"/><stop offset=".62" stop-color="#383932"/>
			<stop offset=".72" stop-color="#96938c"/><stop offset=".9" stop-color="#fffbed"/><stop offset="1" stop-color="#645f56"/>
		</linearGradient>
		<linearGradient id="edge" x2=".9" y2="1">
			<stop stop-color="#151619"/><stop offset=".22" stop-color="#dcd6c8"/><stop offset=".3" stop-color="#625e52"/><stop offset=".45" stop-color="#181917"/>
			<stop offset=".69" stop-color="#c8bbaa"/><stop offset=".8" stop-color="#5c5149"/><stop offset="1" stop-color="#262725"/>
		</linearGradient>
		<path id="race" d="M270 22a248 248 0 1 1-.01 0M270 168a102 102 0 1 0 .01 0" fill-rule="evenodd"/>
		<path id="type-track" d="M42 270a228 228 0 1 1 456 0"/>
	</defs>
	<g transform="translate(270,270) rotate(22) scale(.89 1) translate(-270,-270)">
		<use href="#race" transform="translate(-24 13)" fill="url(#edge)" stroke="#171917" stroke-width="3"/>
		<use href="#race" fill="#171917" stroke="#fff7e8" stroke-width="3"/>
		<g fill="none" stroke="url(#steel)">
			<circle cx="270" cy="270" r="227" stroke-width="39"/>
			<circle cx="270" cy="270" r="122" stroke-width="39"/>
		</g>
		<g stroke="url(#edge)" stroke-width="8" fill="none">
			<circle cx="270" cy="270" r="206"/>
			<circle cx="270" cy="270" r="144"/>
		</g>
		{#each [106,109,111,115,123,130,135,140,211,215,222,231,233,237,241,244] as r}
			<circle cx="270" cy="270" {r} fill="none" stroke="#181b1b" stroke-width=".8" opacity=".33"/>
		{/each}
		<g class="balls">
			{#each balls as a}
				<g transform="rotate({a} 270 270)">
					<circle cx="270" cy="95" r="33" fill="url(#chrome)" transform="rotate({-a} 270 95)" />
					<path d="M227 62L246 65L248 73Q230 91 247 113L243 124L234 126L212 76Z" fill="url(#steel)"/>
					<circle cx="225" cy="101" r="5" fill="#343531" stroke="#d4d0bc"/>
				</g>
			{/each}
		</g>
		<text fill="#171816" font-size="13" font-family="monospace" letter-spacing="4"><textPath href="#type-track" startOffset="13%">TOOLMAC   /   INDUSTRIAL SUPPLIES</textPath></text>
	</g>
</svg>

<style>
	svg { width: 100%; height: 100%; overflow: visible; }
	.balls { transform-origin: center; }
	@media (prefers-reduced-motion: no-preference) {
		.balls { transition: transform .9s cubic-bezier(.2,.7,.1,1); }
		:global(a:is(:hover,:focus-visible)) .balls { transform: rotate(25deg); }
	}
</style>
