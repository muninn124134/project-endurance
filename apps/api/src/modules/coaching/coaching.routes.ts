import { linkCoachSchema } from '@endurance/shared';
import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import { coachingController } from './coaching.controller';

export function createCoachingRouter(writeLimit: number): Router {
  const router = Router();
  const writeLimiter = createRateLimiter('coaching', writeLimit);

  router.use(authenticate, (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Athlete side.
  router.get('/coaches', coachingController.myCoaches);
  router.post(
    '/coaches',
    writeLimiter,
    csrfProtection,
    validateBody(linkCoachSchema),
    coachingController.link,
  );
  router.delete('/coaches/:coachId', writeLimiter, csrfProtection, coachingController.removeCoach);

  // Coach side.
  router.get('/athletes', coachingController.myAthletes);
  router.delete(
    '/athletes/:athleteId',
    writeLimiter,
    csrfProtection,
    coachingController.removeAthlete,
  );

  return router;
}
