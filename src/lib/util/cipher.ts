/**
 * "Cipher" scramble animation: text flips through random base64url glyphs (the alphabet
 * our ciphertext and keys are written in) and settles, in a sweep from top-left to
 * bottom-right.
 *
 * It only ever shows random glyphs and text that is already on screen in plain form;
 * real ciphertext or key material is never put into the DOM by this module.
 */

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function randomGlyph(): string {
	return GLYPHS[(Math.random() * GLYPHS.length) | 0];
}

/** Same shape as `text` (whitespace kept), every other character replaced by a glyph. */
export function noiseLike(text: string): string {
	let out = '';
	for (const ch of text) out += /\s/.test(ch) ? ch : randomGlyph();
	return out;
}

export function prefersReducedMotion(): boolean {
	return (
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
	);
}

type Options = {
	/** Lines currently shown. */
	from: string[];
	/** Lines to settle on. */
	to: string[];
	/** Total duration in ms. */
	duration?: number;
	/** Called on every animation frame with the lines to render. */
	onFrame: (lines: string[]) => void;
	/** Abort to stop early; the promise resolves without a final frame. */
	signal?: AbortSignal;
};

/**
 * Animate `from` into `to`. Each character gets a settle time based on its position
 * (top-left first) plus a little jitter; before settling it shows its old character,
 * then random glyphs for a short window, then its new character. Whitespace in the
 * target is never scrambled, so line shapes stay readable.
 *
 * Resolves immediately (after one final frame) when the user prefers reduced motion.
 */
export function scrambleLines({
	from,
	to,
	duration = 700,
	onFrame,
	signal
}: Options): Promise<void> {
	const rows = Math.max(from.length, to.length);
	const width = Math.max(1, ...from.map((l) => l.length), ...to.map((l) => l.length));

	if (prefersReducedMotion() || rows === 0) {
		onFrame(to);
		return Promise.resolve();
	}

	// Settle time per character, as a 0..1 fraction of the duration: a diagonal sweep
	const sweep = 0.7; // share of the duration the sweep takes; the rest is jitter/flicker
	const settle: Float32Array[] = [];
	for (let r = 0; r < rows; r++) {
		const len = Math.max(from[r]?.length ?? 0, to[r]?.length ?? 0);
		const row = new Float32Array(len);
		for (let c = 0; c < len; c++) {
			const pos = (c / width) * 0.75 + (r / Math.max(1, rows)) * 0.25;
			row[c] = pos * sweep + Math.random() * (1 - sweep) * 0.6 + 0.08;
		}
		settle.push(row);
	}
	const flicker = 0.22; // how long a character shows random glyphs before settling

	return new Promise((resolve) => {
		const start = performance.now();
		let lastGlyphSwap = 0;
		const glyphCache: string[][] = [];

		const frame = (now: number) => {
			if (signal?.aborted) return resolve();
			const t = Math.min(1, (now - start) / duration);
			// Swap random glyphs ~every 50ms rather than every frame: reads as flicker, not static
			const reroll = now - lastGlyphSwap > 50;
			if (reroll) lastGlyphSwap = now;

			const out: string[] = [];
			for (let r = 0; r < rows; r++) {
				const a = from[r] ?? '';
				const b = to[r] ?? '';
				const row = settle[r];
				const cache = (glyphCache[r] ??= []);
				let line = '';
				for (let c = 0; c < row.length; c++) {
					const target = b[c] ?? '';
					if (t >= row[c]) {
						line += target;
					} else if (t >= row[c] - flicker && target !== '' && !/\s/.test(target)) {
						if (reroll || !cache[c]) cache[c] = randomGlyph();
						line += cache[c];
					} else {
						line += a[c] ?? (target ? ' ' : '');
					}
				}
				out.push(line.replace(/\s+$/, ''));
			}
			onFrame(out);

			if (t < 1) requestAnimationFrame(frame);
			else {
				onFrame(to);
				resolve();
			}
		};
		requestAnimationFrame(frame);
	});
}

/** Duration for Svelte transitions: 0 when the user prefers reduced motion. */
export function motionMs(ms: number): number {
	return prefersReducedMotion() ? 0 : ms;
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
