<script lang="ts">
	import type { EditorSnapshot } from './monaco-editor/types.ts';

	/**
	 * Covers the editor's text area (not the line numbers) and draws `lines` at exactly
	 * the positions Monaco uses, so the scramble looks like the editor text itself is
	 * being encrypted or decrypted. Purely visual: aria-hidden, no pointer events.
	 */
	let {
		snapshot,
		lines,
		tone = 'plain',
		fading = false
	}: {
		snapshot: EditorSnapshot | null;
		lines: string[];
		/** 'cipher' tints the text with the accent colour, 'plain' uses the normal text colour */
		tone?: 'plain' | 'cipher';
		/** Fade the whole overlay out, revealing the editor underneath */
		fading?: boolean;
	} = $props();
</script>

<div
	class="cipher-overlay bg-card pointer-events-none absolute inset-y-0 right-0 overflow-hidden"
	class:fading
	data-tone={tone}
	style:left="{snapshot?.contentLeft ?? 0}px"
	aria-hidden="true"
>
	{#if snapshot}
		{#each lines as line, i (i)}
			{#if snapshot.lines[i]}
				<pre
					class="absolute left-0 m-0 whitespace-pre"
					style:top="{snapshot.lines[i].top}px"
					style:height="{snapshot.lineHeight}px"
					style:line-height="{snapshot.lineHeight}px"
					style:font-family={snapshot.fontFamily}
					style:font-size="{snapshot.fontSize}px"
					style:letter-spacing="{snapshot.letterSpacing}px">{line}</pre>
			{/if}
		{/each}
	{/if}
</div>

<style>
	.cipher-overlay {
		z-index: 5;
		color: var(--foreground);
		transition:
			color 500ms ease,
			opacity 280ms ease;
	}
	.cipher-overlay[data-tone='cipher'] {
		color: color-mix(in oklab, var(--primary) 75%, var(--muted-foreground));
	}
	.cipher-overlay.fading {
		opacity: 0;
	}
</style>
