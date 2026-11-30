import adapter from '@sveltejs/adapter-auto';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			// Consult https://svelte.dev/docs/kit/integrations
			// for more information about preprocessors
			preprocess: vitePreprocess(),

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter(),

			// Defense in depth: the decryption key lives in the URL fragment, so injected
			// script is the main way it could leak. SvelteKit adds per-request nonces for
			// its own inline scripts (and for the theme script in app.html).
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					// libsodium compiles WebAssembly at runtime
					'script-src': ['self', 'wasm-unsafe-eval'],
					// Monaco, bits-ui and transitions set inline styles
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'font-src': ['self', 'data:'],
					'connect-src': ['self'],
					'worker-src': ['self', 'blob:'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	environments: {
		client: {
			build: {
				rolldownOptions: {
					output: {
						// Every file is a billable Vercel edge request: merge modules shared by 2+
						// chunks into one "shared" chunk, but keep the heavy editors (Monaco,
						// Carta/Shiki) out of it so the home page does not download them.
						codeSplitting: {
							groups: [
								{
									name: 'shared',
									test: /^(?!.*(monaco-editor|carta-md|shiki|@cartamd)).*$/,
									minShareCount: 2,
									minSize: 100_000
								}
							]
						}
					}
				}
			}
		}
	}
});
