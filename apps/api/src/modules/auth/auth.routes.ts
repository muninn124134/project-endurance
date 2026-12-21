import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { csrfProtection } from '../../middlewares/csrf';
import { createRateLimiter } from '../../middlewares/rate-limit';
import { validateBody } from '../../middlewares/validate';
import { authController } from './auth.controller';
import {
  changePasswordSchema,
  loginSchema,
  refreshTokenBodySchema,
  registerSchema,
} from './auth.schema';

export function createAuthRouter(credentialAttemptLimit: number): Router {
  const router = Router();
  // Strict for endpoints that accept a password; looser for token maintenance.
  const credentialLimiter = createRateLimiter('credentials', credentialAttemptLimit);
  const sessionLimiter = createRateLimiter('session', credentialAttemptLimit * 10);

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post(
    '/register',
    credentialLimiter,
    csrfProtection,
    validateBody(registerSchema),
    authController.register,
  );
  router.post(
    '/login',
    credentialLimiter,
    csrfProtection,
    validateBody(loginSchema),
    authController.login,
  );
  router.post(
    '/refresh',
    sessionLimiter,
    csrfProtection,
    validateBody(refreshTokenBodySchema),
    authController.refresh,
  );
  router.post(
    '/logout',
    sessionLimiter,
    csrfProtection,
    validateBody(refreshTokenBodySchema),
    authController.logout,
  );
  router.post(
    '/change-password',
    credentialLimiter,
    csrfProtection,
    authenticate,
    validateBody(changePasswordSchema),
    authController.changePassword,
  );
  router.get('/me', authenticate, authController.me);

  return router;
}
