<script lang="ts">
	import '../app.css';
	import 'overlayscrollbars/overlayscrollbars.css';
	import { ModeWatcher } from 'mode-watcher';
	import { toggleMode } from 'mode-watcher';
	import { Sun, Moon } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { OverlayScrollbarsComponent } from 'overlayscrollbars-svelte';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import { MetaTags } from 'svelte-meta-tags';
	import LogoLock from '#lib/components/custom-ui/logo-lock.svelte';
	import { setupAnalytics } from '#lib/analytics.js';
	import { onNavigate } from '$app/navigation';
	import { prefersReducedMotion } from '#lib/util/cipher.ts';

	let { children } = $props();

	setupAnalytics();

	// Page transitions: cross-fade the content while the header stays put (see app.css).
	// Browsers without the View Transitions API just navigate normally.
	onNavigate((navigation) => {
		if (!document.startViewTransition || prefersReducedMotion()) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	// Fade between light and dark instead of snapping
	function switchTheme() {
		if (!document.startViewTransition || prefersReducedMotion()) return toggleMode();
		document.documentElement.dataset.themeSwitch = '';
		const t = document.startViewTransition(() => toggleMode());
		t.finished.finally(() => delete document.documentElement.dataset.themeSwitch);
	}

	const defaultMeta = {
		title: 'EnigmaBin',
		titleTemplate: '%s | EnigmaBin',
		description:
			"Zero-knowledge encrypted pastebin. Your content is encrypted in your browser before it leaves. We can't read your pastes.",
		canonical: 'https://enigmabin.com',
		openGraph: {
			type: 'website',
			url: 'https://enigmabin.com',
			title: 'EnigmaBin',
			description:
				"Zero-knowledge encrypted pastebin. End-to-end encryption means we can't read your pastes.",
			siteName: 'EnigmaBin',
			images: [
				{
					url: 'https://enigmabin.com/og/home.png',
					width: 1200,
					height: 630,
					alt: 'EnigmaBin - Zero-knowledge encrypted pastebin'
				}
			]
		},
		twitter: {
			cardType: 'summary_large_image' as const,
			title: 'EnigmaBin',
			description:
				"Zero-knowledge encrypted pastebin. End-to-end encryption means we can't read your pastes.",
			image: 'https://enigmabin.com/og/home.png'
		}
	};
</script>

<MetaTags {...defaultMeta} />

<OverlayScrollbarsComponent
	element="div"
	options={{ scrollbars: { autoHide: 'scroll' } }}
	class="flex h-screen flex-col"
	defer
>
	<header
		class="site-header bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-0 z-50 border-b backdrop-blur"
	>
		<div class="container flex h-14 items-center justify-between">
			<a href="/" class="flex items-center gap-2 text-lg font-semibold tracking-tight">
				<LogoLock />
				enigmabin
			</a>
			<nav class="flex items-center gap-1">
				<a
					href="/about"
					class="text-muted-foreground hover:text-foreground px-1.5 py-1.5 text-sm transition-colors sm:px-3"
				>
					About
				</a>
				<a
					href="/faq"
					class="text-muted-foreground hover:text-foreground px-1.5 py-1.5 text-sm transition-colors sm:px-3"
				>
					FAQ
				</a>
				<a
					href="/new"
					class="bg-primary text-primary-foreground hover:bg-primary/90 ml-1 rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors sm:ml-2"
				>
					New<span class="max-[379px]:sr-only">&nbsp;Paste</span>
				</a>
				<Button onclick={switchTheme} variant="ghost" size="icon" class="h-8 w-8 sm:ml-1">
					<Sun class="h-4 w-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
					<Moon
						class="absolute h-4 w-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0"
					/>
					<span class="sr-only">Toggle theme</span>
				</Button>
			</nav>
		</div>
	</header>

	<ModeWatcher disableHeadScriptInjection />
	<Toaster />

	<main class="flex-1">
		{@render children()}
	</main>

	<footer class="text-muted-foreground border-t py-6 text-sm">
		<div class="container flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<p>End-to-end encrypted. Zero knowledge.</p>
			<div class="flex gap-4">
				<a href="mailto:contact@enigmabin.com" class="hover:text-foreground transition-colors"
					>Contact</a
				>
				<a
					href="https://github.com/giorgiobrullo/enigmabin"
					target="_blank"
					rel="noreferrer"
					class="hover:text-foreground transition-colors">GitHub</a
				>
				<a
					href="http://enigmabinwlvg6hyekqa6ks3cw3b6jyynmpqrc5zc23g3rgngvu4w3id.onion"
					class="hover:text-foreground transition-colors"
					title="Tor Hidden Service">.onion</a
				>
			</div>
		</div>
	</footer>
</OverlayScrollbarsComponent>
