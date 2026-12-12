import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import type { RoleName } from '../types/api.types';

export interface JwtTokenPayload {
  sub: number;
  username: string;
  role: RoleName;
  exp?: number;
}

export function signAuthToken(payload: JwtTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAuthToken(token: string): JwtTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET) as unknown as {
    sub: number | string;
    username: string;
    role: RoleName;
    exp?: number;
  };
  const employeeId = Number(decoded.sub);
  if (!Number.isInteger(employeeId) || employeeId <= 0 || !decoded.username || !decoded.role) {
    throw new Error('Malformed token payload');
  }
  return {
    sub: employeeId,
    username: decoded.username,
    role: decoded.role,
    exp: typeof decoded.exp === 'number' ? decoded.exp : undefined,
  };
}
