import { z } from 'zod';

export const SERVICE_ORDER_STATUS_OPTIONS = [
  'Pending',
  'Assigned',
  'InProgress',
  'Completed',
  'Cancelled',
] as const;

export const SERVICE_PAYMENT_METHOD_OPTIONS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;

export const serviceOrderFormSchema = z.object({
  customerId: z.coerce.number().int().positive('Select a customer'),
  serviceTypeId: z.coerce.number().int().positive('Select a service type'),
  productUnitId: z.coerce.number().int().optional(),
  scheduleDate: z.string().optional(),
  serviceAddress: z.string().trim().min(3, 'Service address is required').max(300),
  serviceCharges: z.coerce.number().min(0, 'Service charges cannot be negative'),
  problemDescription: z.string().trim().max(1000).optional(),
});

export const completeAssignmentFormSchema = z.object({
  completionNotes: z.string().trim().min(1, 'Completion notes are required').max(1000),
  finalServiceCharges: z.coerce.number().min(0, 'Service charges cannot be negative'),
  warrantyExpiryDate: z.string().optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const recordServicePaymentFormSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(SERVICE_PAYMENT_METHOD_OPTIONS),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().trim().max(100).optional(),
});

export const updateServiceTypeFormSchema = z.object({
  defaultCharges: z.coerce.number().min(0, 'Charges cannot be negative'),
  description: z.string().trim().max(250).optional(),
  isActive: z.boolean(),
});

export type ServiceOrderFormValues = z.infer<typeof serviceOrderFormSchema>;
export type CompleteAssignmentFormValues = z.infer<typeof completeAssignmentFormSchema>;
export type RecordServicePaymentFormValues = z.infer<typeof recordServicePaymentFormSchema>;
export type UpdateServiceTypeFormValues = z.infer<typeof updateServiceTypeFormSchema>;
