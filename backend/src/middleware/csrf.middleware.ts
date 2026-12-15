import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ForbiddenError } from '../utils/appError';

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const allowedOrigins = new Set(env.CORS_ORIGIN.split(',').map((origin) => origin.trim()));

function getRequestOrigin(req: Request): string | null {
  const origin = req.header('origin');
  if (origin) return origin;

  const referer = req.header('referer');
  if (!referer) return null;

  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

export function protectCookieAuthenticatedRequests(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!unsafeMethods.has(req.method) || !req.cookies?.[env.COOKIE_NAME]) {
    next();
    return;
  }

  const origin = getRequestOrigin(req);
  if (!origin || !allowedOrigins.has(origin)) {
    next(new ForbiddenError('Untrusted origin for cookie-authenticated request'));
    return;
  }

  next();
}
