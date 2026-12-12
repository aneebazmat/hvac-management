import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { query } from '../db/pool';
import { UnauthorizedError } from '../utils/appError';
import { verifyAuthToken } from '../utils/jwt';
import type { RoleName } from '../types/api.types';

interface ActiveAuthRow {
  EmployeeId: number;
  FirstName: string;
  LastName: string;
  Type: string;
  EmployeeIsActive: boolean;
  RoleName: RoleName;
  RoleIsActive: boolean;
  Username: string;
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[env.COOKIE_NAME] as string | undefined;
  if (cookieToken && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authHeader = req.header('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    return bearer.length > 0 ? bearer : null;
  }

  return null;
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      res.clearCookie(env.COOKIE_NAME, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/',
      });
      throw new UnauthorizedError('Invalid or expired authentication token');
    }

    const result = await query<ActiveAuthRow>(
      `SELECT
         e.EmployeeId,
         e.FirstName,
         e.LastName,
         e.Type,
         e.IsActive AS EmployeeIsActive,
         r.RoleName,
         r.IsActive AS RoleIsActive,
         le.Username
       FROM dbo.Employee e
       INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
       INNER JOIN dbo.LoginEmployee le ON le.EmployeeId = e.EmployeeId
       WHERE e.EmployeeId = @employeeId`,
      { employeeId: payload.sub },
    );

    const row = result.recordset[0];
    if (!row || !row.EmployeeIsActive || !row.RoleIsActive || row.Type !== 'Login') {
      throw new UnauthorizedError('Account is inactive or not permitted to sign in');
    }

    req.user = {
      employeeId: row.EmployeeId,
      username: row.Username,
      role: row.RoleName,
      firstName: row.FirstName,
      lastName: row.LastName,
      tokenExp: payload.exp ? payload.exp * 1000 : undefined,
    };

    next();
  } catch (err) {
    next(err);
  }
}
