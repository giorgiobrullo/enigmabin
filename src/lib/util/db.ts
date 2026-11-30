import { PrismaClient } from '../../../prisma/generated/client';
import { withAccelerate } from '@prisma/extension-accelerate';

function createClient() {
	const accelerateUrl = process.env.DATABASE_URL;
	if (!accelerateUrl) {
		throw new Error('DATABASE_URL is not set');
	}
	return new PrismaClient({ accelerateUrl }).$extends(withAccelerate());
}

type Client = ReturnType<typeof createClient>;
let client: Client | undefined;

// Created on first use rather than at import: SvelteKit's build step imports server
// modules to analyse them, and that must not need (or connect to) the database.
const prisma = new Proxy({} as Client, {
	get(_, prop) {
		client ??= createClient();
		return Reflect.get(client, prop, client);
	}
});

export { prisma };
