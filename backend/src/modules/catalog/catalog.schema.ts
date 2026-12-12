import { z } from 'zod';
import { listQuerySchema } from '../../utils/pagination';
import { isValidMediaUrl } from '../media/media.service';

export const AC_TYPES = [
  'Split',
  'Window',
  'Central',
  'Cassette (Ceiling-Mounted)',
  'Ducted Split',
  'Portable',
  'VRF / VRV',
  'Floor Standing',
] as const;

export const REFRIGERANT_TYPES = ['R32', 'R410A', 'R22'] as const;

export const PRODUCT_KINDS = [
  'AC',
  'Refrigerator',
  'WashingMachine',
  'Microwave',
  'None',
] as const;

export type ACType = (typeof AC_TYPES)[number];
export type RefrigerantType = (typeof REFRIGERANT_TYPES)[number];
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid ID'),
});

export const lookupListQuerySchema = listQuerySchema.extend({
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createBrandSchema = z.object({
  brandName: z.string().trim().min(1, 'Brand name is required').max(80),
  isActive: z.boolean().optional().default(true),
});

export const updateBrandSchema = z.object({
  brandName: z.string().trim().min(1, 'Brand name is required').max(80).optional(),
  isActive: z.boolean().optional(),
});

export const createCategorySchema = z.object({
  categoryName: z.string().trim().min(1, 'Category name is required').max(80),
  description: z
    .string()
    .trim()
    .max(250)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : (v ?? null))),
  isActive: z.boolean().optional().default(true),
});

export const updateCategorySchema = z.object({
  categoryName: z.string().trim().min(1, 'Category name is required').max(80).optional(),
  description: z
    .string()
    .trim()
    .max(250)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : v)),
  isActive: z.boolean().optional(),
});

export const productListQuerySchema = listQuerySchema.extend({
  categoryId: z.coerce.number().int().positive().optional(),
  brandId: z.coerce.number().int().positive().optional(),
  kind: z.enum(PRODUCT_KINDS).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  isSerialTracked: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const baseProductFields = {
  categoryId: z.coerce.number().int().positive('Category is required'),
  brandId: z.coerce.number().int().positive('Brand is required'),
  productName: z.string().trim().min(1, 'Product name is required').max(150),
  model: z.string().trim().min(1, 'Model is required').max(80),
  unitOfMeasure: z.string().trim().min(1, 'Unit of measure is required').max(20).default('Unit'),
  retailPrice: z.coerce.number().min(0, 'Retail price must be 0 or greater'),
  wholeSalePrice: z.coerce.number().min(0, 'Wholesale price must be 0 or greater'),
  isSerialTracked: z.boolean().optional(),
  isActive: z.boolean().optional().default(true),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v === '' ? null : (v ?? null)))
    .refine((v) => v === null || isValidMediaUrl(v), {
      message: 'Product image URL must be empty, /uploads/..., /images/..., or a valid http(s) URL',
    }),
};

const acSubtypeFields = {
  acType: z.enum(AC_TYPES),
  coolingCapacity: z.coerce.number().min(0, 'Cooling capacity (TON) must be >= 0').max(999.99),
  refrigerantType: z
    .enum(REFRIGERANT_TYPES)
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : (v ?? null))),
  isInverter: z.boolean().default(true),
};

const refrigeratorSubtypeFields = {
  storageCapacity: z.coerce.number().int().positive('Storage capacity must be greater than 0'),
  isInverter: z.boolean().default(true),
};

const washingMachineSubtypeFields = {
  loadCapacity: z.coerce.number().positive('Load capacity must be greater than 0').max(999.99),
  isInverter: z.boolean().default(true),
};

const microwaveSubtypeFields = {
  volumeCapacity: z.coerce.number().int().positive('Volume capacity must be greater than 0'),
  powerOutputWatts: z.coerce.number().int().positive('Power output must be greater than 0'),
};

export const createProductSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('AC'), ...baseProductFields, ...acSubtypeFields }),
  z.object({ kind: z.literal('Refrigerator'), ...baseProductFields, ...refrigeratorSubtypeFields }),
  z.object({
    kind: z.literal('WashingMachine'),
    ...baseProductFields,
    ...washingMachineSubtypeFields,
  }),
  z.object({ kind: z.literal('Microwave'), ...baseProductFields, ...microwaveSubtypeFields }),
  z.object({ kind: z.literal('None'), ...baseProductFields }),
]);

export const updateProductSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('AC'), ...baseProductFields, ...acSubtypeFields }),
  z.object({ kind: z.literal('Refrigerator'), ...baseProductFields, ...refrigeratorSubtypeFields }),
  z.object({
    kind: z.literal('WashingMachine'),
    ...baseProductFields,
    ...washingMachineSubtypeFields,
  }),
  z.object({ kind: z.literal('Microwave'), ...baseProductFields, ...microwaveSubtypeFields }),
  z.object({ kind: z.literal('None'), ...baseProductFields }),
]);

export type LookupListQuery = z.infer<typeof lookupListQuerySchema>;
export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
