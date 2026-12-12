<script lang="ts">
	import type { jobs } from './jobs.ts';

	let { job, value, layout, copy, layer = 3, note = -1 }: {
		job: typeof jobs[number];
		value: string;
		layout: boolean;
		copy: boolean;
		layer?: number;
		note?: number;
	} = $props();
	const view = $derived(job.id === 'radio' ? '0 0 540 540' : job.id === 'market' ? '0 0 640 480' : '0 0 720 450');
	const regions = {
		market: [[40,346,230,44], [130,438,380,39]],
		radio: [[4,56,532,225], [286,469,244,62]],
		trail: [[16,175,360,90], [23,312,190,70]]
	};
</script>

<svg xmlns="http://www.w3.org/2000/svg" viewBox={view} role="img" font-family="Arial, sans-serif"
	aria-label={layer < 3 ? job.client + ' template in progress' : job.id === 'market' ? `Navel oranges, R${value} ${layout ? 'per 2 kg bag' : 'per kg'}, ${copy ? 'North Beach only' : 'all stores'}` :
	job.id === 'radio' ? `Night Swim, ${layout ? 'full title' : 'cropped title'}, Friday ${value}, ${copy ? 'South Pier' : 'no venue'}` :
	`${value}, ${layout ? 'on a dark panel' : 'over mountain peaks'}, ${copy ? 'View dates' : 'Book now'}`}>
	{#if job.id === 'market'}
		<defs>
			<radialGradient id="rind" cx=".3" cy=".26" r=".78">
				<stop stop-color="#ffce49"/><stop offset=".6" stop-color="#ff8c13"/><stop offset="1" stop-color="#e14b0b"/>
			</radialGradient>
			<pattern id="speckle" width="13" height="9" patternUnits="userSpaceOnUse">
				<circle cx="2" cy="2" r="1" fill="#982900"/><circle cx="9" cy="6" r="1.2" fill="#ffe098"/>
			</pattern>
		</defs>
		<rect width="640" height="480" fill="#f9ebba"/>
		<g fill="#103c2b">
			<text x="30" y="49" font-family="Georgia,serif" font-weight="bold" font-size="34" letter-spacing="-2">Orchard Grocer</text>
			<text x="608" y="44" text-anchor="end" font-size="15" font-weight="bold" letter-spacing="2">WEEKEND SPECIAL</text>
			<path d="M30 66H610" stroke="#103c2b" stroke-width="2"/>
			<text x="27" y="154" font-size="75" letter-spacing="-5" font-weight="bold" font-family="Georgia,serif">Navel</text>
			<text x="27" y="216" font-size="75" letter-spacing="-5" font-weight="bold" font-family="Georgia,serif">oranges</text>
		</g>
		{#if layer >= 2}
			<g transform="rotate(12 475 257)">
				<circle cx="478" cy="250" r="130" fill="url(#rind)"/>
				<circle cx="478" cy="250" r="130" fill="url(#speckle)" opacity=".55"/>
				<path d="M453 147Q446 80 366 60Q353 131 453 147M453 144Q455 68 579 57Q547 143 453 144" fill="#124f2f"/>
				<path d="M380 81L453 147Q496 99 553 75" fill="none" stroke="#91ac46" stroke-width="3"/>
			</g>
			<g transform="translate(405 329) rotate(-11)">
				<circle r="105" fill="#fa7e19"/><circle r="98" fill="#fff0be"/>
				{#each Array(10) as _, i}
					<g transform="rotate({i*36})">
						<path d="M-4 -13L-25 -80Q-26 -90 0 -90T25 -80L4 -13Q0 -7 -4 -13" fill={i%2 ? '#ff911a' : '#f77712'}/>
						<path d="M0 -22V-81M-4 -38L-16 -78M4 -38L16 -78" fill="none" stroke="#ffc54c" stroke-width="3"/>
					</g>
				{/each}
			</g>
		{/if}
		{#if layer === 3}
			<rect x="29" y="263" width="253" height="132" rx="4" fill="#103c2b"/>
			<g fill="#fff4ce" font-weight="bold">
				<text x="45" y="342" font-size="70" letter-spacing="-4">R{value}</text>
				<text x="48" y="377" font-size="22" letter-spacing="1">{layout ? 'PER 2 KG BAG' : 'PER KG'}</text>
			</g>
			<path d="M0 436H640V480H0" fill="#103c2b"/>
			<text x="320" y="465" font-size="18" letter-spacing="2" font-weight="bold" fill="#fff4ce" text-anchor="middle">{copy ? 'NORTH BEACH ONLY' : 'AVAILABLE AT ALL STORES'}</text>
		{/if}
	{:else if job.id === 'radio'}
		<rect width="540" height="540" fill="#292074"/>
		<text x="270" y="43" fill="#f8efca" text-anchor="middle" font-size="16" letter-spacing="5">PIER RADIO PRESENTS</text>
		{#if layer >= 2}
			<circle cx="270" cy="291" r="164" fill="#ff633f"/>
			{#each Array(22) as _, i}
				<path d="M-15 {300+i*8} q65 -50 140 -4t140 -4t140 -4t150 0V540H-15Z" fill="#292074" stroke={i%3 === 0 ? '#f8efca' : '#aca1ff'} stroke-width="2.7"/>
			{/each}
		{/if}
		{#if layer === 3}
			<g text-anchor="middle" font-weight="900" fill="#fff3c8" letter-spacing="-7" transform="skewX(-8)">
				<text x="290" y="164" font-size="127" textLength={layout ? 450 : 624} lengthAdjust="spacingAndGlyphs">NIGHT</text>
				<text x="305" y="268" font-size="137" textLength={layout ? 450 : 624} lengthAdjust="spacingAndGlyphs">SWIM</text>
			</g>
			<path d="M0 460H540V540H0Z" fill="#fff3c8"/>
			<text x="24" y="511" font-size="28" font-weight="bold" fill="#292074">FRI / {value}</text>
			{#if copy}<text x="516" y="511" text-anchor="end" font-size="28" font-weight="bold" fill="#292074">SOUTH PIER</text>{/if}
		{/if}
	{:else}
		<defs>
			<linearGradient id="dawn" x2="0" y2="1">
				<stop stop-color="#c06244"/><stop offset="1" stop-color="#ffe1a8"/>
			</linearGradient>
		</defs>
		<rect width="720" height="450" fill="#172c30"/>
		<g fill="#fcf4dc">
			<path d="M24 44L39 16L47 31L53 23L67 44H58L53 35L46 44L39 31L32 44Z"/>
			<text x="79" y="42" font-size="23" font-weight="bold" letter-spacing="-1">Ridge Walks</text>
			<text x="692" y="39" font-size="16" text-anchor="end">Routes　　 About　　 Contact</text>
		</g>
		{#if layer >= 2}
			<path d="M0 63H720V450H0Z" fill="url(#dawn)"/>
			<circle cx="548" cy="193" r="89" fill="#ffe4aa"/>
			<path d="M0 215L112 149L200 211L331 143L416 213L472 181L605 255L720 179V450H0Z" fill="#bd755b"/>
			<path d="M0 320L97 231L137 248L225 159L272 181L350 119L391 136L464 256L507 273L620 337L720 290V450H0Z" fill="#784d49"/>
			<path d="M170 283L226 161L196 254L277 188L242 275L351 120L319 232L391 137L440 234L377 201L312 304Z" fill="#f8cb97"/>
			<path d="M424 323L528 250L554 259L620 175L647 172L699 112L720 99V355Z" fill="#91574b"/>
			<path d="M527 252L556 259L620 175L645 173L699 112L672 176L637 196L651 219L603 206L582 252L559 247Z" fill="#ffd39f"/>
			<path d="M0 336L131 263L274 331L460 247L512 276L626 251L720 180V450H0Z" fill="#37545a"/>
			{#each Array(16) as _, i}
				<path d="M{490 + i*16} {322 - i*4}l8 -34 4 14 -5 -1 8 14 -6 -1 9 15Z" fill="#172c30"/>
			{/each}
			<path d="M0 352L135 322L232 348L316 320L481 371L576 332L720 273V450H0Z" fill="#172c30"/>
			{#each Array(20) as _, i}
				<path d="M310 {321+i*8}Q437 {381+i*7} 530 {356+i*7}T725 {285+i*9}" stroke="#73908c" opacity=".48" fill="none"/>
			{/each}
		{/if}
		{#if layer === 3}
			{#if layout}<path d="M0 63H370V450H0Z" fill="#172c30"/>{/if}
			<g fill="#fff9e8">
				<text x="30" y="164" font-size="17" letter-spacing="3">DRAKENSBERG</text>
				<text x="26" y="242" font-family="Georgia,serif" font-size="75" letter-spacing="-4">{value}</text>
				<text x="31" y="282" font-size="21">Guided day walk</text>
			</g>
			<path d="M30 320H206V374H30Z" fill="#ffd88b"/>
			<text x="49" y="354" font-size="21" font-weight="bold" fill="#172c30">{copy ? 'View dates' : 'Book now'}　↗</text>
		{/if}
	{/if}
	{#if note >= 0}
		{@const [x, y, w, h] = regions[job.id][note]}
		<g aria-hidden="true" pointer-events="none">
			<rect {x} {y} width={w} height={h} fill="none" stroke="#070a12" stroke-width="6"/>
			<rect {x} {y} width={w} height={h} fill="none" stroke="#8efcff" stroke-width="3" stroke-dasharray="8 4"/>
			<circle cx={x+22} cy={y-13} r="17" fill="#8efcff" stroke="#070a12" stroke-width="2"/>
			<text x={x+22} y={y-6} text-anchor="middle" font-size="20" font-weight="bold" fill="#070a12">{note+1}</text>
		</g>
	{/if}
</svg>
