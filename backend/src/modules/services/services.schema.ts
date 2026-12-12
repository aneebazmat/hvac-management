import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const SERVICE_ORDER_STATUSES = [
  'Pending',
  'Assigned',
  'InProgress',
  'Completed',
  'Cancelled',
] as const;

export const ASSIGNMENT_STATUSES = ['Assigned', 'InProgress', 'Completed', 'Reassigned'] as const;
export const ASSIGNMENT_TARGET_STATUSES = ['InProgress', 'Completed'] as const;
export const SERVICE_PAYMENT_METHODS = ['Cash', 'BankTransfer', 'Card', 'Other'] as const;

export type ServiceOrderStatus = (typeof SERVICE_ORDER_STATUSES)[number];
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export type ServicePaymentMethod = (typeof SERVICE_PAYMENT_METHODS)[number];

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

const optionalBooleanFlag = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));

export const idParamSchema = z.object({
  id: positiveIntId,
});

export const serviceTypeListQuerySchema = z.object({
  isActive: optionalBooleanFlag,
  search: z.string().trim().max(80).optional().default(''),
});

export const updateServiceTypeSchema = z
  .object({
    description: z.string().trim().max(250).optional().nullable(),
    defaultCharges: z.coerce.number().min(0, 'Default charges cannot be negative').optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.description !== undefined || d.defaultCharges !== undefined || d.isActive !== undefined,
    { message: 'Provide at least one field to update' },
  );

export const serviceOrderListQuerySchema = listQuerySchema.extend({
  status: z.enum(SERVICE_ORDER_STATUSES).optional(),
  serviceTypeId: positiveIntId.optional(),
  customerId: positiveIntId.optional(),
  technicianId: positiveIntId.optional(),
  dateFrom: optionalIsoDate,
  dateTo: optionalIsoDate,
});

export const createServiceOrderSchema = z.object({
  customerId: positiveIntId,
  serviceTypeId: positiveIntId,
  productUnitId: positiveIntId.optional().nullable(),
  createdByEmployeeId: positiveIntId.optional().nullable(),
  scheduleDate: optionalIsoDate,
  serviceAddress: z.string().trim().min(3, 'Service address is required').max(300),
  serviceCharges: z.coerce.number().min(0, 'Service charges cannot be negative').optional(),
  problemDescription: z.string().trim().max(1000).optional().nullable(),
});

export const updateServiceOrderSchema = z.object({
  serviceTypeId: positiveIntId,
  productUnitId: positiveIntId.optional().nullable(),
  scheduleDate: optionalIsoDate,
  serviceAddress: z.string().trim().min(3, 'Service address is required').max(300),
  serviceCharges: z.coerce.number().min(0, 'Service charges cannot be negative'),
  problemDescription: z.string().trim().max(1000).optional().nullable(),
});

export const assignTechniciansSchema = z.object({
  technicianIds: z.array(positiveIntId).min(1, 'Select at least one technician'),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const reassignAssignmentSchema = z.object({
  newTechnicianId: positiveIntId,
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const updateAssignmentStatusSchema = z.object({
  status: z.enum(ASSIGNMENT_TARGET_STATUSES),
  completionNotes: z.string().trim().max(1000).optional().nullable(),
  finalServiceCharges: z.coerce
    .number()
    .min(0, 'Final service charges cannot be negative')
    .optional(),
  warrantyExpiryDate: optionalIsoDate,
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const cancelServiceOrderSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

export const recordServicePaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(SERVICE_PAYMENT_METHODS),
  paymentDate: optionalIsoDate,
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  employeeResponsibleId: positiveIntId.optional().nullable(),
});

export type ServiceTypeListQuery = z.infer<typeof serviceTypeListQuerySchema>;
export type UpdateServiceTypeInput = z.infer<typeof updateServiceTypeSchema>;
export type ServiceOrderListQuery = z.infer<typeof serviceOrderListQuerySchema>;
export type CreateServiceOrderInput = z.infer<typeof createServiceOrderSchema>;
export type UpdateServiceOrderInput = z.infer<typeof updateServiceOrderSchema>;
export type AssignTechniciansInput = z.infer<typeof assignTechniciansSchema>;
export type ReassignAssignmentInput = z.infer<typeof reassignAssignmentSchema>;
export type UpdateAssignmentStatusInput = z.infer<typeof updateAssignmentStatusSchema>;
export type CancelServiceOrderInput = z.infer<typeof cancelServiceOrderSchema>;
export type RecordServicePaymentInput = z.infer<typeof recordServicePaymentSchema>;
