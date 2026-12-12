'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type {
  EmployeeDetail,
  EmployeeSummary,
  PaginatedResponse,
  RoleRecord,
} from '@/types/auth';

export interface EmployeeListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  roleId?: number;
  type?: 'Login' | 'NonLogin';
  isActive?: boolean;
}

export interface CreateEmployeePayload {
  roleId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  hireDate: string;
  salary: number;
  isActive: boolean;
  type: 'Login' | 'NonLogin';
  username?: string;
  password?: string;
  addresses: string[];
  phones: string[];
  imageUrl?: string | null;
}

export interface UpdateEmployeePayload {
  roleId?: number;
  firstName?: string;
  lastName?: string;
  email?: string | null;
  hireDate?: string;
  salary?: number;
  isActive?: boolean;
  type?: 'Login' | 'NonLogin';
  username?: string;
  password?: string;
  addresses?: string[];
  phones?: string[];
  imageUrl?: string | null;
}

export function useRoles(enabled = true) {
  return useQuery<RoleRecord[], ApiClientError>({
    queryKey: ['roles'],
    queryFn: () => apiClient.get<RoleRecord[]>('/roles'),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useEmployees(params: EmployeeListParams, enabled = true) {
  return useQuery<PaginatedResponse<EmployeeSummary>, ApiClientError>({
    queryKey: ['employees', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<EmployeeSummary>>('/employees', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        roleId: params.roleId,
        type: params.type,
        isActive: params.isActive !== undefined ? String(params.isActive) : undefined,
      }),
    enabled,
  });
}

export function useEmployee(id: number | null) {
  return useQuery<EmployeeDetail, ApiClientError>({
    queryKey: ['employees', id],
    queryFn: () => apiClient.get<EmployeeDetail>(`/employees/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation<EmployeeDetail, ApiClientError, CreateEmployeePayload>({
    mutationFn: (payload) => apiClient.post<EmployeeDetail>('/employees', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  return useMutation<
    EmployeeDetail,
    ApiClientError,
    { id: number; payload: UpdateEmployeePayload }
  >({
    mutationFn: ({ id, payload }) => apiClient.patch<EmployeeDetail>(`/employees/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['employees', vars.id] });
    },
  });
}

export function useResetEmployeePassword() {
  return useMutation<
    { passwordReset: boolean },
    ApiClientError,
    { id: number; newPassword: string }
  >({
    mutationFn: ({ id, newPassword }) =>
      apiClient.patch<{ passwordReset: boolean }>(`/employees/${id}/reset-password`, {
        newPassword,
      }),
  });
}

export function useDeactivateEmployee() {
  const queryClient = useQueryClient();
  return useMutation<{ deactivated: boolean }, ApiClientError, number>({
    mutationFn: (id) => apiClient.delete<{ deactivated: boolean }>(`/employees/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: boolean; employeeId: number }, ApiClientError, number>({
    mutationFn: (id) =>
      apiClient.delete<{ deleted: boolean; employeeId: number }>(`/employees/${id}?permanent=true`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['employees'] }),
        queryClient.invalidateQueries({ queryKey: ['technician-workloads'] }),
      ]);
    },
  });
}
