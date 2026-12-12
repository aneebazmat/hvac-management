import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';

export const supplierIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid supplier ID'),
});

export const supplierListQuerySchema = listQuerySchema.extend({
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

export const createSupplierSchema = z.object({
  supplierName: z.string().trim().min(1, 'Supplier name is required').max(100),
  contactPersonName: optionalNullableString(120),
  phone: z.string().trim().min(3, 'Phone number is required').max(25),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(120)
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : (v ?? null))),
  address: optionalNullableString(200),
  taxOrRegistrationNumber: optionalNullableString(60),
  isActive: z.boolean().optional().default(true),
});

const optionalUpdateNullableString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : v));

export const updateSupplierSchema = z.object({
  supplierName: z.string().trim().min(1, 'Supplier name is required').max(100).optional(),
  contactPersonName: optionalUpdateNullableString(120),
  phone: z.string().trim().min(3, 'Phone number is required').max(25).optional(),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(120)
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
  address: optionalUpdateNullableString(200),
  taxOrRegistrationNumber: optionalUpdateNullableString(60),
  isActive: z.boolean().optional(),
});

export type SupplierListQuery = z.infer<typeof supplierListQuerySchema>;
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
