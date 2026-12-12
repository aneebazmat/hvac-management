import { z } from 'zod';
import { AC_TYPES, REFRIGERANT_TYPES } from '@/lib/constants/ac-types';

export const PRODUCT_KINDS = [
  'AC',
  'Refrigerator',
  'WashingMachine',
  'Microwave',
  'None',
] as const;

export const brandFormSchema = z.object({
  brandName: z.string().trim().min(1, 'Brand name is required').max(80),
  isActive: z.boolean().default(true),
});

export const categoryFormSchema = z.object({
  categoryName: z.string().trim().min(1, 'Category name is required').max(80),
  description: z.string().trim().max(250).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const productFormSchema = z
  .object({
    kind: z.enum(PRODUCT_KINDS),
    categoryId: z.coerce.number().int().positive('Category is required'),
    brandId: z.coerce.number().int().positive('Brand is required'),
    productName: z.string().trim().min(1, 'Product name is required').max(150),
    model: z.string().trim().min(1, 'Model is required').max(80),
    unitOfMeasure: z.string().trim().min(1, 'Unit of measure is required').max(20),
    retailPrice: z.coerce.number().min(0, 'Retail price must be >= 0'),
    wholeSalePrice: z.coerce.number().min(0, 'Wholesale price must be >= 0'),
    isSerialTracked: z.boolean(),
    isActive: z.boolean().default(true),
    imageUrl: z.string().trim().max(500).optional().or(z.literal('')),

    // AC fields
    acType: z.enum(AC_TYPES).optional(),
    coolingCapacity: z.coerce.number().min(0).max(999.99).optional(),
    refrigerantType: z.enum(REFRIGERANT_TYPES).optional().or(z.literal('')),
    acIsInverter: z.boolean().optional(),

    // Refrigerator fields
    storageCapacity: z.coerce.number().int().optional(),
    refrigeratorIsInverter: z.boolean().optional(),

    // WashingMachine fields
    loadCapacity: z.coerce.number().optional(),
    washingMachineIsInverter: z.boolean().optional(),

    // Microwave fields
    volumeCapacity: z.coerce.number().int().optional(),
    powerOutputWatts: z.coerce.number().int().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'AC') {
      if (!data.acType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'AC type is required',
          path: ['acType'],
        });
      }
      if (data.coolingCapacity === undefined || Number.isNaN(data.coolingCapacity) || data.coolingCapacity < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Cooling capacity (TON) must be >= 0',
          path: ['coolingCapacity'],
        });
      }
    } else if (data.kind === 'Refrigerator') {
      if (!data.storageCapacity || data.storageCapacity <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Storage capacity must be greater than 0',
          path: ['storageCapacity'],
        });
      }
    } else if (data.kind === 'WashingMachine') {
      if (!data.loadCapacity || data.loadCapacity <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Load capacity must be greater than 0',
          path: ['loadCapacity'],
        });
      }
    } else if (data.kind === 'Microwave') {
      if (!data.volumeCapacity || data.volumeCapacity <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Volume capacity must be greater than 0',
          path: ['volumeCapacity'],
        });
      }
      if (!data.powerOutputWatts || data.powerOutputWatts <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Power output (Watts) must be greater than 0',
          path: ['powerOutputWatts'],
        });
      }
    }
  });

export type BrandFormValues = z.infer<typeof brandFormSchema>;
export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
export type ProductFormValues = z.infer<typeof productFormSchema>;
