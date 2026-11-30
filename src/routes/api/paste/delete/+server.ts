import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { prisma } from '$lib/util/db';
import { timingSafeEqual, createHash } from 'crypto';
import { deletePasteSchema } from '$lib/server/validation';

/**
 * Hash a token using SHA-256 (matches storage format).
 */
function hashToken(token: string): string {
    return createHash('sha256').update(token).digest('base64');
}

/**
 * Constant-time string comparison to prevent timing attacks.
 */
function safeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false;
    }
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export const POST: RequestHandler = async ({ request }) => {
    const parsed = deletePasteSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        throw error(400, 'Missing or invalid id or burnToken');
    }
    const { id, burnToken } = parsed.data;

    const paste = await prisma.paste.findUnique({
        where: { id },
        select: { burnToken: true }
    });

    if (!paste || !paste.burnToken) {
        throw error(404, 'Paste not found');
    }

    // Hash incoming token and compare with stored hash (constant-time)
    if (!safeCompare(hashToken(burnToken), paste.burnToken)) {
        throw error(403, 'Invalid burn token');
    }

    const { count } = await prisma.paste.deleteMany({ where: { id } });
    if (count === 0) {
        throw error(404, 'Paste not found');
    }
    return json({ success: true });
};
