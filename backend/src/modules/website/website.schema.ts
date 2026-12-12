import { z } from 'zod';

export const BLOG_CATEGORIES = [
  'Summer Prep',
  'Energy & DEWA',
  'Technical Guide',
  'Commercial HVAC',
  'Maintenance',
  'AMC & Guides',
] as const;

export const INQUIRY_STATUSES = ['New', 'InReview', 'Resolved'] as const;

export const REVIEW_SERVICE_TAGS = [
  'AC Installation',
  'Repair & Gas Refill',
  'Commercial AMC',
  'Appliance Purchase',
  'Wholesale Supply',
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type ReviewServiceTag = (typeof REVIEW_SERVICE_TAGS)[number];

export const blogListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  category: z.string().trim().max(80).optional(),
  publishedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

export const blogIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid blog post ID'),
});

export const createBlogSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(160),
  excerpt: z.string().trim().min(10, 'Excerpt must be at least 10 characters').max(360),
  content: z.string().trim().min(30, 'Article content must be at least 30 characters').max(15000),
  category: z.enum(BLOG_CATEGORIES),
  dubaiArea: z.string().trim().min(2, 'Dubai area is required').max(80),
  author: z.string().trim().min(2, 'Author name is required').max(80).default('HVAC Engineering Desk'),
  readTimeMinutes: z.coerce.number().int().min(1).max(60).default(5),
  isPublished: z.boolean().optional().default(true),
});

export const updateBlogSchema = z
  .object({
    title: z.string().trim().min(5).max(160).optional(),
    excerpt: z.string().trim().min(10).max(360).optional(),
    content: z.string().trim().min(30).max(15000).optional(),
    category: z.enum(BLOG_CATEGORIES).optional(),
    dubaiArea: z.string().trim().min(2).max(80).optional(),
    author: z.string().trim().min(2).max(80).optional(),
    readTimeMinutes: z.coerce.number().int().min(1).max(60).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

export const inquiryListQuerySchema = z.object({
  status: z.enum(INQUIRY_STATUSES).optional(),
  search: z.string().trim().max(120).optional().default(''),
});

export const inquiryIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid inquiry ID'),
});

export const createInquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(5, 'Phone number is required').max(30),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(150)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : (v ?? null))),
  dubaiArea: z.string().trim().max(80).optional().default('Dubai'),
  subject: z.string().trim().min(3, 'Subject is required').max(140),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
});

export const updateInquirySchema = z.object({
  status: z.enum(INQUIRY_STATUSES),
});

export const bookServiceSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().min(5, 'Phone number is required').max(25),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(150)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : (v ?? null))),
  serviceTypeId: z.coerce.number().int().positive('Please select a service type'),
  scheduleDate: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), { message: 'Invalid preferred date' }),
  serviceAddress: z.string().trim().min(5, 'Service address in Dubai is required').max(300),
  problemDescription: z.string().trim().max(1000).optional().nullable(),
});

export const bookProductSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().min(5, 'Phone number is required').max(25),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(150)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : (v ?? null))),
  productId: z.coerce.number().int().positive('Please select a product model'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100).default(1),
  purchaseType: z.enum(['Retail', 'Wholesale']).default('Retail'),
  deliveryDate: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), { message: 'Invalid preferred delivery date' }),
  deliveryAddress: z.string().trim().min(5, 'Delivery address is required').max(300),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const reviewIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid review ID'),
});

export const createReviewSchema = z.object({
  customerName: z.string().trim().min(2, 'Your name is required').max(100),
  locationOrCompany: z.string().trim().min(2, 'City, neighborhood, or company is required').max(120),
  serviceTag: z.enum(REVIEW_SERVICE_TAGS).default('AC Installation'),
  rating: z.coerce.number().int().min(1, 'Rating must be 1 to 5 stars').max(5),
  comment: z.string().trim().min(10, 'Review comment must be at least 10 characters').max(1000),
});

export type BlogListQuery = z.infer<typeof blogListQuerySchema>;
export type CreateBlogInput = z.infer<typeof createBlogSchema>;
export type UpdateBlogInput = z.infer<typeof updateBlogSchema>;
export type InquiryListQuery = z.infer<typeof inquiryListQuerySchema>;
export type CreateInquiryInput = z.infer<typeof createInquirySchema>;
export type UpdateInquiryInput = z.infer<typeof updateInquirySchema>;
export type BookServiceInput = z.infer<typeof bookServiceSchema>;
export type BookProductInput = z.infer<typeof bookProductSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
