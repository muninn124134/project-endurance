import { onboardingSchema } from '@endurance/shared';
import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import { onboardingController } from './onboarding.controller';

export function createOnboardingRouter(limit: number): Router {
  const router = Router();
  const limiter = createRateLimiter('onboarding', limit);

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post(
    '/',
    limiter,
    csrfProtection,
    authenticate,
    validateBody(onboardingSchema),
    onboardingController.complete,
  );

  return router;
}
