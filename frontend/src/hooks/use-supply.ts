'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type { SupplierRecord, WarehouseRecord } from '@/types/supply';

export interface SimpleListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  isActive?: boolean;
}

// Warehouses
export function useWarehouses(params: SimpleListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<WarehouseRecord>, ApiClientError>({
    queryKey: ['warehouses', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<WarehouseRecord>>('/warehouses', {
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

export function useCreateWarehouse() {
  const qc = useQueryClient();
  return useMutation<
    WarehouseRecord,
    ApiClientError,
    { warehouseName: string; warehouseLocation: string | null; isActive: boolean }
  >({
    mutationFn: (payload) => apiClient.post<WarehouseRecord>('/warehouses', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['warehouses'] });
    },
  });
}

export function useUpdateWarehouse() {
  const qc = useQueryClient();
  return useMutation<
    WarehouseRecord,
    ApiClientError,
    {
      id: number;
      payload: { warehouseName?: string; warehouseLocation?: string | null; isActive?: boolean };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<WarehouseRecord>(`/warehouses/${id}`, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['warehouses'] });
    },
  });
}

export function useDeactivateWarehouse() {
  const qc = useQueryClient();
  return useMutation<WarehouseRecord, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<WarehouseRecord>(`/warehouses/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['warehouses'] });
    },
  });
}

export function useDeleteWarehouse() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; warehouseId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; warehouseId: number }>(
        `/warehouses/${id}?permanent=true`,
      ),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['warehouses'] });
    },
  });
}

// Suppliers
export function useSuppliers(params: SimpleListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<SupplierRecord>, ApiClientError>({
    queryKey: ['suppliers', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<SupplierRecord>>('/suppliers', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        isActive: params.isActive !== undefined ? String(params.isActive) : undefined,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useSupplier(id: number | null) {
  return useQuery<SupplierRecord, ApiClientError>({
    queryKey: ['suppliers', id],
    queryFn: () => apiClient.get<SupplierRecord>(`/suppliers/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation<
    SupplierRecord,
    ApiClientError,
    {
      supplierName: string;
      contactPersonName: string | null;
      phone: string;
      email: string | null;
      address: string | null;
      taxOrRegistrationNumber: string | null;
      isActive: boolean;
    }
  >({
    mutationFn: (payload) => apiClient.post<SupplierRecord>('/suppliers', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });
}

export function useUpdateSupplier() {
  const qc = useQueryClient();
  return useMutation<
    SupplierRecord,
    ApiClientError,
    {
      id: number;
      payload: {
        supplierName?: string;
        contactPersonName?: string | null;
        phone?: string;
        email?: string | null;
        address?: string | null;
        taxOrRegistrationNumber?: string | null;
        isActive?: boolean;
      };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<SupplierRecord>(`/suppliers/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({ queryKey: ['suppliers'] });
      await qc.invalidateQueries({ queryKey: ['suppliers', vars.id] });
    },
  });
}

export function useDeactivateSupplier() {
  const qc = useQueryClient();
  return useMutation<SupplierRecord, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<SupplierRecord>(`/suppliers/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });
}

export function useDeleteSupplier() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; supplierId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; supplierId: number }>(`/suppliers/${id}?permanent=true`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });
}
