'use client';

import * as React from 'react';
import { Snowflake } from 'lucide-react';
import { resolveMediaUrl } from '@/lib/media';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  logoUrl?: string | null;
  alt: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, { box: string; icon: string }> = {
  sm: { box: 'h-10 w-10 rounded-lg', icon: 'h-4 w-4' },
  md: { box: 'h-12 w-12 rounded-xl', icon: 'h-5 w-5' },
  lg: { box: 'h-14 w-14 rounded-xl', icon: 'h-6 w-6' },
  xl: { box: 'h-16 w-16 rounded-2xl', icon: 'h-7 w-7' },
  '2xl': { box: 'h-20 w-20 rounded-2xl', icon: 'h-8 w-8' },
};

/**
 * Renders the DB-configured shop logo in a clean crisp frame with
 * automatic fallback to the default HVAC emblem if no logo URL is configured.
 */
export function BrandLogo({ logoUrl, alt, size = 'md', className }: BrandLogoProps) {
  const [failed, setFailed] = React.useState(false);
  const resolved = resolveMediaUrl(logoUrl);

  React.useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const dims = SIZE_CLASSES[size];

  if (!resolved || failed) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center bg-primary text-primary-foreground shadow-sm',
          dims.box,
          className,
        )}
      >
        <Snowflake className={dims.icon} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-white shadow-sm',
        dims.box,
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolved}
        alt={alt}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain scale-[1.08]"
      />
    </div>
  );
}
