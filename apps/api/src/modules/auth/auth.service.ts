import { randomUUID } from 'node:crypto';
import type { UserProfile } from '@endurance/shared';
import { REFRESH_TOKEN_TTL_MS } from '../../config/cookies';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { AppError, unauthorized } from '../../errors/app-error';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../../utils/password';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from '../../utils/tokens';
import { usersRepository, type UserWithRoles } from '../users/users.repository';
import { toUserProfile, usersService } from '../users/users.service';
import { authRepository, type NewRefreshSession } from './auth.repository';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './auth.schema';
import type { ClientContext, IssuedSession } from './auth.types';

// One generic error for every credential failure: never reveals whether the email exists.
const invalidCredentials = () => unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
// One generic error for every refresh failure (unknown, expired, revoked, reused).
const invalidRefreshToken = () =>
  unauthorized('INVALID_REFRESH_TOKEN', 'Session is invalid or has expired');

function newRefreshSession(userId: string, familyId: string, context: ClientContext) {
  const refreshToken = generateRefreshToken();
  const record: NewRefreshSession = {
    userId,
    familyId,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    userAgent: context.userAgent?.slice(0, 255),
  };
  return { refreshToken, record };
}

const toIssuedSession = (user: UserWithRoles, refreshToken: string): IssuedSession => ({
  user: toUserProfile(user),
  accessToken: signAccessToken({ userId: user.id, tokenVersion: user.tokenVersion }),
  tokenType: 'Bearer',
  expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  refreshToken,
});

export const authService = {
  async register({ password, ...profile }: RegisterInput): Promise<UserProfile> {
    return usersService.create({ ...profile, passwordHash: await hashPassword(password) });
  },

  async login({ email, password }: LoginInput, context: ClientContext): Promise<IssuedSession> {
    const user = await usersRepository.findByEmail(email);
    if (!user) {
      await verifyAgainstDummy(password);
      throw invalidCredentials();
    }
    if (!(await verifyPassword(user.passwordHash, password))) throw invalidCredentials();

    // Every login starts a new token family.
    const { refreshToken, record } = newRefreshSession(user.id, randomUUID(), context);
    await authRepository.createSession(record);
    return toIssuedSession(user, refreshToken);
  },

  async refresh(presentedToken: string, context: ClientContext): Promise<IssuedSession> {
    const session = await authRepository.findSessionByTokenHash(hashRefreshToken(presentedToken));
    if (!session) throw invalidRefreshToken();

    if (session.revokedAt) {
      // A revoked token was presented again: it may have been stolen. The legitimate and the
      // malicious holder cannot be told apart, so the whole family is revoked and the user
      // must log in again.
      await this.revokeCompromisedFamily(session.familyId, session.userId);
      throw invalidRefreshToken();
    }
    if (session.expiresAt.getTime() <= Date.now()) throw invalidRefreshToken();

    const { refreshToken, record } = newRefreshSession(session.userId, session.familyId, context);
    const rotated = await authRepository.rotateSession(session.id, record);
    if (!rotated) {
      // Lost a race against another request using the same token: treat as reuse.
      await this.revokeCompromisedFamily(session.familyId, session.userId);
      throw invalidRefreshToken();
    }
    return toIssuedSession(session.user, refreshToken);
  },

  /**
   * Signs the user out everywhere except the client making the change, which receives a
   * brand-new session. Anyone who knew the old password loses access immediately.
   */
  async changePassword(
    userId: string,
    { currentPassword, newPassword }: ChangePasswordInput,
    context: ClientContext,
  ): Promise<IssuedSession> {
    const user = await usersRepository.findById(userId);
    if (!user) throw unauthorized();
    if (!(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
    }

    const { refreshToken, record } = newRefreshSession(user.id, randomUUID(), context);
    const updatedUser = await authRepository.changePassword(
      user.id,
      await hashPassword(newPassword),
      record,
    );
    return toIssuedSession(updatedUser, refreshToken);
  },

  /** Idempotent: an unknown or already-invalid token is a no-op. */
  async logout(presentedToken: string): Promise<void> {
    const session = await authRepository.findSessionByTokenHash(hashRefreshToken(presentedToken));
    if (session) await authRepository.revokeFamily(session.familyId, 'LOGOUT');
  },

  async revokeCompromisedFamily(familyId: string, userId: string): Promise<void> {
    await authRepository.revokeFamily(familyId, 'REUSE_DETECTED');
    logger.warn({ userId, familyId }, 'Refresh token reuse detected; token family revoked');
  },
};
