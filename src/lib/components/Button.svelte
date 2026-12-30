<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Props = { primary?: boolean; children: Snippet } & (({ href: string } & HTMLAnchorAttributes) | ({ href?: undefined } & HTMLButtonAttributes));
	let { primary = false, children, ...rest }: Props = $props();
</script>

<svelte:element this={rest.href ? 'a' : 'button'} type={rest.href ? undefined : 'button'} {...rest} class="button" class:primary>{@render children()}</svelte:element>

<style>
	.button { display: inline-flex; align-items: center; justify-content: center; min-height: var(--tap); box-sizing: border-box; padding: 0 1.1rem; border: 1px solid var(--line); background: none; color: var(--cream); font: 600 var(--text-md)/1.2 var(--body); text-decoration: none; }
	a.button.button { color: var(--cream); }
	.button.button:hover { border-color: var(--ice); color: var(--ice); }
	.primary.primary.primary, .primary.primary.primary:hover { background: var(--cream); border-color: var(--cream); color: var(--ground); }
	.primary.primary.primary:hover { background: var(--ice); border-color: var(--ice); }
	.button:disabled { opacity: .45; }
	@media (prefers-reduced-motion: no-preference) {
		.button { transition: background-color var(--fast) ease, border-color var(--fast) ease, color var(--fast) ease, transform var(--fast) var(--ease-out); }
		.button:active { transform: scale(.97); }
	}
</style>
