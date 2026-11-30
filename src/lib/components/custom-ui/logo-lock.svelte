<script lang="ts">
	import { onMount } from 'svelte';
	import { logo } from '#lib/util/logo-state.svelte.ts';

	let svg: SVGSVGElement;

	// While the entry "seal" animation runs, hold the closed pose so a fast decryption
	// doesn't fight it; the real state takes over (with a transition) once it finishes.
	let sealing = $state(true);
	const shown = $derived(sealing ? 'locked' : logo.state);

	onMount(() => {
		// The animation may already be over by hydration time; [] resolves immediately.
		Promise.all(svg.getAnimations({ subtree: true }).map((a) => a.finished))
			.catch(() => {})
			.finally(() => (sealing = false));
	});
</script>

<svg
	bind:this={svg}
	class="lock text-primary"
	data-state={shown}
	viewBox="0 0 64 64"
	width="22"
	height="22"
	aria-hidden="true"
>
	<path
		class="shackle"
		d="M20 31V20a12 12 0 0 1 24 0v11"
		fill="none"
		stroke="currentColor"
		stroke-width="6"
		stroke-linecap="round"
	/>
	<g class="body">
		<rect x="11" y="28" width="42" height="29" rx="6" fill="currentColor" />
		<g class="keyhole">
			<circle cx="32" cy="40.5" r="4" />
			<rect x="30.25" y="41" width="3.5" height="8" rx="1.75" />
		</g>
	</g>
</svg>

<style>
	.lock {
		flex-shrink: 0;
		overflow: visible;
		transition: color 250ms ease;
	}

	/* Pivot on the left leg so the shackle lifts and swings like a real padlock */
	.shackle {
		transform-origin: 20px 31px;
		transition: transform 450ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.body {
		transform-origin: 32px 57px;
	}
	.keyhole {
		fill: var(--background);
	}

	/* Entry: shackle drops in and clicks shut, body dips */
	.lock .shackle {
		animation: seal 700ms cubic-bezier(0.3, 0.7, 0.4, 1) backwards;
	}
	.lock .body {
		animation: click 700ms ease-out backwards;
	}

	/* Decrypted: pop open */
	.lock[data-state='unlocked'] .shackle {
		transform: translateY(-7px) rotate(-22deg);
	}

	/* Failed: shake and turn red */
	.lock[data-state='denied'] {
		color: var(--destructive);
		animation: shake 420ms ease-in-out;
	}

	/* Hover hint while locked */
	:global(a:hover) > .lock[data-state='locked'] .shackle {
		transform: translateY(-2px);
	}

	@keyframes seal {
		0% {
			transform: translateY(-9px) rotate(-22deg);
			opacity: 0;
		}
		35% {
			transform: translateY(-9px) rotate(-22deg);
			opacity: 1;
		}
		70% {
			transform: translateY(1.5px) rotate(0deg);
		}
		85% {
			transform: translateY(-0.5px) rotate(0deg);
		}
		100% {
			transform: none;
		}
	}
	@keyframes click {
		0%,
		62% {
			transform: none;
		}
		72% {
			transform: scale(1.06, 0.92);
		}
		100% {
			transform: none;
		}
	}
	@keyframes shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20%,
		60% {
			transform: translateX(-2.5px);
		}
		40%,
		80% {
			transform: translateX(2.5px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lock,
		.lock * {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
