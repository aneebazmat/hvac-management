import { ForbiddenError } from '../../utils/appError';
import * as repo from './reports.repository';
import type { DashboardQuery, ReportFilterQuery, ReportKey, RoleView } from './reports.schema';

export type DashboardWidgetGroup = 'sales' | 'stock' | 'services' | 'finance';

export interface ReportColumnMeta {
  key: string;
  label: string;
  format?: 'currency' | 'number' | 'text' | 'date';
}

export interface ReportDefinition {
  key: ReportKey;
  title: string;
  description: string;
  conceptsUsed: string[];
  columns: ReportColumnMeta[];
}

const REPORT_CATALOG: Record<ReportKey, ReportDefinition> = {
  'sales-by-period': {
    key: 'sales-by-period',
    title: 'Sales by Period',
    description: 'Monthly Confirmed sales revenue with running cumulative revenue.',
    conceptsUsed: ['GROUP BY', 'SUM() OVER (Window Function)', 'CTE'],
    columns: [
      { key: 'Period', label: 'Period', format: 'text' },
      { key: 'OrderCount', label: 'Orders', format: 'number' },
      { key: 'SubtotalAmount', label: 'Subtotal', format: 'currency' },
      { key: 'DiscountAmount', label: 'Discount', format: 'currency' },
      { key: 'TaxAmount', label: 'Tax', format: 'currency' },
      { key: 'TotalRevenue', label: 'Revenue', format: 'currency' },
      { key: 'CumulativeRevenue', label: 'Cumulative', format: 'currency' },
    ],
  },
  'sales-by-product': {
    key: 'sales-by-product',
    title: 'Top Selling Products',
    description: 'Ranked Confirmed product sales across brands and categories.',
    conceptsUsed: ['Multi-table INNER JOIN', 'GROUP BY', 'RANK() OVER'],
    columns: [
      { key: 'SalesRank', label: 'Rank', format: 'number' },
      { key: 'ProductName', label: 'Product', format: 'text' },
      { key: 'Model', label: 'Model', format: 'text' },
      { key: 'BrandName', label: 'Brand', format: 'text' },
      { key: 'CategoryName', label: 'Category', format: 'text' },
      { key: 'UnitsSold', label: 'Units Sold', format: 'number' },
      { key: 'TotalSalesAmount', label: 'Sales Revenue', format: 'currency' },
      { key: 'AvgSellingPrice', label: 'Avg Price', format: 'currency' },
    ],
  },
  'customer-receivables': {
    key: 'customer-receivables',
    title: 'Customer Receivables',
    description: 'Confirmed customer billing, collected payments, and unpaid balances.',
    conceptsUsed: ['LEFT JOIN', 'OUTER APPLY Subquery', 'GROUP BY + HAVING', 'RANK() OVER'],
    columns: [
      { key: 'ReceivableRank', label: 'Rank', format: 'number' },
      { key: 'CustomerName', label: 'Customer', format: 'text' },
      { key: 'CustomerType', label: 'Type', format: 'text' },
      { key: 'BusinessName', label: 'Business', format: 'text' },
      { key: 'ConfirmedOrderCount', label: 'Orders', format: 'number' },
      { key: 'TotalBilled', label: 'Billed', format: 'currency' },
      { key: 'TotalCollected', label: 'Collected', format: 'currency' },
      { key: 'TotalReceivable', label: 'Receivable Due', format: 'currency' },
    ],
  },
  'stock-valuation': {
    key: 'stock-valuation',
    title: 'Stock Valuation',
    description: 'On-hand inventory valued at latest non-cancelled PurchaseDetail UnitCost and RetailPrice.',
    conceptsUsed: ['CTE', 'ROW_NUMBER() OVER', 'Multi-table JOIN', 'LEFT JOIN'],
    columns: [
      { key: 'WarehouseName', label: 'Warehouse', format: 'text' },
      { key: 'ProductName', label: 'Product', format: 'text' },
      { key: 'BrandName', label: 'Brand', format: 'text' },
      { key: 'Quantity', label: 'On Hand', format: 'number' },
      { key: 'LatestUnitCost', label: 'Latest Cost', format: 'currency' },
      { key: 'CostValuation', label: 'Est. Cost Value', format: 'currency' },
      { key: 'RetailValuation', label: 'Retail Value', format: 'currency' },
    ],
  },
  'low-stock': {
    key: 'low-stock',
    title: 'Low-Stock Replenishment',
    description: 'Active SKUs where warehouse Quantity <= MinStockQuantity.',
    conceptsUsed: ['View (vw_LowStock)', 'Multi-table INNER JOIN', 'Computed Deficit'],
    columns: [
      { key: 'WarehouseName', label: 'Warehouse', format: 'text' },
      { key: 'CategoryName', label: 'Category', format: 'text' },
      { key: 'BrandName', label: 'Brand', format: 'text' },
      { key: 'ProductName', label: 'Product', format: 'text' },
      { key: 'Quantity', label: 'On Hand', format: 'number' },
      { key: 'MinStockQuantity', label: 'Min Threshold', format: 'number' },
      { key: 'Deficit', label: 'Deficit', format: 'number' },
    ],
  },
  'supplier-payables': {
    key: 'supplier-payables',
    title: 'Supplier Payables',
    description: 'Non-cancelled purchase totals, outgoing payments, and outstanding payables.',
    conceptsUsed: ['INNER JOIN', 'OUTER APPLY Subquery', 'GROUP BY + HAVING'],
    columns: [
      { key: 'SupplierName', label: 'Supplier', format: 'text' },
      { key: 'Phone', label: 'Phone', format: 'text' },
      { key: 'PurchaseCount', label: 'PO Count', format: 'number' },
      { key: 'TotalPurchased', label: 'Total Purchased', format: 'currency' },
      { key: 'TotalPaid', label: 'Total Paid', format: 'currency' },
      { key: 'BalancePayable', label: 'Payable Due', format: 'currency' },
    ],
  },
  'technician-performance': {
    key: 'technician-performance',
    title: 'Service Performance by Technician',
    description: 'Completed vs active assignments and service order value per technician.',
    conceptsUsed: ['Multi-table LEFT JOIN', 'GROUP BY + HAVING', 'RANK() OVER'],
    columns: [
      { key: 'PerformanceRank', label: 'Rank', format: 'number' },
      { key: 'TechnicianName', label: 'Technician', format: 'text' },
      { key: 'TotalAssignments', label: 'Total Assigned', format: 'number' },
      { key: 'CompletedAssignments', label: 'Completed', format: 'number' },
      { key: 'ActiveAssignments', label: 'Active', format: 'number' },
      { key: 'ReassignedCount', label: 'Reassigned', format: 'number' },
      { key: 'CompletedOrderValue', label: 'Completed Value', format: 'currency' },
    ],
  },
  'profit-summary': {
    key: 'profit-summary',
    title: 'Sales Profit Summary (Estimated)',
    description: 'Confirmed sales subtotal minus latest non-cancelled PurchaseDetail UnitCost grouped by SaleType.',
    conceptsUsed: ['CTE (LatestProductCost)', 'ROW_NUMBER() OVER', 'LEFT JOIN', 'GROUP BY'],
    columns: [
      { key: 'SaleType', label: 'Sale Type', format: 'text' },
      { key: 'ConfirmedSaleCount', label: 'Orders', format: 'number' },
      { key: 'SalesSubtotal', label: 'Sales Subtotal', format: 'currency' },
      { key: 'EstimatedCogs', label: 'Est. COGS', format: 'currency' },
      { key: 'EstimatedGrossProfit', label: 'Est. Gross Profit', format: 'currency' },
    ],
  },
  'slow-moving-stock': {
    key: 'slow-moving-stock',
    title: 'Slow-Moving Stock',
    description: 'Products with positive inventory on hand and zero Confirmed sales in the lookback window.',
    conceptsUsed: ['NOT EXISTS Subquery', 'Multi-table INNER JOIN', 'GROUP BY + HAVING'],
    columns: [
      { key: 'ProductName', label: 'Product', format: 'text' },
      { key: 'Model', label: 'Model', format: 'text' },
      { key: 'BrandName', label: 'Brand', format: 'text' },
      { key: 'CategoryName', label: 'Category', format: 'text' },
      { key: 'QuantityOnHand', label: 'Qty On Hand', format: 'number' },
      { key: 'LastStockUpdate', label: 'Last Updated', format: 'date' },
    ],
  },
};

