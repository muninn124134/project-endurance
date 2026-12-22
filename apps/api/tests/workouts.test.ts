import { describe, expect, it } from 'vitest';
import { AUTH, api, register } from './helpers';

const WORKOUTS = '/api/v1/workouts';

/** Registers a user and returns a native-client (bearer) access token for them. */
async function tokenFor(email: string, roles = ['ATHLETE']) {
  await register({ email, roles }).expect(201);
  const res = await api()
    .post(`${AUTH}/login`)
    .set('X-Client-Type', 'mobile')
    .send({ email, password: 'Str0ngPassword' });
  return res.body.data.accessToken as string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const createWorkout = (token: string, body: object) =>
  api().post(WORKOUTS).set(auth(token)).send(body);

const listWeek = (token: string) =>
  api().get(WORKOUTS).query({ from: '2026-12-16', to: '2026-12-22' }).set(auth(token));

const sample = { date: '2026-12-18', sport: 'RUNNING', title: 'Easy run', durationMinutes: 40 };

describe('workouts', () => {
  it('creates a workout owned by the caller and lists it back', async () => {
    const token = await tokenFor('ada@example.com');
    const created = await createWorkout(token, sample).expect(201);
    expect(created.body.data.workout).toMatchObject({
      date: '2026-12-18',
      sport: 'RUNNING',
      title: 'Easy run',
      durationMinutes: 40,
      status: 'PLANNED',
    });

    const list = await listWeek(token).expect(200);
    expect(list.body.data.workouts).toHaveLength(1);
    expect(list.body.data.workouts[0].id).toBe(created.body.data.workout.id);
  });

  it('coaches can create their own workouts too', async () => {
    const coach = await tokenFor('coach@example.com', ['COACH']);
    await createWorkout(coach, sample).expect(201);
    await listWeek(coach)
      .expect(200)
      .expect((r) => expect(r.body.data.workouts).toHaveLength(1));
  });

  // --- isolation: the security requirement ---

  it('an athlete never sees another athlete\u2019s workouts', async () => {
    const ada = await tokenFor('ada@example.com');
    const bob = await tokenFor('bob@example.com');
    await createWorkout(ada, sample).expect(201);

    const bobList = await listWeek(bob).expect(200);
    expect(bobList.body.data.workouts).toHaveLength(0);
  });

  it('an athlete cannot delete another athlete\u2019s workout (404, and it survives)', async () => {
    const ada = await tokenFor('ada@example.com');
    const bob = await tokenFor('bob@example.com');
    const created = await createWorkout(ada, sample).expect(201);
    const id = created.body.data.workout.id;

    await api().delete(`${WORKOUTS}/${id}`).set(auth(bob)).expect(404);
    // Ada's workout is untouched.
    const adaList = await listWeek(ada).expect(200);
    expect(adaList.body.data.workouts).toHaveLength(1);
  });

  it('a client-supplied owner id is ignored: the workout belongs to the caller', async () => {
    const ada = await tokenFor('ada@example.com');
    const bob = await tokenFor('bob@example.com');
    const bobId = (await api().get(`${AUTH}/me`).set(auth(bob)).expect(200)).body.data.user.id;

    // Try to plant a workout on Bob by injecting userId fields the API must not trust.
    await createWorkout(ada, { ...sample, userId: bobId, user_id: bobId }).expect(201);

    expect((await listWeek(bob).expect(200)).body.data.workouts).toHaveLength(0);
    expect((await listWeek(ada).expect(200)).body.data.workouts).toHaveLength(1);
  });

  it('requires authentication', async () => {
    await api().get(WORKOUTS).query({ from: '2026-12-16', to: '2026-12-22' }).expect(401);
    await api().post(WORKOUTS).send(sample).expect(401);
  });

  it('rejects an invalid date range', async () => {
    const token = await tokenFor('ada@example.com');
    await api()
      .get(WORKOUTS)
      .query({ from: '2026-12-22', to: '2026-12-16' })
      .set(auth(token))
      .expect(400);
    await createWorkout(token, { ...sample, date: 'not-a-date' }).expect(400);
  });

  it('deletes only the caller\u2019s own workout', async () => {
    const token = await tokenFor('ada@example.com');
    const id = (await createWorkout(token, sample).expect(201)).body.data.workout.id;
    await api().delete(`${WORKOUTS}/${id}`).set(auth(token)).expect(204);
    expect((await listWeek(token).expect(200)).body.data.workouts).toHaveLength(0);
  });
});

// Warmup 10min + (6x: 1min hard / 2min easy) + cooldown 5min = 10 + 6*3 + 5 = 33 min.
const intervalStructure = [
  { kind: 'STEP', label: 'Warmup', intensity: 'EASY', target: { type: 'DURATION', minutes: 10 } },
  {
    kind: 'LOOP',
    label: 'Main set',
    repeat: 6,
    items: [
      { kind: 'STEP', intensity: 'HARD', target: { type: 'DURATION', minutes: 1 } },
      { kind: 'STEP', intensity: 'EASY', target: { type: 'DURATION', minutes: 2 } },
    ],
  },
  { kind: 'STEP', label: 'Cooldown', intensity: 'EASY', target: { type: 'DURATION', minutes: 5 } },
];

describe('workout structure (steps and loops)', () => {
  it('stores a nested structure and derives the total duration', async () => {
    const token = await tokenFor('ada@example.com');
    const res = await createWorkout(token, {
      date: '2026-12-18',
      sport: 'RUNNING',
      title: 'Intervals',
      structure: intervalStructure,
    }).expect(201);

    expect(res.body.data.workout.durationMinutes).toBe(33);
    expect(res.body.data.workout.structure).toHaveLength(3);
    expect(res.body.data.workout.structure[1]).toMatchObject({ kind: 'LOOP', repeat: 6 });
  });

  it('round-trips a coach message', async () => {
    const token = await tokenFor('ada@example.com');
    const res = await createWorkout(token, {
      date: '2026-12-18',
      sport: 'RUNNING',
      title: 'Easy run',
      durationMinutes: 40,
      coachMessage: 'Keep it easy, zone 2 only.',
    }).expect(201);
    expect(res.body.data.workout.coachMessage).toBe('Keep it easy, zone 2 only.');
  });

  it('accepts a distance target', async () => {
    const token = await tokenFor('ada@example.com');
    const res = await createWorkout(token, {
      date: '2026-12-18',
      sport: 'SWIMMING',
      title: 'Technique',
      structure: [
        { kind: 'STEP', intensity: 'MODERATE', target: { type: 'DISTANCE', meters: 1500 } },
      ],
    }).expect(201);
    expect(res.body.data.workout.structure[0].target).toEqual({ type: 'DISTANCE', meters: 1500 });
  });

  it('rejects loops nested deeper than the limit', async () => {
    const token = await tokenFor('ada@example.com');
    const deepStep = { kind: 'STEP', intensity: 'EASY', target: { type: 'DURATION', minutes: 1 } };
    const nest = (depth: number): object =>
      depth === 0 ? deepStep : { kind: 'LOOP', repeat: 2, items: [nest(depth - 1)] };
    await createWorkout(token, {
      date: '2026-12-18',
      sport: 'RUNNING',
      title: 'Too deep',
      structure: [nest(6)],
    }).expect(400);
  });

  it('rejects a malformed structure', async () => {
    const token = await tokenFor('ada@example.com');
    await createWorkout(token, {
      date: '2026-12-18',
      sport: 'RUNNING',
      title: 'Bad',
      structure: [{ kind: 'STEP', intensity: 'TURBO', target: { type: 'DURATION', minutes: 1 } }],
    }).expect(400);
  });
});

describe('PUT /workouts/:id', () => {
  const create = (token: string) =>
    createWorkout(token, { date: '2026-12-18', sport: 'RUNNING', title: 'Draft' });

  it('replaces an owned workout, structure included', async () => {
    const token = await tokenFor('ada@example.com');
    const id = (await create(token).expect(201)).body.data.workout.id;
    const res = await api()
      .put(`${WORKOUTS}/${id}`)
      .set(auth(token))
      .send({
        date: '2026-12-19',
        sport: 'CYCLING',
        title: 'Intervals',
        structure: intervalStructure,
      })
      .expect(200);
    expect(res.body.data.workout).toMatchObject({
      date: '2026-12-19',
      sport: 'CYCLING',
      title: 'Intervals',
      durationMinutes: 33,
    });
  });

  it('cannot update another user\u2019s workout (404, unchanged)', async () => {
    const ada = await tokenFor('ada@example.com');
    const bob = await tokenFor('bob@example.com');
    const id = (await create(ada).expect(201)).body.data.workout.id;

    await api()
      .put(`${WORKOUTS}/${id}`)
      .set(auth(bob))
      .send({ date: '2026-12-18', sport: 'SWIMMING', title: 'Hacked' })
      .expect(404);

    const mine = (await listWeek(ada).expect(200)).body.data.workouts[0];
    expect(mine.title).toBe('Draft');
  });
});

describe('POST /workouts/:id/completion', () => {
  const complete = (token: string, id: string, body: object) =>
    api().post(`${WORKOUTS}/${id}/completion`).set(auth(token)).send(body);

  it('marks the workout done and stores the feedback', async () => {
    const token = await tokenFor('ada@example.com');
    const id = (await createWorkout(token, sample).expect(201)).body.data.workout.id;
    const res = await complete(token, id, {
      completedDate: '2026-12-18',
      rpe: 7,
      athleteNote: 'Legs felt heavy',
    }).expect(200);
    expect(res.body.data.workout).toMatchObject({
      status: 'DONE',
      completedDate: '2026-12-18',
      rpe: 7,
      athleteNote: 'Legs felt heavy',
    });
  });

  it('keeps the note optional and accepts the RPE range ends', async () => {
    const token = await tokenFor('ada@example.com');
    const id = (await createWorkout(token, sample).expect(201)).body.data.workout.id;
    const res = await complete(token, id, { completedDate: '2026-12-18', rpe: 0 }).expect(200);
    expect(res.body.data.workout).toMatchObject({ status: 'DONE', rpe: 0, athleteNote: null });
  });

  it('requires date and a valid RPE', async () => {
    const token = await tokenFor('ada@example.com');
    const id = (await createWorkout(token, sample).expect(201)).body.data.workout.id;
    await complete(token, id, { rpe: 5 }).expect(400); // missing date
    await complete(token, id, { completedDate: '2026-12-18' }).expect(400); // missing rpe
    await complete(token, id, { completedDate: '2026-12-18', rpe: 11 }).expect(400); // out of range
  });

  it('cannot complete another user\u2019s workout (404, still planned)', async () => {
    const ada = await tokenFor('ada@example.com');
    const bob = await tokenFor('bob@example.com');
    const id = (await createWorkout(ada, sample).expect(201)).body.data.workout.id;

    await complete(bob, id, { completedDate: '2026-12-18', rpe: 9 }).expect(404);

    const mine = (await listWeek(ada).expect(200)).body.data.workouts[0];
    expect(mine.status).toBe('PLANNED');
    expect(mine.rpe).toBeNull();
  });
});
