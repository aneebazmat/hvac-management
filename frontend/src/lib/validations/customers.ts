import { z } from 'zod';

export const CUSTOMER_TYPES = ['Retail', 'Wholesale'] as const;

export const PAKISTANI_PHONE_REGEX = /^(?:\+92|0)?3\d{2}-?\d{7}$|^(?:\+92|0)?\d{2,3}-?\d{6,8}$/;

export function isStandardPakistaniPhone(phone: string): boolean {
  const cleaned = phone.trim().replace(/\s+/g, '');
  if (!cleaned) return true;
  return PAKISTANI_PHONE_REGEX.test(cleaned);
}

export const customerFormSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(60),
    lastName: z.string().trim().min(1, 'Last name is required').max(60),
    email: z
      .string()
      .trim()
      .email('Invalid email address')
      .max(150)
      .optional()
      .or(z.literal('')),
    phone: z.string().trim().max(25).optional().or(z.literal('')),
    address: z.string().trim().max(300).optional().or(z.literal('')),
    type: z.enum(CUSTOMER_TYPES),
    isActive: z.boolean().default(true),
    businessName: z.string().trim().max(255).optional().or(z.literal('')),
    taxOrRegistrationNumber: z.string().trim().max(255).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'Wholesale' && (!data.businessName || data.businessName.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Business name is required for Wholesale customers',
        path: ['businessName'],
      });
    }
  });

export type CustomerFormValues = z.infer<typeof customerFormSchema>;
