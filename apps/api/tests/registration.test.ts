import { describe, expect, it } from 'vitest';
import { api, AUTH, prisma, register, validUser } from './helpers';

describe('POST /auth/register', () => {
  it('creates the user, normalizes the email and hashes the password with Argon2id', async () => {
    const res = await register({ email: '  Ada@Example.COM ' }).expect(201);

    expect(res.body.data.user).toMatchObject({
      name: validUser.name,
      email: 'ada@example.com',
      roles: ['COACH'],
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain(validUser.password);
  });

  it('supports multiple roles on one account', async () => {
    const res = await register({ roles: ['COACH', 'ATHLETE'] }).expect(201);
    expect(res.body.data.user.roles.sort()).toEqual(['ATHLETE', 'COACH']);
  });

  it('rejects a duplicate email, case-insensitively', async () => {
    await register().expect(201);
    const res = await register({ email: 'ADA@example.com' }).expect(409);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects an invalid email', async () => {
    const res = await register({ email: 'not-an-email' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].path).toBe('email');
  });

  it.each(['Short1Aa', 'alllowercase123', 'ALLUPPERCASE123', 'NoDigitsInHere'])(
    'rejects the weak password %s',
    async (password) => {
      const res = await register({ password }).expect(400);
      expect(res.body.error.details[0].path).toBe('password');
      expect(await prisma.user.count()).toBe(0);
    },
  );

  it.each([[['ADMIN']], [[]], [['COACH', 'COACH']], ['COACH']])(
    'rejects invalid roles %j',
    async (roles) => {
      const res = await register({ roles }).expect(400);
      expect(res.body.error.details[0].path).toMatch(/^roles/);
    },
  );

  it('rejects missing fields and malformed JSON', async () => {
    await register({ name: undefined }).expect(400);
    const res = await api()
      .post(`${AUTH}/register`)
      .set('Content-Type', 'application/json')
      .send('{"broken');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });
});
