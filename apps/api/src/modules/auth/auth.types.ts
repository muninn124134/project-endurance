import type { AuthSession } from '@athletehub/shared';

/** Service result: the refresh token is always present; the controller picks the transport. */
export type IssuedSession = AuthSession & { refreshToken: string };

export interface ClientContext {
  userAgent?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- the only way to extend Express.Request
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware. */
      auth?: { userId: string };
    }
  }
}
