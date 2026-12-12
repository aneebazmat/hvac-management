import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { UnauthorizedError } from '../../utils/appError';
import { sendSuccess } from '../../utils/response';
import * as authService from './auth.service';
import type { ChangePasswordInput, LoginInput, UpdateMyAvatarInput } from './auth.schema';

export function parseDurationMs(expiresIn: string): number {
  const match = /^(\d+)([smhd])$/i.exec(expiresIn.trim());
  if (!match) return 30 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 'm').toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] ?? 60 * 1000);
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.login(req.body as LoginInput);
    const maxAgeMs = parseDurationMs(env.JWT_EXPIRES_IN);
    const expiresAt = new Date(Date.now() + maxAgeMs).toISOString();

    res.cookie(env.COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: maxAgeMs,
    });

    sendSuccess(res, {
      user: result.user,
      token: result.token,
      expiresAt,
      expiresInSeconds: Math.floor(maxAgeMs / 1000),
      idleTimeoutMinutes: env.SESSION_IDLE_MINUTES,
    });
  } catch (err) {
    next(err);
  }
}

export async function logoutHandler(_req: Request, res: Response): Promise<void> {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  sendSuccess(res, { loggedOut: true });
}

export async function meHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const profile = await authService.getCurrentProfile(req.user.employeeId);
    const sessionExpiresAt = req.user.tokenExp ? new Date(req.user.tokenExp).toISOString() : null;
    sendSuccess(res, {
      ...profile,
      sessionExpiresAt,
      idleTimeoutMinutes: env.SESSION_IDLE_MINUTES,
    });
  } catch (err) {
    next(err);
  }
}

export async function changePasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    await authService.changePassword(req.user.employeeId, req.body as ChangePasswordInput);
    sendSuccess(res, { passwordUpdated: true });
  } catch (err) {
    next(err);
  }
}

export async function updateMyAvatarHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    const result = await authService.updateMyAvatar(
      req.user.employeeId,
      req.body as UpdateMyAvatarInput,
    );
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
