import { z } from 'zod';

export const UNIT_STATUS_OPTIONS = [
  'InStock',
  'Sold',
  'Returned',
  'UnderRepair',
  'Retired',
] as const;

export const MOVEMENT_TYPE_OPTIONS = [
  'PurchaseIn',
  'SaleOut',
  'TransferIn',
  'TransferOut',
  'AdjustmentIn',
  'AdjustmentOut',
  'ReturnIn',
] as const;

export const minStockFormSchema = z.object({
  minStockQuantity: z.coerce
    .number({ message: 'Enter a valid number' })
    .int('Must be a whole number')
    .min(0, 'Minimum stock cannot be negative'),
});

export const adjustStockFormSchema = z.object({
  warehouseId: z.coerce.number().int().positive('Select a warehouse'),
  productId: z.coerce.number().int().positive('Select a product'),
  direction: z.enum(['In', 'Out']),
  quantity: z.coerce
    .number({ message: 'Enter a quantity' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than zero'),
  employeeResponsibleId: z.coerce.number().int().optional(),
  remarks: z.string().trim().max(300, 'Max 300 characters').optional(),
});

export const transferStockFormSchema = z
  .object({
    fromWarehouseId: z.coerce.number().int().positive('Select source warehouse'),
    toWarehouseId: z.coerce.number().int().positive('Select destination warehouse'),
    productId: z.coerce.number().int().positive('Select a product'),
    quantity: z.coerce
      .number({ message: 'Enter a quantity' })
      .int('Quantity must be a whole number')
      .positive('Quantity must be greater than zero'),
    employeeResponsibleId: z.coerce.number().int().optional(),
    remarks: z.string().trim().max(300, 'Max 300 characters').optional(),
  })
  .refine((data) => data.fromWarehouseId !== data.toWarehouseId, {
    message: 'Source and destination warehouses must be different',
    path: ['toWarehouseId'],
  });

export const createProductUnitFormSchema = z
  .object({
    productId: z.coerce.number().int().positive('Select a serial-tracked product'),
    serialNumber: z.string().trim().min(1, 'Serial number is required').max(30),
    unitStatus: z.enum(UNIT_STATUS_OPTIONS),
    warrantyStartDate: z.string().optional(),
    warrantyEndDate: z.string().optional(),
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

export const updateProductUnitFormSchema = z
  .object({
    unitStatus: z.enum(UNIT_STATUS_OPTIONS),
    warrantyStartDate: z.string().optional(),
    warrantyEndDate: z.string().optional(),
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

export type MinStockFormValues = z.infer<typeof minStockFormSchema>;
export type AdjustStockFormValues = z.infer<typeof adjustStockFormSchema>;
export type TransferStockFormValues = z.infer<typeof transferStockFormSchema>;
export type CreateProductUnitFormValues = z.infer<typeof createProductUnitFormSchema>;
export type UpdateProductUnitFormValues = z.infer<typeof updateProductUnitFormSchema>;
