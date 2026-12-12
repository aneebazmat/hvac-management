import { z } from 'zod';

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional().default(''),
  sort: z.string().trim().max(60).optional().default(''),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function buildPaginationMeta(page: number, pageSize: number, total: number): PaginationMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/**
 * Safely resolves an ORDER BY clause against an explicit column whitelist.
 */
export function resolveOrderBy(
  sortParam: string | undefined,
  allowedColumns: Record<string, string>,
  defaultOrderBy: string,
): string {
  if (!sortParam) return defaultOrderBy;
  const [rawField, rawDir] = sortParam.split(':');
  if (!rawField) return defaultOrderBy;
  const mappedColumn = allowedColumns[rawField];
  if (!mappedColumn) return defaultOrderBy;
  const direction = rawDir?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return `${mappedColumn} ${direction}`;
}
