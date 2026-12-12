import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(255),
  password: z.string().min(1, 'Password is required').max(255),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(255),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'New password is too long'),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must differ from current password',
    path: ['newPassword'],
  });

export const updateMyAvatarSchema = z.union([
  z.object({
    fileName: z.string().trim().min(1).max(150),
    dataUrl: z.string().min(16).max(6_500_000),
  }),
  z.object({
    imageUrl: z.null(),
  }),
]);

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateMyAvatarInput = z.infer<typeof updateMyAvatarSchema>;
