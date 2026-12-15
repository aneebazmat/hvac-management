'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Globe, Lock, LogIn, Mail, MapPin, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, useLogin } from '@/hooks/use-auth';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { loginSchema, type LoginFormValues } from '@/lib/validations/auth';
import { BrandLogo } from '@/components/common/brand-logo';
import { ThemeSwitcher } from '@/components/layout/theme-switcher';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

function LoginTransitionLoader() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div
          className="h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary"
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold">Loading your dashboard</p>
          <p className="mt-1 text-sm text-muted-foreground">Verifying your session...</p>
        </div>
      </div>
    </main>
  );
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const logoutReason = searchParams.get('reason');
  const { isAuthenticated, isLoading: authLoading, refetch: refetchAuth } = useAuth();
  const loginMutation = useLogin();
  const { data: shop } = useShopProfile();

  const [showPassword, setShowPassword] = React.useState(false);
  const [isTransitioning, setIsTransitioning] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(nextPath);
    }
  }, [authLoading, isAuthenticated, nextPath, router]);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const res = await loginMutation.mutateAsync(values);
      setIsTransitioning(true);

      const authResult = await refetchAuth();
      if (!authResult.data) {
        setIsTransitioning(false);
        throw new Error(
          'Login succeeded, but your session could not be verified. Check the API cookie and CORS settings, then try again.',
        );
      }

      toast.success(`Signed in as ${res.user.firstName} ${res.user.lastName} (${res.user.role})`);
      router.replace(nextPath);
    } catch (err) {
      setIsTransitioning(false);
      toast.error(err instanceof Error ? err.message : 'Invalid username or password');
    }
  };

  if (isTransitioning || (!authLoading && isAuthenticated)) {
    return <LoginTransitionLoader />;
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background text-foreground">
      <header className="border-b bg-card/80 px-4 py-3.5 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <BrandLogo logoUrl={shop.logoUrl} alt={shop.name} size="lg" />
            <div>
              <p className="text-base font-bold leading-tight">{shop.name}</p>
              <p className="text-xs text-muted-foreground">HVAC &amp; Cooling</p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="gap-1.5">
              <Link href="/">
                <Globe className="h-4 w-4 text-primary" />
                <span>Public Website</span>
              </Link>
            </Button>
            <ThemeSwitcher />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="space-y-3 text-center">
            {shop.logoUrl ? (
              <div className="mx-auto">
                <BrandLogo logoUrl={shop.logoUrl} alt={shop.name} size="2xl" />
              </div>
            ) : (
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Lock className="h-5 w-5" />
              </div>
            )}
            <CardTitle className="text-2xl font-bold tracking-tight">Staff Sign In</CardTitle>
            <CardDescription>
              Sign in with your employee username and password to access the operations dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {(logoutReason === 'expired' || logoutReason === 'idle') && (
              <div
                role="alert"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300"
              >
                {logoutReason === 'idle'
                  ? 'You were signed out automatically due to inactivity. Please sign in again.'
                  : 'Your login session expired. Please sign in again to continue.'}
              </div>
            )}
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-username">Username</Label>
                <Input
                  id="login-username"
                  autoComplete="username"
                  placeholder="Enter your username"
                  {...form.register('username')}
                />
                {form.formState.errors.username && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.username.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="pr-10"
                    {...form.register('password')}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                {form.formState.errors.password && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full gap-2" disabled={loginMutation.isPending}>
                <LogIn className="h-4 w-4" />
                {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>

      <footer className="border-t bg-card/50 px-4 py-4 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-foreground">{shop.name}</span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              {shop.address}
            </span>
            <span className="flex items-center gap-1 font-mono">
              <Phone className="h-3.5 w-3.5 text-primary" />
              {shop.phone}
            </span>
            {shop.email && (
              <span className="flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-primary" />
                {shop.email}
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading sign-in...
        </div>
      }
    >
      <LoginFormContent />
    </React.Suspense>
  );
}
