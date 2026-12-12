import { z } from 'zod';

export const SALE_STATUS_OPTIONS = ['Draft', 'Confirmed', 'Cancelled'] as const;
export const SALE_TYPE_OPTIONS = ['Retail', 'Wholesale'] as const;
export const SALE_PAYMENT_METHOD_OPTIONS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;

export const saleLineFormSchema = z.object({
  productId: z.coerce.number().int().positive('Select a product'),
  quantity: z.coerce.number().int().positive('Qty must be >= 1'),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative'),
});

export const saleFormSchema = z.object({
  customerId: z.coerce.number().int().positive('Select a customer'),
  warehouseId: z.coerce.number().int().positive('Select a warehouse'),
  saleDate: z.string().optional(),
  saleType: z.enum(SALE_TYPE_OPTIONS),
  discountAmount: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
  taxAmount: z.coerce.number().min(0, 'Tax cannot be negative').default(0),
  remarks: z.string().trim().max(300).optional(),
  lines: z.array(saleLineFormSchema).min(1, 'Add at least one line item'),
});

export const recordSalePaymentFormSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(SALE_PAYMENT_METHOD_OPTIONS),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().trim().max(100).optional(),
});

export const cancelSaleFormSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export type SaleFormValues = z.infer<typeof saleFormSchema>;
export type RecordSalePaymentFormValues = z.infer<typeof recordSalePaymentFormSchema>;
export type CancelSaleFormValues = z.infer<typeof cancelSaleFormSchema>;
