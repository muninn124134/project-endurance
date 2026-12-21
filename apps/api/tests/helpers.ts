import type { Test } from 'supertest';
import request from 'supertest';
import { afterAll, beforeEach } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/database/prisma';

export { prisma };
export const app = createApp();
export const api = () => request(app);

export const TRUSTED_ORIGIN = 'http://localhost:5173';
export const AUTH = '/api/v1/auth';

export const validUser = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'Str0ngPassword',
  roles: ['COACH'],
};

/** Headers a real browser on the web app's origin sends. */
export const asBrowser = (test: Test) =>
  test.set('Origin', TRUSTED_ORIGIN).set('X-Requested-With', 'XMLHttpRequest');

export const register = (overrides: Record<string, unknown> = {}) =>
  api()
    .post(`${AUTH}/register`)
    .send({ ...validUser, ...overrides });

const credentials = { email: validUser.email, password: validUser.password };

/** Registers the default user and logs in as a native client (refresh token in the body). */
export async function registerAndLoginMobile() {
  await register().expect(201);
  const res = await api().post(`${AUTH}/login`).set('X-Client-Type', 'mobile').send(credentials);
  return res.body.data as { accessToken: string; refreshToken: string; user: { id: string } };
}

/** Registers the default user and logs in as a browser. Returns the `name=value` cookie pair. */
export async function registerAndLoginBrowser() {
  await register().expect(201);
  const res = await asBrowser(api().post(`${AUTH}/login`)).send(credentials);
  return { res, cookie: refreshCookie(res.headers['set-cookie']).split(';')[0]! };
}

export function refreshCookie(setCookie: unknown): string {
  const cookies = (setCookie ?? []) as string[];
  const cookie = cookies.find((value) => value.startsWith('ep_refresh='));
  if (!cookie) throw new Error('No refresh cookie in response');
  return cookie;
}

export const refreshWithToken = (refreshToken: string) =>
  api().post(`${AUTH}/refresh`).send({ refreshToken });

beforeEach(async () => {
  await prisma.user.deleteMany(); // cascades to roles and sessions
  await prisma.rateLimit.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});
