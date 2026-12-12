'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type {
  ServiceOrderDetailRecord,
  ServiceOrderRecord,
  ServiceOrderStatus,
  ServicePaymentMethod,
  ServiceTypeRecord,
  TechnicianWorkloadRecord,
} from '@/types/services';

export interface ServiceOrderListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  status?: ServiceOrderStatus;
  serviceTypeId?: number;
  customerId?: number;
  technicianId?: number;
  dateFrom?: string;
  dateTo?: string;
}

export function useServiceTypes(isActive?: boolean, enabled = true) {
  return useQuery<ServiceTypeRecord[], ApiClientError>({
    queryKey: ['service-types', isActive],
    queryFn: () =>
      apiClient.get<ServiceTypeRecord[]>('/service-types', {
        isActive: isActive !== undefined ? String(isActive) : undefined,
      }),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateServiceType() {
  const qc = useQueryClient();
  return useMutation<
    ServiceTypeRecord,
    ApiClientError,
    {
      id: number;
      payload: { defaultCharges?: number; description?: string | null; isActive?: boolean };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<ServiceTypeRecord>(`/service-types/${id}`, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['service-types'] });
    },
  });
}

export function useServiceOrders(params: ServiceOrderListParams = {}) {
  return useQuery<PaginatedResponse<ServiceOrderRecord>, ApiClientError>({
    queryKey: ['service-orders', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<ServiceOrderRecord>>('/service-orders', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        status: params.status,
        serviceTypeId: params.serviceTypeId,
        customerId: params.customerId,
        technicianId: params.technicianId,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
  });
}

export function useServiceOrder(id: number | null) {
  return useQuery<ServiceOrderDetailRecord, ApiClientError>({
    queryKey: ['service-orders', id],
    queryFn: () => apiClient.get<ServiceOrderDetailRecord>(`/service-orders/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useTechnicianWorkloads(enabled = true) {
  return useQuery<TechnicianWorkloadRecord[], ApiClientError>({
    queryKey: ['technician-workloads'],
    queryFn: () => apiClient.get<TechnicianWorkloadRecord[]>('/service-orders/workloads'),
    enabled,
  });
}

export function useCreateServiceOrder() {
  const qc = useQueryClient();
  return useMutation<
    ServiceOrderDetailRecord,
    ApiClientError,
    {
      customerId: number;
      serviceTypeId: number;
      productUnitId?: number | null;
      scheduleDate?: string | null;
      serviceAddress: string;
      serviceCharges?: number;
      problemDescription?: string | null;
    }
  >({
    mutationFn: (payload) => apiClient.post<ServiceOrderDetailRecord>('/service-orders', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['service-orders'] });
    },
  });
}

export function useUpdateServiceOrder() {
  const qc = useQueryClient();
  return useMutation<
    ServiceOrderDetailRecord,
    ApiClientError,
    {
      id: number;
      payload: {
        serviceTypeId: number;
        productUnitId?: number | null;
        scheduleDate?: string | null;
        serviceAddress: string;
        serviceCharges: number;
        problemDescription?: string | null;
      };
    }
  >({
    mutationFn: ({ id, payload }) => apiClient.put<ServiceOrderDetailRecord>(`/service-orders/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['service-orders', vars.id] }),
      ]);
    },
  });
}

export function useAssignTechnicians() {
  const qc = useQueryClient();
  return useMutation<
    ServiceOrderDetailRecord,
    ApiClientError,
    { serviceOrderId: number; technicianIds: number[]; remarks?: string | null }
  >({
    mutationFn: ({ serviceOrderId, technicianIds, remarks }) =>
      apiClient.post<ServiceOrderDetailRecord>(`/service-orders/${serviceOrderId}/assignments`, {
        technicianIds,
        remarks,
      }),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['service-orders', vars.serviceOrderId] }),
        qc.invalidateQueries({ queryKey: ['technician-workloads'] }),
      ]);
    },
  });
}

export function useReassignAssignment() {
  const qc = useQueryClient();
  return useMutation<
    ServiceOrderDetailRecord,
    ApiClientError,
    { assignmentId: number; newTechnicianId: number; remarks?: string | null }
  >({
    mutationFn: ({ assignmentId, newTechnicianId, remarks }) =>
      apiClient.post<ServiceOrderDetailRecord>(`/assignments/${assignmentId}/reassign`, {
        newTechnicianId,
        remarks,
      }),
    onSuccess: async (data) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['service-orders', data.serviceOrderId] }),
        qc.invalidateQueries({ queryKey: ['technician-workloads'] }),
      ]);
    },
  });
}

export function useUpdateAssignmentStatus() {
  const qc = useQueryClient();
  return useMutation<
    ServiceOrderDetailRecord,
    ApiClientError,
    {
      assignmentId: number;
      status: 'InProgress' | 'Completed';
      completionNotes?: string | null;
      finalServiceCharges?: number;
      warrantyExpiryDate?: string | null;
      remarks?: string | null;
    }
  >({
    mutationFn: ({ assignmentId, ...body }) =>
      apiClient.patch<ServiceOrderDetailRecord>(`/assignments/${assignmentId}/status`, body),
    onSuccess: async (data) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['service-orders', data.serviceOrderId] }),
        qc.invalidateQueries({ queryKey: ['technician-workloads'] }),
      ]);
    },
  });
}

export function useCancelServiceOrder() {
  const qc = useQueryClient();
  return useMutation<
    ServiceOrderDetailRecord,
    ApiClientError,
    { serviceOrderId: number; reason?: string | null }
  >({
    mutationFn: ({ serviceOrderId, reason }) =>
      apiClient.post<ServiceOrderDetailRecord>(`/service-orders/${serviceOrderId}/cancel`, {
        reason,
      }),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['service-orders', vars.serviceOrderId] }),
        qc.invalidateQueries({ queryKey: ['technician-workloads'] }),
      ]);
    },
  });
}

export function useRecordServicePayment() {
  const qc = useQueryClient();
  return useMutation<
    { serviceOrder: ServiceOrderDetailRecord },
    ApiClientError,
    {
      serviceOrderId: number;
      payload: {
        amount: number;
        paymentMethod: ServicePaymentMethod;
        paymentDate?: string | null;
        referenceNumber?: string | null;
      };
    }
  >({
    mutationFn: ({ serviceOrderId, payload }) =>
      apiClient.post<{ serviceOrder: ServiceOrderDetailRecord }>(
        `/service-orders/${serviceOrderId}/payments`,
        payload,
      ),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['service-orders', vars.serviceOrderId] }),
      ]);
    },
  });
}

export function useDeleteServiceOrder() {
  const qc = useQueryClient();
  return useMutation<{ deleted: boolean; serviceOrderId: number }, ApiClientError, number>({
    mutationFn: (serviceOrderId) =>
      apiClient.delete<{ deleted: boolean; serviceOrderId: number }>(
        `/service-orders/${serviceOrderId}`,
      ),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['service-orders'] }),
        qc.invalidateQueries({ queryKey: ['technician-workloads'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}
