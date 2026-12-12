import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const CUSTOMER_TYPES = ['Retail', 'Wholesale'] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const customerIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid customer ID'),
});

export const customerListQuerySchema = listQuerySchema.extend({
  type: z.enum(CUSTOMER_TYPES).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const optionalNullableString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : (v ?? null)));

const baseCustomerFields = {
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(150)
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : (v ?? null))),
  phone: optionalNullableString(25),
  address: optionalNullableString(300),
  type: z.enum(CUSTOMER_TYPES),
  isActive: z.boolean().optional().default(true),
  businessName: z.string().trim().max(255).optional().nullable(),
  taxOrRegistrationNumber: optionalNullableString(255),
};

export const createCustomerSchema = z.object(baseCustomerFields).superRefine((data, ctx) => {
  if (data.type === 'Wholesale' && (!data.businessName || data.businessName.trim().length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Business name is required for Wholesale customers',
      path: ['businessName'],
    });
  }
});

export const updateCustomerSchema = z
  .object({
    ...baseCustomerFields,
    confirmRemoveWholesaleDetails: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      data.type === 'Wholesale' &&
      (!data.businessName || data.businessName.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Business name is required for Wholesale customers',
        path: ['businessName'],
      });
    }
  });

export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
