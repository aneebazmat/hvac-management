import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const warehouseIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid warehouse ID'),
});

export const warehouseListQuerySchema = listQuerySchema.extend({
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createWarehouseSchema = z.object({
  warehouseName: z.string().trim().min(1, 'Warehouse name is required').max(100),
  warehouseLocation: z
    .string()
    .trim()
    .max(250)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : (v ?? null))),
  isActive: z.boolean().optional().default(true),
});

export const updateWarehouseSchema = z.object({
  warehouseName: z.string().trim().min(1, 'Warehouse name is required').max(100).optional(),
  warehouseLocation: z
    .string()
    .trim()
    .max(250)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : v)),
  isActive: z.boolean().optional(),
});

export type WarehouseListQuery = z.infer<typeof warehouseListQuerySchema>;
export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;
export type UpdateWarehouseInput = z.infer<typeof updateWarehouseSchema>;
