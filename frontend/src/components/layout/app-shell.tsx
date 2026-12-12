'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ShieldAlert, Snowflake } from 'lucide-react';
import { toast } from 'sonner';
import { AUTH_EXPIRED_EVENT, apiClient } from '@/lib/api-client';
import { AUTH_QUERY_KEY, useAuth } from '@/hooks/use-auth';
import { canAccessRoute } from '@/lib/rbac';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { SidebarContent } from './sidebar';
import { Topbar } from './topbar';
import { NavigationLoader } from './navigation-loader';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const expiringRef = React.useRef(false);

  const expireSession = React.useCallback(
    (reason: 'expired' | 'idle') => {
      if (expiringRef.current) return;
      expiringRef.current = true;
      void apiClient.post('/auth/logout').catch(() => undefined);
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY });
      toast.warning(
        reason === 'idle'
          ? 'Signed out automatically after inactivity.'
          : 'Your login session has expired. Please sign in again.',
      );
      const next =
        pathname && pathname.startsWith('/') ? `&next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login?reason=${reason}${next}`);
    },
    [pathname, queryClient, router],
  );

  React.useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const next = pathname && pathname.startsWith('/') ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  React.useEffect(() => {
    if (!isAuthenticated || !user) {
      expiringRef.current = false;
      return;
    }

    const idleLimitMs = Math.max(1, user.idleTimeoutMinutes ?? 15) * 60 * 1000;
    let lastActivityAt = Date.now();

    const bumpActivity = () => {
      const now = Date.now();
      if (now - lastActivityAt > 1000) {
        lastActivityAt = now;
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'mousedown',
      'touchstart',
      'scroll',
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, bumpActivity, { passive: true });
    }

    const handleAuthExpired = () => expireSession('expired');
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);

    const parsedExpMs = user.sessionExpiresAt ? Date.parse(user.sessionExpiresAt) : NaN;
    let exactExpiryTimer: number | undefined;
    if (Number.isFinite(parsedExpMs)) {
      const remainingMs = parsedExpMs - Date.now();
      if (remainingMs <= 0) {
        expireSession('expired');
      } else {
        exactExpiryTimer = window.setTimeout(() => expireSession('expired'), remainingMs);
      }
    }

    const checkInterval = window.setInterval(() => {
      const now = Date.now();
      if (Number.isFinite(parsedExpMs) && now >= parsedExpMs) {
        expireSession('expired');
        return;
      }
      if (now - lastActivityAt >= idleLimitMs) {
        expireSession('idle');
      }
    }, 15_000);

    return () => {
      for (const evt of activityEvents) {
        window.removeEventListener(evt, bumpActivity);
      }
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      if (exactExpiryTimer !== undefined) window.clearTimeout(exactExpiryTimer);
      window.clearInterval(checkInterval);
    };
  }, [expireSession, isAuthenticated, user]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-foreground">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Snowflake className="h-5 w-5 animate-pulse" />
        </div>
        <p className="text-sm text-muted-foreground">
          {isLoading ? 'Verifying session...' : 'Redirecting to sign in...'}
        </p>
      </div>
    );
  }

  const routeAllowed = canAccessRoute(user.roleName, pathname);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <NavigationLoader />
      <aside
        className={`hidden shrink-0 border-r bg-card transition-[width] duration-200 md:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
          />
        </div>
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
          <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1">
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6"
          >
            {routeAllowed ? (
              children
            ) : (
              <div className="mx-auto max-w-lg py-12">
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2 text-destructive">
                      <ShieldAlert className="h-5 w-5" />
                      <CardTitle>Access Restricted</CardTitle>
                    </div>
                    <CardDescription>
                      Your role (<span className="font-medium text-foreground">{user.roleName}</span>) does
                      not have permission to view this section.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button asChild size="sm">
                      <Link href="/dashboard">Back to Dashboard</Link>
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
