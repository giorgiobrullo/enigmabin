<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Loader2, Check, AlertTriangle } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { onMount } from 'svelte';
	import { noiseLike, scrambleLines } from '#lib/util/cipher.ts';

	let isLoading = $state(false);
	let error = $state<string | null>(null);
	let isDeleted = $state(false);

	const burnToken = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';

	// The paste id resolves out of noise on load and shreds back into noise once deleted
	const pasteId = page.params.id ?? '';
	let shownId = $state(pasteId);
	const scrambleId = (from: string, to: string) =>
		scrambleLines({ from: [from], to: [to], duration: 350, onFrame: ([l]) => (shownId = l ?? '') });

	onMount(() => {
		scrambleId(noiseLike(pasteId), pasteId);
	});

	async function handleDelete() {
		if (isLoading || !burnToken) return;
		isLoading = true;
		error = null;

		try {
			const response = await fetch('/api/paste/delete', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id: page.params.id, burnToken })
			});

			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.message || 'Failed to delete');
			}

			await scrambleId(pasteId, noiseLike(pasteId));
			isDeleted = true;
			toast.success('Paste deleted');
		} catch (e: any) {
			error = e.message || 'Failed to delete paste';
			toast.error(error ?? 'Failed to delete paste');
		} finally {
			isLoading = false;
		}
	}
</script>

<div class="container py-16 md:py-24">
	<div class="mx-auto max-w-md">
		{#if !burnToken}
			<div class="space-y-4 rounded-lg border p-6 text-center">
				<AlertTriangle class="text-muted-foreground mx-auto h-10 w-10" />
				<div>
					<h1 class="mb-2 text-lg font-semibold">Invalid URL</h1>
					<p class="text-muted-foreground text-sm">
						This deletion URL is incomplete. Make sure you have the full URL including the part
						after the #.
					</p>
				</div>
			</div>
		{:else if isDeleted}
			<div class="space-y-4 rounded-lg border p-6 text-center">
				<Check class="text-primary mx-auto h-10 w-10" />
				<div>
					<h1 class="mb-2 text-lg font-semibold">Paste deleted</h1>
					<p class="text-muted-foreground text-sm">
						The paste has been permanently removed from our servers.
					</p>
					<code
						class="bg-muted text-muted-foreground/70 mt-3 inline-block rounded px-1.5 py-0.5 font-mono text-xs line-through"
						aria-hidden="true">{shownId}</code
					>
				</div>
			</div>
		{:else}
			<div class="space-y-6 rounded-lg border p-6">
				<div class="text-center">
					<h1 class="mb-2 text-lg font-semibold">Delete paste</h1>
					<p class="text-muted-foreground text-sm">
						This will permanently delete paste
						<code class="bg-muted rounded px-1.5 py-0.5 font-mono text-xs"
							><span aria-hidden="true">{shownId}</span><span class="sr-only">{pasteId}</span></code
						>
					</p>
				</div>

				{#if error}
					<div class="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
						{error}
					</div>
				{/if}

				<Button variant="destructive" disabled={isLoading} onclick={handleDelete} class="w-full">
					{#if isLoading}
						<Loader2 class="mr-2 h-4 w-4 animate-spin" />
						Deleting...
					{:else}
						Delete permanently
					{/if}
				</Button>
			</div>
		{/if}
	</div>
</div>
