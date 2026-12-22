import { describe, expect, it } from 'vitest';
import { AUTH, api, register } from './helpers';

const ONBOARDING = '/api/v1/athlete/onboarding';

/** Registers an athlete and logs in as a native client (bearer token, no cookie/CSRF). */
async function athleteToken(email = 'runner@example.com') {
  await register({ email, roles: ['ATHLETE'] }).expect(201);
  const res = await api()
    .post(`${AUTH}/login`)
    .set('X-Client-Type', 'mobile')
    .send({ email, password: 'Str0ngPassword' });
  return res.body.data.accessToken as string;
}

const onboard = (token: string, body: unknown) =>
  api().post(ONBOARDING).set('Authorization', `Bearer ${token}`).send(body);

const me = (token: string) => api().get(`${AUTH}/me`).set('Authorization', `Bearer ${token}`);

describe('POST /athlete/onboarding', () => {
  it('a fresh athlete is not yet onboarded', async () => {
    const token = await athleteToken();
    const res = await me(token).expect(200);
    expect(res.body.data.user).toMatchObject({ onboardingComplete: false, athleteProfile: null });
  });

  it('stores the answers, updates the name and marks onboarding complete', async () => {
    const token = await athleteToken();
    const res = await onboard(token, {
      name: 'Eliud K.',
      experience: 'ADVANCED',
      primarySport: 'RUNNING',
    }).expect(200);

    expect(res.body.data.user).toMatchObject({
      name: 'Eliud K.',
      onboardingComplete: true,
      athleteProfile: { experience: 'ADVANCED', primarySport: 'RUNNING', otherSport: null },
    });
    // The change is persisted, not just echoed.
    const after = await me(token).expect(200);
    expect(after.body.data.user.athleteProfile.primarySport).toBe('RUNNING');
  });

  it('requires the sport name when the sport is OTHER', async () => {
    const token = await athleteToken();
    await onboard(token, {
      name: 'Sam',
      experience: 'BEGINNER',
      primarySport: 'OTHER',
    }).expect(400);

    const res = await onboard(token, {
      name: 'Sam',
      experience: 'BEGINNER',
      primarySport: 'OTHER',
      otherSport: 'Triathlon',
    }).expect(200);
    expect(res.body.data.user.athleteProfile).toMatchObject({
      primarySport: 'OTHER',
      otherSport: 'Triathlon',
    });
  });

  it('drops any otherSport when the sport is not OTHER', async () => {
    const token = await athleteToken();
    const res = await onboard(token, {
      name: 'Pat',
      experience: 'INTERMEDIATE',
      primarySport: 'CYCLING',
      otherSport: 'ignored',
    }).expect(200);
    expect(res.body.data.user.athleteProfile.otherSport).toBeNull();
  });

  it('rejects a non-athlete (coach)', async () => {
    await register({ email: 'coach@example.com', roles: ['COACH'] }).expect(201);
    const login = await api()
      .post(`${AUTH}/login`)
      .set('X-Client-Type', 'mobile')
      .send({ email: 'coach@example.com', password: 'Str0ngPassword' });
    const res = await onboard(login.body.data.accessToken, {
      name: 'Coach',
      experience: 'ADVANCED',
      primarySport: 'RUNNING',
    }).expect(403);
    expect(res.body.error.code).toBe('NOT_AN_ATHLETE');
  });

  it('requires authentication', async () => {
    await api()
      .post(ONBOARDING)
      .send({ name: 'X', experience: 'BEGINNER', primarySport: 'RUNNING' })
      .expect(401);
  });
});
