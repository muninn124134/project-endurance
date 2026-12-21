import { pinoHttp } from 'pino-http';
import { env } from './env';

/** Request logger. Request/response bodies are never logged; credential headers are redacted. */
export const httpLogger = pinoHttp({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
});

export const logger = httpLogger.logger;
