import { onboardingSchema } from '@endurance/shared';
import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import { athleteController } from './athlete.controller';

export function createAthleteRouter(onboardingLimit: number): Router {
  const router = Router();
  const limiter = createRateLimiter('onboarding', onboardingLimit);

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post(
    '/onboarding',
    limiter,
    csrfProtection,
    authenticate,
    validateBody(onboardingSchema),
    athleteController.completeOnboarding,
  );

  return router;
}
