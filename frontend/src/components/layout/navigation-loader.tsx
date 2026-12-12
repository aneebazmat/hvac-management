'use client';

import * as React from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Snowflake } from 'lucide-react';

function NavigationRouteWatcher({ onRouteDone }: { onRouteDone: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? '';

  React.useEffect(() => {
    onRouteDone();
  }, [pathname, searchKey, onRouteDone]);

  return null;
}

export function NavigationLoader() {
  const [navigating, setNavigating] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  const hideTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = React.useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishNavigation = React.useCallback(() => {
    clearTimers();
    setNavigating((prev) => {
      if (!prev) return false;
      setProgress(100);
      hideTimerRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
      return false;
    });
  }, [clearTimers]);

  const startNavigation = React.useCallback(() => {
    clearTimers();
    setVisible(true);
    setNavigating(true);
    setProgress((curr) => (curr > 18 && curr < 90 ? curr : 22));

    safetyTimerRef.current = setTimeout(() => {
      finishNavigation();
    }, 10000);
  }, [clearTimers, finishNavigation]);

  // Smooth incremental progress wave while navigation completes
  React.useEffect(() => {
    if (!navigating) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev;
        const step = prev < 50 ? 12 : prev < 75 ? 6 : 2;
        return Math.min(90, prev + step);
      });
    }, 160);
    return () => clearInterval(interval);
  }, [navigating]);

  // Capture internal Next.js <Link> clicks before route commits
  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      let destUrl: URL;
      try {
        destUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (destUrl.origin !== window.location.origin) return;
      if (
        destUrl.pathname === window.location.pathname &&
        destUrl.search === window.location.search
      ) {
        return;
      }

      startNavigation();
    };

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      clearTimers();
    };
  }, [startNavigation, clearTimers]);

  return (
    <>
      <React.Suspense fallback={null}>
        <NavigationRouteWatcher onRouteDone={finishNavigation} />
      </React.Suspense>

      {visible && (
        <div
          aria-live="polite"
          aria-label="Navigating to page"
          className="pointer-events-none fixed inset-x-0 top-0 z-50"
        >
          {/* Glowing HVAC Cyan top progress bar */}
          <div className="h-[3px] w-full overflow-hidden bg-primary/15">
            <div
              className="h-full bg-gradient-to-r from-primary via-cyan-400 to-primary shadow-[0_0_12px_hsl(var(--primary)/0.75)] transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none"
              style={{ width: `${progress}%`, opacity: progress === 100 ? 0.85 : 1 }}
            />
          </div>

          {/* Floating frosted HVAC rotating Snowflake indicator */}
          {navigating && (
            <div className="mt-3 flex justify-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/90 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md">
                <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/25 motion-reduce:animate-none" />
                  <Snowflake className="relative h-3.5 w-3.5 animate-spin [animation-duration:1.6s] motion-reduce:animate-none" />
                </span>
                <span>Loading view...</span>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
