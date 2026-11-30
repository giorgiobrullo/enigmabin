<script lang="ts">
	import MonacoEditor from '#lib/components/custom-ui/monaco-editor/monaco-editor.svelte';
	import type { EditorApi, EditorSnapshot } from '#lib/components/custom-ui/monaco-editor/types.ts';
	import CipherOverlay from '#lib/components/custom-ui/cipher-overlay.svelte';
	import {
		noiseLike,
		scrambleLines,
		prefersReducedMotion,
		motionMs,
		wait
	} from '#lib/util/cipher.ts';
	import { slide, scale } from 'svelte/transition';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Select from '#lib/components/ui/select/index.ts';
	import * as Tooltip from '#lib/components/ui/tooltip/index.ts';
	import { Switch } from '#lib/components/ui/switch/index.ts';
	import { Copy, Loader2, Check, AlertTriangle, Code, FileText } from '@lucide/svelte';
	import { encrypt } from '#lib/util/encryption.ts';
	import { toast } from 'svelte-sonner';
	import { Carta, MarkdownEditor } from 'carta-md';
	import { emoji } from '@cartamd/plugin-emoji';
	import { slash } from '@cartamd/plugin-slash';
	import { code } from '@cartamd/plugin-code';
	import { MetaTags } from 'svelte-meta-tags';
	import DOMPurify from 'dompurify';
	import 'carta-md/default.css';
	import '@cartamd/plugin-emoji/default.css';
	import '@cartamd/plugin-slash/default.css';
	import '@cartamd/plugin-code/default.css';
	import '#lib/styles/carta-github.scss';

	const carta = new Carta({
		// The preview renders raw HTML from the markdown, so it must be sanitized
		sanitizer: (html: string) => DOMPurify.sanitize(html),
		extensions: [emoji(), slash(), code()]
	});

	const MAX_CHARS = 2000000;
	// Server limit on the base64 ciphertext (see src/lib/server/validation.ts)
	const MAX_ENCRYPTED_CONTENT = 2000000;
	let content = $state('');
	let editorMode = $state<'code' | 'text'>('code');
	let expiration = $state('7d');
	let burnOnView = $state(false);
	let useQuantum = $state(false);
	let generatedUrl = $state('');
	let generatedBurnUrl = $state('');
	let isLoading = $state(false);
	let copiedUrl = $state(false);
	let copiedBurnUrl = $state(false);

	// What the URL fields show while their value resolves out of noise
	let shownUrl = $state('');
	let shownBurnUrl = $state('');

	// Encryption moment: the visible editor text scrambles into noise in place
	let editorApi: EditorApi | null = null;
	let overlay = $state<{
		snapshot: EditorSnapshot;
		lines: string[];
		tone: 'plain' | 'cipher';
		fading: boolean;
	} | null>(null);

	async function playEncrypt(): Promise<(ok: boolean) => Promise<void>> {
		const done = async () => {};
		if (editorMode !== 'code' || !editorApi || prefersReducedMotion()) return done;
		const snapshot = editorApi.snapshot();
		const text = snapshot.lines.map((l) => l.text);
		if (!text.some((l) => l.trim())) return done;

		overlay = { snapshot, lines: text, tone: 'plain', fading: false };
		// Next frame: tint towards the accent while the characters scramble
		requestAnimationFrame(() => overlay && (overlay.tone = 'cipher'));
		await scrambleLines({
			from: text,
			to: text.map(noiseLike),
			duration: 750,
			onFrame: (lines) => overlay && (overlay.lines = lines)
		});

		// Called once the paste exists (or failed): let the noise go and show the editor again
		return async (ok: boolean) => {
			if (!overlay) return;
			if (!ok) {
				overlay.tone = 'plain';
				await scrambleLines({
					from: overlay.lines,
					to: text,
					duration: 400,
					onFrame: (lines) => overlay && (overlay.lines = lines)
				});
			} else {
				await wait(250);
			}
			overlay.fading = true;
			await wait(300);
			overlay = null;
		};
	}

	function resolveUrls() {
		for (const [target, set] of [
			[generatedUrl, (v: string) => (shownUrl = v)],
			[generatedBurnUrl, (v: string) => (shownBurnUrl = v)]
		] as const) {
			scrambleLines({
				from: [noiseLike(target)],
				to: [target],
				duration: 650,
				onFrame: ([l]) => set(l ?? '')
			});
		}
	}

	const expirationOptions = [
		{ value: '1h', label: '1 hour' },
		{ value: '1d', label: '1 day' },
		{ value: '7d', label: '1 week' },
		{ value: '30d', label: '30 days' },
		{ value: '', label: 'Never' }
	];

	const expirationTrigger = $derived(
		expirationOptions.find((option) => option.value === expiration)?.label ?? 'Select'
	);

	async function handleSubmit() {
		if (isLoading) return;
		isLoading = true;
		// Runs alongside the real work below; it never holds up the request
		const encryptAnimation = playEncrypt();
		let created = false;

		try {
			const initResponse = await fetch('/api/paste/init', { method: 'POST' });
			if (!initResponse.ok) throw new Error(`Init failed (${initResponse.status})`);
			const { pasteId, burnToken } = await initResponse.json();

			const { encrypted, decryptionKey, burnKey } = await encrypt(
				content,
				burnOnView ? burnToken : undefined,
				useQuantum
			);

			// Multi-byte characters and JSON escaping make the ciphertext larger than the text
			if (encrypted.content.length > MAX_ENCRYPTED_CONTENT) {
				toast.error('Paste is too large once encrypted. Try trimming it.');
				return;
			}

			const response = await fetch('/api/paste', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id: pasteId, encrypted, expiration, burnKey })
			});
			if (!response.ok) throw new Error(`Upload failed (${response.status})`);

			const { url } = await response.json();
			generatedUrl = `${window.location.origin}${url}#${decryptionKey}`;
			generatedBurnUrl = `${window.location.origin}${url}/delete#${burnToken}`;
			created = true;
			// Let the scramble finish before the links appear, so the two read as one moment
			const finish = await encryptAnimation;
			resolveUrls();
			finish(true);
			toast.success('Paste created');
		} catch (error) {
			console.error('Failed to create paste:', error);
			toast.error('Failed to create paste');
			if (!created) (await encryptAnimation)(false);
		} finally {
			isLoading = false;
		}
	}

	async function copyUrl(url: string, type: 'url' | 'burn') {
		try {
			await navigator.clipboard.writeText(url);
			if (type === 'url') {
				copiedUrl = true;
				setTimeout(() => (copiedUrl = false), 2000);
			} else {
				copiedBurnUrl = true;
				setTimeout(() => (copiedBurnUrl = false), 2000);
			}
		} catch {
			toast.error('Failed to copy');
		}
	}

	const charsRemaining = $derived(MAX_CHARS - content.length);
	const remainingSize = $derived(() => {
		const bytes = charsRemaining;
		if (bytes >= 1000000) return `${(bytes / 1000000).toFixed(1)} MB`;
		return `${(bytes / 1000).toFixed(0)} KB`;
	});
	const isValid = $derived(content.length > 0 && content.length <= MAX_CHARS);
