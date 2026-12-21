import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/app-error';

// shortcut: in-memory counters are per process; switch to a shared store (e.g. Redis)
// before running more than one API instance.
export const createRateLimiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Try again later.')),
  });
