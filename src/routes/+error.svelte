<script lang="ts">
	import { page } from '$app/state';
	import Missing from '#lib/components/Missing.svelte';
</script>

<Missing status={page.status} />
