import { CLIENT_TYPE_HEADER, MOBILE_CLIENT_TYPE } from '@endurance/shared';
import type { Request, Response } from 'express';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_MS,
  refreshCookieOptions,
} from '../../config/cookies';
import { unauthorized } from '../../errors/app-error';
import { usersService } from '../users/users.service';
import { authService } from './auth.service';
import type { ClientContext, IssuedSession } from './auth.types';

const clientContext = (req: Request): ClientContext => ({ userAgent: req.get('user-agent') });

const isNativeClient = (req: Request) => req.get(CLIENT_TYPE_HEADER) === MOBILE_CLIENT_TYPE;

const clearRefreshCookie = (res: Response) =>
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);

/**
 * Browsers get the refresh token as an HttpOnly cookie and never see it in the body.
 * Native clients get it in the body and keep it in platform secure storage.
 */
function sendSession(res: Response, session: IssuedSession, refreshTokenInBody: boolean) {
  if (refreshTokenInBody) {
    res.json({ data: session });
    return;
  }
  const { refreshToken, ...body } = session;
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...refreshCookieOptions,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
  res.json({ data: body });
}

/** A body token (native client) takes precedence over the cookie (browser). */
const presentedRefreshToken = (req: Request): { token?: string; fromBody: boolean } => {
  const bodyToken: string | undefined = req.body.refreshToken;
  return { token: bodyToken ?? req.cookies[REFRESH_COOKIE_NAME], fromBody: Boolean(bodyToken) };
};

export const authController = {
  async register(req: Request, res: Response) {
    res.status(201).json({ data: { user: await authService.register(req.body) } });
  },

  async login(req: Request, res: Response) {
    const session = await authService.login(req.body, clientContext(req));
    sendSession(res, session, isNativeClient(req));
  },

  async changePassword(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const session = await authService.changePassword(req.auth.userId, req.body, clientContext(req));
    sendSession(res, session, isNativeClient(req));
  },

  async refresh(req: Request, res: Response) {
    const { token, fromBody } = presentedRefreshToken(req);
    try {
      if (!token) throw unauthorized('INVALID_REFRESH_TOKEN', 'Session is invalid or has expired');
      sendSession(res, await authService.refresh(token, clientContext(req)), fromBody);
    } catch (error) {
      clearRefreshCookie(res);
      throw error;
    }
  },

  async logout(req: Request, res: Response) {
    const { token } = presentedRefreshToken(req);
    if (token) await authService.logout(token);
    clearRefreshCookie(res);
    res.status(204).end();
  },

  async me(req: Request, res: Response) {
    // Roles come from the database on every request, never from the token or the client.
    const user = req.auth && (await usersService.getProfile(req.auth.userId));
    if (!user) throw unauthorized();
    res.json({ data: { user } });
  },
};