</script>

<MetaTags
	title="New Paste"
	description="Create a new encrypted paste. Your content is encrypted in your browser before upload. Optional quantum-resistant encryption available."
	canonical="https://enigmabin.com/new"
	openGraph={{
		images: [{ url: 'https://enigmabin.com/og/new.png', width: 1200, height: 630 }]
	}}
	twitter={{
		cardType: 'summary_large_image',
		image: 'https://enigmabin.com/og/new.png'
	}}
/>

<Tooltip.Provider>
	<div class="container py-8 md:py-12">
		<div class="mx-auto max-w-4xl">
			<!-- Header -->
			<div class="mb-6">
				<h1 class="mb-1 text-2xl font-bold tracking-tight">New paste</h1>
				<p class="text-muted-foreground text-sm">Encrypted in your browser before it leaves.</p>
			</div>

			<form
				class="space-y-6"
				onsubmit={(e) => {
					e.preventDefault();
					handleSubmit();
				}}
			>
				<!-- Editor -->
				<div class="space-y-2">
					<!-- Mode toggle -->
					<div class="flex items-center justify-between">
						<div class="bg-muted/50 flex rounded-md border p-0.5">
							<button
								type="button"
								onclick={() => (editorMode = 'code')}
								class="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors {editorMode ===
								'code'
									? 'bg-background text-foreground shadow-sm'
									: 'text-muted-foreground hover:text-foreground'}"
							>
								<Code class="h-3.5 w-3.5" />
								Code
							</button>
							<button
								type="button"
								onclick={() => (editorMode = 'text')}
								class="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors {editorMode ===
								'text'
									? 'bg-background text-foreground shadow-sm'
									: 'text-muted-foreground hover:text-foreground'}"
							>
								<FileText class="h-3.5 w-3.5" />
								Text
							</button>
						</div>
						<p class="text-muted-foreground text-xs">{remainingSize()} remaining</p>
					</div>

					<!-- Editor area -->
					{#if editorMode === 'code'}
						<div class="relative h-[600px] overflow-hidden rounded-lg border">
							<MonacoEditor
								bind:value={content}
								placeholder="Paste or type here. It's encrypted before it leaves your browser."
								onready={(api) => (editorApi = api)}
							/>
							{#if overlay}
								<CipherOverlay
									snapshot={overlay.snapshot}
									lines={overlay.lines}
									tone={overlay.tone}
									fading={overlay.fading}
								/>
							{/if}
						</div>
					{:else}
						<div class="carta-wrapper h-[600px] overflow-hidden rounded-lg border">
							<MarkdownEditor
								{carta}
								bind:value={content}
								mode="tabs"
								theme="github"
								placeholder="Write your text or markdown here..."
							/>
						</div>
					{/if}
				</div>

				<!-- Options -->
				<div class="grid gap-4 sm:grid-cols-2">
					<div class="bg-card space-y-4 rounded-lg border p-4">
						<div class="space-y-2">
							<span class="text-sm font-medium">Expiration</span>
							<Select.Root type="single" bind:value={expiration}>
								<Select.Trigger class="w-full">{expirationTrigger}</Select.Trigger>
								<Select.Content>
									{#each expirationOptions as option}
										<Select.Item value={option.value} label={option.label}
											>{option.label}</Select.Item
										>
									{/each}
								</Select.Content>
							</Select.Root>
							{#if expiration === ''}
								<p class="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
									<AlertTriangle class="mt-0.5 h-3 w-3 shrink-0" />
									<span
										>Stored indefinitely. Only deletable via deletion URL{burnOnView
											? ' or burn-after-reading'
											: ''}.</span
									>
								</p>
							{/if}
						</div>

						<div class="flex items-center justify-between">
							<div>
								<Tooltip.Root>
									<Tooltip.Trigger
										class="cursor-help text-sm font-medium underline decoration-dotted underline-offset-4"
										>Burn after reading</Tooltip.Trigger
									>
									<Tooltip.Content class="max-w-xs"
										>Server verifies key possession before releasing ciphertext, then deletes
										atomically.</Tooltip.Content
									>
								</Tooltip.Root>
								<p class="text-muted-foreground text-xs">Delete after first view</p>
							</div>
							<Switch bind:checked={burnOnView} />
						</div>

						<div class="flex items-center justify-between">
							<div>
								<Tooltip.Root>
									<Tooltip.Trigger
										class="cursor-help text-sm font-medium underline decoration-dotted underline-offset-4"
										>Quantum-resistant</Tooltip.Trigger
									>
									<Tooltip.Content class="max-w-xs"
										>Adds ML-KEM-1024 on top of X25519. Safe against future quantum computers, but
										URLs grow to ~4.5k chars.</Tooltip.Content
									>
								</Tooltip.Root>
								<p class="text-muted-foreground text-xs">Longer URLs (~4.5k chars)</p>
							</div>
							<Switch bind:checked={useQuantum} />
						</div>
					</div>

					<div class="bg-card space-y-4 rounded-lg border p-4">
						<Button type="submit" disabled={!isValid || isLoading} class="w-full">
							{#if isLoading}
								<Loader2 class="mr-2 h-4 w-4 animate-spin" />
								Creating...
							{:else}
								Create paste
							{/if}
						</Button>

						{#if generatedUrl}
							<div class="space-y-4" transition:slide={{ duration: motionMs(260) }}>
								<!-- Share URL -->
								<div class="space-y-1.5">
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground text-xs font-medium">Decryption URL</span>
										<span class="text-muted-foreground/60 text-xs">share this</span>
									</div>
									<div class="flex gap-2">
										<input
											type="text"
											readonly
											value={shownUrl || generatedUrl}
											class="bg-muted/50 h-9 flex-1 truncate rounded-md border px-3 text-sm"
										/>
										<Button
											type="button"
											variant="outline"
											size="icon"
											class="h-9 w-9 shrink-0"
											onclick={() => copyUrl(generatedUrl, 'url')}
										>
											{#key copiedUrl}
												<span class="flex" in:scale={{ duration: motionMs(180), start: 0.6 }}>
													{#if copiedUrl}
														<Check class="text-primary h-4 w-4" />
													{:else}
														<Copy class="h-4 w-4" />
													{/if}
												</span>
											{/key}
										</Button>
									</div>
									<p class="text-muted-foreground text-xs">
										Contains the key. Lose it = lose access forever.
									</p>
								</div>

								<!-- Delete URL -->
								<div class="space-y-1.5">
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground text-xs font-medium">Deletion URL</span>
										<span class="text-xs text-amber-600 dark:text-amber-400">keep private</span>
									</div>
									<div class="flex gap-2">
										<input
											type="text"
											readonly
											value={shownBurnUrl || generatedBurnUrl}
											class="bg-muted/50 h-9 flex-1 truncate rounded-md border px-3 text-sm"
										/>
										<Button
											type="button"
											variant="outline"
											size="icon"
											class="h-9 w-9 shrink-0"
											onclick={() => copyUrl(generatedBurnUrl, 'burn')}
										>
											{#key copiedBurnUrl}
												<span class="flex" in:scale={{ duration: motionMs(180), start: 0.6 }}>
													{#if copiedBurnUrl}
														<Check class="text-primary h-4 w-4" />
													{:else}
														<Copy class="h-4 w-4" />
													{/if}
												</span>
											{/key}
										</Button>
									</div>
									<p class="text-muted-foreground text-xs">
										Allows permanent deletion. Cannot be recovered.
									</p>
								</div>
							</div>
						{:else}
							<p class="text-muted-foreground py-4 text-center text-xs">
								You'll get two URLs: one to share, one to delete.
							</p>
						{/if}
					</div>
				</div>
			</form>
		</div>
	</div>
</Tooltip.Provider>

<style>
	.carta-wrapper :global(.carta-editor) {
		height: 100%;
		display: flex;
		flex-direction: column;
	}
</style>
