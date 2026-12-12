import { NextFunction, Request, Response } from 'express';
import type { RoleName } from '../types/api.types';
import { ForbiddenError, UnauthorizedError } from '../utils/appError';

export function authorizeRoles(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('You do not have permission to access this resource'));
      return;
    }

    next();
  };
}
