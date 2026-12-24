import { nextBlockSchema, planRequestSchema } from '@endurance/shared';
import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import type { PlanAiProvider } from './ai/provider';
import { createPlansController } from './plans.controller';
import { createPlansService } from './plans.service';

/** `provider` is null when no AI key is configured: generation then answers 503. */
export function createPlansRouter(writeLimit: number, provider: PlanAiProvider | null): Router {
  const router = Router();
  const controller = createPlansController(createPlansService(provider));
  const writeLimiter = createRateLimiter('plans', writeLimit);

  router.use(authenticate, (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/', controller.state);

  router.use(writeLimiter, csrfProtection);
  router.post('/generate', validateBody(planRequestSchema), controller.generate);
  router.post(
    '/cycles/:id/next-block',
    validateBody(nextBlockSchema),
    controller.generateNextBlock,
  );
  router.post('/drafts/:id/save', controller.saveDraft);
  router.post('/drafts/:id/discard', controller.discardDraft);
  router.delete('/cycles/:id', controller.deleteCycle);
  router.delete('/blocks/:id', controller.deleteBlock);

  return router;
}
