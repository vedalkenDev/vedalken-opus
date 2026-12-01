<script lang="ts">
	import type { UpgradeId } from '#lib/arcade/progress.ts';

	let { id }: { id: UpgradeId } = $props();

	const icons = {
		thrusters: { ink: 'coral', art: [' ╭┬╮ ╭┬╮ ', ' ╞█╡ ╞█╡ ', ' ╰╨╯ ╰╨╯ ', '  ▓╲ ╱▓  ', '   ░ ░   '] },
		trigger: { ink: 'amber', art: [' ╭┬━━╤╮  ', ' ╰╨╥═╧╯╸ ', '  ╱▓╲  · ', ' ╱▓╱  ·  ', ' ╰╯      '] },
		magazine: { ink: 'teal', art: ['  ╭┬┬┬╮  ', ' ╔╡▲▲▲╞╗ ', ' ║╡│││╞║ ', ' ╚╡▓▓▓╞╝ ', '  ╰╨╨╨╯  '] },
		twin: { ink: 'coral', art: [' ┃     ┃ ', ' ┃  ·  ┃ ', ' ▟█   █▙ ', ' ╚╤═╦═╤╝ ', '    ╹    '] },
		pierce: { ink: 'amber', art: ['    ▲    ', ' ╶──│──╴ ', '    █    ', ' ╶──│──╴ ', '    ▾    '] },
		shield: { ink: 'teal', art: [' ╔═════╗ ', ' ║  ◆  ║ ', ' ║ ░▓░ ║ ', ' ╚╗   ╔╝ ', '  ╚═╩═╝  '] },
		afterimage: { ink: 'violet', art: ['   ◇  ╱▌ ', ' ◇   ╱█▌ ', '   ◇ ◀█▌ ', ' ◇   ╲█▌ ', '   ◇  ╲▌ '] },
		reserve: { ink: 'teal', art: ['  ┌───┐  ', ' ┌┴─┬─┴┐ ', ' │ ─┼─ │ ', ' └┬─┴─┬┘ ', '  └───┘  '] },
		magnet: { ink: 'teal', art: [' ┏━━━┓ · ', ' ┃   ┗╸◇ ', ' ┃    ·◆ ', ' ┃   ┏╸◇ ', ' ┗━━━┛ · '] },
		linger: { ink: 'amber', art: ['  ╔═══╗  ', '   ╲▓╱   ', '    ·    ', '   ╱░╲   ', '  ╚═══╝  '] },
		lucky: { ink: 'amber', art: ['  · ✦    ', '   ╭╮ ◆  ', '  ╭╯╰╮   ', '  ╰╮╭╯ · ', '    ✧    '] },
		rail: { ink: 'coral', art: ['  ║ ▲ ║  ', '  ║ █ ║  ', ' ═╬═█═╬═ ', '  ║ │ ║  ', '  ╙─╨─╜  '] },
		caliber: { ink: 'coral', art: ['  ╱███╲  ', '  ▌▓◆▓▐  ', ' ╶╢▓█▓╟╴ ', '  ▌░█░▐  ', '   ▾ ▾   '] },
		pursuit: { ink: 'coral', art: ['    ◇    ', ' ╲  ╎  ╱ ', '  ╲ ◈ ╱  ', '   ◆ ◆   ', '   ▾ ▾   '] },
		sunder: { ink: 'coral', art: [' ╔══╗╔═╗ ', ' ║▓╱ ◆▓║ ', ' ║╱▓╲▓▓║ ', ' ╱▓░╱░╲╣ ', ' ╚══╧══╝ '] },
		intercept: { ink: 'teal', art: ['    ◇    ', '   ╱ ╲   ', '  ║ ⊙ ║  ', '   ╲ ╱   ', ' ═══╧═══ '] },
		profile: { ink: 'teal', art: [' ╷  ▲  ╷ ', ' │ ╱█╲ │ ', ' ›  ◆  ‹ ', ' │  █  │ ', ' ╵  ▾  ╵ '] },
		reboot: { ink: 'teal', art: ['  ╭─▲─╮  ', '  │╱ ╲│  ', '  │ ◈ │  ', '  │╲ ╱│  ', '  ╰─╨─╯  '] },
		scoop: { ink: 'amber', art: ['    ◆    ', '  ·   ·  ', ' ╲ ◇ ◇ ╱ ', '  ╲▒▓▒╱  ', '   ╚═╝   '] },
		brake: { ink: 'amber', art: ['  ╔═══╗  ', ' ▒║ ▼ ║▒ ', '  ╠═╫═╣  ', ' ░║ ◇ ║░ ', '  ╚═══╝  '] },
		vent: { ink: 'amber', art: ['  ╲ ╎ ╱  ', ' ╶─┌┼┐─╴ ', ' ←[ ◈ ]→ ', ' ╶─└┼┘─╴ ', '  ╱ ╎ ╲  '] },
		climb: { ink: 'violet', art: ['    ▲    ', '  ╱ ╎ ╲  ', ' ╞══╬══╡ ', '  ╲ ╎ ╱  ', '    ▼    '] },
		skim: { ink: 'violet', art: [' ─────── ', '    ▲    ', '  ╱▓◆▓╲  ', ' ╶╨─┴─╨╴ ', '  ·   ·  '] },
		breakaway: { ink: 'violet', art: ['  ╲ ▲ ╱  ', '  ╱▓◆▓╲  ', ' ▽═╩═╩═▽ ', '  ╎   ╎  ', '  ⇣   ⇣  '] },
		boost: { ink: 'violet', art: ['  ╔▲ ▲╗  ', '  ║█ █║  ', '  ╚╤═╤╝  ', '   ▓ ▓   ', '   · ·   '] },
		longdash: { ink: 'violet', art: [' ╭─────╮ ', ' ╞═╸ › ╡ ', ' ╞════›╡ ', ' ╞═╸ › ╡ ', ' ╰─────╯ '] },
		phase: { ink: 'violet', art: ['    ◆    ', '  ╱   ╲  ', ' ▒‹ ◇ ›▒ ', '  ╲   ╱  ', '    ◇    '] },
		breach: { ink: 'coral', art: [' ╔╗   ╔╗ ', ' ║╚╲ ╱╝║ ', ' ║░╲◆╱░║ ', ' ╚╗╱ ╲╔╝ ', '  ╵   ╵  '] },
		quarry: { ink: 'amber', art: ['  ╱▜▙╲   ', ' ╱▓╱▒▓╲· ', '╶══╪═══› ', ' ╲▓▒╲▓╱· ', '  ╲▛▟╱   '] },
		revenant: { ink: 'amber', art: ['    ▲    ', ' ╲  ║  ╱ ', '  ╲ ║ ╱  ', '  ╭╫╬╫╮  ', '  ░▓█▓░  '] },
		scrapguard: { ink: 'teal', art: [' ┌╴#╶┬┐  ', ' ├╢◇ ╞╡  ', ' ╞╪▓#╪╡  ', ' ╲┴╮┬╱   ', '   ╰╯    '] },
		retrojets: { ink: 'violet', art: ['  ▲ ▲ ▲  ', '  ║ ║ ║  ', ' ╔╩═╤═╩╗ ', ' ╚╗ ◆ ╔╝ ', '  ╰─▼─╯  '] },
		grounding: { ink: 'teal', art: [' ╭┬┬┬┬┬╮ ', ' ├╳┼ϟ┼╳┤ ', ' ├┼╳┼╳┼┤ ', ' ╰┴┴┬┴┴╯ ', '   ═╧═   '] },
		hammer: { ink: 'coral', art: ['  │ │ ┃  ', '  │ │ ┃  ', ' ╺┷━┷━┻╸ ', '  ╲▓█▓╱  ', '   ╰─╯   '] },
		ram: { ink: 'teal', art: ['   ╲▼╱   ', '  ─ ✕ ─  ', '  ╱▲▲▲╲  ', ' ▕▓███▓▏ ', '  ╰───╯  '] },
		bounty: { ink: 'amber', art: ['   ╲▼╱   ', '    ◆    ', '    ╎    ', '  ╲ ◇ ╱  ', '   ╲▁╱   '] },
		graze: { ink: 'violet', art: ['  •      ', '   ·  ▲  ', '    ·╱█╲ ', '   · ╰─╯ ', '  •      '] },
		rapidcache: { ink: 'amber', art: [' ╭─────╮ ', ' │╔═R═╗│ ', ' │║▓▓▓║│ ', ' │╚═══╝│ ', ' ╰─┴─┴─╯ '] },
		spreadcache: { ink: 'coral', art: [' ╭─────╮ ', ' │╔═P═╗│ ', ' │║▓▓▓║│ ', ' │╚═══╝│ ', ' ╰─┴─┴─╯ '] },
		dashcache: { ink: 'violet', art: [' ╭─────╮ ', ' │╔═D═╗│ ', ' │║▓▓▓║│ ', ' │╚═══╝│ ', ' ╰─┴─┴─╯ '] },
		patch: { ink: 'teal', art: ['    ┃    ', ' ┌──╂──┐ ', ' │━━╋━━│ ', ' └──╂──┘ ', '    ┃    '] }
	} satisfies Record<UpgradeId, { ink: string; art: string[] }>;
</script>

<span class="icon" style:--ink={'var(--' + icons[id].ink + ')'} aria-hidden="true">
	<span>{icons[id].art.join('\n')}</span>
</span>

<style>
	.icon {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		inline-size: var(--upgrade-icon-size, 4.3em);
		color: color-mix(in srgb, var(--ink) 55%, var(--cream));
		box-sizing: border-box;
		text-shadow: none;
	}

	.icon span {
		font-family: ui-monospace, Menlo, monospace;
		font-size: min(var(--upgrade-icon-glyph, 0.72em), calc(var(--upgrade-icon-size, 4.3em) / 5.7));
		font-weight: 400;
		letter-spacing: 0;
		line-height: 0.8;
		white-space: pre;
	}
</style>
