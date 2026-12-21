import type { ClientRateLimitInfo, Options, Store } from 'express-rate-limit';
import { prisma } from './prisma';

/**
 * Rate-limit counters kept in PostgreSQL, so every API instance sees the same counts and a
 * restart does not reset them.
 *
 * shortcut: one database write per limited request, fine for the auth endpoints; move to
 * Redis if rate limiting is ever applied to every route.
 */
export class PostgresRateLimitStore implements Store {
  /** Tells express-rate-limit the counters are not local to this process. */
  readonly localKeys = false;
  private windowMs = 0;

  constructor(private readonly name: string) {}

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private key(clientKey: string): string {
    return `${this.name}:${clientKey}`.slice(0, 255);
  }

  /** A single atomic statement: concurrent requests can never under-count. */
  async increment(clientKey: string): Promise<ClientRateLimitInfo> {
    const [row] = await prisma.$queryRaw<{ hits: number; reset_at: Date }[]>`
      INSERT INTO rate_limits (key, hits, reset_at)
      VALUES (${this.key(clientKey)}, 1, now() + ${this.windowMs}::int * interval '1 millisecond')
      ON CONFLICT (key) DO UPDATE SET
        hits = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.hits + 1 END,
        reset_at = CASE WHEN rate_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END
      RETURNING hits, reset_at`;
    if (!row) throw new Error('Rate limit counter was not returned');

    // Housekeeping without a scheduler: occasionally sweep windows that have ended.
    if (Math.random() < 0.01) {
      prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
    }
    return { totalHits: row.hits, resetTime: row.reset_at };
  }

  async decrement(clientKey: string): Promise<void> {
    await prisma.rateLimit.updateMany({
      where: { key: this.key(clientKey), hits: { gt: 0 } },
      data: { hits: { decrement: 1 } },
    });
  }

  async resetKey(clientKey: string): Promise<void> {
    await prisma.rateLimit.deleteMany({ where: { key: this.key(clientKey) } });
  }
}
