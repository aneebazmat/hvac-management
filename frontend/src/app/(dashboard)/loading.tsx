import { Snowflake } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardRouteLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
          <Snowflake className="h-3.5 w-3.5 animate-spin text-primary [animation-duration:1.6s] motion-reduce:animate-none" />
          <span>Loading workspace...</span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>

      <Skeleton className="h-[340px] w-full rounded-xl" />
    </div>
  );
}
