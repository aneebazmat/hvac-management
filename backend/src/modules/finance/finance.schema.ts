import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const PAYMENT_TYPES = [
  'SalePayment',
  'PurchasePayment',
  'ServiceOrderPayment',
  'Other',
] as const;
export const PAYMENT_DIRECTIONS = ['Incoming', 'Outgoing'] as const;
export const PAYMENT_METHODS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;
export const EXPENSE_CATEGORIES = [
  'Rent',
  'Utilities',
  'Transport',
  'Salaries',
  'Maintenance',
  'Other',
] as const;

export type PaymentType = (typeof PAYMENT_TYPES)[number];
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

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

export const idParamSchema = z.object({
  id: positiveIntId,
});

export const paymentListQuerySchema = listQuerySchema.extend({
  type: z.enum(PAYMENT_TYPES).optional(),
  direction: z.enum(PAYMENT_DIRECTIONS).optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  employeeId: positiveIntId.optional(),
  dateFrom: optionalIsoDate,
  dateTo: optionalIsoDate,
});

export const createOtherPaymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentDirection: z.enum(PAYMENT_DIRECTIONS),
  paymentDate: optionalIsoDate,
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  employeeResponsibleId: positiveIntId.optional().nullable(),
});

export const updatePaymentSchema = z
  .object({
    amount: z.coerce.number().positive('Amount must be greater than zero').optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    paymentDirection: z.enum(PAYMENT_DIRECTIONS).optional(),
    paymentDate: optionalIsoDate,
    referenceNumber: z.string().trim().max(100).optional().nullable(),
  })
  .refine(
    (d) =>
      d.amount !== undefined ||
      d.paymentMethod !== undefined ||
      d.paymentDirection !== undefined ||
      d.paymentDate !== undefined ||
      d.referenceNumber !== undefined,
    { message: 'Provide at least one field to update' },
  );

export const expenseListQuerySchema = listQuerySchema.extend({
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  employeeId: positiveIntId.optional(),
  dateFrom: optionalIsoDate,
  dateTo: optionalIsoDate,
});

export const createExpenseSchema = z.object({
  expenseCategory: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().min(0, 'Amount cannot be negative'),
  expenseDate: optionalIsoDate,
  description: z.string().trim().max(300).optional().nullable(),
  paymentMethod: z.enum(PAYMENT_METHODS).default('Cash'),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  employeeId: positiveIntId.optional().nullable(),
});

export const updateExpenseSchema = z
  .object({
    expenseCategory: z.enum(EXPENSE_CATEGORIES).optional(),
    amount: z.coerce.number().min(0, 'Amount cannot be negative').optional(),
    expenseDate: optionalIsoDate,
    description: z.string().trim().max(300).optional().nullable(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional().nullable(),
    referenceNumber: z.string().trim().max(100).optional().nullable(),
  })
  .refine(
    (d) =>
      d.expenseCategory !== undefined ||
      d.amount !== undefined ||
      d.expenseDate !== undefined ||
      d.description !== undefined ||
      d.paymentMethod !== undefined ||
      d.referenceNumber !== undefined,
    { message: 'Provide at least one field to update' },
  );

export const cashFlowQuerySchema = z.object({
  from: optionalIsoDate,
  to: optionalIsoDate,
  groupBy: z.enum(['day', 'month']).default('month'),
});

export const profitSummaryQuerySchema = z.object({
  from: optionalIsoDate,
  to: optionalIsoDate,
});

export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;
export type CreateOtherPaymentInput = z.infer<typeof createOtherPaymentSchema>;
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type CashFlowQuery = z.infer<typeof cashFlowQuerySchema>;
export type ProfitSummaryQuery = z.infer<typeof profitSummaryQuerySchema>;
