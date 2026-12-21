import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Locally TEST_DATABASE_URL comes from the root .env; in CI it is set by the workflow.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  test: {
    globalSetup: './tests/global-setup.ts',
    // Test files share one database, so they run one after another.
    fileParallelism: false,
    // The tests only ever see this environment: the development database and secrets are unreachable.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'),
      JWT_ISSUER: 'athletehub-api-test',
      JWT_AUDIENCE: 'athletehub-clients-test',
      CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
      COOKIE_SECURE: 'false',
      RATE_LIMIT_AUTH_MAX: '1000',
    },
  },
});
