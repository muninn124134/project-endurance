import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { hashRefreshToken } from '../src/utils/tokens';
import request from 'supertest';
import {
  api,
  asBrowser,
  AUTH,
  prisma,
  refreshCookie,
  register,
  registerAndLoginBrowser,
  registerAndLoginMobile,
  validUser,
} from './helpers';

const login = (body: unknown) =>
  api()
    .post(`${AUTH}/login`)
    .send(body as object);

describe('POST /auth/login', () => {
  it('browser: returns an access token and sets the refresh token as a hardened cookie only', async () => {
    const { res } = await registerAndLoginBrowser();

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ tokenType: 'Bearer', expiresIn: 900 });
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe(validUser.email);
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');

    const cookie = refreshCookie(res.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
  });

  it('mobile: returns the refresh token in the body and sets no cookie', async () => {
    await register().expect(201);
    const res = await login(validUser).set('X-Client-Type', 'mobile').expect(200);
    expect(res.body.data.refreshToken).toEqual(expect.any(String));
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('persists only a hash of the refresh token', async () => {
    const { refreshToken } = await registerAndLoginMobile();
    const sessions = await prisma.refreshSession.findMany();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.tokenHash).toBe(hashRefreshToken(refreshToken));
    expect(sessions[0]!.tokenHash).not.toBe(refreshToken);
    expect(sessions[0]!.revokedAt).toBeNull();
  });

  it('answers a wrong password and an unknown account identically', async () => {
    await register().expect(201);
    const wrongPassword = await login({ ...validUser, password: 'Wr0ngPassword' }).expect(401);
    const unknownEmail = await login({ ...validUser, email: 'nobody@example.com' }).expect(401);

    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(await prisma.refreshSession.count()).toBe(0);
  });

  it('rejects invalid request data', async () => {
    await login({ email: 'not-an-email', password: 'x' }).expect(400);
    await login({ email: validUser.email }).expect(400);
    await login(undefined).expect(400);
  });

  it('rejects browser requests from an origin outside the allowlist', async () => {
    await register().expect(201);
    const res = await login(validUser).set('Origin', 'https://evil.example').expect(403);
    expect(res.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('rate limits repeated attempts', async () => {
    const limited = request(createApp({ authRateLimit: 2 }));
    const attempt = () => limited.post(`${AUTH}/login`).send(validUser);
    await attempt().expect(401);
    await attempt().expect(401);
    const res = await asBrowser(attempt()).expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
