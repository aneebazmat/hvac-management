import { z } from 'zod';
import { isValidMediaUrl } from '../media/media.service';

function extractIframeSrc(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith('<iframe')) {
    const match = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(trimmed);
    if (match?.[1]) return match[1].trim();
  }
  return trimmed;
}

const optionalMediaField = (label: string) =>
  z
    .string()
    .trim()
    .max(500)
    .refine(isValidMediaUrl, {
      message: `${label} must be empty, /api/v1/media/assets/..., /images/..., or a valid http(s) URL`,
    })
    .optional();

export const updateShopProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(120).optional(),
    address: z.string().trim().min(3, 'Address must be at least 3 characters').max(300).optional(),
    phone: z.string().trim().min(3, 'Phone must be at least 3 characters').max(40).optional(),
    email: z
      .string()
      .trim()
      .email('Invalid email address')
      .max(150)
      .optional()
      .or(z.literal('')),
    mapEmbedUrl: z
      .string()
      .transform(extractIframeSrc)
      .refine(
        (val) => {
          if (val === '') return true;
          try {
            const parsed = new URL(val);
            return parsed.protocol === 'https:' || parsed.protocol === 'http:';
          } catch {
            return false;
          }
        },
        { message: 'Map embed URL must be empty or a valid http(s) URL' },
      )
      .optional(),
    defaultTaxRate: z.coerce
      .number()
      .min(0, 'Tax rate cannot be negative')
      .max(1, 'Tax rate must be between 0 and 1 (e.g. 0.18 for 18%)')
      .optional(),
    logoUrl: optionalMediaField('Logo URL'),
    shopImageUrl: optionalMediaField('Shop picture URL'),
    heroImageUrl: optionalMediaField('Hero picture URL'),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.address !== undefined ||
      d.phone !== undefined ||
      d.email !== undefined ||
      d.mapEmbedUrl !== undefined ||
      d.defaultTaxRate !== undefined ||
      d.logoUrl !== undefined ||
      d.shopImageUrl !== undefined ||
      d.heroImageUrl !== undefined,
    { message: 'Provide at least one field to update' },
  );

export type UpdateShopProfileInput = z.infer<typeof updateShopProfileSchema>;
