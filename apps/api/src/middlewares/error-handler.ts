import type { ApiErrorBody } from '@athletehub/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error';

export const notFoundHandler: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND', 'Resource not found');
};

/** Errors raised by body-parser (malformed JSON, payload too large). */
const isClientHttpError = (err: unknown): err is { status: number } =>
  typeof err === 'object' &&
  err !== null &&
  'status' in err &&
  typeof err.status === 'number' &&
  err.status >= 400 &&
  err.status < 500;

/** The single place where errors become responses. Internal details never leave the server. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let body: ApiErrorBody['error'] = { code: 'INTERNAL_ERROR', message: 'Internal server error' };

  if (err instanceof ZodError) {
    status = 400;
    body = {
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    };
  } else if (err instanceof AppError) {
    status = err.status;
    body = { code: err.code, message: err.message };
  } else if (isClientHttpError(err)) {
    status = err.status;
    body = { code: 'BAD_REQUEST', message: 'Malformed or oversized request' };
  } else {
    req.log.error({ err }, 'Unhandled error');
  }

  res.status(status).json({ error: body } satisfies ApiErrorBody);
};
