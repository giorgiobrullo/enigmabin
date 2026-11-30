/**
 * Shared state for the header padlock.
 * - locked:   default; plays a "seal" animation when the site first loads
 * - unlocked: a paste was decrypted successfully
 * - denied:   decryption failed or the paste is gone (shake + red keyhole)
 *
 * Only mutated client-side (the paste page has ssr = false), so there is no
 * cross-request leakage on the server.
 */
export type LogoState = 'locked' | 'unlocked' | 'denied';

export const logo = $state<{ state: LogoState }>({ state: 'locked' });
