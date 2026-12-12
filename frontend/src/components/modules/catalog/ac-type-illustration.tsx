'use client';

import * as React from 'react';
import Image from 'next/image';
import { Snowflake } from 'lucide-react';
import { getACTypeImagePath, type ACType } from '@/lib/constants/ac-types';
import { cn } from '@/lib/utils';

interface ACTypeIllustrationProps {
  acType: ACType;
  width?: number;
  height?: number;
  className?: string;
}

export function ACTypeIllustration({
  acType,
  width = 64,
  height = 48,
  className,
}: ACTypeIllustrationProps) {
  const [hasError, setHasError] = React.useState(false);

  React.useEffect(() => {
    setHasError(false);
  }, [acType]);

  if (hasError) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-md border bg-muted/50 text-primary',
          className,
        )}
        style={{ width, height }}
        title={acType}
      >
        <Snowflake className="h-5 w-5" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40 p-1',
        className,
      )}
      style={{ width, height }}
    >
      <Image
        src={getACTypeImagePath(acType)}
        alt={`${acType} air conditioner illustration`}
        width={width - 8}
        height={height - 8}
        loading="lazy"
        onError={() => setHasError(true)}
        className="h-full w-full object-contain dark:invert"
      />
    </div>
  );
}
