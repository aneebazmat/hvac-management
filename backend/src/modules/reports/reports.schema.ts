import { z } from 'zod';

export const ROLE_VIEW_OPTIONS = [
  'All',
  'Administrator',
  'Manager',
  'Sales Staff',
  'InventoryStaff',
  'Technician',
] as const;

export const REPORT_KEYS = [
  'sales-by-period',
  'sales-by-product',
  'customer-receivables',
  'stock-valuation',
  'low-stock',
  'supplier-payables',
  'technician-performance',
  'profit-summary',
  'slow-moving-stock',
] as const;

export type RoleView = (typeof ROLE_VIEW_OPTIONS)[number];
export type ReportKey = (typeof REPORT_KEYS)[number];

const positiveIntId = z.coerce.number().int().positive();

const optionalIsoDate = z.preprocess(
  (v) => (v === '' || v === undefined ? undefined : v),
  z
    .string()
    .nullable()
    .refine((v) => v === null || !Number.isNaN(Date.parse(v)), {
      message: 'Must be a valid ISO date',
    })
    .optional(),
);

export const dashboardQuerySchema = z.object({
  roleView: z.enum(ROLE_VIEW_OPTIONS).optional(),
  technicianId: positiveIntId.optional(),
});

export const reportKeyParamSchema = z.object({
  key: z.enum(REPORT_KEYS),
});

export const reportFilterQuerySchema = z.object({
  from: optionalIsoDate,
  to: optionalIsoDate,
  warehouseId: positiveIntId.optional(),
  topN: z.coerce.number().int().min(1).max(100).default(10),
  slowMovingDays: z.coerce.number().int().min(1).max(365).default(60),
  format: z.enum(['json', 'csv']).default('json'),
});

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
export type ReportFilterQuery = z.infer<typeof reportFilterQuerySchema>;
