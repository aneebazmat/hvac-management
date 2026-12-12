'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type {
  DashboardSummaryResponse,
  NamedReportResponse,
  ReportCatalogItem,
  ReportKey,
  RoleView,
} from '@/types/reports';

export function useDashboardSummary(params: { roleView?: RoleView; technicianId?: number } = {}) {
  return useQuery<DashboardSummaryResponse, ApiClientError>({
    queryKey: ['dashboard-summary', params],
    queryFn: () =>
      apiClient.get<DashboardSummaryResponse>('/dashboard', {
        roleView: params.roleView,
        technicianId: params.technicianId,
      }),
  });
}

export function useReportsCatalog() {
  return useQuery<ReportCatalogItem[], ApiClientError>({
    queryKey: ['reports-catalog'],
    queryFn: () => apiClient.get<ReportCatalogItem[]>('/reports'),
  });
}

export function useNamedReport(
  key: ReportKey,
  params: {
    from?: string;
    to?: string;
    warehouseId?: number;
    topN?: number;
    slowMovingDays?: number;
  } = {},
) {
  return useQuery<NamedReportResponse, ApiClientError>({
    queryKey: ['named-report', key, params],
    queryFn: () =>
      apiClient.get<NamedReportResponse>(`/reports/${key}`, {
        from: params.from,
        to: params.to,
        warehouseId: params.warehouseId,
        topN: params.topN,
        slowMovingDays: params.slowMovingDays,
      }),
  });
}
