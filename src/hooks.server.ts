import type { Handle } from '@sveltejs/kit/hooks';

const ONION_ORIGIN = 'http://enigmabinwlvg6hyekqa6ks3cw3b6jyynmpqrc5zc23g3rgngvu4w3id.onion';

// Paste viewer pages are excluded: with "always prioritize .onion" Tor Browser may switch
// after the clearnet page has already started loading, and for burn-after-reading pastes
// that first load would burn the paste before the .onion copy is opened.
const NO_ONION_LOCATION = /^\/(api\/|paste\/[^/]+\/?$)/;

// Security headers for every SvelteKit response (pages and API).
// HSTS is already added by Vercel; the CSP is configured in svelte.config.js.
export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);

	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	response.headers.set(
		'Permissions-Policy',
		'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()'
	);

	// Tor Browser shows ".onion available" (or switches automatically) when it sees this
	// on an HTTPS page. It keeps the URL #fragment, so decryption keys survive the switch.
	if (event.url.protocol === 'https:' && !NO_ONION_LOCATION.test(event.url.pathname)) {
		response.headers.set('Onion-Location', ONION_ORIGIN + event.url.pathname + event.url.search);
	}

	return response;
};
