import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { api, AUTH, prisma, registerAndLoginMobile, validUser } from './helpers';

const me = (token?: string) => {
  const req = api().get(`${AUTH}/me`);
  return token === undefined ? req : req.set('Authorization', `Bearer ${token}`);
};

const jwtOptions = (overrides: jwt.SignOptions = {}): jwt.SignOptions => ({
  algorithm: 'HS256',
  issuer: process.env.JWT_ISSUER,
  audience: process.env.JWT_AUDIENCE,
  expiresIn: 900,
  ...overrides,
});
const secret = () => process.env.JWT_ACCESS_SECRET!;

describe('GET /auth/me', () => {
  it('returns the safe profile, with roles, for a valid access token', async () => {
    const { accessToken } = await registerAndLoginMobile();
    const res = await me(accessToken).expect(200);

    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: validUser.name,
      email: validUser.email,
      roles: ['COACH'],
      createdAt: expect.any(String),
      // A freshly-registered coach still has to answer the coach onboarding.
      onboardingComplete: false,
      athleteProfile: null,
      coachProfile: null,
      coachCode: null,
    });
  });

  it('puts no personal data in the access token', async () => {
    const { accessToken, user } = await registerAndLoginMobile();
    const payload = jwt.decode(accessToken) as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'sub', 'ver']);
    expect(payload.sub).toBe(user.id);
  });

  it('rejects a missing access token', async () => {
    const res = await me().expect(401);
    expect(res.body.error.code).toBe('INVALID_ACCESS_TOKEN');
  });

  it('rejects malformed, forged and wrongly-scoped tokens', async () => {
    const { user } = await registerAndLoginMobile();
    const sub = { subject: user.id };

    await me('garbage').expect(401);
    await api().get(`${AUTH}/me`).set('Authorization', 'Basic abc').expect(401);
    await me(jwt.sign({ ver: 0 }, 'x'.repeat(48), jwtOptions(sub))).expect(401); // wrong secret
    await me(jwt.sign({ ver: 0 }, '', { ...jwtOptions(sub), algorithm: 'none' })).expect(401);
    await me(jwt.sign({ ver: 0 }, secret(), jwtOptions({ ...sub, algorithm: 'HS512' }))).expect(
      401,
    );
    await me(jwt.sign({ ver: 0 }, secret(), jwtOptions({ ...sub, audience: 'other' }))).expect(401);
    await me(jwt.sign({ ver: 0 }, secret(), jwtOptions({ ...sub, issuer: 'other' }))).expect(401);
  });

  it('rejects an expired access token', async () => {
    const { user } = await registerAndLoginMobile();
    const expired = jwt.sign(
      { ver: 0 },
      secret(),
      jwtOptions({ subject: user.id, expiresIn: -10 }),
    );
    await me(expired).expect(401);
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const { accessToken } = await registerAndLoginMobile();
    await prisma.user.deleteMany();
    await me(accessToken).expect(401);
  });
});

describe('API basics', () => {
  it('serves a health check with security headers', async () => {
    const res = await api().get('/api/v1/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns the standard error shape for unknown routes', async () => {
    const res = await api().get('/api/v1/nope').expect(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Resource not found' } });
  });
});
