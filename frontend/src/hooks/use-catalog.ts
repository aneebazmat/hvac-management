'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { ACType, RefrigerantType } from '@/lib/constants/ac-types';
import type { PaginatedResponse } from '@/types/auth';
import type { BrandRecord, CategoryRecord, ProductKind, ProductRecord } from '@/types/catalog';

export interface LookupListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  isActive?: boolean;
}

export interface ProductListParams extends LookupListParams {
  categoryId?: number;
  brandId?: number;
  kind?: ProductKind;
  isSerialTracked?: boolean;
}

export type ProductUpsertPayload =
  | {
      kind: 'AC';
      categoryId: number;
      brandId: number;
      productName: string;
      model: string;
      unitOfMeasure: string;
      retailPrice: number;
      wholeSalePrice: number;
      isSerialTracked: boolean;
      isActive: boolean;
      imageUrl?: string | null;
      acType: ACType;
      coolingCapacity: number;
      refrigerantType: RefrigerantType | null;
      isInverter: boolean;
    }
  | {
      kind: 'Refrigerator';
      categoryId: number;
      brandId: number;
      productName: string;
      model: string;
      unitOfMeasure: string;
      retailPrice: number;
      wholeSalePrice: number;
      isSerialTracked: boolean;
      isActive: boolean;
      imageUrl?: string | null;
      storageCapacity: number;
      isInverter: boolean;
    }
  | {
      kind: 'WashingMachine';
      categoryId: number;
      brandId: number;
      productName: string;
      model: string;
      unitOfMeasure: string;
      retailPrice: number;
      wholeSalePrice: number;
      isSerialTracked: boolean;
      isActive: boolean;
      imageUrl?: string | null;
      loadCapacity: number;
      isInverter: boolean;
    }
  | {
      kind: 'Microwave';
      categoryId: number;
      brandId: number;
      productName: string;
      model: string;
      unitOfMeasure: string;
      retailPrice: number;
      wholeSalePrice: number;
      isSerialTracked: boolean;
      isActive: boolean;
      imageUrl?: string | null;
      volumeCapacity: number;
      powerOutputWatts: number;
    }
  | {
      kind: 'None';
      categoryId: number;
      brandId: number;
      productName: string;
      model: string;
      unitOfMeasure: string;
      retailPrice: number;
      wholeSalePrice: number;
      isSerialTracked: boolean;
      isActive: boolean;
      imageUrl?: string | null;
    };

// Brands
export function useBrands(params: LookupListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<BrandRecord>, ApiClientError>({
    queryKey: ['brands', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<BrandRecord>>('/brands', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        isActive: params.isActive !== undefined ? String(params.isActive) : undefined,
      }),
    enabled,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useCreateBrand() {
  const qc = useQueryClient();
  return useMutation<BrandRecord, ApiClientError, { brandName: string; isActive?: boolean }>({
    mutationFn: (payload) => apiClient.post<BrandRecord>('/brands', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['brands'] });
    },
  });
}

export function useUpdateBrand() {
  const qc = useQueryClient();
  return useMutation<
    BrandRecord,
    ApiClientError,
    { id: number; payload: { brandName?: string; isActive?: boolean } }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<BrandRecord>(`/brands/${id}`, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['brands'] });
      await qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useDeleteBrand() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; brandId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; brandId: number }>(`/brands/${id}?permanent=true`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['brands'] });
    },
  });
}

// Categories
export function useCategories(params: LookupListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<CategoryRecord>, ApiClientError>({
    queryKey: ['categories', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<CategoryRecord>>('/categories', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        isActive: params.isActive !== undefined ? String(params.isActive) : undefined,
      }),
    enabled,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation<
    CategoryRecord,
    ApiClientError,
    { categoryName: string; description?: string | null; isActive?: boolean }
  >({
    mutationFn: (payload) => apiClient.post<CategoryRecord>('/categories', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation<
    CategoryRecord,
    ApiClientError,
    {
      id: number;
      payload: { categoryName?: string; description?: string | null; isActive?: boolean };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<CategoryRecord>(`/categories/${id}`, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['categories'] });
      await qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; categoryId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; categoryId: number }>(
        `/categories/${id}?permanent=true`,
      ),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

// Products
export function useProducts(params: ProductListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<ProductRecord>, ApiClientError>({
    queryKey: ['products', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<ProductRecord>>('/products', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        categoryId: params.categoryId,
        brandId: params.brandId,
        kind: params.kind,
        isActive: params.isActive !== undefined ? String(params.isActive) : undefined,
        isSerialTracked:
          params.isSerialTracked !== undefined ? String(params.isSerialTracked) : undefined,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useProduct(id: number | null) {
  return useQuery<ProductRecord, ApiClientError>({
    queryKey: ['products', id],
    queryFn: () => apiClient.get<ProductRecord>(`/products/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation<ProductRecord, ApiClientError, ProductUpsertPayload>({
    mutationFn: (payload) => apiClient.post<ProductRecord>('/products', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation<
    ProductRecord,
    ApiClientError,
    { id: number; payload: ProductUpsertPayload }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<ProductRecord>(`/products/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({ queryKey: ['products'] });
      await qc.invalidateQueries({ queryKey: ['products', vars.id] });
    },
  });
}

export function useDeactivateProduct() {
  const qc = useQueryClient();
  return useMutation<{ deactivated: boolean }, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<{ deactivated: boolean }>(`/products/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function useActivateProduct() {
  const qc = useQueryClient();
  return useMutation<ProductRecord, ApiClientError, number>({
    mutationFn: (id) => apiClient.patch<ProductRecord>(`/products/${id}/activate`, {}),
    onSuccess: async (_data, id) => {
      await qc.invalidateQueries({ queryKey: ['products'] });
      await qc.invalidateQueries({ queryKey: ['products', id] });
    },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; productId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; productId: number }>(`/products/${id}?permanent=true`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}
