import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const PURCHASE_STATUSES = ['Unpaid', 'Partially Paid', 'Paid', 'Cancelled'] as const;
export const PAYMENT_METHODS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;

export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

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

export const purchaseIdParamSchema = z.object({
  id: positiveIntId,
});

export const purchaseListQuerySchema = listQuerySchema.extend({
  supplierId: positiveIntId.optional(),
  warehouseId: positiveIntId.optional(),
  status: z.enum(PURCHASE_STATUSES).optional(),
  dateFrom: optionalIsoDate,
  dateTo: optionalIsoDate,
});

export const purchaseLineInputSchema = z.object({
  productId: positiveIntId,
  quantity: z.coerce.number().int().positive('Quantity must be greater than zero'),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative'),
  serialNumbers: z
    .array(z.string().trim().min(1).max(30))
    .optional()
    .default([]),
});

export const createPurchaseSchema = z
  .object({
    supplierId: positiveIntId,
    warehouseId: positiveIntId,
    employeeId: positiveIntId.optional().nullable(),
    purchaseDate: optionalIsoDate,
    supplierInvoiceNumber: z.string().trim().max(80).optional().nullable(),
    remarks: z.string().trim().max(300).optional().nullable(),
    lines: z.array(purchaseLineInputSchema).min(1, 'At least one purchase line is required'),
  })
  .refine(
    (data) => {
      const seen = new Set<string>();
      for (const line of data.lines) {
        for (const sn of line.serialNumbers ?? []) {
          const normalized = sn.trim().toLowerCase();
          if (seen.has(normalized)) return false;
          seen.add(normalized);
        }
      }
      return true;
    },
    {
      message: 'Duplicate serial numbers are not allowed across purchase lines',
      path: ['lines'],
    },
  );

export const recordPurchasePaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentDate: optionalIsoDate,
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  employeeResponsibleId: positiveIntId.optional().nullable(),
});

export const cancelPurchaseSchema = z.object({
  employeeResponsibleId: positiveIntId.optional().nullable(),
  reason: z.string().trim().max(300).optional().nullable(),
});

export const updatePurchaseSchema = z
  .object({
    purchaseDate: optionalIsoDate,
    supplierInvoiceNumber: z.string().trim().max(80).optional().nullable(),
    remarks: z.string().trim().max(300).optional().nullable(),
  })
  .refine(
    (d) =>
      d.purchaseDate !== undefined ||
      d.supplierInvoiceNumber !== undefined ||
      d.remarks !== undefined,
    { message: 'Provide at least one field to update' },
  );

export type PurchaseListQuery = z.infer<typeof purchaseListQuerySchema>;
export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;
export type UpdatePurchaseInput = z.infer<typeof updatePurchaseSchema>;
export type RecordPurchasePaymentInput = z.infer<typeof recordPurchasePaymentSchema>;
export type CancelPurchaseInput = z.infer<typeof cancelPurchaseSchema>;
