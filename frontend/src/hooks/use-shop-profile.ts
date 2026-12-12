'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { shopConfig, type ShopConfig } from '@/lib/shop-config';

export interface ShopProfileResponse extends ShopConfig {
  updatedAt: string | null;
}

export interface UpdateShopProfilePayload {
  name?: string;
  address?: string;
  phone?: string;
  email?: string;
  mapEmbedUrl?: string;
  defaultTaxRate?: number;
  logoUrl?: string;
  shopImageUrl?: string;
  heroImageUrl?: string;
}

export function useShopProfile() {
  return useQuery<ShopProfileResponse, ApiClientError>({
    queryKey: ['shop-profile'],
    queryFn: () => apiClient.get<ShopProfileResponse>('/shop-profile'),
    initialData: {
      ...shopConfig,
      updatedAt: null,
    },
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUpdateShopProfile() {
  const qc = useQueryClient();
  return useMutation<ShopProfileResponse, ApiClientError, UpdateShopProfilePayload>({
    mutationFn: (payload) => apiClient.patch<ShopProfileResponse>('/shop-profile', payload),
    onSuccess: async (updated) => {
      qc.setQueryData(['shop-profile'], updated);
      await qc.invalidateQueries({ queryKey: ['shop-profile'] });
    },
  });
}