function resolveVisibleWidgets(roleView: RoleView): DashboardWidgetGroup[] {
  switch (roleView) {
    case 'Sales Staff':
      return ['sales', 'services'];
    case 'InventoryStaff':
      return ['stock'];
    case 'Technician':
      return ['services'];
    case 'All':
    case 'Administrator':
    case 'Manager':
    default:
      return ['sales', 'stock', 'services', 'finance'];
  }
}

export async function getDashboardSummary(
  queryParams: DashboardQuery,
  authenticatedRole?: string | null,
  authenticatedEmployeeId?: number | null,
) {
  const isPrivileged =
    !authenticatedRole ||
    authenticatedRole === 'Administrator' ||
    authenticatedRole === 'Manager';
  const effectiveRoleView: RoleView = isPrivileged
    ? (queryParams.roleView ?? ((authenticatedRole as RoleView | undefined) ?? 'All'))
    : (authenticatedRole as RoleView);

  const technicianScopeId =
    effectiveRoleView === 'Technician'
      ? (authenticatedRole === 'Technician'
          ? (authenticatedEmployeeId ?? undefined)
          : (queryParams.technicianId ?? authenticatedEmployeeId ?? undefined))
      : queryParams.technicianId;

  const visibleWidgets = resolveVisibleWidgets(effectiveRoleView);
  const canSeeSales = visibleWidgets.includes('sales');

  const [
    kpis,
    monthlySeries,
    topProducts,
    serviceStatus,
    techWorkload,
    recentActivity,
    incomingSalesOrders,
  ] = await Promise.all([
    repo.getDashboardKpis(technicianScopeId),
    repo.getMonthlyRevenueVsExpenses(),
    repo.getTopSellingProducts(10),
    repo.getServiceOrdersByStatus(),
    repo.getTechnicianWorkload(),
    repo.getRecentActivity(technicianScopeId),
    canSeeSales ? repo.getIncomingSalesOrders(8) : Promise.resolve([]),
  ]);

  return {
    roleView: effectiveRoleView,
    visibleWidgets,
    kpis: {
      todaySalesAmount: Number(kpis.TodaySalesAmount),
      todaySalesCount: kpis.TodaySalesCount,
      monthRevenue: Number(kpis.MonthRevenue),
      openServiceOrders: kpis.OpenServiceOrders,
      lowStockItems: kpis.LowStockItems,
      supplierPayables: Number(kpis.SupplierPayables),
      customerReceivables: Number(kpis.CustomerReceivables),
      monthExpenses: Number(kpis.MonthExpenses),
      myOpenJobs: kpis.MyOpenJobs,
      incomingDraftSalesCount: canSeeSales ? kpis.IncomingDraftSalesCount : 0,
    },
    charts: {
      monthlyRevenueVsExpenses: monthlySeries.map((r) => ({
        period: r.Period,
        salesRevenue: Number(r.SalesRevenue),
        serviceIncome: Number(r.ServiceIncome),
        expensesAndPurchases: Number(r.ExpensesAndPurchases),
      })),
      topSellingProducts: topProducts.map((r) => ({
        salesRank: r.SalesRank,
        productId: r.ProductId,
        productName: r.ProductName,
        model: r.Model,
        brandName: r.BrandName,
        unitsSold: r.UnitsSold,
        totalSalesAmount: Number(r.TotalSalesAmount),
      })),
      serviceOrdersByStatus: serviceStatus.map((r) => ({
        status: r.Status,
        orderCount: r.OrderCount,
      })),
      technicianWorkload: techWorkload.map((r) => ({
        employeeId: r.EmployeeId,
        technicianName: r.TechnicianName,
        assignedCount: r.AssignedCount,
        inProgressCount: r.InProgressCount,
        completedCount: r.CompletedCount,
      })),
    },
    incomingSalesOrders: incomingSalesOrders.map((s) => ({
      saleId: s.SaleId,
      customerId: s.CustomerId,
      customerName: s.CustomerName,
      customerPhone: s.CustomerPhone,
      warehouseName: s.WarehouseName,
      saleType: s.SaleType,
      saleDate: s.SaleDate,
      totalAmount: Number(s.TotalAmount),
      remarks: s.Remarks,
      isWebBooking: Boolean(s.Remarks && s.Remarks.includes('[Web Product Booking]')),
      itemCount: s.ItemCount,
      itemsSummary: s.ItemsSummary,
    })),
    recentActivity: recentActivity.map((a) => ({
      entityType: a.EntityType,
      entityId: a.EntityId,
      title: a.Title,
      subtitle: a.Subtitle,
      amountOrQty: a.AmountOrQty,
      activityDate: a.ActivityDate,
    })),
  };
}

