<script lang="ts">
	import { ArrowRight, RotateCcw, Copy, Check, ShieldCheck } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { encrypt, type EncryptedData } from '#lib/util/encryption.ts';
	import { decrypt } from '#lib/util/decryption.ts';
	import { MetaTags } from 'svelte-meta-tags';
	import CipherText from '#lib/components/custom-ui/cipher-text.svelte';

	// Word list for generating random content
	const words = [
		'password',
		'secret',
		'token',
		'apikey',
		'database',
		'connection',
		'string',
		'private',
		'credential',
		'auth',
		'bearer',
		'session',
		'cookie',
		'jwt',
		'encryption',
		'decrypt',
		'hash',
		'salt',
		'key',
		'certificate',
		'ssl',
		'admin',
		'root',
		'user',
		'login',
		'access',
		'permission',
		'role'
	];

	const values = [
		'sk_fake_4eC39HqLyjWDarjtT1zdp7dc',
		'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
		'mongodb+srv://admin:pass@cluster.mongodb.net',
		'AKIAIOSFODNN7EXAMPLE',
		'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
		'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0',
		'xoxb-not-a-real-token-this-is-fake',
		'postgres://user:password@localhost:5432/db'
	];

	function generateContent(): string {
		const word = words[Math.floor(Math.random() * words.length)];
		const value = values[Math.floor(Math.random() * values.length)];
		return `const ${word} = "${value}";`;
	}

	let quantumMode = $state(false);
	let isEncrypting = $state(false);
	let isVerifying = $state(false);
	let verified = $state<{ success: boolean; content?: string } | null>(null);
	let copied = $state(false);

	// Demo state
	let plaintext = $state(generateContent());
	let result = $state<{
		encrypted: EncryptedData;
		decryptionKey: string;
	} | null>(null);

	async function runEncryption(useQuantum: boolean) {
		if (isEncrypting) return;
		isEncrypting = true;
		result = null;
		verified = null;

		// Small delay so the encrypting state is visible
		await new Promise((r) => setTimeout(r, 400));

		try {
			const output = await encrypt(plaintext, undefined, useQuantum);
			result = output;
		} catch (e) {
			console.error('Encryption failed:', e);
		} finally {
			isEncrypting = false;
		}
	}

	function regenerate() {
		plaintext = generateContent();
		result = null;
		runEncryption(quantumMode);
	}

	function toggleMode() {
		quantumMode = !quantumMode;
		runEncryption(quantumMode);
	}

	function truncate(str: string, len: number): string {
		if (str.length <= len) return str;
		return str.slice(0, len) + '...';
	}

	async function copyKey() {
		if (!result) return;
		await navigator.clipboard.writeText(result.decryptionKey);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	async function verifyDecryption() {
		if (!result || isVerifying) return;
		isVerifying = true;
		verified = null;

		try {
			const decrypted = await decrypt(result.encrypted, result.decryptionKey);
			verified = {
				success: decrypted.content === plaintext,
				content: decrypted.content
			};
		} catch (e) {
			console.error('Verification failed:', e);
			verified = { success: false };
		} finally {
			isVerifying = false;
		}
	}

	let debounceTimer: ReturnType<typeof setTimeout>;
	function debouncedEncrypt() {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => runEncryption(quantumMode), 300);
	}

	onMount(() => {
		runEncryption(false);
	});
</script>

<MetaTags
	title="Encrypted Pastes, Zero Knowledge"
	description="Zero-knowledge encrypted pastebin. Your content is encrypted in your browser before it leaves. The key lives in your URL—we only store ciphertext."
	canonical="https://enigmabin.com"
	openGraph={{
		images: [{ url: 'https://enigmabin.com/og/home.png', width: 1200, height: 630 }]
	}}
	twitter={{
		cardType: 'summary_large_image',
		image: 'https://enigmabin.com/og/home.png'
	}}
/>

