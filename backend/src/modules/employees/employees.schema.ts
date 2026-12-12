import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';
import { isValidMediaUrl } from '../media/media.service';

const optionalImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((v) => (v === '' ? null : v))
  .refine((v) => v === undefined || v === null || isValidMediaUrl(v), {
    message: 'Profile image must be empty, /api/v1/media/assets/..., /images/..., or a valid http(s) URL',
  });

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const phoneItemSchema = z.string().trim().min(3, 'Phone number too short').max(25);
const addressItemSchema = z.string().trim().min(3, 'Address too short').max(300);

export const employeeIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid employee ID'),
});

export const employeeListQuerySchema = listQuerySchema.extend({
  roleId: z.coerce.number().int().positive().optional(),
  type: z.enum(['Login', 'NonLogin']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createEmployeeSchema = z
  .object({
    roleId: z.coerce.number().int().positive('Role is required'),
    firstName: z.string().trim().min(1, 'First name is required').max(60),
    lastName: z.string().trim().min(1, 'Last name is required').max(60),
    email: z
      .string()
      .trim()
      .email('Invalid email address')
      .max(150)
      .optional()
      .or(z.literal(''))
      .transform((v) => (v === '' ? null : (v ?? null))),
    hireDate: dateStringSchema,
    salary: z.coerce.number().min(0, 'Salary must be 0 or greater'),
    isActive: z.boolean().optional().default(true),
    type: z.enum(['Login', 'NonLogin']),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(255)
      .optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .optional(),
    addresses: z.array(addressItemSchema).max(10).optional().default([]),
    phones: z.array(phoneItemSchema).max(10).optional().default([]),
    imageUrl: optionalImageUrlSchema,
  })
  .superRefine((data, ctx) => {
    if (data.type === 'Login') {
      if (!data.username) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Username is required for Login employees',
          path: ['username'],
        });
      }
      if (!data.password) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Initial password is required for Login employees',
          path: ['password'],
        });
      }
    }
  });

export const updateEmployeeSchema = z.object({
  roleId: z.coerce.number().int().positive().optional(),
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(150)
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
  hireDate: dateStringSchema.optional(),
  salary: z.coerce.number().min(0).optional(),
  isActive: z.boolean().optional(),
  type: z.enum(['Login', 'NonLogin']).optional(),
  username: z.string().trim().min(3).max(255).optional(),
  password: z.string().min(8).max(128).optional(),
  addresses: z.array(addressItemSchema).max(10).optional(),
  phones: z.array(phoneItemSchema).max(10).optional(),
  imageUrl: optionalImageUrlSchema,
});

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
