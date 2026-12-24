import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { httpLogger } from './config/logger';
import { errorHandler, notFoundHandler } from './middlewares/error-handler';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createCoachingRouter } from './modules/coaching/coaching.routes';
import { createOnboardingRouter } from './modules/onboarding/onboarding.routes';
import { createPlanAiProvider, type PlanAiProvider } from './modules/plans/ai/provider';
import { createPlansRouter } from './modules/plans/plans.routes';
import { createTemplatesRouter } from './modules/templates/templates.routes';
import { createWorkoutsRouter } from './modules/workouts/workouts.routes';

interface AppOptions {
  /** Overridable so tests can exercise the limiter without waiting on real windows. */
  authRateLimit?: number;
  /** Overridable so tests never call a real AI provider. null = not configured. */
  planAi?: PlanAiProvider | null;
}

export function createApp({
  authRateLimit = env.RATE_LIMIT_AUTH_MAX,
  planAi = createPlanAiProvider(),
}: AppOptions = {}): Express {
  const app = express();

  // Needed for correct client IPs (rate limiting) behind a load balancer.
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(httpLogger);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ALLOWED_ORIGINS,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Client-Type'],
    }),
  );
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/v1/health', (_req, res) => {
    res.json({ data: { status: 'ok' } });
  });
  app.use('/api/v1/auth', createAuthRouter(authRateLimit));
  app.use('/api/v1/onboarding', createOnboardingRouter(authRateLimit));
  app.use('/api/v1/coaching', createCoachingRouter(authRateLimit * 5));
  app.use('/api/v1/workouts', createWorkoutsRouter(authRateLimit * 20));
  app.use('/api/v1/templates', createTemplatesRouter(authRateLimit * 20));
  app.use('/api/v1/plans', createPlansRouter(authRateLimit * 5, planAi));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
