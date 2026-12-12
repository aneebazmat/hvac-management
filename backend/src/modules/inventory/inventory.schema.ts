import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const ADJUSTMENT_DIRECTIONS = ['In', 'Out'] as const;

export const MOVEMENT_TYPES = [
  'PurchaseIn',
  'SaleOut',
  'TransferIn',
  'TransferOut',
  'AdjustmentIn',
  'AdjustmentOut',
  'ReturnIn',
] as const;

export const UNIT_STATUSES = [
  'InStock',
  'Sold',
  'Returned',
  'UnderRepair',
  'Retired',
] as const;

export type AdjustmentDirection = (typeof ADJUSTMENT_DIRECTIONS)[number];
export type MovementType = (typeof MOVEMENT_TYPES)[number];
export type UnitStatus = (typeof UNIT_STATUSES)[number];

const positiveIntId = z.coerce.number().int().positive();

const optionalBooleanFlag = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));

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

export const inventoryIdParamSchema = z.object({
  id: positiveIntId,
});

export const unitIdParamSchema = z.object({
  id: positiveIntId,
});

export const inventoryListQuerySchema = listQuerySchema.extend({
  warehouseId: positiveIntId.optional(),
  categoryId: positiveIntId.optional(),
  brandId: positiveIntId.optional(),
  lowStockOnly: optionalBooleanFlag,
});

export const updateMinStockSchema = z.object({
  minStockQuantity: z.coerce.number().int().min(0, 'Minimum stock cannot be negative'),
});

export const adjustStockSchema = z.object({
  warehouseId: positiveIntId,
  productId: positiveIntId,
  direction: z.enum(ADJUSTMENT_DIRECTIONS),
  quantity: z.coerce.number().int().positive('Quantity must be greater than zero'),
  employeeResponsibleId: positiveIntId.optional().nullable(),
  remarks: z.string().trim().max(300).optional().nullable(),
});

export const transferStockSchema = z
  .object({
    fromWarehouseId: positiveIntId,
    toWarehouseId: positiveIntId,
    productId: positiveIntId,
    quantity: z.coerce.number().int().positive('Quantity must be greater than zero'),
    employeeResponsibleId: positiveIntId.optional().nullable(),
    remarks: z.string().trim().max(300).optional().nullable(),
  })
  .refine((data) => data.fromWarehouseId !== data.toWarehouseId, {
    message: 'Source and destination warehouses must be different',
    path: ['toWarehouseId'],
  });

export const stockMovementListQuerySchema = listQuerySchema.extend({
  productId: positiveIntId.optional(),
  warehouseId: positiveIntId.optional(),
  movementType: z.enum(MOVEMENT_TYPES).optional(),
  causeType: z.string().trim().max(30).optional(),
  dateFrom: optionalIsoDate,
  dateTo: optionalIsoDate,
});

export const productUnitListQuerySchema = listQuerySchema.extend({
  productId: positiveIntId.optional(),
  unitStatus: z.enum(UNIT_STATUSES).optional(),
});

export const createProductUnitSchema = z
  .object({
    productId: positiveIntId,
    serialNumber: z.string().trim().min(1, 'Serial number is required').max(30),
    unitStatus: z.enum(UNIT_STATUSES).default('InStock'),
    warrantyStartDate: optionalIsoDate,
    warrantyEndDate: optionalIsoDate,
    isPurchasedUnit: z.boolean().default(false),
    isSoldUnit: z.boolean().default(false),
  })
  .refine(
    (data) => {
      if (data.warrantyStartDate && data.warrantyEndDate) {
        return new Date(data.warrantyEndDate) >= new Date(data.warrantyStartDate);
      }
      return true;
    },
    {
      message: 'Warranty end date must be on or after warranty start date',
      path: ['warrantyEndDate'],
    },
  );

export const updateProductUnitSchema = z
  .object({
    unitStatus: z.enum(UNIT_STATUSES).optional(),
    warrantyStartDate: optionalIsoDate,
    warrantyEndDate: optionalIsoDate,
  })
  .refine(
    (data) => {
      if (data.warrantyStartDate && data.warrantyEndDate) {
        return new Date(data.warrantyEndDate) >= new Date(data.warrantyStartDate);
      }
      return true;
    },
    {
      message: 'Warranty end date must be on or after warranty start date',
      path: ['warrantyEndDate'],
    },
  );

export type InventoryListQuery = z.infer<typeof inventoryListQuerySchema>;
export type UpdateMinStockInput = z.infer<typeof updateMinStockSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type TransferStockInput = z.infer<typeof transferStockSchema>;
export type StockMovementListQuery = z.infer<typeof stockMovementListQuerySchema>;
export type ProductUnitListQuery = z.infer<typeof productUnitListQuerySchema>;
export type CreateProductUnitInput = z.infer<typeof createProductUnitSchema>;
export type UpdateProductUnitInput = z.infer<typeof updateProductUnitSchema>;
