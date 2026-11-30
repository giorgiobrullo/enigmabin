import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	environments: {
		client: {
			build: {
				rollupOptions: {
					output: {
						// Merge tiny shared client chunks so each page load makes far fewer
						// requests (every file is a billable Vercel edge request).
						experimentalMinChunkSize: 200_000
					}
				}
			}
		}
	}
});
