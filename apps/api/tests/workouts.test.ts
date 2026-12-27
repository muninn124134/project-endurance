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

  it('ignores a coach message on a self-authored workout (only coaches set it)', async () => {
    const token = await tokenFor('ada@example.com');
    const res = await createWorkout(token, {
      date: '2026-12-18',
      sport: 'RUNNING',
      title: 'Easy run',
      durationMinutes: 40,
      coachMessage: 'I should not be able to set this',
    }).expect(201);
    expect(res.body.data.workout.coachMessage).toBeNull();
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

  it('refuses a completion date in the future', async () => {
    const token = await tokenFor('ada@example.com');
    const id = (await createWorkout(token, sample).expect(201)).body.data.workout.id;
    const inThreeDays = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const res = await complete(token, id, { completedDate: inThreeDays, rpe: 5 }).expect(400);
    expect(res.body.error.code).toBe('COMPLETION_IN_FUTURE');
  });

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

describe('coach access to an athlete\u2019s workouts', () => {
  const ONBOARDING = '/api/v1/onboarding';
  const COACHING = '/api/v1/coaching';

  async function coachWithCode(email: string) {
    const token = await tokenFor(email, ['COACH']);
    const res = await api()
      .post(ONBOARDING)
      .set(auth(token))
      .send({ name: 'Coach', coach: { athleteCount: 'FEW', sportsCoached: ['RUNNING'] } });
    return { token, code: res.body.data.user.coachCode as string };
  }
  const myId = async (token: string) =>
    (await api().get(`${AUTH}/me`).set(auth(token))).body.data.user.id as string;
  const listAthlete = (token: string, athleteId: string) =>
    api().get(WORKOUTS).query({ from: '2026-12-16', to: '2026-12-22', athleteId }).set(auth(token));

  it('a linked coach creates, lists and edits the athlete\u2019s workouts', async () => {
    const coach = await coachWithCode('coach@example.com');
    const athlete = await tokenFor('athlete@example.com');
    const athleteId = await myId(athlete);
    await api()
      .post(`${COACHING}/coaches`)
      .set(auth(athlete))
      .send({ code: coach.code })
      .expect(201);

    const created = await createWorkout(coach.token, {
      ...sample,
      athleteId,
      coachMessage: 'Zone 2 only',
    }).expect(201);
    expect(created.body.data.workout.createdByCoach).toBe(true);
    expect(created.body.data.workout.coachMessage).toBe('Zone 2 only');

    // The athlete sees it on their own calendar.
    const athleteList = await listWeek(athlete).expect(200);
    expect(athleteList.body.data.workouts).toHaveLength(1);
    expect(athleteList.body.data.workouts[0].createdByCoach).toBe(true);

    // The coach sees it through the athlete-scoped list.
    const coachList = await listAthlete(coach.token, athleteId).expect(200);
    expect(coachList.body.data.workouts).toHaveLength(1);
  });

  it('an athlete\u2019s edit keeps the coach message; the athlete cannot set it', async () => {
    const coach = await coachWithCode('coach@example.com');
    const athlete = await tokenFor('athlete@example.com');
    const athleteId = await myId(athlete);
    await api()
      .post(`${COACHING}/coaches`)
      .set(auth(athlete))
      .send({ code: coach.code })
      .expect(201);
    const id = (
      await createWorkout(coach.token, { ...sample, athleteId, coachMessage: 'Keep easy' }).expect(
        201,
      )
    ).body.data.workout.id;

    // Athlete edits title and tries to overwrite the coach message.
    const edited = await api()
      .put(`${WORKOUTS}/${id}`)
      .set(auth(athlete))
      .send({ date: '2026-12-18', sport: 'RUNNING', title: 'My tweak', coachMessage: 'hacked' })
      .expect(200);
    expect(edited.body.data.workout.title).toBe('My tweak');
    expect(edited.body.data.workout.coachMessage).toBe('Keep easy');
  });

  it('a coach cannot complete the athlete\u2019s workout', async () => {
    const coach = await coachWithCode('coach@example.com');
    const athlete = await tokenFor('athlete@example.com');
    const athleteId = await myId(athlete);
    await api()
      .post(`${COACHING}/coaches`)
      .set(auth(athlete))
      .send({ code: coach.code })
      .expect(201);
    const id = (await createWorkout(coach.token, { ...sample, athleteId }).expect(201)).body.data
      .workout.id;

    await api()
      .post(`${WORKOUTS}/${id}/completion`)
      .set(auth(coach.token))
      .send({ completedDate: '2026-12-18', rpe: 5 })
      .expect(403);
  });

  it('an unlinked coach gets no access', async () => {
    const coach = await coachWithCode('coach@example.com');
    const athlete = await tokenFor('athlete@example.com');
    const athleteId = await myId(athlete);
    const id = (await createWorkout(athlete, sample).expect(201)).body.data.workout.id;

    await listAthlete(coach.token, athleteId).expect(403);
    await createWorkout(coach.token, { ...sample, athleteId }).expect(403);
    await api()
      .put(`${WORKOUTS}/${id}`)
      .set(auth(coach.token))
      .send({ date: '2026-12-18', sport: 'RUNNING', title: 'x' })
      .expect(404);
    await api().delete(`${WORKOUTS}/${id}`).set(auth(coach.token)).expect(404);
  });
});
