export function getAuthCookieOptions(isProduction: boolean) {
  return {
    httpOnly: true,
    sameSite: isProduction ? ('none' as const) : ('lax' as const),
    secure: isProduction,
    path: '/' as const,
  };
}
