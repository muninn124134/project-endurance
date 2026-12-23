import { workoutTemplateSchema } from '@endurance/shared';
import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import { templatesController } from './templates.controller';

export function createTemplatesRouter(writeLimit: number): Router {
  const router = Router();
  const writeLimiter = createRateLimiter('templates', writeLimit);

  router.use(authenticate, (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/', templatesController.list);
  router.post(
    '/',
    writeLimiter,
    csrfProtection,
    validateBody(workoutTemplateSchema),
    templatesController.create,
  );
  router.put(
    '/:id',
    writeLimiter,
    csrfProtection,
    validateBody(workoutTemplateSchema),
    templatesController.update,
  );
  router.delete('/:id', writeLimiter, csrfProtection, templatesController.remove);

  return router;
}
