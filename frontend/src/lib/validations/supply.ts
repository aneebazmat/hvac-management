import { z } from 'zod';

export const warehouseFormSchema = z.object({
  warehouseName: z.string().trim().min(1, 'Warehouse name is required').max(100),
  warehouseLocation: z.string().trim().max(250).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const supplierFormSchema = z.object({
  supplierName: z.string().trim().min(1, 'Supplier name is required').max(100),
  contactPersonName: z.string().trim().max(120).optional().or(z.literal('')),
  phone: z.string().trim().min(3, 'Phone number is required').max(25),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(120)
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(200).optional().or(z.literal('')),
  taxOrRegistrationNumber: z.string().trim().max(60).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export type WarehouseFormValues = z.infer<typeof warehouseFormSchema>;
export type SupplierFormValues = z.infer<typeof supplierFormSchema>;
