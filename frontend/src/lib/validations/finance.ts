import { z } from 'zod';

export const PAYMENT_TYPE_OPTIONS = [
  'SalePayment',
  'PurchasePayment',
  'ServiceOrderPayment',
  'Other',
] as const;

export const PAYMENT_DIRECTION_OPTIONS = ['Incoming', 'Outgoing'] as const;
export const PAYMENT_METHOD_OPTIONS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;
export const EXPENSE_CATEGORY_OPTIONS = [
  'Rent',
  'Utilities',
  'Transport',
  'Salaries',
  'Maintenance',
  'Other',
] as const;

export const otherPaymentFormSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentDirection: z.enum(PAYMENT_DIRECTION_OPTIONS),
  paymentMethod: z.enum(PAYMENT_METHOD_OPTIONS),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().trim().max(100).optional(),
});

export const editPaymentFormSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentDirection: z.enum(PAYMENT_DIRECTION_OPTIONS),
  paymentMethod: z.enum(PAYMENT_METHOD_OPTIONS),
  paymentDate: z.string().min(1, 'Payment date is required'),
  referenceNumber: z.string().trim().max(100).optional(),
});

export const expenseFormSchema = z.object({
  expenseCategory: z.enum(EXPENSE_CATEGORY_OPTIONS),
  amount: z.coerce.number().min(0, 'Amount cannot be negative'),
  expenseDate: z.string().optional(),
  paymentMethod: z.enum(PAYMENT_METHOD_OPTIONS),
  referenceNumber: z.string().trim().max(100).optional(),
  description: z.string().trim().max(300).optional(),
});

export type OtherPaymentFormValues = z.infer<typeof otherPaymentFormSchema>;
export type EditPaymentFormValues = z.infer<typeof editPaymentFormSchema>;
export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;
