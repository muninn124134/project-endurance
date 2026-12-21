import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { PostgresRateLimitStore } from '../src/database/rate-limit-store';
import { AUTH, prisma, validUser } from './helpers';

const attempt = (app = createApp({ authRateLimit: 2 })) =>
  request(app).post(`${AUTH}/login`).send(validUser);

describe('rate limiting', () => {
  it('counts across separate API instances (counters are not in process memory)', async () => {
    await attempt().expect(401);
    await attempt().expect(401);

    // A different instance, as after a restart or behind a load balancer.
    const res = await attempt().expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(await prisma.rateLimit.count()).toBe(1);
  });

  it('keeps separate counters per limiter', async () => {
    await attempt().expect(401);
    await attempt().expect(401);
    await attempt().expect(429);
    // /refresh uses the looser "session" limiter and is unaffected.
    await request(createApp({ authRateLimit: 2 }))
      .post(`${AUTH}/refresh`)
      .send({})
      .expect(401);
  });

  it('starts a new window once the previous one has ended', async () => {
    const store = new PostgresRateLimitStore('test');
    store.init({ windowMs: 60_000 } as Parameters<PostgresRateLimitStore['init']>[0]);

    expect((await store.increment('client')).totalHits).toBe(1);
    expect((await store.increment('client')).totalHits).toBe(2);
    await store.decrement('client');
    expect((await store.increment('client')).totalHits).toBe(2);

    await prisma.rateLimit.updateMany({ data: { resetAt: new Date(Date.now() - 1000) } });
    const fresh = await store.increment('client');
    expect(fresh.totalHits).toBe(1);
    expect(fresh.resetTime!.getTime()).toBeGreaterThan(Date.now());

    await store.resetKey('client');
    expect(await prisma.rateLimit.count()).toBe(0);
  });

  it('never under-counts concurrent requests', async () => {
    const store = new PostgresRateLimitStore('test');
    store.init({ windowMs: 60_000 } as Parameters<PostgresRateLimitStore['init']>[0]);
    const results = await Promise.all(Array.from({ length: 20 }, () => store.increment('burst')));
    expect(Math.max(...results.map((result) => result.totalHits))).toBe(20);
  });
});
