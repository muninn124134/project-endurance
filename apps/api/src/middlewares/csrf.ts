import type { RequestHandler } from 'express';
import { REFRESH_COOKIE_NAME } from '../config/cookies';
import { env } from '../config/env';
import { forbidden } from '../errors/app-error';

/**
 * CSRF defence for the auth endpoints (on top of the SameSite=Strict cookie):
 * 1. A browser request (one that carries Origin) must come from an allowlisted origin.
 * 2. A request authenticated by the refresh cookie must carry Origin and a custom header,
 *    which a cross-site form cannot set and a cross-site fetch cannot send without a
 *    CORS preflight that the allowlist rejects.
 * Native clients send no Origin and no cookie, so they are unaffected.
 */
export const csrfProtection: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !env.CORS_ALLOWED_ORIGINS.includes(origin)) {
    throw forbidden('ORIGIN_NOT_ALLOWED', 'Origin not allowed');
  }
  const usesCookie = Boolean(req.cookies?.[REFRESH_COOKIE_NAME]) && !req.body?.refreshToken;
  if (usesCookie && (!origin || !req.get('x-requested-with'))) {
    throw forbidden('CSRF_CHECK_FAILED', 'Request failed CSRF validation');
  }
  next();
};
