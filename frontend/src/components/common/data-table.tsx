'use client';

import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';
import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  sort?: string;
  onSortChange?: (sort: string) => void;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  rowActions?: (row: T) => React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  sort,
  onSortChange,
  page = 1,
  pageSize = 20,
  total = data.length,
  onPageChange,
  rowActions,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: DataTableProps<T>) {
  const [localSearch, setLocalSearch] = React.useState(search ?? '');

  React.useEffect(() => {
    setLocalSearch(search ?? '');
  }, [search]);

  React.useEffect(() => {
    if (!onSearchChange) return;
    const handle = setTimeout(() => {
      if (localSearch !== (search ?? '')) {
        onSearchChange(localSearch);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [localSearch, search, onSearchChange]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const toggleSort = (field: string) => {
    if (!onSortChange) return;
    const [currentField, currentDir] = (sort ?? '').split(':');
    if (currentField !== field) {
      onSortChange(`${field}:asc`);
    } else if (currentDir === 'asc') {
      onSortChange(`${field}:desc`);
    } else {
      onSortChange('');
    }
  };

  const renderSortIcon = (field: string) => {
    const [currentField, currentDir] = (sort ?? '').split(':');
    if (currentField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/60" />;
    }
    return currentDir === 'desc' ? (
      <ArrowDown className="h-3.5 w-3.5 text-primary" />
    ) : (
      <ArrowUp className="h-3.5 w-3.5 text-primary" />
    );
  };

  return (
    <div className="space-y-3">
      {(onSearchChange || filters) && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {onSearchChange && (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="pl-8"
              />
            </div>
          )}
          {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : (
        <div className="rounded-lg border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {columns.map((col) => (
                  <TableHead key={col.key} className={col.className}>
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 rounded font-medium hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {col.header}
                        {renderSortIcon(col.key)}
                      </button>
                    ) : (
                      col.header
                    )}
                  </TableHead>
                ))}
                {rowActions && <TableHead className="w-[80px] text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={`skeleton-${idx}`}>
                    {columns.map((col) => (
                      <TableCell key={col.key}>
                        <Skeleton className="h-4 w-full max-w-[160px]" />
                      </TableCell>
                    ))}
                    {rowActions && (
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-7 w-14" />
                      </TableCell>
                    )}
                  </TableRow>
                ))
              ) : data.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={columns.length + (rowActions ? 1 : 0)}
                    className="p-4"
                  >
                    <EmptyState
                      title={emptyTitle}
                      description={emptyDescription}
                      action={emptyAction}
                      className="border-0 bg-transparent py-8"
                    />
                  </TableCell>
                </TableRow>
              ) : (
                data.map((row) => (
                  <TableRow key={rowKey(row)}>
                    {columns.map((col) => (
                      <TableCell key={col.key} className={cn(col.className)}>
                        {col.render(row)}
                      </TableCell>
                    ))}
                    {rowActions && (
                      <TableCell className="text-right">{rowActions(row)}</TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {onPageChange && total > 0 && (
            <div className="flex flex-col items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row">
              <p className="tabular-nums">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange(page - 1)}
                  disabled={page <= 1 || loading}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <span className="px-2 tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange(page + 1)}
                  disabled={page >= totalPages || loading}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
