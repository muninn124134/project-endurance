import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Tests receive their environment from vitest.config.ts and must never read the dev .env.
const rootEnvFile = fileURLToPath(new URL('../../../../.env', import.meta.url));
if (process.env.NODE_ENV !== 'test' && existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must be a PostgreSQL connection URL'),
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    JWT_ISSUER: z.string().min(1).default('endurance-api'),
    JWT_AUDIENCE: z.string().min(1).default('endurance-clients'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    CORS_ALLOWED_ORIGINS: z
      .string()
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.url()).min(1, 'list at least one origin'))
      .transform((origins) => origins.map((origin) => new URL(origin).origin)),
    COOKIE_SECURE: z.enum(['true', 'false']).optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(10),
    // AI training plans. Without a key the app still starts; the plan endpoints answer 503.
    AI_PROVIDER: z.enum(['gemini']).default('gemini'),
    GEMINI_API_KEY: z
      .string()
      .optional()
      .transform((value) => value?.trim() || undefined),
    GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  })
  .transform((raw) => ({
    ...raw,
    COOKIE_SECURE: raw.COOKIE_SECURE ? raw.COOKIE_SECURE === 'true' : raw.NODE_ENV === 'production',
  }))
  .refine((config) => config.NODE_ENV !== 'production' || config.COOKIE_SECURE, {
    path: ['COOKIE_SECURE'],
    message: 'must be true in production',
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Only names and reasons are printed, never the values.
  const problems = parsed.error.issues.map(
    (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
  );
  console.error(`Invalid environment configuration:\n${problems.join('\n')}`);
  process.exit(1);
}

export const env = parsed.data;
