'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type {
  CashFlowResponse,
  ExpenseCategory,
  ExpenseRecord,
  PaymentDirection,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  ProfitSummaryResponse,
} from '@/types/finance';

export interface PaymentListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  type?: PaymentType;
  direction?: PaymentDirection;
  method?: PaymentMethod;
  dateFrom?: string;
  dateTo?: string;
}

export interface ExpenseListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  category?: ExpenseCategory;
  paymentMethod?: PaymentMethod;
  dateFrom?: string;
  dateTo?: string;
}

export function usePayments(params: PaymentListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<PaymentRecord>, ApiClientError>({
    queryKey: ['payments', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<PaymentRecord>>('/payments', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        type: params.type,
        direction: params.direction,
        method: params.method,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCreateOtherPayment() {
  const qc = useQueryClient();
  return useMutation<
    PaymentRecord,
    ApiClientError,
    {
      amount: number;
      paymentMethod: PaymentMethod;
      paymentDirection: PaymentDirection;
      paymentDate?: string | null;
      referenceNumber?: string | null;
    }
  >({
    mutationFn: (payload) => apiClient.post<PaymentRecord>('/payments/other', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payments'] }),
        qc.invalidateQueries({ queryKey: ['finance-cash-flow'] }),
        qc.invalidateQueries({ queryKey: ['finance-profit'] }),
      ]);
    },
  });
}

export function useUpdatePayment() {
  const qc = useQueryClient();
  return useMutation<
    PaymentRecord,
    ApiClientError,
    {
      id: number;
      payload: {
        amount?: number;
        paymentMethod?: PaymentMethod;
        paymentDirection?: PaymentDirection;
        paymentDate?: string | null;
        referenceNumber?: string | null;
      };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<PaymentRecord>(`/payments/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payments'] }),
        qc.invalidateQueries({ queryKey: ['finance-cash-flow'] }),
        qc.invalidateQueries({ queryKey: ['finance-profit'] }),
        qc.invalidateQueries({ queryKey: ['purchases'] }),
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
      ]);
    },
  });
}

export function useDeletePayment() {
  const qc = useQueryClient();
  return useMutation<{ deleted: true; paymentId: number }, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<{ deleted: true; paymentId: number }>(`/payments/${id}`),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payments'] }),
        qc.invalidateQueries({ queryKey: ['finance-cash-flow'] }),
        qc.invalidateQueries({ queryKey: ['finance-profit'] }),
      ]);
    },
  });
}

export function useExpenses(params: ExpenseListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<ExpenseRecord>, ApiClientError>({
    queryKey: ['expenses', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<ExpenseRecord>>('/expenses', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        category: params.category,
        paymentMethod: params.paymentMethod,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation<
    ExpenseRecord,
    ApiClientError,
    {
      expenseCategory: ExpenseCategory;
      amount: number;
      expenseDate?: string | null;
      paymentMethod: PaymentMethod;
      referenceNumber?: string | null;
      description?: string | null;
    }
  >({
    mutationFn: (payload) => apiClient.post<ExpenseRecord>('/expenses', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['expenses'] }),
        qc.invalidateQueries({ queryKey: ['finance-cash-flow'] }),
        qc.invalidateQueries({ queryKey: ['finance-profit'] }),
      ]);
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation<
    ExpenseRecord,
    ApiClientError,
    {
      id: number;
      payload: {
        expenseCategory?: ExpenseCategory;
        amount?: number;
        expenseDate?: string | null;
        paymentMethod?: PaymentMethod | null;
        referenceNumber?: string | null;
        description?: string | null;
      };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<ExpenseRecord>(`/expenses/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['expenses'] }),
        qc.invalidateQueries({ queryKey: ['finance-cash-flow'] }),
        qc.invalidateQueries({ queryKey: ['finance-profit'] }),
      ]);
    },
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation<{ deleted: true; expenseId: number }, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<{ deleted: true; expenseId: number }>(`/expenses/${id}`),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['expenses'] }),
        qc.invalidateQueries({ queryKey: ['finance-cash-flow'] }),
        qc.invalidateQueries({ queryKey: ['finance-profit'] }),
      ]);
    },
  });
}

export function useCashFlow(params: { from?: string; to?: string; groupBy: 'day' | 'month' }) {
  return useQuery<CashFlowResponse, ApiClientError>({
    queryKey: ['finance-cash-flow', params],
    queryFn: () =>
      apiClient.get<CashFlowResponse>('/finance/cash-flow', {
        from: params.from,
        to: params.to,
        groupBy: params.groupBy,
      }),
  });
}

export function useProfitSummary(params: { from?: string; to?: string }) {
  return useQuery<ProfitSummaryResponse, ApiClientError>({
    queryKey: ['finance-profit', params],
    queryFn: () =>
      apiClient.get<ProfitSummaryResponse>('/finance/profit-summary', {
        from: params.from,
        to: params.to,
      }),
  });
}
