import { z } from 'zod';

export const employeeFormSchema = z
  .object({
    mode: z.enum(['create', 'edit']),
    hadLoginAccount: z.boolean().default(false),
    roleId: z.coerce.number().int().positive('Role is required'),
    firstName: z.string().trim().min(1, 'First name is required').max(60),
    lastName: z.string().trim().min(1, 'Last name is required').max(60),
    email: z
      .string()
      .trim()
      .email('Invalid email address')
      .max(150)
      .optional()
      .or(z.literal('')),
    hireDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Hire date is required (YYYY-MM-DD)'),
    salary: z.coerce.number().min(0, 'Salary must be 0 or greater'),
    isActive: z.boolean().default(true),
    type: z.enum(['Login', 'NonLogin']),
    username: z.string().trim().max(255).optional().or(z.literal('')),
    password: z.string().max(128).optional().or(z.literal('')),
    phonesText: z.string().optional().default(''),
    addressesText: z.string().optional().default(''),
    imageUrl: z.string().trim().max(500).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'Login') {
      if (!data.username || data.username.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Username (min 3 characters) is required for Login employees',
          path: ['username'],
        });
      }
      const needsPassword = data.mode === 'create' || !data.hadLoginAccount;
      if (needsPassword && (!data.password || data.password.length < 8)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Password (min 8 characters) is required for new Login access',
          path: ['password'],
        });
      }
      if (data.password && data.password.length > 0 && data.password.length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Password must be at least 8 characters',
          path: ['password'],
        });
      }
    }
  });

export const resetPasswordFormSchema = z
  .object({
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(1, 'Please confirm the password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

export function splitMultilineList(text: string): string[] {
  return text
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
