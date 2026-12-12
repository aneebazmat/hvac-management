import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger';
import { AppError } from '../utils/appError';
import { sendError } from '../utils/response';

interface MssqlLikeError extends Error {
  number?: number;
  code?: string;
}

function isMssqlError(err: unknown): err is MssqlLikeError {
  if (typeof err !== 'object' || err === null) return false;
  const candidate = err as MssqlLikeError;
  return typeof candidate.number === 'number' || typeof candidate.code === 'string';
}

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(res, 404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  const requestId = req.requestId;

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, requestId }, err.message);
    } else {
      logger.warn({ code: err.code, statusCode: err.statusCode, requestId }, err.message);
    }
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    logger.warn({ requestId, details }, 'Request validation failed');
    return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
  }

  if (isMssqlError(err)) {
    const sqlNumber = err.number;
    logger.error({ errNumber: sqlNumber, errCode: err.code, requestId }, 'SQL Server error');

    if (sqlNumber === 2627 || sqlNumber === 2601) {
      return sendError(
        res,
        409,
        'DUPLICATE_RECORD',
        'A record with the same unique value already exists.',
      );
    }
    if (sqlNumber === 547) {
      return sendError(
        res,
        409,
        'REFERENCE_CONFLICT',
        'Operation violates a database reference or domain constraint.',
      );
    }
    if (sqlNumber === 515) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'A required database field was missing or null.',
      );
    }
    if (typeof sqlNumber === 'number' && sqlNumber >= 50000) {
      return sendError(res, 422, 'BUSINESS_RULE_VIOLATION', err.message);
    }
    if (err.code === 'ESOCKET' || err.code === 'ETIMEOUT' || err.code === 'ELOGIN') {
      return sendError(
        res,
        503,
        'DATABASE_UNAVAILABLE',
        'Database connection is currently unavailable.',
      );
    }
  }

  logger.error({ err, requestId }, 'Unhandled server error');
  return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected internal error occurred.');
}
