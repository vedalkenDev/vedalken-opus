<script lang="ts">
	import type { UpgradeId } from '#lib/arcade/progress.ts';

	let { id }: { id: UpgradeId } = $props();

	const icons = {
		thrusters: { ink: 'coral', art: [' ╭┬╮ ╭┬╮ ', ' ╞█╡ ╞█╡ ', ' ╰╨╯ ╰╨╯ ', '  ▓╲ ╱▓  ', '   ░ ░   '] },
		twin: { ink: 'coral', art: [' ┃     ┃ ', ' ┃  ·  ┃ ', ' ▟█   █▙ ', ' ╚╤═╦═╤╝ ', '    ╹    '] },
		pierce: { ink: 'amber', art: ['    ▲    ', ' ╶──│──╴ ', '    █    ', ' ╶──│──╴ ', '    ▾    '] },
		shield: { ink: 'teal', art: [' ╔═════╗ ', ' ║  ◆  ║ ', ' ║ ░▓░ ║ ', ' ╚╗   ╔╝ ', '  ╚═╩═╝  '] },
		reserve: { ink: 'teal', art: ['  ┌───┐  ', ' ┌┴─┬─┴┐ ', ' │ ─┼─ │ ', ' └┬─┴─┬┘ ', '  └───┘  '] },
		boost: { ink: 'violet', art: ['  ╔▲ ▲╗  ', '  ║█ █║  ', '  ╚╤═╤╝  ', '   ▓ ▓   ', '   · ·   '] },
		rapidcache: { ink: 'amber', art: [' ╭─────╮ ', ' │╔═R═╗│ ', ' │║▓▓▓║│ ', ' │╚═══╝│ ', ' ╰─┴─┴─╯ '] },
		spreadcache: { ink: 'coral', art: [' ╭─────╮ ', ' │╔═P═╗│ ', ' │║▓▓▓║│ ', ' │╚═══╝│ ', ' ╰─┴─┴─╯ '] },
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
