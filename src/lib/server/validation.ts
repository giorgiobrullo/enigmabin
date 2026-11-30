import { z } from 'zod';

// libsodium's to_base64 defaults to the URL-safe alphabet without padding.
const base64url = (min: number, max = min) =>
	z
		.string()
		.min(min)
		.max(max)
		.regex(/^[A-Za-z0-9_-]+$/);

/** Maximum length of the base64 encrypted content (~1.5 MB of ciphertext). */
export const MAX_ENCRYPTED_CONTENT = 2_000_000;

/** How long an initialised-but-empty paste may wait for its content. */
export const PLACEHOLDER_TTL_MS = 10 * 60 * 1000;

export const EXPIRATION_HOURS = { '1h': 1, '1d': 24, '7d': 24 * 7, '30d': 24 * 30 } as const;

export const pasteIdSchema = z.uuid();

/** 32-byte value encoded as unpadded base64url (X25519 public key or its BLAKE2b-256 hash). */
const key32 = base64url(43);

// Only version 2 is accepted for new pastes. Field lengths are fixed by the primitives:
// ML-KEM-1024 ciphertext 1568 B, sealed box of a 32 B key 80 B, XChaCha20 nonce 24 B.
const encryptedSchema = z
	.strictObject({
		content: base64url(1, MAX_ENCRYPTED_CONTENT),
		ciphertext1: base64url(2091).optional(),
		ciphertext2: base64url(107),
		nonce1: base64url(32).optional(),
		nonce2: base64url(32),
		version: z.literal('2')
	})
	.refine((e) => (e.ciphertext1 === undefined) === (e.nonce1 === undefined), {
		message: 'ciphertext1 and nonce1 must be provided together'
	});

export const createPasteSchema = z.object({
	id: pasteIdSchema,
	encrypted: encryptedSchema,
	expiration: z
		.union([z.enum(Object.keys(EXPIRATION_HOURS) as [keyof typeof EXPIRATION_HOURS]), z.literal('')])
		.nullish(),
	burnKey: key32.optional()
});

export const verifyPasteSchema = z.object({
	id: pasteIdSchema,
	burnKey: key32
});

export const deletePasteSchema = z.object({
	id: pasteIdSchema,
	burnToken: z.string().min(1).max(128)
});
