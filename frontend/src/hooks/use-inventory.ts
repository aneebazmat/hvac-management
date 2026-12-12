'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/auth';
import type {
  AdjustStockResult,
  AdjustmentDirection,
  InventoryRecord,
  MovementType,
  ProductUnitDetailRecord,
  ProductUnitRecord,
  StockMovementRecord,
  TransferStockResult,
  UnitStatus,
} from '@/types/inventory';

export interface InventoryListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  warehouseId?: number;
  categoryId?: number;
  brandId?: number;
  lowStockOnly?: boolean;
}

export interface StockMovementListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  warehouseId?: number;
  productId?: number;
  movementType?: MovementType;
  causeType?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface ProductUnitListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  productId?: number;
  unitStatus?: UnitStatus;
}

export function useInventory(params: InventoryListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<InventoryRecord>, ApiClientError>({
    queryKey: ['inventory', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<InventoryRecord>>('/inventory', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        warehouseId: params.warehouseId,
        categoryId: params.categoryId,
        brandId: params.brandId,
        lowStockOnly: params.lowStockOnly !== undefined ? String(params.lowStockOnly) : undefined,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useUpdateMinStock() {
  const qc = useQueryClient();
  return useMutation<
    InventoryRecord,
    ApiClientError,
    { id: number; minStockQuantity: number }
  >({
    mutationFn: ({ id, minStockQuantity }) =>
      apiClient.put<InventoryRecord>(`/inventory/${id}/min-stock`, { minStockQuantity }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['inventory'] });
    },
  });
}

export function useAdjustStock() {
  const qc = useQueryClient();
  return useMutation<
    AdjustStockResult,
    ApiClientError,
    {
      warehouseId: number;
      productId: number;
      direction: AdjustmentDirection;
      quantity: number;
      employeeResponsibleId?: number | null;
      remarks?: string | null;
    }
  >({
    mutationFn: (payload) => apiClient.post<AdjustStockResult>('/inventory/adjustments', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['stock-movements'] }),
        qc.invalidateQueries({ queryKey: ['warehouses'] }),
      ]);
    },
  });
}

export function useTransferStock() {
  const qc = useQueryClient();
  return useMutation<
    TransferStockResult,
    ApiClientError,
    {
      fromWarehouseId: number;
      toWarehouseId: number;
      productId: number;
      quantity: number;
      employeeResponsibleId?: number | null;
      remarks?: string | null;
    }
  >({
    mutationFn: (payload) => apiClient.post<TransferStockResult>('/inventory/transfers', payload),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['inventory'] }),
        qc.invalidateQueries({ queryKey: ['stock-movements'] }),
        qc.invalidateQueries({ queryKey: ['warehouses'] }),
      ]);
    },
  });
}

export function useStockMovements(params: StockMovementListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<StockMovementRecord>, ApiClientError>({
    queryKey: ['stock-movements', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<StockMovementRecord>>('/stock-movements', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        warehouseId: params.warehouseId,
        productId: params.productId,
        movementType: params.movementType,
        causeType: params.causeType,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useProductUnits(params: ProductUnitListParams = {}, enabled = true) {
  return useQuery<PaginatedResponse<ProductUnitRecord>, ApiClientError>({
    queryKey: ['product-units', params],
    queryFn: () =>
      apiClient.get<PaginatedResponse<ProductUnitRecord>>('/product-units', {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        search: params.search,
        sort: params.sort,
        productId: params.productId,
        unitStatus: params.unitStatus,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useProductUnitDetail(id: number | null) {
  return useQuery<ProductUnitDetailRecord, ApiClientError>({
    queryKey: ['product-units', id],
    queryFn: () => apiClient.get<ProductUnitDetailRecord>(`/product-units/${id}`),
    enabled: id !== null && id > 0,
  });
}

export function useCreateProductUnit() {
  const qc = useQueryClient();
  return useMutation<
    ProductUnitRecord,
    ApiClientError,
    {
      productId: number;
      serialNumber: string;
      unitStatus: UnitStatus;
      warrantyStartDate?: string | null;
      warrantyEndDate?: string | null;
    }
  >({
    mutationFn: (payload) => apiClient.post<ProductUnitRecord>('/product-units', payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['product-units'] });
    },
  });
}

export function useUpdateProductUnit() {
  const qc = useQueryClient();
  return useMutation<
    ProductUnitRecord,
    ApiClientError,
    {
      id: number;
      payload: {
        unitStatus?: UnitStatus;
        warrantyStartDate?: string | null;
        warrantyEndDate?: string | null;
      };
    }
  >({
    mutationFn: ({ id, payload }) =>
      apiClient.patch<ProductUnitRecord>(`/product-units/${id}`, payload),
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({ queryKey: ['product-units'] });
      await qc.invalidateQueries({ queryKey: ['product-units', vars.id] });
    },
  });
}
