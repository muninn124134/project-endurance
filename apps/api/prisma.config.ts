import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// The Prisma CLI reads the same root .env as the API and Docker Compose.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Empty during `prisma generate` on a fresh clone/CI, where no database is needed.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
