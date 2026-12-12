'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type {
  SaleDetailRecord,
  SalePaymentMethod,
  SaleRecord,
  SaleStatus,
  SaleType,
} from '@/types/sales';

export interface SaleListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  customerId?: number;
  warehouseId?: number;
  status?: SaleStatus;
  saleType?: SaleType;
  dateFrom?: string;
  dateTo?: string;
}

export interface UpsertSalePayload {
  customerId: number;
  warehouseId: number;
  employeeId?: number | null;
  saleDate?: string | null;
  saleType: SaleType;
  discountAmount: number;
  taxAmount?: number;
  remarks?: string | null;
  lines: Array<{
    productId: number;
    quantity: number;
    unitPrice?: number;
  }>;
}

export interface ConfirmSalePayload {
  employeeResponsibleId?: number | null;
  serialSelections: Array<{
    saleDetailId: number;
    productUnitIds: number[];
    warrantyStartDate?: string | null;
    warrantyEndDate?: string | null;
  }>;
}

export function useSales(params: SaleListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<SaleRecord>, ApiClientError>({
    queryKey: ['sales', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<SaleRecord>>('/sales', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        customerId: params.customerId,
        warehouseId: params.warehouseId,
        status: params.status,
        saleType: params.saleType,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useSale(id: number | null) {
  return useQuery<SaleDetailRecord, ApiClientError>({
    queryKey: ['sales', id],
    queryFn: () => apiClient.get<SaleDetailRecord>(`/sales/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation<SaleDetailRecord, ApiClientError, UpsertSalePayload>({
    mutationFn: (payload) => apiClient.post<SaleDetailRecord>('/sales', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['sales'] });
    },
  });
}

export function useUpdateSale() {
  const qc = useQueryClient();
  return useMutation<SaleDetailRecord, ApiClientError, { id: number; payload: UpsertSalePayload }>({
    mutationFn: ({ id, payload }) => apiClient.put<SaleDetailRecord>(`/sales/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['sales', vars.id] }),
      ]);
    },
  });
}

export function useConfirmSale() {
  const qc = useQueryClient();
  return useMutation<SaleDetailRecord, ApiClientError, { saleId: number; payload: ConfirmSalePayload }>({
    mutationFn: ({ saleId, payload }) =>
      apiClient.post<SaleDetailRecord>(`/sales/${saleId}/confirm`, payload),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['sales', vars.saleId] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['stock-movements'] }),
        qc.invalidateQueries({ queryKey: ['product-units'] }),
      ]);
    },
  });
}

export function useCancelSale() {
  const qc = useQueryClient();
  return useMutation<SaleDetailRecord, ApiClientError, { saleId: number; reason?: string | null }>({
    mutationFn: ({ saleId, reason }) =>
      apiClient.post<SaleDetailRecord>(`/sales/${saleId}/cancel`, { reason }),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['sales', vars.saleId] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['stock-movements'] }),
        qc.invalidateQueries({ queryKey: ['product-units'] }),
      ]);
    },
  });
}

export function useRecordSalePayment() {
  const qc = useQueryClient();
  return useMutation<
    { sale: SaleDetailRecord },
    ApiClientError,
    {
      saleId: number;
      payload: {
        amount: number;
        paymentMethod: SalePaymentMethod;
        paymentDate?: string | null;
        referenceNumber?: string | null;
      };
    }
  >({
    mutationFn: ({ saleId, payload }) =>
      apiClient.post<{ sale: SaleDetailRecord }>(`/sales/${saleId}/payments`, payload),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['sales', vars.saleId] }),
      ]);
    },
  });
}

export function useDeleteSale() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; saleId: number }, ApiClientError, number>({
    mutationFn: (saleId) =>
      apiClient.delete<{ deleted: boolean; saleId: number }>(`/sales/${saleId}`),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}
