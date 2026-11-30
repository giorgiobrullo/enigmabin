<script lang="ts">
	import { untrack } from 'svelte';
	import { noiseLike, scrambleLines } from '#lib/util/cipher.ts';

	let {
		value,
		duration = 350,
		class: className = ''
	}: { value: string; duration?: number; class?: string } = $props();

	// What is drawn; screen readers get `value` directly (see markup)
	let shown = $state('');
	let controller: AbortController | undefined;

	$effect(() => {
		const target = value;
		controller?.abort();
		const c = (controller = new AbortController());
		// Resolve from noise shaped like the new value (or from what was shown before)
		// untrack: reading `shown` must not make this effect re-run on every frame
		const current = untrack(() => shown);
		const from = current.length ? current : noiseLike(target);
		scrambleLines({
			from: [from],
			to: [target],
			duration,
			signal: c.signal,
			onFrame: ([line]) => (shown = line ?? '')
		});
		return () => c.abort();
	});
</script>

<span class={className}
	><span aria-hidden="true">{shown}</span><span class="sr-only">{value}</span></span
>