<div class="container py-16 md:py-24">
	<!-- Hero -->
	<div class="mb-16 max-w-xl md:mb-24">
		<h1 class="mb-6 text-4xl leading-tight font-bold tracking-tight md:text-5xl">
			Encrypted pastes.<br />
			Zero knowledge.
		</h1>
		<p class="text-muted-foreground mb-8 text-lg leading-relaxed">
			Your content is encrypted in your browser before we ever see it. The key lives in your URL—we
			only store ciphertext.
		</p>
		<a
			href="/new"
			class="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-2 rounded-md px-5 py-2.5 font-medium transition-colors"
		>
			New paste
			<ArrowRight class="h-4 w-4" />
		</a>
	</div>

	<!-- Live Demo -->
	<div class="border-t pt-12">
		<div class="mb-6 flex items-center justify-between">
			<div>
				<h2 class="text-lg font-semibold">Live demo</h2>
				<p class="text-muted-foreground text-sm">
					Real encryption running in your browser right now
				</p>
			</div>
			<div class="flex items-center gap-2">
				<button
					onclick={regenerate}
					disabled={isEncrypting}
					class="border-border text-muted-foreground hover:text-foreground hover:border-foreground/20 rounded-md border p-2 transition-colors disabled:opacity-50"
					title="Generate new content"
				>
					<RotateCcw class="h-4 w-4" />
				</button>
				<button
					onclick={toggleMode}
					disabled={isEncrypting}
					class="rounded-md border px-3 py-2 font-mono text-xs transition-colors disabled:opacity-50
						{quantumMode
						? 'border-primary text-primary bg-primary/5'
						: 'border-border text-muted-foreground hover:text-foreground'}"
				>
					{quantumMode ? 'quantum' : 'classical'}
				</button>
			</div>
		</div>

		<div class="space-y-4">
			<!-- Input -->
			<div>
				<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
					Input
				</div>
				<textarea
					bind:value={plaintext}
					oninput={debouncedEncrypt}
					placeholder="Type anything here..."
					class="bg-card text-foreground focus:ring-primary/50 min-h-[72px] w-full resize-none rounded-lg border p-4 font-mono text-sm focus:ring-2 focus:outline-none md:min-h-[56px]"
					rows="2"
				></textarea>
			</div>

			<!-- Arrow -->
			<div class="text-muted-foreground/50 flex items-center gap-3 py-2">
				<div class="h-px flex-1 bg-current"></div>
				<span class="text-xs">
					{#if isEncrypting}
						encrypting...
					{:else}
						{quantumMode ? 'ML-KEM-1024 + X25519 → XChaCha20 ×2' : 'X25519 → XChaCha20-Poly1305'}
					{/if}
				</span>
				<div class="h-px flex-1 bg-current"></div>
			</div>

			{#if result}
				<!-- Encrypted output -->
				<div in:fade={{ duration: 150 }}>
					<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
						Ciphertext
					</div>
					<div
						class="bg-card text-muted-foreground max-h-[80px] overflow-hidden rounded-lg border p-4 font-mono text-xs break-all"
					>
						<CipherText value={truncate(result.encrypted.content, 200)} duration={700} />
					</div>
				</div>

				<!-- Crypto details -->
				<div class="grid gap-4 sm:grid-cols-2" in:fade={{ duration: 150, delay: 50 }}>
					<div>
						<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
							{quantumMode ? 'Sealed secrets' : 'Sealed secret'}
						</div>
						<div class="bg-card space-y-1.5 rounded-lg border p-4 font-mono text-xs">
							{#if quantumMode && result.encrypted.ciphertext1}
								<div class="flex gap-2">
									<span class="text-muted-foreground/60 shrink-0">quantum:</span>
									<span class="text-muted-foreground truncate"
										>{truncate(result.encrypted.ciphertext1, 24)}</span
									>
								</div>
							{/if}
							<div class="flex gap-2">
								<span class="text-muted-foreground/60 shrink-0"
									>{quantumMode ? 'classical:' : 'sealed:'}</span
								>
								<span class="text-muted-foreground truncate"
									>{truncate(result.encrypted.ciphertext2, 24)}</span
								>
							</div>
							{#if quantumMode && result.encrypted.nonce1}
								<div class="flex gap-2">
									<span class="text-muted-foreground/60 shrink-0">nonce₁:</span>
									<span class="text-muted-foreground truncate">{result.encrypted.nonce1}</span>
								</div>
							{/if}
							<div class="flex gap-2">
								<span class="text-muted-foreground/60 shrink-0"
									>{quantumMode ? 'nonce₂:' : 'nonce:'}</span
								>
								<span class="text-muted-foreground truncate">{result.encrypted.nonce2}</span>
							</div>
						</div>
					</div>

					<div>
						<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
							Decryption key
						</div>
						<div class="bg-card overflow-hidden rounded-lg border p-4 font-mono text-xs">
							<CipherText
								class="text-primary block break-all"
								value={truncate(result.decryptionKey, 64)}
								duration={650}
							/>
							<div class="mt-3 flex items-center justify-between">
								<span class="text-muted-foreground/60">
									{result.decryptionKey.length} chars ({quantumMode ? '~4.3KB' : '88B'} decoded)
								</span>
								<div class="flex gap-2">
									<button
										onclick={copyKey}
										class="border-border text-muted-foreground hover:text-foreground hover:border-foreground/20 rounded border p-1.5 transition-colors"
										title="Copy key"
									>
										{#if copied}
											<Check class="text-primary h-3 w-3" />
										{:else}
											<Copy class="h-3 w-3" />
										{/if}
									</button>
									<button
										onclick={verifyDecryption}
										disabled={isVerifying}
										class="rounded border p-1.5 transition-colors disabled:opacity-50
											{verified?.success === true
											? 'border-primary text-primary bg-primary/5'
											: verified?.success === false
												? 'border-destructive text-destructive'
												: 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/20'}"
										title="Verify decryption"
									>
										<ShieldCheck class="h-3 w-3" />
									</button>
								</div>
							</div>
							{#if verified?.success === true}
								<div class="border-border/50 mt-3 border-t pt-3">
									<div class="text-primary mb-1.5 flex items-center gap-1.5 text-xs">
										<Check class="h-3 w-3" />
										Decryption verified
									</div>
									<div class="text-muted-foreground/80 truncate font-mono text-[10px]">
										→ {truncate(verified.content || '', 50)}
									</div>
								</div>
							{:else if verified?.success === false}
								<div class="text-destructive mt-2 text-xs">Verification failed</div>
							{/if}
						</div>
					</div>
				</div>

				<!-- URL preview -->
				<div in:fade={{ duration: 150, delay: 100 }}>
					<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
						Share URL
					</div>
					<div class="bg-card overflow-hidden rounded-lg border p-4 font-mono text-sm">
						<span class="text-muted-foreground">enigmabin.com/p/</span><span class="text-foreground"
							>demo</span
						><span class="text-muted-foreground">#</span><CipherText
							class="text-primary"
							value={truncate(result.decryptionKey, 20)}
							duration={500}
						/>
					</div>
				</div>
			{:else if isEncrypting}
				<!-- Skeleton: Ciphertext -->
				<div>
					<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
						Ciphertext
					</div>
					<div class="bg-card max-h-[80px] overflow-hidden rounded-lg border p-4 font-mono text-xs">
						<div class="bg-muted h-4 w-full animate-pulse rounded"></div>
						<div class="bg-muted mt-1 h-4 w-3/4 animate-pulse rounded"></div>
					</div>
				</div>

				<!-- Skeleton: Crypto details -->
				<div class="grid gap-4 sm:grid-cols-2">
					<div>
						<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
							{quantumMode ? 'Sealed secrets' : 'Sealed secret'}
						</div>
						<div class="bg-card space-y-1.5 rounded-lg border p-4 font-mono text-xs">
							{#if quantumMode}
								<div class="bg-muted h-4 w-full animate-pulse rounded"></div>
							{/if}
							<div class="bg-muted h-4 w-5/6 animate-pulse rounded"></div>
							{#if quantumMode}
								<div class="bg-muted h-4 w-3/4 animate-pulse rounded"></div>
							{/if}
							<div class="bg-muted h-4 w-2/3 animate-pulse rounded"></div>
						</div>
					</div>

					<div>
						<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
							Decryption key
						</div>
						<div class="bg-card rounded-lg border p-4 font-mono text-xs">
							<div class="bg-muted h-4 w-full animate-pulse rounded"></div>
							<div class="bg-muted mt-2 h-4 w-1/2 animate-pulse rounded"></div>
						</div>
					</div>
				</div>

				<!-- Skeleton: URL preview -->
				<div>
					<div class="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
						Share URL
					</div>
					<div class="bg-card rounded-lg border p-4 font-mono text-sm">
						<div class="bg-muted h-5 w-3/4 animate-pulse rounded"></div>
					</div>
				</div>
			{/if}
		</div>

		<!-- Tech summary -->
		<div class="text-muted-foreground mt-8 flex flex-wrap gap-x-6 gap-y-1 border-t pt-6 text-xs">
			<span
				><span class="text-foreground">{quantumMode ? 'ML-KEM-1024 + X25519' : 'X25519'}</span> key exchange</span
			>
			<span><span class="text-foreground">XChaCha20-Poly1305</span>{quantumMode ? ' ×2' : ''}</span>
			<span
				><span class="text-foreground">{quantumMode ? '~4.3KB' : '88B'}</span> key in URL fragment</span
			>
		</div>
	</div>
</div>
