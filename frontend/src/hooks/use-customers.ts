'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type { CustomerRecord, CustomerType } from '@/types/customers';

export interface CustomerListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  type?: CustomerType;
  isActive?: boolean;
}

export interface CustomerUpsertPayload {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  type: CustomerType;
  isActive: boolean;
  businessName: string | null;
  taxOrRegistrationNumber: string | null;
  confirmRemoveWholesaleDetails?: boolean;
}

export function useCustomers(params: CustomerListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<CustomerRecord>, ApiClientError>({
    queryKey: ['customers', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<CustomerRecord>>('/customers', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        type: params.type,
        isActive: params.isActive !== undefined ? String(params.isActive) : undefined,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: number | null) {
  return useQuery<CustomerRecord, ApiClientError>({
    queryKey: ['customers', id],
    queryFn: () => apiClient.get<CustomerRecord>(`/customers/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation<CustomerRecord, ApiClientError, CustomerUpsertPayload>({
    mutationFn: (payload) => apiClient.post<CustomerRecord>('/customers', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['customers'] });
    },
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation<
    CustomerRecord,
    ApiClientError,
    { id: number; payload: CustomerUpsertPayload }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<CustomerRecord>(`/customers/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({ queryKey: ['customers'] });
      await qc.invalidateQueries({ queryKey: ['customers', vars.id] });
    },
  });
}

export function useDeactivateCustomer() {
  const qc = useQueryClient();
  return useMutation<{ deactivated: boolean }, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<{ deactivated: boolean }>(`/customers/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['customers'] });
    },
  });
}

export function useDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; customerId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; customerId: number }>(`/customers/${id}?permanent=true`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['customers'] });
    },
  });
}
