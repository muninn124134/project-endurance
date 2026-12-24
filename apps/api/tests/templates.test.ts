import { describe, expect, it } from 'vitest';
import { AUTH, api, register } from './helpers';

const TEMPLATES = '/api/v1/templates';

async function tokenFor(email: string) {
  await register({ email, roles: ['COACH'] }).expect(201);
  const res = await api()
    .post(`${AUTH}/login`)
    .set('X-Client-Type', 'mobile')
    .send({ email, password: 'Str0ngPassword' });
  return res.body.data.accessToken as string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const create = (token: string, body: object) => api().post(TEMPLATES).set(auth(token)).send(body);
const list = (token: string) => api().get(TEMPLATES).set(auth(token));

const structure = [
  {
    kind: 'LOOP',
    repeat: 6,
    items: [
      { kind: 'STEP', intensity: 'HARD', target: { type: 'DURATION', minutes: 1 } },
      { kind: 'STEP', intensity: 'EASY', target: { type: 'DURATION', minutes: 2 } },
    ],
  },
];

describe('workout templates', () => {
  it('creates a template and derives its duration from the structure', async () => {
    const token = await tokenFor('coach@example.com');
    const res = await create(token, {
      title: 'Intervals 6x',
      sport: 'RUNNING',
      structure,
      coachMessage: 'Hold the pace',
    }).expect(201);
    expect(res.body.data.template).toMatchObject({
      title: 'Intervals 6x',
      sport: 'RUNNING',
      durationMinutes: 18,
      coachMessage: 'Hold the pace',
    });
    expect(res.body.data.template.structure).toHaveLength(1);
  });

  it('a coach lists only their own templates', async () => {
    const a = await tokenFor('a@example.com');
    const b = await tokenFor('b@example.com');
    await create(a, { title: 'Easy ride', sport: 'CYCLING', durationMinutes: 60 }).expect(201);

    expect((await list(a).expect(200)).body.data.templates).toHaveLength(1);
    expect((await list(b).expect(200)).body.data.templates).toHaveLength(0);
  });

  it('updates and deletes only the owner\u2019s template', async () => {
    const a = await tokenFor('a@example.com');
    const b = await tokenFor('b@example.com');
    const id = (await create(a, { title: 'Draft', sport: 'GYM' }).expect(201)).body.data.template
      .id;

    await api()
      .put(`${TEMPLATES}/${id}`)
      .set(auth(b))
      .send({ title: 'Hacked', sport: 'GYM' })
      .expect(404);
    await api().delete(`${TEMPLATES}/${id}`).set(auth(b)).expect(404);

    const updated = await api()
      .put(`${TEMPLATES}/${id}`)
      .set(auth(a))
      .send({ title: 'Strength A', sport: 'GYM', durationMinutes: 45 })
      .expect(200);
    expect(updated.body.data.template.title).toBe('Strength A');

    await api().delete(`${TEMPLATES}/${id}`).set(auth(a)).expect(204);
    expect((await list(a).expect(200)).body.data.templates).toHaveLength(0);
  });

  it('rejects an invalid template and requires auth', async () => {
    const token = await tokenFor('coach@example.com');
    await create(token, { sport: 'RUNNING' }).expect(400); // missing title
    await api().get(TEMPLATES).expect(401);
  });

  it('rejects a non-coach (403)', async () => {
    await register({ email: 'athlete@example.com', roles: ['ATHLETE'] }).expect(201);
    const res = await api()
      .post(`${AUTH}/login`)
      .set('X-Client-Type', 'mobile')
      .send({ email: 'athlete@example.com', password: 'Str0ngPassword' });
    const token = res.body.data.accessToken as string;
    await api().get(TEMPLATES).set(auth(token)).expect(403);
    await create(token, { title: 'x', sport: 'RUNNING' }).expect(403);
  });
});
