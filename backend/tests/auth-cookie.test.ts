import { describe, expect, it } from 'vitest';
import { getAuthCookieOptions } from '../src/config/auth-cookie';

describe('auth cookie options', () => {
  it('uses cross-site secure cookies in production', () => {
    expect(getAuthCookieOptions(true)).toMatchObject({
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      path: '/',
    });
  });

  it('uses lax cookies in development', () => {
    expect(getAuthCookieOptions(false)).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
    });
  });
});
