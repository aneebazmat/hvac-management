'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';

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

export interface BlogPostRecord {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  dubaiArea: string;
  author: string;
  readTimeMinutes: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertBlogPostPayload {
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  dubaiArea: string;
  author: string;
  readTimeMinutes: number;
  isPublished: boolean;
}

export interface ContactInquiryRecord {
  inquiryId: number;
  fullName: string;
  phone: string;
  email: string | null;
  dubaiArea: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
}

export interface CreateInquiryPayload {
  fullName: string;
  phone: string;
  email?: string | null;
  dubaiArea?: string;
  subject: string;
  message: string;
}

export interface SiteSlideRecord {
  slideId: number;
  pageKey: string;
  sortOrder: number;
  src: string;
  alt: string;
  badge: string | null;
  title: string;
  subtitle: string | null;
}

export interface BookServicePayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  serviceTypeId: number;
  scheduleDate?: string | null;
  serviceAddress: string;
  problemDescription?: string | null;
}

export interface BookServiceResponse {
  serviceOrderId: number;
  customerId: number;
  serviceName: string;
  serviceCharges: number;
  status: 'Pending';
  scheduleDate: string | null;
}

export interface BookProductPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  productId: number;
  quantity: number;
  purchaseType: 'Retail' | 'Wholesale';
  deliveryDate?: string | null;
  deliveryAddress: string;
  notes?: string | null;
}

export interface BookProductResponse {
  bookingReference: string;
  saleId: number | null;
  customerId: number;
  productId: number;
  productName: string;
  model: string;
  brandName: string;
  categoryName: string;
  specSummary: string;
  quantity: number;
  purchaseType: 'Retail' | 'Wholesale';
  unitPrice: number;
  totalAmount: number;
  deliveryAddress: string;
  deliveryDate: string | null;
  status: 'Draft' | 'Requested';
}

export interface PublicShopStats {
  establishedYear?: number;
  yearsOfService?: number;
  customersServed: number;
  completedServices: number;
  totalServiceOrders: number;
  confirmedSales: number;
  activeProducts: number;
  activeBrands: number;
  unitsDelivered: number;
  totalCustomersServed?: number;
  totalJobsHandled?: number;
  totalUnitsDelivered?: number;
}

export interface CustomerReviewRecord {
  reviewId: number;
  customerName: string;
  locationOrCompany: string;
  serviceTag: ReviewServiceTag;
  rating: number;
  comment: string;
  verifiedCustomer: boolean;
  createdAt: string;
}

export interface CustomerReviewsResponse {
  items: CustomerReviewRecord[];
  summary: {
    totalCount: number;
    averageRating: number;
  };
}

export interface CreateReviewPayload {
  customerName: string;
  locationOrCompany: string;
  serviceTag: ReviewServiceTag;
  rating: number;
  comment: string;
}

export function useBlogPosts(params: {
  search?: string;
  category?: string;
  publishedOnly?: boolean;
} = {}) {
  return useQuery<BlogPostRecord[], ApiClientError>({
    queryKey: ['blog', params],
    queryFn: () =>
      apiClient.get<BlogPostRecord[]>('/blog', {
        search: params.search,
        category: params.category,
        publishedOnly:
          params.publishedOnly !== undefined ? String(params.publishedOnly) : undefined,
      }),
    staleTime: 2 * 60 * 1000,
  });
}

export function useBlogPost(slug: string | null) {
  return useQuery<BlogPostRecord, ApiClientError>({
    queryKey: ['blog', 'detail', slug],
    queryFn: () => apiClient.get<BlogPostRecord>(`/blog/${encodeURIComponent(slug!)}`),
    enabled: Boolean(slug),
  });
}

export function useCreateBlogPost() {
  const qc = useQueryClient();
  return useMutation<BlogPostRecord, ApiClientError, UpsertBlogPostPayload>({
    mutationFn: (payload) => apiClient.post<BlogPostRecord>('/blog', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['blog'] });
    },
  });
}

export function useUpdateBlogPost() {
  const qc = useQueryClient();
  return useMutation<
    BlogPostRecord,
    ApiClientError,
    { id: number; payload: Partial<UpsertBlogPostPayload> }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<BlogPostRecord>(`/blog/${id}`, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['blog'] });
    },
  });
}

export function useDeleteBlogPost() {
  const qc = useQueryClient();
  return useMutation<{ deleted: true; id: number }, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<{ deleted: true; id: number }>(`/blog/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['blog'] });
    },
  });
}

export function useInquiries(
  params: { status?: InquiryStatus; search?: string } = {},
  enabled = true,
) {
  return useQuery<ContactInquiryRecord[], ApiClientError>({
    queryKey: ['inquiries', params],
    queryFn: () =>
      apiClient.get<ContactInquiryRecord[]>('/inquiries', {
        status: params.status,
        search: params.search,
      }),
    enabled,
  });
}

export function useCreateInquiry() {
  const qc = useQueryClient();
  return useMutation<ContactInquiryRecord, ApiClientError, CreateInquiryPayload>({
    mutationFn: (payload) => apiClient.post<ContactInquiryRecord>('/inquiries', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['inquiries'] });
    },
  });
}

export function useUpdateInquiryStatus() {
  const qc = useQueryClient();
  return useMutation<ContactInquiryRecord, ApiClientError, { id: number; status: InquiryStatus }>({
    mutationFn: ({ id, status }) => apiClient.patch<ContactInquiryRecord>(`/inquiries/${id}`, { status }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['inquiries'] });
    },
  });
}

export function useDeleteInquiry() {
  const qc = useQueryClient();
  return useMutation<{ deleted: true; inquiryId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: true; inquiryId: number }>(`/inquiries/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['inquiries'] });
    },
  });
}

export function usePublicStats() {
  return useQuery<PublicShopStats, ApiClientError>({
    queryKey: ['public-stats'],
    queryFn: () => apiClient.get<PublicShopStats>('/public/stats'),
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useSiteSlides(pageKey?: string) {
  return useQuery<SiteSlideRecord[], ApiClientError>({
    queryKey: ['public-slides', pageKey ?? 'all'],
    queryFn: () =>
      apiClient.get<SiteSlideRecord[]>('/public/slides', {
        pageKey: pageKey || undefined,
      }),
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function usePublicReviews(serviceTag?: string) {
  return useQuery<CustomerReviewsResponse, ApiClientError>({
    queryKey: ['public-reviews', serviceTag ?? ''],
    queryFn: () =>
      apiClient.get<CustomerReviewsResponse>('/public/reviews', {
        serviceTag: serviceTag || undefined,
      }),
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useCreatePublicReview() {
  const qc = useQueryClient();
  return useMutation<CustomerReviewRecord, ApiClientError, CreateReviewPayload>({
    mutationFn: (payload) => apiClient.post<CustomerReviewRecord>('/public/reviews', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['public-reviews'] });
    },
  });
}

export function useDeletePublicReview() {
  const qc = useQueryClient();
  return useMutation<{ deleted: true; reviewId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: true; reviewId: number }>(`/public/reviews/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['public-reviews'] });
    },
  });
}

export function useBookPublicService() {
  const qc = useQueryClient();
  return useMutation<BookServiceResponse, ApiClientError, BookServicePayload>({
    mutationFn: (payload) => apiClient.post<BookServiceResponse>('/public/book-service', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useBookPublicProduct() {
  const qc = useQueryClient();
  return useMutation<BookProductResponse, ApiClientError, BookProductPayload>({
    mutationFn: (payload) => apiClient.post<BookProductResponse>('/public/book-product', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['inquiries'] }),
      ]);
    },
  });
}
