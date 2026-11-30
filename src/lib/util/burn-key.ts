import _sodium from 'libsodium-wrappers';

/**
 * Hash an X25519 public key (base64url) for verified burn-on-read.
 *
 * The server stores only this hash, so a database dump never contains the public key.
 * The raw key is sent once, at burn time, and the paste is deleted right after.
 * This matters for classical-mode pastes: a future quantum attacker holding a dump
 * cannot run Shor's algorithm on a public key that was never stored.
 */
export async function hashBurnKey(publicKeyBase64: string): Promise<string> {
	await _sodium.ready;
	const sodium = _sodium;
	return sodium.to_base64(sodium.crypto_generichash(32, sodium.from_base64(publicKeyBase64), null));
}
