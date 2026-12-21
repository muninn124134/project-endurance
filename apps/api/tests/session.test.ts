import { describe, expect, it } from 'vitest';
import {
  api,
  asBrowser,
  AUTH,
  prisma,
  refreshCookie,
  refreshWithToken,
  registerAndLoginBrowser,
  registerAndLoginMobile,
} from './helpers';

describe('POST /auth/refresh', () => {
  it('rotates the token: issues a new pair and revokes the old token in the same family', async () => {
    const first = await registerAndLoginMobile();
    const res = await refreshWithToken(first.refreshToken).expect(200);

    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).not.toBe(first.refreshToken);
    expect(res.body.data.user.id).toBe(first.user.id);

    const sessions = await prisma.refreshSession.findMany({ orderBy: { createdAt: 'asc' } });
    expect(sessions).toHaveLength(2);
    expect(sessions[0]!.revocationReason).toBe('ROTATED');
    expect(sessions[1]!.revokedAt).toBeNull();
    expect(sessions[1]!.familyId).toBe(sessions[0]!.familyId);

    // The new token works.
    await refreshWithToken(res.body.data.refreshToken).expect(200);
  });

  it('browser: rotates through the HttpOnly cookie without exposing the token', async () => {
    const { cookie } = await registerAndLoginBrowser();
    const res = await asBrowser(api().post(`${AUTH}/refresh`))
      .set('Cookie', cookie)
      .expect(200);

    expect(res.body.data.refreshToken).toBeUndefined();
    expect(refreshCookie(res.headers['set-cookie']).split(';')[0]).not.toBe(cookie);
  });

  it('rejects an expired refresh token', async () => {
    const { refreshToken } = await registerAndLoginMobile();
    await prisma.refreshSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    const res = await refreshWithToken(refreshToken).expect(401);
    expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    expect(await prisma.refreshSession.count()).toBe(1);
  });

  it('rejects a revoked refresh token', async () => {
    const { refreshToken } = await registerAndLoginMobile();
    await api().post(`${AUTH}/logout`).send({ refreshToken }).expect(204);
    await refreshWithToken(refreshToken).expect(401);
  });

  it('detects reuse of a rotated token and revokes the whole family', async () => {
    const { refreshToken: stolen } = await registerAndLoginMobile();
    const rotated = await refreshWithToken(stolen).expect(200);

    // The old token shows up again: someone is replaying it.
    await refreshWithToken(stolen).expect(401);

    // The newest, otherwise valid token of that family is now dead too.
    await refreshWithToken(rotated.body.data.refreshToken).expect(401);
    const sessions = await prisma.refreshSession.findMany();
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);
    expect(sessions.map((session) => session.revocationReason)).toContain('REUSE_DETECTED');
  });

  it('lets only one of two concurrent uses of the same token succeed', async () => {
    const { refreshToken } = await registerAndLoginMobile();
    const results = await Promise.all([
      refreshWithToken(refreshToken),
      refreshWithToken(refreshToken),
    ]);
    expect(results.filter((res) => res.status === 200).length).toBeLessThanOrEqual(1);
    expect(await prisma.refreshSession.count({ where: { revokedAt: null } })).toBeLessThanOrEqual(
      1,
    );
  });

  it('rejects unknown and missing tokens', async () => {
    await refreshWithToken('not-a-real-token').expect(401);
    await api().post(`${AUTH}/refresh`).send({}).expect(401);
  });

  it('rejects cookie-authenticated requests that fail the CSRF checks', async () => {
    const { cookie } = await registerAndLoginBrowser();
    const refresh = () => api().post(`${AUTH}/refresh`).set('Cookie', cookie);

    const noOrigin = await refresh().expect(403);
    expect(noOrigin.body.error.code).toBe('CSRF_CHECK_FAILED');
    await refresh().set('Origin', 'http://localhost:5173').expect(403); // no custom header
    const foreign = await refresh()
      .set('Origin', 'https://evil.example')
      .set('X-Requested-With', 'XMLHttpRequest')
      .expect(403);
    expect(foreign.body.error.code).toBe('ORIGIN_NOT_ALLOWED');

    // None of the rejected attempts consumed the token.
    await asBrowser(refresh()).expect(200);
  });
});

describe('POST /auth/logout', () => {
  it('revokes the session and clears the cookie', async () => {
    const { cookie } = await registerAndLoginBrowser();
    const res = await asBrowser(api().post(`${AUTH}/logout`))
      .set('Cookie', cookie)
      .expect(204);

    expect(refreshCookie(res.headers['set-cookie'])).toMatch(/ah_refresh=;/);
    const session = await prisma.refreshSession.findFirstOrThrow();
    expect(session.revokedAt).not.toBeNull();
    expect(session.revocationReason).toBe('LOGOUT');
    await asBrowser(api().post(`${AUTH}/refresh`))
      .set('Cookie', cookie)
      .expect(401);
  });

  it('is a harmless no-op for an invalid or expired session', async () => {
    const { refreshToken } = await registerAndLoginMobile();

    await api().post(`${AUTH}/logout`).send({ refreshToken: 'not-a-real-token' }).expect(204);
    await api().post(`${AUTH}/logout`).send({}).expect(204);
    expect(await prisma.refreshSession.count({ where: { revokedAt: null } })).toBe(1);

    await prisma.refreshSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await api().post(`${AUTH}/logout`).send({ refreshToken }).expect(204);
  });
});
