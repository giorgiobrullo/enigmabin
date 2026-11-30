import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { prisma } from '$lib/util/db';
import { timingSafeEqual } from 'crypto';
import { verifyPasteSchema } from '$lib/server/validation';
import { hashBurnKey } from '$lib/util/burn-key';

/**
 * Constant-time string comparison to prevent timing attacks.
 * Falls back to regular comparison if strings have different lengths
 * (which already leaks length info, but that's inherent to the protocol).
 */
function safeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false;
    }
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/**
 * Verified burn-on-read endpoint.
 *
 * Client proves possession of the public key (from URL fragment) before
 * receiving the ciphertext. Server verifies, returns ciphertext, and
 * atomically deletes the paste.
 *
 * This ensures:
 * 1. Only someone with the full URL can trigger the burn
 * 2. The ciphertext is only released after verification
 * 3. The paste is deleted server-side (can't be skipped)
 * 4. Concurrent requests can't both receive the ciphertext
 */
export const POST: RequestHandler = async ({ request }) => {
    const parsed = verifyPasteSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        throw error(400, 'Missing or invalid id or burnKey');
    }
    const { id, burnKey } = parsed.data;

    const paste = await prisma.paste.findUnique({
        where: { id },
        select: { burnKey: true, expiresAt: true }
    });

    if (!paste) {
        throw error(404, 'Paste not found');
    }

    // Check if paste has expired
    if (paste.expiresAt && paste.expiresAt < new Date()) {
        await prisma.paste.deleteMany({ where: { id } });
        throw error(404, 'Paste not found');
    }

    // New pastes store a hash of the public key; pastes created before that store it raw.
    // (Matching the stored hash directly only helps someone who already has the DB row.)
    const matches =
        !!paste.burnKey &&
        (safeCompare(paste.burnKey, await hashBurnKey(burnKey)) || safeCompare(paste.burnKey, burnKey));
    if (!matches) {
        throw error(403, 'Invalid key');
    }

    // Delete and read in one statement: the ciphertext comes from the deleted row, so only
    // the request that actually performed the delete ever receives it.
    let deleted;
    try {
        deleted = await prisma.paste.delete({ where: { id, burnKey: paste.burnKey } });
    } catch (e) {
        if ((e as { code?: string })?.code === 'P2025') {
            throw error(404, 'Paste not found');  // Another request burned it first
        }
        throw e;
    }

    if (!deleted.encrypted) {
        throw error(404, 'Paste not found');
    }

    return json({
        encrypted: deleted.encrypted,
        burned: true
    });
};
