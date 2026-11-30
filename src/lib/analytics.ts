import { inject, pageview } from '@vercel/analytics';
import { dev } from '$app/env';
import { afterNavigate } from '$app/navigation';

/**
 * Vercel Web Analytics for SvelteKit 3.
 *
 * `@vercel/analytics/sveltekit` still subscribes to `$app/stores`, which SvelteKit 3
 * removed (it throws `app_stores_removed`), so this does the same thing with
 * `afterNavigate`. Only the route id and pathname are sent: the decryption key lives
 * in the URL fragment and never leaves the browser.
 *
 * Must be called during component initialisation (it registers `afterNavigate`).
 */
export function setupAnalytics() {
	// Only on Vercel, never on the Tor/.onion deployment
	if (typeof window === 'undefined' || window.location.hostname.endsWith('.onion')) return;

	inject({
		mode: dev ? 'development' : 'production',
		framework: 'sveltekit',
		disableAutoTrack: true
	});

	afterNavigate(({ to }) => {
		if (to?.route.id) {
			pageview({ route: to.route.id, path: to.url.pathname });
		}
	});
}
