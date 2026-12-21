import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

const JWT_ALGORITHM = 'HS256';

/** The payload carries only the subject. Roles are always read from the database. */
export function signAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    algorithm: JWT_ALGORITHM,
    subject: userId,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  });
}

/** Returns the user id, or null for any invalid, expired or tampered token. */
export function verifyAccessToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: [JWT_ALGORITHM], // explicit allowlist: rejects "none" and algorithm confusion
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

/** 256 bits from the OS CSPRNG. */
export const generateRefreshToken = (): string => randomBytes(32).toString('base64url');

/**
 * Refresh tokens are high-entropy random values, so a fast hash is sufficient
 * (a slow password hash only helps against guessable inputs).
 */
export const hashRefreshToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');
