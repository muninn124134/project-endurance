import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

export const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: env.DATABASE_URL,
    // Pin the session time zone. Timestamps travel without an offset, so a server whose
    // default zone is not UTC would otherwise shift every stored instant, and SQL-side
    // now() would disagree with values written from JavaScript.
    options: '-c timezone=UTC',
  }),
});
