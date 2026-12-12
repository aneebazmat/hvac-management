export type RoleView =
  | 'All'
  | 'Administrator'
  | 'Manager'
  | 'Sales Staff'
  | 'InventoryStaff'
  | 'Technician';

export type DashboardWidgetGroup = 'sales' | 'stock' | 'services' | 'finance';

export type ReportKey =
  | 'sales-by-period'
  | 'sales-by-product'
  | 'customer-receivables'
  | 'stock-valuation'
  | 'low-stock'
  | 'supplier-payables'
  | 'technician-performance'
  | 'profit-summary'
  | 'slow-moving-stock';

export interface DashboardSummaryResponse {
  roleView: RoleView;
  visibleWidgets: DashboardWidgetGroup[];
  kpis: {
    todaySalesAmount: number;
    todaySalesCount: number;
    monthRevenue: number;
    openServiceOrders: number;
    lowStockItems: number;
    supplierPayables: number;
    customerReceivables: number;
    monthExpenses: number;
    myOpenJobs: number;
    incomingDraftSalesCount?: number;
  };
  charts: {
    monthlyRevenueVsExpenses: Array<{
      period: string;
      salesRevenue: number;
      serviceIncome: number;
      expensesAndPurchases: number;
    }>;
    topSellingProducts: Array<{
      salesRank: number;
      productId: number;
      productName: string;
      model: string | null;
      brandName: string;
      unitsSold: number;
      totalSalesAmount: number;
    }>;
    serviceOrdersByStatus: Array<{
      status: string;
      orderCount: number;
    }>;
    technicianWorkload: Array<{
      employeeId: number;
      technicianName: string;
      assignedCount: number;
      inProgressCount: number;
      completedCount: number;
    }>;
  };
  incomingSalesOrders?: Array<{
    saleId: number;
    customerId: number;
    customerName: string;
    customerPhone: string | null;
    warehouseName: string;
    saleType: 'Retail' | 'Wholesale';
    saleDate: string;
    totalAmount: number;
    remarks: string | null;
    isWebBooking: boolean;
    itemCount: number;
    itemsSummary: string | null;
  }>;
  recentActivity: Array<{
    entityType: 'Sale' | 'Purchase' | 'ServiceOrder' | 'StockMovement';
    entityId: number;
    title: string;
    subtitle: string;
    amountOrQty: string;
    activityDate: string;
  }>;
}

export interface ReportColumnMeta {
  key: string;
  label: string;
  format?: 'currency' | 'number' | 'text' | 'date';
}

export interface ReportCatalogItem {
  key: ReportKey;
  title: string;
  description: string;
  conceptsUsed: string[];
  columns: ReportColumnMeta[];
}

export interface NamedReportResponse extends ReportCatalogItem {
  rows: Record<string, unknown>[];
  generatedAt: string;
}
