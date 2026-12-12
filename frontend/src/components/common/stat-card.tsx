'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  helper?: string;
  icon?: React.ComponentType<{ className?: string }>;
  href?: string;
  loading?: boolean;
  index?: number;
  className?: string;
}

export function StatCard({
  title,
  value,
  helper,
  icon: Icon,
  href,
  loading = false,
  index = 0,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
          <Skeleton className="mt-3 h-8 w-32" />
          <Skeleton className="mt-2 h-3.5 w-20" />
        </CardContent>
      </Card>
    );
  }

  const cardBody = (
    <Card
      className={cn(
        'transition-all hover:shadow-md',
        href && 'group cursor-pointer hover:border-primary/40',
        className,
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <div className="flex items-center gap-1.5">
            {href && (
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:text-primary group-hover:opacity-100" />
            )}
            {Icon && (
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-foreground">
                <Icon className="h-4 w-4 text-primary" />
              </div>
            )}
          </div>
        </div>
        <p className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
          {value}
        </p>
        {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}
      </CardContent>
    </Card>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
    >
      {href ? (
        <Link href={href} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {cardBody}
        </Link>
      ) : (
        cardBody
      )}
    </motion.div>
  );
}