const ROLE_REPORT_ALLOWLIST: Record<string, readonly ReportKey[]> = {
  'Sales Staff': ['sales-by-period', 'sales-by-product', 'customer-receivables'],
  InventoryStaff: ['stock-valuation', 'low-stock', 'slow-moving-stock'],
  Technician: ['technician-performance'],
};

function getAllowedReportKeys(role?: string | null): ReportKey[] {
  if (!role || role === 'Administrator' || role === 'Manager') {
    return Object.keys(REPORT_CATALOG) as ReportKey[];
  }
  return [...(ROLE_REPORT_ALLOWLIST[role] ?? [])];
}

export function listAvailableReports(role?: string | null): ReportDefinition[] {
  const allowed = new Set(getAllowedReportKeys(role));
  return Object.values(REPORT_CATALOG).filter((def) => allowed.has(def.key));
}

export async function generateReport(
  key: ReportKey,
  filters: ReportFilterQuery,
  role?: string | null,
) {
  const allowed = getAllowedReportKeys(role);
  if (!allowed.includes(key)) {
    throw new ForbiddenError('Your role does not have permission to access this report');
  }
  const def = REPORT_CATALOG[key];
  const rows = await repo.executeNamedReportQuery(key, filters);

  return {
    ...def,
    rows,
    generatedAt: new Date().toISOString(),
  };
}

function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let str = raw instanceof Date ? raw.toISOString() : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatReportCsv(report: {
  columns: ReportColumnMeta[];
  rows: Record<string, unknown>[];
}): string {
  const headerLine = report.columns.map((c) => escapeCsvCell(c.label)).join(',');
  const dataLines = report.rows.map((row) =>
    report.columns.map((c) => escapeCsvCell(row[c.key])).join(','),
  );
  return [headerLine, ...dataLines].join('\r\n');
}
