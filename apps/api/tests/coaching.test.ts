import { describe, expect, it } from 'vitest';
import { AUTH, api, register } from './helpers';

const COACHING = '/api/v1/coaching';
const ONBOARDING = '/api/v1/onboarding';

async function tokenFor(email: string, roles: string[]) {
  await register({ email, roles }).expect(201);
  const res = await api()
    .post(`${AUTH}/login`)
    .set('X-Client-Type', 'mobile')
    .send({ email, password: 'Str0ngPassword' });
  return res.body.data.accessToken as string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Registers + onboards a coach and returns their token and coach code. */
async function makeCoach(email: string) {
  const token = await tokenFor(email, ['COACH']);
  const res = await api()
    .post(ONBOARDING)
    .set(auth(token))
    .send({ name: 'Coach', coach: { athleteCount: 'FEW', sportsCoached: ['RUNNING'] } })
    .expect(200);
  return { token, code: res.body.data.user.coachCode as string };
}

const link = (token: string, code: string) =>
  api().post(`${COACHING}/coaches`).set(auth(token)).send({ code });

describe('coach ↔ athlete links', () => {
  it('an athlete links to a coach by code; both sides see it', async () => {
    const { token: coach, code } = await makeCoach('coach@example.com');
    const athlete = await tokenFor('athlete@example.com', ['ATHLETE']);

    const res = await link(athlete, code).expect(201);
    expect(res.body.data.coach).toMatchObject({ email: 'coach@example.com' });

    const myCoaches = await api().get(`${COACHING}/coaches`).set(auth(athlete)).expect(200);
    expect(myCoaches.body.data.coaches).toHaveLength(1);

    const myAthletes = await api().get(`${COACHING}/athletes`).set(auth(coach)).expect(200);
    expect(myAthletes.body.data.athletes).toHaveLength(1);
    expect(myAthletes.body.data.athletes[0].email).toBe('athlete@example.com');
  });

  it('the code is case-insensitive', async () => {
    const { code } = await makeCoach('coach@example.com');
    const athlete = await tokenFor('athlete@example.com', ['ATHLETE']);
    await link(athlete, code.toLowerCase()).expect(201);
  });

  it('an athlete can have several coaches', async () => {
    const a = await makeCoach('coach1@example.com');
    const b = await makeCoach('coach2@example.com');
    const athlete = await tokenFor('athlete@example.com', ['ATHLETE']);
    await link(athlete, a.code).expect(201);
    await link(athlete, b.code).expect(201);
    const mine = await api().get(`${COACHING}/coaches`).set(auth(athlete)).expect(200);
    expect(mine.body.data.coaches).toHaveLength(2);
  });

  it('rejects an invalid code, self-linking and duplicates', async () => {
    const { token: coach, code } = await makeCoach('coach@example.com');
    const athlete = await tokenFor('athlete@example.com', ['ATHLETE']);

    await link(athlete, 'NOTACODE').expect(404);
    await link(coach, code).expect(400); // coach linking to own code
    await link(athlete, code).expect(201);
    await link(athlete, code).expect(409); // already linked
  });

  it('either side can unlink', async () => {
    const { token: coach, code } = await makeCoach('coach@example.com');
    const athlete = await tokenFor('athlete@example.com', ['ATHLETE']);
    const coachId = (await link(athlete, code).expect(201)).body.data.coach.id;

    await api().delete(`${COACHING}/coaches/${coachId}`).set(auth(athlete)).expect(204);
    const mine = await api().get(`${COACHING}/coaches`).set(auth(athlete)).expect(200);
    expect(mine.body.data.coaches).toHaveLength(0);
    expect(
      (await api().get(`${COACHING}/athletes`).set(auth(coach)).expect(200)).body.data.athletes,
    ).toHaveLength(0);
  });

  it('coaches only see their own athletes', async () => {
    const mine = await makeCoach('mine@example.com');
    const other = await makeCoach('other@example.com');
    const athlete = await tokenFor('athlete@example.com', ['ATHLETE']);
    await link(athlete, mine.code).expect(201);

    const otherList = await api().get(`${COACHING}/athletes`).set(auth(other.token)).expect(200);
    expect(otherList.body.data.athletes).toHaveLength(0);
  });

  it('requires authentication', async () => {
    await api().get(`${COACHING}/coaches`).expect(401);
    await api().post(`${COACHING}/coaches`).send({ code: 'X' }).expect(401);
  });
});
