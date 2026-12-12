'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { EmployeeDetail, LoginResponse } from '@/types/auth';
import type { LoginFormValues } from '@/lib/validations/auth';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

export function useAuth() {
  const query = useQuery<EmployeeDetail, ApiClientError>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: () => apiClient.get<EmployeeDetail>('/auth/me'),
    retry: false,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
  });

  return {
    user: query.data ?? null,
    isLoading: query.isLoading,
    isAuthenticated: Boolean(query.data),
    error: query.error,
    refetch: query.refetch,
  };
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation<LoginResponse, ApiClientError, LoginFormValues>({
    mutationFn: (values) => apiClient.post<LoginResponse>('/auth/login', values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation<{ loggedOut: boolean }, ApiClientError, void>({
    mutationFn: () => apiClient.post<{ loggedOut: boolean }>('/auth/logout'),
    onSuccess: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.clear();
    },
  });
}

export function useChangePassword() {
  return useMutation<
    { passwordUpdated: boolean },
    ApiClientError,
    { currentPassword: string; newPassword: string }
  >({
    mutationFn: (payload) => apiClient.patch<{ passwordUpdated: boolean }>('/auth/change-password', payload),
  });
}

export function useUploadMyAvatar() {
  const queryClient = useQueryClient();
  return useMutation<
    { imageUrl: string | null },
    ApiClientError,
    { fileName: string; dataUrl: string } | { imageUrl: null }
  >({
    mutationFn: (payload) => apiClient.post<{ imageUrl: string | null }>('/auth/me/avatar', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['employees'] }),
      ]);
    },
  });
}
