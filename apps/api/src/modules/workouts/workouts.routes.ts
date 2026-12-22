import { completeWorkoutSchema, createWorkoutSchema, updateWorkoutSchema } from '@endurance/shared';
import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import { workoutsController } from './workouts.controller';

export function createWorkoutsRouter(writeLimit: number): Router {
  const router = Router();
  // Generous: a user fills in a whole week at once. Only guards against runaway loops.
  const writeLimiter = createRateLimiter('workouts', writeLimit);

  router.use(authenticate, (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/', workoutsController.list);
  router.post(
    '/',
    writeLimiter,
    csrfProtection,
    validateBody(createWorkoutSchema),
    workoutsController.create,
  );
  router.put(
    '/:id',
    writeLimiter,
    csrfProtection,
    validateBody(updateWorkoutSchema),
    workoutsController.update,
  );
  router.post(
    '/:id/completion',
    writeLimiter,
    csrfProtection,
    validateBody(completeWorkoutSchema),
    workoutsController.complete,
  );
  router.delete('/:id', writeLimiter, csrfProtection, workoutsController.remove);

  return router;
}
