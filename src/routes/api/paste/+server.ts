import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { prisma } from '$lib/util/db';
import { Prisma } from '../../../../prisma/generated/client';
import { createPasteSchema, EXPIRATION_HOURS } from '$lib/server/validation';

export const POST: RequestHandler = async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsed = createPasteSchema.safeParse(body);
    if (!parsed.success) {
        throw error(400, 'Invalid paste data');
    }

    const { id, encrypted, expiration, burnKey } = parsed.data;
    const expiresAt = expiration
        ? new Date(Date.now() + EXPIRATION_HOURS[expiration] * 60 * 60 * 1000)
        : null;

    // Fill the placeholder created by /init in one atomic statement: it must still be empty
    // and inside its placeholder window. This prevents double-writes and late writes.
    // Note: burnToken is already stored (hashed) from init, don't overwrite
    const { count } = await prisma.paste.updateMany({
        where: {
            id,
            encrypted: { equals: Prisma.DbNull },
            expiresAt: { gt: new Date() }
        },
        data: {
            encrypted,
            burnKey,  // BLAKE2b hash of the X25519 public key, for verified burn-on-read
            expiresAt
        }
    });

    if (count === 0) {
        throw error(409, 'Paste not initialised, expired, or already has content');
    }

    return json({ url: `/paste/${id}` });
};
