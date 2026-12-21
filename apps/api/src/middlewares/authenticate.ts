import type { RequestHandler } from 'express';
import { unauthorized } from '../errors/app-error';
import { usersRepository } from '../modules/users/users.repository';
import { verifyAccessToken } from '../utils/tokens';

/**
 * Requires a valid `Authorization: Bearer <access token>` header and sets req.auth.
 * One primary-key lookup per request buys two guarantees a stateless check cannot give:
 * tokens of deleted users, and tokens issued before a password change, stop working at once.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const [scheme, token] = req.get('authorization')?.split(' ') ?? [];
  const claims = scheme === 'Bearer' && token ? verifyAccessToken(token) : null;
  const currentVersion = claims && (await usersRepository.findTokenVersion(claims.userId));
  if (!claims || currentVersion !== claims.tokenVersion) {
    throw unauthorized('INVALID_ACCESS_TOKEN', 'Missing, invalid or expired access token');
  }
  req.auth = { userId: claims.userId };
  next();
};
