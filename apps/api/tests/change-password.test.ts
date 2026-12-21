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
  validUser,
} from './helpers';

const NEW_PASSWORD = 'An0therStrongPassword';

const changePassword = (accessToken: string | undefined, body: object) => {
  const req = api().post(`${AUTH}/change-password`).set('X-Client-Type', 'mobile');
  return (accessToken ? req.set('Authorization', `Bearer ${accessToken}`) : req).send(body);
};
const valid = { currentPassword: validUser.password, newPassword: NEW_PASSWORD };
const login = (password: string) =>
  api().post(`${AUTH}/login`).send({ email: validUser.email, password });
const me = (accessToken: string) =>
  api().get(`${AUTH}/me`).set('Authorization', `Bearer ${accessToken}`);

describe('POST /auth/change-password', () => {
  it('replaces the password: the old one stops working, the new one works', async () => {
    const { accessToken } = await registerAndLoginMobile();
    const before = await prisma.user.findFirstOrThrow();

    const res = await changePassword(accessToken, valid).expect(200);
    expect(res.body.data.user.email).toBe(validUser.email);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const after = await prisma.user.findFirstOrThrow();
    expect(after.passwordHash).toMatch(/^\$argon2id\$/);
    expect(after.passwordHash).not.toBe(before.passwordHash);

    await login(validUser.password).expect(401);
    await login(NEW_PASSWORD).expect(200);
  });

  it('signs out every other session and keeps the current client signed in', async () => {
    const thisDevice = await registerAndLoginMobile();
    const otherDevice = (await login(validUser.password).set('X-Client-Type', 'mobile').expect(200))
      .body.data;

    const res = await changePassword(thisDevice.accessToken, valid).expect(200);

    // Other device: both of its tokens are dead immediately.
    await me(otherDevice.accessToken).expect(401);
    await refreshWithToken(otherDevice.refreshToken).expect(401);
    // The token used to make the change is dead too; it was replaced.
    await me(thisDevice.accessToken).expect(401);
    await refreshWithToken(thisDevice.refreshToken).expect(401);

    // The session returned by the change works.
    await me(res.body.data.accessToken).expect(200);
    await refreshWithToken(res.body.data.refreshToken).expect(200);

    const revoked = await prisma.refreshSession.findMany({
      where: { revocationReason: 'PASSWORD_CHANGED' },
    });
    expect(revoked).toHaveLength(2);
  });

  it('browser: rotates the refresh cookie and requires the CSRF headers', async () => {
    const { res: loginRes, cookie } = await registerAndLoginBrowser();
    const request = () =>
      api()
        .post(`${AUTH}/change-password`)
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
        .set('Cookie', cookie);

    await request().send(valid).expect(403);

    const res = await asBrowser(request()).send(valid).expect(200);
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(refreshCookie(res.headers['set-cookie']).split(';')[0]).not.toBe(cookie);
  });

  it('rejects a wrong current password and changes nothing', async () => {
    const { accessToken } = await registerAndLoginMobile();
    const res = await changePassword(accessToken, {
      ...valid,
      currentPassword: 'Wr0ngPassword',
    }).expect(400);

    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
    await login(validUser.password).expect(200);
    await me(accessToken).expect(200);
  });

  it('rejects a weak or unchanged new password', async () => {
    const { accessToken } = await registerAndLoginMobile();

    const weak = await changePassword(accessToken, { ...valid, newPassword: 'weak' }).expect(400);
    expect(weak.body.error.details[0].path).toBe('newPassword');

    const same = await changePassword(accessToken, {
      currentPassword: validUser.password,
      newPassword: validUser.password,
    }).expect(400);
    expect(same.body.error.details[0].path).toBe('newPassword');

    await changePassword(accessToken, {}).expect(400);
  });

  it('requires authentication', async () => {
    await registerAndLoginMobile();
    const res = await changePassword(undefined, valid).expect(401);
    expect(res.body.error.code).toBe('INVALID_ACCESS_TOKEN');
    await login(validUser.password).expect(200);
  });
});
