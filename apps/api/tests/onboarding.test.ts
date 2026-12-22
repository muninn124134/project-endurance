import { describe, expect, it } from 'vitest';
import { AUTH, api, register } from './helpers';

const ONBOARDING = '/api/v1/onboarding';

/** Registers a user with the given roles and logs in as a native client (bearer token). */
async function tokenFor(email: string, roles: string[]) {
  await register({ email, roles }).expect(201);
  const res = await api()
    .post(`${AUTH}/login`)
    .set('X-Client-Type', 'mobile')
    .send({ email, password: 'Str0ngPassword' });
  return res.body.data.accessToken as string;
}

const onboard = (token: string, body: object) =>
  api().post(ONBOARDING).set('Authorization', `Bearer ${token}`).send(body);

const me = (token: string) => api().get(`${AUTH}/me`).set('Authorization', `Bearer ${token}`);

const athleteBlock = { experience: 'ADVANCED', primarySport: 'RUNNING' };
const coachBlock = { athleteCount: 'FEW', sportsCoached: ['RUNNING', 'CYCLING'] };

describe('POST /onboarding', () => {
  it('an athlete is not onboarded until they answer', async () => {
    const token = await tokenFor('a@example.com', ['ATHLETE']);
    const res = await me(token).expect(200);
    expect(res.body.data.user).toMatchObject({ onboardingComplete: false, athleteProfile: null });
  });

  it('completes an athlete and stores the profile (no coach code)', async () => {
    const token = await tokenFor('a@example.com', ['ATHLETE']);
    const res = await onboard(token, { name: 'Eliud', athlete: athleteBlock }).expect(200);
    expect(res.body.data.user).toMatchObject({
      name: 'Eliud',
      onboardingComplete: true,
      athleteProfile: { experience: 'ADVANCED', primarySport: 'RUNNING', otherSport: null },
      coachProfile: null,
      coachCode: null,
    });
  });

  it('completes a coach, stores the profile and allocates a coach code', async () => {
    const token = await tokenFor('c@example.com', ['COACH']);
    const res = await onboard(token, { name: 'Coach K', coach: coachBlock }).expect(200);
    expect(res.body.data.user).toMatchObject({
      onboardingComplete: true,
      coachProfile: { athleteCount: 'FEW', sportsCoached: ['RUNNING', 'CYCLING'] },
      athleteProfile: null,
    });
    expect(res.body.data.user.coachCode).toMatch(/^[A-Z2-9]{8}$/);
  });

  it('requires both blocks for a user who is athlete and coach', async () => {
    const token = await tokenFor('both@example.com', ['ATHLETE', 'COACH']);
    await onboard(token, { name: 'Dual', athlete: athleteBlock }).expect(400); // missing coach
    const res = await onboard(token, {
      name: 'Dual',
      athlete: athleteBlock,
      coach: coachBlock,
    }).expect(200);
    expect(res.body.data.user).toMatchObject({ onboardingComplete: true });
    expect(res.body.data.user.athleteProfile).not.toBeNull();
    expect(res.body.data.user.coachProfile).not.toBeNull();
  });

  it('rejects a missing athlete block for an athlete', async () => {
    const token = await tokenFor('a@example.com', ['ATHLETE']);
    const res = await onboard(token, { name: 'No block' }).expect(400);
    expect(res.body.error.code).toBe('ATHLETE_PROFILE_REQUIRED');
  });

  it('requires the sport name when the sport is OTHER', async () => {
    const token = await tokenFor('a@example.com', ['ATHLETE']);
    await onboard(token, {
      name: 'Sam',
      athlete: { experience: 'BEGINNER', primarySport: 'OTHER' },
    }).expect(400);
    const res = await onboard(token, {
      name: 'Sam',
      athlete: { experience: 'BEGINNER', primarySport: 'OTHER', otherSport: 'Triathlon' },
    }).expect(200);
    expect(res.body.data.user.athleteProfile).toMatchObject({
      primarySport: 'OTHER',
      otherSport: 'Triathlon',
    });
  });

  it('requires authentication', async () => {
    await api().post(ONBOARDING).send({ name: 'X', athlete: athleteBlock }).expect(401);
  });
});
