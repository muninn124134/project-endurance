import { prisma } from '../../database/prisma';
import type { SessionRevocationReason } from '../../generated/prisma/client';
import { withRoles } from '../users/users.repository';

export interface NewRefreshSession {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  userAgent?: string;
}

export const authRepository = {
  createSession: (session: NewRefreshSession) => prisma.refreshSession.create({ data: session }),

  findSessionByTokenHash: (tokenHash: string) =>
    prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: { include: withRoles } },
    }),

  /**
   * Atomically revokes the current session and creates its successor.
   * Returns false if the session was already revoked (a concurrent use of the same token),
   * in which case nothing is created.
   */
  rotateSession: (currentId: string, next: NewRefreshSession): Promise<boolean> =>
    prisma.$transaction(async (tx) => {
      const { count } = await tx.refreshSession.updateMany({
        where: { id: currentId, revokedAt: null },
        data: { revokedAt: new Date(), revocationReason: 'ROTATED' },
      });
      if (count === 0) return false;
      await tx.refreshSession.create({ data: next });
      return true;
    }),

  revokeFamily: (familyId: string, reason: SessionRevocationReason) =>
    prisma.refreshSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: reason },
    }),
};
