import type { RequestHandler } from 'express';
import { unauthorized } from '../errors/app-error';
import { verifyAccessToken } from '../utils/tokens';

/** Requires a valid `Authorization: Bearer <access token>` header and sets req.auth. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.get('authorization')?.split(' ') ?? [];
  const userId = scheme === 'Bearer' && token ? verifyAccessToken(token) : null;
  if (!userId)
    throw unauthorized('INVALID_ACCESS_TOKEN', 'Missing, invalid or expired access token');
  req.auth = { userId };
  next();
};
