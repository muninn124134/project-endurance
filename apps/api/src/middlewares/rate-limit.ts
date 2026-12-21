import { rateLimit } from 'express-rate-limit';
import { PostgresRateLimitStore } from '../database/rate-limit-store';
import { AppError } from '../errors/app-error';

/** `name` keeps the counters of different limiters apart in the shared store. */
export const createRateLimiter = (name: string, limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    store: new PostgresRateLimitStore(name),
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Try again later.')),
  });
