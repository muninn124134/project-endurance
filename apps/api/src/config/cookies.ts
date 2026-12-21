import type { CookieOptions } from 'express';
import { env } from './env';

export const REFRESH_COOKIE_NAME = 'ah_refresh';

/**
 * HttpOnly: unreadable by JavaScript. SameSite=Strict: never sent on cross-site requests.
 * Path-scoped so the browser only attaches it to the auth endpoints that need it.
 */
export const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'strict',
  path: '/api/v1/auth',
};

export const REFRESH_TOKEN_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
