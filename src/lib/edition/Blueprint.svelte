<svg viewBox="0 0 640 520" fill="none" stroke="currentColor" aria-hidden="true">
	<defs>
		<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
			<path d="M0 0V5" stroke-width="2"/>
		</pattern>
		<g id="door"><path d="M0 0V-52" stroke-width="3"/><path d="M0-52A52 52 0 0 1 52 0"/></g>
		<g id="chair"><rect width="29" height="30" rx="5"/><path d="M0 24H29"/></g>
	</defs>
	<g opacity=".55" stroke-dasharray="12 4 2 4">
		<path d="M0 63H640M0 237H640M0 429H640M116 0V520M277 0V520M490 0V520M570 0V520"/>
	</g>
	<g stroke-width="8" stroke-linecap="square">
		<path d="M117 90V63H277V237H117V195M117 237V302M117 388V429H370V237H335M277 63H400M470 63H570V136M570 202V429H499M432 429H370M370 237H570M490 63V237M370 168H490M370 63V115"/>
	</g>
	<g stroke-width="1.5">
		<path d="M111 90H123V195H111ZM111 302H123V388H111ZM400 57H470V69H400ZM564 136H576V202H564ZM432 423H499V435H432Z"/>
		<path d="M202 237V305H324V237M202 296H324M202 282H324M202 268H324M202 254H324M263 237V305"/>
		<path d="M136 152V80H256V208H136V152H256M139 152L200 80M200 80L256 152"/>
		<use href="#door" x="280" y="237"/>
		<use href="#door" transform="translate(370,115) rotate(90)"/>
		<rect x="213" y="345" width="97" height="44" rx="4"/>
		{#each [217,251,285] as x}<use href="#chair" {x} y="389"/><use href="#chair" transform="translate({x+29} 345) rotate(180)"/>{/each}
		<path d="M387 253H553V290H432V409H387Z" fill="url(#hatch)"/>
		<circle cx="495" cy="347" r="43"/><circle cx="495" cy="347" r="36"/>
		<path d="M495 307V387M455 347H535"/>
		<path d="M508 77H554V219H508Z"/>
		{#each Array(12) as _, i}<path d="M508 {88 + i*11}H554"/>{/each}
	</g>
	<path d="M117 36V12M277 36V12M490 36V12M570 36V12M92 24H596M80 48V451M68 63H94M68 237H94M68 429H94"/>
	<path stroke-width="3" d="M111 30L123 18M271 30L283 18M484 30L496 18M564 30L576 18M74 69L86 57M74 243L86 231M74 435L86 423"/>
	<g fill="currentColor" stroke="none" text-anchor="middle" font-family="monospace" font-size="11">
		<text x="195" y="18">3 200</text><text x="383" y="18">4 260</text><text x="530" y="18">1 600</text>
		<text transform="translate(73 148) rotate(-90)">3 480</text><text transform="translate(73 333) rotate(-90)">3 840</text>
	</g>
	<g stroke="#ffbe6a" stroke-width="3">
		<circle cx="117" cy="149" r="67" stroke-dasharray="4 4"/>
		<path d="M68 195L14 249H-65"/>
	</g>
</svg>
