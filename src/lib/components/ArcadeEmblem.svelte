<script lang="ts">
	type Emblem = 'eye' | 'relay' | 'pause' | 'lost' | 'victory';
	let { kind }: { kind: Emblem } = $props();

	const art = {
		eye: [
			' *            .      ╲    │    ╱        .        ',
			'      .         ╲   ╭▒▒▄▄━╋━▄▄▒▒╮   ╱        +   ',
			'          ·  ╲   ╭═▒▓▓╱╱│││╲╲▓▓▒═╮   ╱    .     ',
			'  ·      ╲   ╭═▄▓▓╱╱╱╭━━╋━━╮╲╲╲▓▓▄═╮   ╱        ',
			'     ╲   ╭═╦▓▓╱╱╱╭━▒▓▛▀▀▀▀▀▜▓▒━╮╲╲╲▓▓╦═╮   ╱   ',
			' ╲  ╭─╦═▒▓╱╱╱╭━▓▓▛▀  ╭╥━╥╮  ▀▜▓▓━╮╲╲╲▓▒═╦─╮  ╱ ',
			'╶━━╬▒▓╱╱╱╱╱╶━▓▓█     ╶┥●┝╴     █▓▓━╴╲╲╲╲╲▓▒╬━━╴',
			' ╱  ╰─╩═▒▓╲╲╲╰━▓▓▙▄  ╰╨━╨╯  ▄▟▓▓━╯╱╱╱▓▒═╩─╯  ╲ ',
			'     ╱   ╰═╩▓▓╲╲╲╰━▒▓▙▄▄▄▄▄▟▓▒━╯╱╱╱▓▓╩═╯   ╲   ',
			'    .    ╱   ╰═▀▓▓╲╲╲╰━━╋━━╯╱╱╱▓▓▀═╯   ╲     ·  ',
			'    ·         ╱   ╰═▒▓▓╲╲│╱╱▓▓▒═╯   ╲       .   ',
			'       +        ╱   ╰▒▒▀▀┿▀▀▒▒╯   ╲             ',
			'            .       ╱    │    ╲          *       '
		],
		relay: [
			'       ╱     │     ╲       ',
			'   ·     ╱   ╵   ╲     ·   ',
			'    ╲       ╱◆╲       ╱    ',
			'     ╲╭╮   ╱▓│▓╲   ╭╮╱     ',
			'      ╲▒╲ ╱▒▓│▓▒╲ ╱▒╱      ',
			'       ╰═╧╤▓▓╪▓▓╤╧═╯       ',
			'          ╰╮▓╫▓╭╯          ',
			'         ╱▓▓▓╫▓▓▓╲         ',
			'       ═╧════╩════╧═       '
		],
		pause: [
			'    ╷     ╷   ╷     ╷    ',
			' ╶──╨─╮ ╭─╨───╨─╮ ╭─╨──╴ ',
			'  ╭══╦╛ ╘╦══╕╒══╦╛ ╘╦══╮  ',
			' ╶╡▒▓║ ▓ ║▓▓││▓▓║ ▓ ║▓▒╞╴ ',
			' ╶╡▒▓║ ▓ ║▓▓││▓▓║ ▓ ║▓▒╞╴ ',
			'  ╰══╩╕ ╒╩══╛╘══╩╕ ╒╩══╯  ',
			' ╶──╥─╯ ╰─╥───╥─╯ ╰─╥──╴ ',
			'    ╵     ╵   ╵     ╵    '
		],
		lost: [
			'          ╎       ╲       ·    ',
			'    ·    ╱  ╭▒▄▄    ╲          ',
			'     ╭═╮╱╭═▓▓▀╲╲      ╲  .     ',
			'╶────╯ ╰╶╡▒▓█ ╱╱  ╱▒╮  ╶╲      ',
			'          ╰━▓▓▄╲   ╲▓▓━╮  ╲─╴ ',
			'      ·       ▀▀╲    ▀▓╯    . ',
			'                   ·     ╎    ',
			'           .          ·       '
		],
		victory: [
			'          ·     ╷     ·          ',
			'       ╲      ╭─╫─╮      ╱       ',
			'        ╲   ╭─╯▓╫▓╰─╮   ╱        ',
			' ╶━━━━━━═╪═╾┤▒▓ ▒ ▓▒├╼═╪═━━━━━━╴ ',
			'        ╱   ╰─╮▓╫▓╭─╯   ╲        ',
			'       ╱      ╰─╫─╯      ╲       ',
			'          ·     ╵     ·          '
		]
	} satisfies Record<Emblem, readonly string[]>;
</script>

<pre class="emblem" data-emblem={kind} aria-hidden="true">{#each art[kind] as line, i}<span class:core={Math.abs(i - (art[kind].length - 1) / 2) <= 1}>{line}</span>{/each}</pre>

<style>
	.emblem {
		display: grid;
		justify-content: center;
		margin: 0;
		color: var(--signal, var(--sage));
		font: 700 var(--emblem-glyph, clamp(7px, 2.4cqw, 13px))/0.94 ui-monospace, Menlo, monospace;
		white-space: pre;
		pointer-events: none;
	}

	.emblem[data-emblem='eye'] {
		font-size: var(--eye-glyph, min(2.4cqw, 16px));
		line-height: 0.91;
		text-shadow: 1px 0 var(--coral), -1px 0 var(--teal);
	}

	.emblem span {
		display: block;
	}

	.core {
		color: var(--cream);
	}
</style>
