import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const SALE_STATUSES = ['Draft', 'Confirmed', 'Cancelled'] as const;
export const SALE_TYPES = ['Retail', 'Wholesale'] as const;
export const SALE_PAYMENT_METHODS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;

export type SaleStatus = (typeof SALE_STATUSES)[number];
export type SaleType = (typeof SALE_TYPES)[number];
export type SalePaymentMethod = (typeof SALE_PAYMENT_METHODS)[number];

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

export const saleIdParamSchema = z.object({
  id: positiveIntId,
});

export const saleListQuerySchema = listQuerySchema.extend({
  customerId: positiveIntId.optional(),
  warehouseId: positiveIntId.optional(),
  status: z.enum(SALE_STATUSES).optional(),
  saleType: z.enum(SALE_TYPES).optional(),
  dateFrom: optionalIsoDate,
  dateTo: optionalIsoDate,
});

export const saleLineInputSchema = z.object({
  productId: positiveIntId,
  quantity: z.coerce.number().int().positive('Quantity must be greater than zero'),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative').optional(),
});

export const createSaleSchema = z.object({
  customerId: positiveIntId,
  warehouseId: positiveIntId,
  employeeId: positiveIntId.optional().nullable(),
  saleDate: optionalIsoDate,
  saleType: z.enum(SALE_TYPES).default('Retail'),
  discountAmount: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
  taxAmount: z.coerce.number().min(0, 'Tax cannot be negative').optional(),
  remarks: z.string().trim().max(300).optional().nullable(),
  lines: z.array(saleLineInputSchema).min(1, 'At least one sale line is required'),
});

export const updateSaleSchema = createSaleSchema;

export const saleSerialSelectionLineSchema = z
  .object({
    saleDetailId: positiveIntId,
    productUnitIds: z.array(positiveIntId).default([]),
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

export const confirmSaleSchema = z
  .object({
    employeeResponsibleId: positiveIntId.optional().nullable(),
    serialSelections: z.array(saleSerialSelectionLineSchema).default([]),
  })
  .refine(
    (data) => {
      const seen = new Set<number>();
      for (const line of data.serialSelections) {
        for (const unitId of line.productUnitIds) {
          if (seen.has(unitId)) return false;
          seen.add(unitId);
        }
      }
      return true;
    },
    {
      message: 'Duplicate ProductUnitId selected across sale lines',
      path: ['serialSelections'],
    },
  );

export const cancelSaleSchema = z.object({
  employeeResponsibleId: positiveIntId.optional().nullable(),
  reason: z.string().trim().max(300).optional().nullable(),
});

export const recordSalePaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(SALE_PAYMENT_METHODS),
  paymentDate: optionalIsoDate,
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  employeeResponsibleId: positiveIntId.optional().nullable(),
});

export type SaleListQuery = z.infer<typeof saleListQuerySchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type UpdateSaleInput = z.infer<typeof updateSaleSchema>;
export type ConfirmSaleInput = z.infer<typeof confirmSaleSchema>;
export type CancelSaleInput = z.infer<typeof cancelSaleSchema>;
export type RecordSalePaymentInput = z.infer<typeof recordSalePaymentSchema>;
