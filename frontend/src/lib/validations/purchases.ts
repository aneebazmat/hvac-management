import { z } from 'zod';

export const PURCHASE_STATUS_OPTIONS = ['Unpaid', 'Partially Paid', 'Paid', 'Cancelled'] as const;
export const PAYMENT_METHOD_OPTIONS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;

export function parseSerialText(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export const purchaseLineFormSchema = z.object({
  productId: z.coerce.number().int().positive('Select a product'),
  quantity: z.coerce.number().int().positive('Qty must be >= 1'),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative'),
  serialsText: z.string().optional().default(''),
});

export const createPurchaseFormSchema = z.object({
  supplierId: z.coerce.number().int().positive('Select a supplier'),
  warehouseId: z.coerce.number().int().positive('Select a warehouse'),
  purchaseDate: z.string().optional(),
  supplierInvoiceNumber: z.string().trim().max(80).optional(),
  remarks: z.string().trim().max(300).optional(),
  lines: z.array(purchaseLineFormSchema).min(1, 'Add at least one line item'),
});

export const recordPurchasePaymentFormSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(PAYMENT_METHOD_OPTIONS),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().trim().max(100).optional(),
});

export const cancelPurchaseFormSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const updatePurchaseFormSchema = z.object({
  purchaseDate: z.string().min(1, 'Purchase date is required'),
  supplierInvoiceNumber: z.string().trim().max(80).optional(),
  remarks: z.string().trim().max(300).optional(),
});

export type CreatePurchaseFormValues = z.infer<typeof createPurchaseFormSchema>;
export type UpdatePurchaseFormValues = z.infer<typeof updatePurchaseFormSchema>;
export type RecordPurchasePaymentFormValues = z.infer<typeof recordPurchasePaymentFormSchema>;
export type CancelPurchaseFormValues = z.infer<typeof cancelPurchaseFormSchema>;
