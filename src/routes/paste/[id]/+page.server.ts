import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { prisma } from '$lib/util/db';
import { pasteIdSchema } from '$lib/server/validation';
export const ssr = false;
export const csr = true;

export const load: PageServerLoad = async ({ params }) => {
    // Malformed IDs can't exist; skip the database round-trip
    if (!pasteIdSchema.safeParse(params.id).success) {
        return {};
    }

    try {
        const paste = await prisma.paste.findUnique({
            where: {
                id: params.id
            }
        });

        if (!paste) {
            throw error(404, 'Paste not found');
        }

        // Check if paste has expired
        if (paste.expiresAt && paste.expiresAt < new Date()) {
            // Delete expired paste (deleteMany: no error if a concurrent request got there first)
            await prisma.paste.deleteMany({
                where: { id: params.id }
            });
            throw error(404, 'Paste not found');
        }

        // If paste has burnKey, require verification before releasing ciphertext
        if (paste.burnKey) {
            return {
                id: paste.id,
                needsVerification: true,
                createdAt: paste.createdAt,
                expiresAt: paste.expiresAt
            };
        }

        return {
            id: paste.id,
            encrypted: paste.encrypted,
            createdAt: paste.createdAt,
            expiresAt: paste.expiresAt
        };

    } catch (e: any) {
        if (e?.status === 404) {
            return {};
        }

        // Log and throw 500 for unexpected errors
        console.error('Failed to retrieve paste:', e);
        throw error(500, 'Failed to retrieve paste');
    }
};
