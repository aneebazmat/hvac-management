'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type {
  PaymentMethod,
  PurchaseDetailRecord,
  PurchaseRecord,
  PurchaseStatus,
  SupplierPayableRecord,
} from '@/types/purchases';

export interface PurchaseListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  supplierId?: number;
  warehouseId?: number;
  status?: PurchaseStatus;
  dateFrom?: string;
  dateTo?: string;
}

export interface CreatePurchasePayload {
  supplierId: number;
  warehouseId: number;
  employeeId?: number | null;
  purchaseDate?: string | null;
  supplierInvoiceNumber?: string | null;
  remarks?: string | null;
  lines: Array<{
    productId: number;
    quantity: number;
    unitCost: number;
    serialNumbers?: string[];
  }>;
}

export function usePurchases(params: PurchaseListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<PurchaseRecord>, ApiClientError>({
    queryKey: ['purchases', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<PurchaseRecord>>('/purchases', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        supplierId: params.supplierId,
        warehouseId: params.warehouseId,
        status: params.status,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function usePurchase(id: number | null) {
  return useQuery<PurchaseDetailRecord, ApiClientError>({
    queryKey: ['purchases', id],
    queryFn: () => apiClient.get<PurchaseDetailRecord>(`/purchases/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useSupplierPayables() {
  return useQuery<SupplierPayableRecord[], ApiClientError>({
    queryKey: ['supplier-payables'],
    queryFn: () => apiClient.get<SupplierPayableRecord[]>('/purchases/payables'),
  });
}

export function useCreatePurchase() {
  const qc = useQueryClient();
  return useMutation<PurchaseDetailRecord, ApiClientError, CreatePurchasePayload>({
    mutationFn: (payload) => apiClient.post<PurchaseDetailRecord>('/purchases', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['purchases'] }),
        qc.invalidateQueries({ queryKey: ['supplier-payables'] }),
        qc.invalidateQueries({ queryKey: ['suppliers'] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['stock-movements'] }),
        qc.invalidateQueries({ queryKey: ['product-units'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useRecordPurchasePayment() {
  const qc = useQueryClient();
  return useMutation<
    { purchase: PurchaseDetailRecord },
    ApiClientError,
    {
      purchaseId: number;
      payload: {
        amount: number;
        paymentMethod: PaymentMethod;
        paymentDate?: string | null;
        referenceNumber?: string | null;
      };
    }
  >({
    mutationFn: ({ purchaseId, payload }) =>
      apiClient.post<{ purchase: PurchaseDetailRecord }>(
        `/purchases/${purchaseId}/payments`,
        payload,
      ),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['purchases'] }),
        qc.invalidateQueries({ queryKey: ['purchases', vars.purchaseId] }),
        qc.invalidateQueries({ queryKey: ['supplier-payables'] }),
        qc.invalidateQueries({ queryKey: ['payments'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useCancelPurchase() {
  const qc = useQueryClient();
  return useMutation<
    PurchaseDetailRecord,
    ApiClientError,
    { purchaseId: number; reason?: string | null }
  >({
    mutationFn: ({ purchaseId, reason }) =>
      apiClient.post<PurchaseDetailRecord>(`/purchases/${purchaseId}/cancel`, { reason }),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['purchases'] }),
        qc.invalidateQueries({ queryKey: ['purchases', vars.purchaseId] }),
        qc.invalidateQueries({ queryKey: ['supplier-payables'] }),
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['stock-movements'] }),
        qc.invalidateQueries({ queryKey: ['product-units'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useUpdatePurchase() {
  const qc = useQueryClient();
  return useMutation<
    PurchaseDetailRecord,
    ApiClientError,
    {
      purchaseId: number;
      payload: {
        purchaseDate?: string;
        supplierInvoiceNumber?: string | null;
        remarks?: string | null;
      };
    }
  >({
    mutationFn: ({ purchaseId, payload }) =>
      apiClient.patch<PurchaseDetailRecord>(`/purchases/${purchaseId}`, payload),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['purchases'] }),
        qc.invalidateQueries({ queryKey: ['purchases', vars.purchaseId] }),
      ]);
    },
  });
}
