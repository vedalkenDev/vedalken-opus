<script lang="ts">
	import Swap from './Swap.svelte';

	/**
	 * A native select that sits inside a sentence. Keyboard, touch and screen readers use the
	 * select itself. A mouse gets a menu that grows out of the words it was opened from.
	 */
	let { name, label, value = $bindable(), options, choose }: {
		name: string;
		label: string;
		value: string;
		options: { value: string; label: string }[];
		/** Runs the change, so the letter can move its other words around it. */
		choose: (update: () => void) => void;
	} = $props();

	let root: HTMLSpanElement;
	let select: HTMLSelectElement;
	let open = $state(false);
	let active = $state(0);
	let shift = $state(0);

	function press(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.button !== 0) return;
		if (open) { open = false; return; }
		active = options.findIndex((option) => option.value === value);
		const { left } = root.getBoundingClientRect();
		shift = Math.min(0, document.documentElement.clientWidth - left - 320);
		open = true;
	}
	function pick(index: number) {
		open = false;
		const next = options[index].value;
		if (next !== value) choose(() => value = next);
	}
	function keys(event: KeyboardEvent) {
		if (!open) return;
		if (event.key === 'Tab') { open = false; return; }
		const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
		if (step) active = (active + step + options.length) % options.length;
		else if (event.key === 'Enter' || event.key === ' ') pick(active);
		else if (event.key === 'Escape') open = false;
		else return;
		event.preventDefault();
	}
</script>

<svelte:window onpointerdown={(event) => { if (open && !root.contains(event.target as Node)) open = false; }} />

<span class="choice" class:open bind:this={root}>
	<span class="shown" aria-hidden="true"><Swap text={options.find((option) => option.value === value)?.label ?? ''} /><svg viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" /></svg></span>
	<select
		{name}
		aria-label={label}
		bind:value
		bind:this={select}
		onpointerdown={press}
		onmousedown={(event) => {
			// Touch also sends this event, and there the native picker is better.
			if (event.button !== 0 || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
			event.preventDefault();
			select.focus({ preventScroll: true });
		}}
		onkeydown={keys}
		onblur={() => open = false}
	>
		{#each options as option (option.value)}<option value={option.value}>{option.label}</option>{/each}
	</select>
	<!-- The select above is the accessible control. Pressing, dragging to a line and releasing also works. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<span class="menu" aria-hidden="true" style:left="{shift}px" style:transform-origin="{24 - shift}px -8px" onmousedown={(event) => event.preventDefault()}>
		{#each options as option, i (option.value)}
			<span class="line" class:active={i === active} onpointermove={() => active = i} onpointerup={(event) => { if (event.button === 0) pick(i); }}>
				{option.label}
				<svg viewBox="0 0 20 20" class:chosen={option.value === value}><path d="M2 10l5 5L18 4" /></svg>
			</span>
		{/each}
	</span>
</span>

<style>
	.choice { display: block; }
	.shown { display: block; overflow: clip; padding: 0 .85em 0 .06em; }
	.shown > svg { position: absolute; right: .16em; bottom: calc(var(--row) / 2 - .2em); width: .42em; fill: none; stroke: currentColor; stroke-width: 1.6; }
	select { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; opacity: 0; font: inherit; cursor: pointer; }
	option { background: var(--ground); color: var(--cream); font-size: 1rem; }
	/* Closed, it takes no space. Hidden but still laid out, it made phones scroll sideways. */
	.menu {
		display: none;
		position: absolute;
		top: calc(100% + 8px);
		z-index: 5;
		box-sizing: border-box;
		width: 300px;
		padding: 6px;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: #0b0c11;
		color: var(--muted);
		font: 1rem/1.4 Inter, Arial, sans-serif;
		letter-spacing: 0;
		white-space: normal;
		user-select: none;
		opacity: 0;
		transition: opacity 120ms cubic-bezier(.23, 1, .32, 1), scale 120ms cubic-bezier(.23, 1, .32, 1), display 120ms allow-discrete;
	}
	.open .menu { display: block; opacity: 1; transition-duration: 180ms; }
	@starting-style { .open .menu { opacity: 0; } }
	.line { display: flex; justify-content: space-between; gap: 1.5rem; padding: .62rem .7rem; border-radius: 6px; cursor: pointer; }
	.line.active { background: #1a1d26; color: var(--cream); }
	.line svg { flex: none; width: 1rem; fill: none; stroke: var(--ice); stroke-width: 1.8; visibility: hidden; }
	.open .line svg.chosen { visibility: visible; }
	@media (prefers-reduced-motion: no-preference) {
		.menu:not(.open .menu) { scale: .95; }
		@starting-style { .open .menu { scale: .95; } }
		.shown > svg { transition: transform 200ms cubic-bezier(.23, 1, .32, 1); }
		.open .shown > svg { transform: rotate(180deg); }
	}
</style>
