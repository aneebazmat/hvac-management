import { query, SqlParams } from '../../db/pool';
import type { ReportFilterQuery, ReportKey } from './reports.schema';

export interface DashboardKpiRow {
  TodaySalesAmount: number;
  TodaySalesCount: number;
  MonthRevenue: number;
  OpenServiceOrders: number;
  LowStockItems: number;
  SupplierPayables: number;
  CustomerReceivables: number;
  MonthExpenses: number;
  MyOpenJobs: number;
  IncomingDraftSalesCount: number;
}

export interface MonthlyRevVsExpRow {
  Period: string;
  SalesRevenue: number;
  ServiceIncome: number;
  ExpensesAndPurchases: number;
}

export interface TopProductRow {
  SalesRank: number;
  ProductId: number;
  ProductName: string;
  Model: string | null;
  BrandName: string;
  UnitsSold: number;
  TotalSalesAmount: number;
}

export interface ServiceStatusCountRow {
  Status: string;
  OrderCount: number;
}

export interface TechnicianWorkloadChartRow {
  EmployeeId: number;
  TechnicianName: string;
  AssignedCount: number;
  InProgressCount: number;
  CompletedCount: number;
}

export interface IncomingSaleOrderRow {
  SaleId: number;
  CustomerId: number;
  CustomerName: string;
  CustomerPhone: string | null;
  WarehouseName: string;
  SaleType: 'Retail' | 'Wholesale';
  SaleDate: Date;
  TotalAmount: number;
  Remarks: string | null;
  ItemCount: number;
  ItemsSummary: string | null;
}

export interface RecentActivityRow {
  EntityType: 'Sale' | 'Purchase' | 'ServiceOrder' | 'StockMovement';
  EntityId: number;
  Title: string;
  Subtitle: string;
  AmountOrQty: string;
  ActivityDate: Date;
}

export async function getDashboardKpis(technicianId?: number): Promise<DashboardKpiRow> {
  const res = await query<DashboardKpiRow>(
    `SELECT
       ISNULL((
         SELECT SUM(TotalAmount)
         FROM dbo.Sale
         WHERE Status = N'Confirmed'
           AND CAST(SaleDate AS DATE) = CAST(SYSUTCDATETIME() AS DATE)
       ), CAST(0.00 AS DECIMAL(12, 2))) AS TodaySalesAmount,
       ISNULL((
         SELECT COUNT(*)
         FROM dbo.Sale
         WHERE Status = N'Confirmed'
           AND CAST(SaleDate AS DATE) = CAST(SYSUTCDATETIME() AS DATE)
       ), 0) AS TodaySalesCount,
       ISNULL((
         SELECT SUM(TotalAmount)
         FROM dbo.Sale
         WHERE Status = N'Confirmed'
           AND YEAR(SaleDate) = YEAR(SYSUTCDATETIME())
           AND MONTH(SaleDate) = MONTH(SYSUTCDATETIME())
       ), CAST(0.00 AS DECIMAL(12, 2))) AS MonthRevenue,
       ISNULL((
         SELECT COUNT(*)
         FROM dbo.ServiceOrder
         WHERE Status IN (N'Pending', N'Assigned', N'InProgress')
       ), 0) AS OpenServiceOrders,
       ISNULL((
         SELECT COUNT(*)
         FROM dbo.Inventory i
         INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
         INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
         WHERE i.Quantity <= i.MinStockQuantity
           AND p.IsActive = 1
           AND w.IsActive = 1
       ), 0) AS LowStockItems,
       ISNULL((
         SELECT SUM(p.TotalAmount - ISNULL(pay.Paid, 0))
         FROM dbo.Purchase p
         OUTER APPLY (
           SELECT SUM(pm.Amount) AS Paid
           FROM dbo.PurchasePayment pp
           INNER JOIN dbo.Payment pm ON pm.PaymentId = pp.PaymentId
           WHERE pp.PurchaseId = p.PurchaseId
         ) pay
         WHERE p.Status <> N'Cancelled'
       ), CAST(0.00 AS DECIMAL(12, 2))) AS SupplierPayables,
       ISNULL((
         SELECT SUM(s.TotalAmount - ISNULL(pay.Paid, 0))
         FROM dbo.Sale s
         OUTER APPLY (
           SELECT SUM(pm.Amount) AS Paid
           FROM dbo.SalePayment sp
           INNER JOIN dbo.Payment pm ON pm.PaymentId = sp.PaymentId
           WHERE sp.SaleId = s.SaleId
         ) pay
         WHERE s.Status = N'Confirmed'
       ), CAST(0.00 AS DECIMAL(12, 2))) AS CustomerReceivables,
       ISNULL((
         SELECT SUM(Amount)
         FROM dbo.Expense
         WHERE YEAR(ISNULL(ExpenseDate, SYSUTCDATETIME())) = YEAR(SYSUTCDATETIME())
           AND MONTH(ISNULL(ExpenseDate, SYSUTCDATETIME())) = MONTH(SYSUTCDATETIME())
       ), CAST(0.00 AS DECIMAL(12, 2))) AS MonthExpenses,
       ISNULL((
         SELECT COUNT(DISTINCT sa.ServiceOrderId)
         FROM dbo.ServiceAssignment sa
         INNER JOIN dbo.ServiceOrder so ON so.ServiceOrderId = sa.ServiceOrderId
         WHERE sa.AssignmentStatus IN (N'Assigned', N'InProgress')
           AND so.Status IN (N'Assigned', N'InProgress')
           AND (@TechnicianId IS NULL OR sa.EmployeeId = @TechnicianId)
       ), 0) AS MyOpenJobs,
       ISNULL((
         SELECT COUNT(*)
         FROM dbo.Sale
         WHERE Status = N'Draft'
       ), 0) AS IncomingDraftSalesCount`,
    { TechnicianId: technicianId ?? null },
  );

  return (
    res.recordset[0] ?? {
      TodaySalesAmount: 0,
      TodaySalesCount: 0,
      MonthRevenue: 0,
      OpenServiceOrders: 0,
      LowStockItems: 0,
      SupplierPayables: 0,
      CustomerReceivables: 0,
      MonthExpenses: 0,
      MyOpenJobs: 0,
      IncomingDraftSalesCount: 0,
    }
  );
}

export async function getMonthlyRevenueVsExpenses(): Promise<MonthlyRevVsExpRow[]> {
  const res = await query<MonthlyRevVsExpRow>(
    `WITH SaleMonths AS (
       SELECT FORMAT(SaleDate, 'yyyy-MM') AS Period, SUM(TotalAmount) AS SalesRevenue
       FROM dbo.Sale
       WHERE Status = N'Confirmed'
       GROUP BY FORMAT(SaleDate, 'yyyy-MM')
     ),
     ServiceMonths AS (
       SELECT FORMAT(OrderDate, 'yyyy-MM') AS Period, SUM(ServiceCharges) AS ServiceIncome
       FROM dbo.ServiceOrder
       WHERE Status = N'Completed'
       GROUP BY FORMAT(OrderDate, 'yyyy-MM')
     ),
     PurchaseMonths AS (
       SELECT FORMAT(PurchaseDate, 'yyyy-MM') AS Period, SUM(TotalAmount) AS PurchaseTotal
       FROM dbo.Purchase
       WHERE Status <> N'Cancelled'
       GROUP BY FORMAT(PurchaseDate, 'yyyy-MM')
     ),
     ExpenseMonths AS (
       SELECT FORMAT(ISNULL(ExpenseDate, SYSUTCDATETIME()), 'yyyy-MM') AS Period, SUM(Amount) AS ExpenseTotal
       FROM dbo.Expense
       GROUP BY FORMAT(ISNULL(ExpenseDate, SYSUTCDATETIME()), 'yyyy-MM')
     ),
     AllPeriods AS (
       SELECT Period FROM SaleMonths
       UNION SELECT Period FROM ServiceMonths
       UNION SELECT Period FROM PurchaseMonths
       UNION SELECT Period FROM ExpenseMonths
     )
     SELECT TOP 12
       ap.Period,
       ISNULL(sm.SalesRevenue, CAST(0.00 AS DECIMAL(12, 2))) AS SalesRevenue,
       ISNULL(svm.ServiceIncome, CAST(0.00 AS DECIMAL(12, 2))) AS ServiceIncome,
       CAST(ISNULL(pm.PurchaseTotal, 0) + ISNULL(em.ExpenseTotal, 0) AS DECIMAL(12, 2)) AS ExpensesAndPurchases
     FROM AllPeriods ap
     LEFT JOIN SaleMonths sm ON sm.Period = ap.Period
     LEFT JOIN ServiceMonths svm ON svm.Period = ap.Period
     LEFT JOIN PurchaseMonths pm ON pm.Period = ap.Period
     LEFT JOIN ExpenseMonths em ON em.Period = ap.Period
     ORDER BY ap.Period ASC`,
  );
  return res.recordset;
}

export async function getTopSellingProducts(topN = 10): Promise<TopProductRow[]> {
  const res = await query<TopProductRow>(
    `SELECT TOP (@TopN)
       RANK() OVER (ORDER BY SUM(sd.Subtotal) DESC, SUM(sd.Quantity) DESC) AS SalesRank,
       p.ProductId,
       p.ProductName,
       p.Model,
       b.BrandName,
       SUM(sd.Quantity) AS UnitsSold,
       SUM(sd.Subtotal) AS TotalSalesAmount
     FROM dbo.SaleDetail sd
     INNER JOIN dbo.Sale s ON s.SaleId = sd.SaleId
     INNER JOIN dbo.Product p ON p.ProductId = sd.ProductId
     INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
     WHERE s.Status = N'Confirmed'
     GROUP BY p.ProductId, p.ProductName, p.Model, b.BrandName
     ORDER BY SalesRank ASC`,
    { TopN: topN },
  );
  return res.recordset;
}

export async function getServiceOrdersByStatus(): Promise<ServiceStatusCountRow[]> {
  const res = await query<ServiceStatusCountRow>(
    `SELECT Status, COUNT(*) AS OrderCount
     FROM dbo.ServiceOrder
     GROUP BY Status
     ORDER BY OrderCount DESC`,
  );
  return res.recordset;
}

export async function getTechnicianWorkload(): Promise<TechnicianWorkloadChartRow[]> {
  const res = await query<TechnicianWorkloadChartRow>(
    `SELECT
       e.EmployeeId,
       (e.FirstName + N' ' + e.LastName) AS TechnicianName,
       COUNT(CASE WHEN sa.AssignmentStatus = N'Assigned' THEN 1 END) AS AssignedCount,
       COUNT(CASE WHEN sa.AssignmentStatus = N'InProgress' THEN 1 END) AS InProgressCount,
       COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) AS CompletedCount
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     LEFT JOIN dbo.ServiceAssignment sa ON sa.EmployeeId = e.EmployeeId
     WHERE r.RoleName = N'Technician' AND ISNULL(e.IsActive, 1) = 1
     GROUP BY e.EmployeeId, e.FirstName, e.LastName
     ORDER BY (COUNT(CASE WHEN sa.AssignmentStatus IN (N'Assigned', N'InProgress') THEN 1 END)) DESC, TechnicianName ASC`,
  );
  return res.recordset;
}

export async function getIncomingSalesOrders(limit = 8): Promise<IncomingSaleOrderRow[]> {
  const res = await query<IncomingSaleOrderRow>(
    `SELECT TOP (@Limit)
       s.SaleId,
       s.CustomerId,
       CONCAT(c.FirstName, N' ', c.LastName) AS CustomerName,
       c.Phone AS CustomerPhone,
       w.WarehouseName,
       s.SaleType,
       s.SaleDate,
       s.TotalAmount,
       s.Remarks,
       ISNULL((SELECT COUNT(*) FROM dbo.SaleDetail sd WHERE sd.SaleId = s.SaleId), 0) AS ItemCount,
       STUFF((
         SELECT N', ' + p.ProductName + N' ×' + CAST(sd.Quantity AS NVARCHAR(12))
         FROM dbo.SaleDetail sd
         INNER JOIN dbo.Product p ON p.ProductId = sd.ProductId
         WHERE sd.SaleId = s.SaleId
         ORDER BY sd.SaleDetailId
         FOR XML PATH(''), TYPE
       ).value('.', 'NVARCHAR(MAX)'), 1, 2, N'') AS ItemsSummary
     FROM dbo.Sale s
     INNER JOIN dbo.Customer c ON c.CustomerId = s.CustomerId
     INNER JOIN dbo.Warehouse w ON w.WarehouseId = s.WarehouseId
     WHERE s.Status = N'Draft'
     ORDER BY s.SaleDate DESC, s.SaleId DESC`,
    { Limit: limit },
  );
  return res.recordset;
}

export async function getRecentActivity(technicianId?: number): Promise<RecentActivityRow[]> {
  const res = await query<RecentActivityRow>(
    `SELECT TOP 8 * FROM (
       SELECT
         N'Sale' AS EntityType,
         s.SaleId AS EntityId,
         CONCAT(N'Sale #', s.SaleId, N' (', s.Status, N')') AS Title,
         (c.FirstName + N' ' + c.LastName) AS Subtitle,
         CAST(s.TotalAmount AS NVARCHAR(40)) AS AmountOrQty,
         s.SaleDate AS ActivityDate
       FROM dbo.Sale s
       INNER JOIN dbo.Customer c ON c.CustomerId = s.CustomerId
       WHERE @TechnicianId IS NULL

       UNION ALL

       SELECT
         N'Purchase' AS EntityType,
         p.PurchaseId AS EntityId,
         CONCAT(N'Purchase #', p.PurchaseId, N' (', p.Status, N')') AS Title,
         sup.SupplierName AS Subtitle,
         CAST(p.TotalAmount AS NVARCHAR(40)) AS AmountOrQty,
         p.PurchaseDate AS ActivityDate
       FROM dbo.Purchase p
       INNER JOIN dbo.Supplier sup ON sup.SupplierId = p.SupplierId
       WHERE @TechnicianId IS NULL

       UNION ALL

       SELECT
         N'ServiceOrder' AS EntityType,
         so.ServiceOrderId AS EntityId,
         CONCAT(N'Service #', so.ServiceOrderId, N' (', so.Status, N')') AS Title,
         CONCAT(c.FirstName, N' ', c.LastName, N' · ', st.ServiceName) AS Subtitle,
         CAST(so.ServiceCharges AS NVARCHAR(40)) AS AmountOrQty,
         so.OrderDate AS ActivityDate
       FROM dbo.ServiceOrder so
       INNER JOIN dbo.Customer c ON c.CustomerId = so.CustomerId
       INNER JOIN dbo.ServiceType st ON st.ServiceTypeId = so.ServiceTypeId
       WHERE @TechnicianId IS NULL OR EXISTS (
         SELECT 1 FROM dbo.ServiceAssignment sa
         WHERE sa.ServiceOrderId = so.ServiceOrderId AND sa.EmployeeId = @TechnicianId
       )

       UNION ALL

       SELECT
         N'StockMovement' AS EntityType,
         sm.MovementId AS EntityId,
         CONCAT(sm.MovementType, N': ', p.ProductName) AS Title,
         w.WarehouseName AS Subtitle,
         CONCAT(N'Qty ', sm.Quantity) AS AmountOrQty,
         sm.MovementDate AS ActivityDate
       FROM dbo.StockMovement sm
       INNER JOIN dbo.Product p ON p.ProductId = sm.ProductId
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = sm.WarehouseId
       WHERE @TechnicianId IS NULL
     ) combined
     ORDER BY ActivityDate DESC`,
    { TechnicianId: technicianId ?? null },
  );
  return res.recordset;
}

export async function executeNamedReportQuery(
  key: ReportKey,
  filters: ReportFilterQuery,
): Promise<Record<string, unknown>[]> {
  const params: SqlParams = {
    DateFrom: filters.from ? new Date(filters.from) : null,
    DateTo: filters.to ? new Date(filters.to) : null,
    WarehouseId: filters.warehouseId ?? null,
    TopN: filters.topN,
    SlowMovingDays: filters.slowMovingDays,
  };

  switch (key) {
    case 'sales-by-period': {
      const res = await query(
        `WITH MonthlySales AS (
           SELECT
             FORMAT(s.SaleDate, 'yyyy-MM') AS Period,
             COUNT(*) AS OrderCount,
             SUM(s.Subtotal) AS SubtotalAmount,
             SUM(s.DiscountAmount) AS DiscountAmount,
             SUM(s.TaxAmount) AS TaxAmount,
             SUM(s.TotalAmount) AS TotalRevenue
           FROM dbo.Sale s
           WHERE s.Status = N'Confirmed'
             AND (@DateFrom IS NULL OR s.SaleDate >= @DateFrom)
             AND (@DateTo IS NULL OR s.SaleDate <= @DateTo)
             AND (@WarehouseId IS NULL OR s.WarehouseId = @WarehouseId)
           GROUP BY FORMAT(s.SaleDate, 'yyyy-MM')
         )
         SELECT
           Period,
           OrderCount,
           SubtotalAmount,
           DiscountAmount,
           TaxAmount,
           TotalRevenue,
           SUM(TotalRevenue) OVER (ORDER BY Period ASC ROWS UNBOUNDED PRECEDING) AS CumulativeRevenue
         FROM MonthlySales
         ORDER BY Period ASC`,
        params,
      );
      return res.recordset;
    }

    case 'sales-by-product': {
      const res = await query(
        `SELECT TOP (@TopN)
           RANK() OVER (ORDER BY SUM(sd.Subtotal) DESC, SUM(sd.Quantity) DESC) AS SalesRank,
           p.ProductName,
           p.Model,
           b.BrandName,
           c.CategoryName,
           SUM(sd.Quantity) AS UnitsSold,
           SUM(sd.Subtotal) AS TotalSalesAmount,
           CAST(AVG(sd.UnitPrice) AS DECIMAL(12, 2)) AS AvgSellingPrice
         FROM dbo.SaleDetail sd
         INNER JOIN dbo.Sale s ON s.SaleId = sd.SaleId
         INNER JOIN dbo.Product p ON p.ProductId = sd.ProductId
         INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
         INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
         WHERE s.Status = N'Confirmed'
           AND (@DateFrom IS NULL OR s.SaleDate >= @DateFrom)
           AND (@DateTo IS NULL OR s.SaleDate <= @DateTo)
           AND (@WarehouseId IS NULL OR s.WarehouseId = @WarehouseId)
         GROUP BY p.ProductId, p.ProductName, p.Model, b.BrandName, c.CategoryName
         ORDER BY SalesRank ASC`,
        params,
      );
      return res.recordset;
    }

    case 'customer-receivables': {
      const res = await query(
        `SELECT
           c.CustomerId,
           (c.FirstName + N' ' + c.LastName) AS CustomerName,
           c.Type AS CustomerType,
           wsc.BusinessName,
           COUNT(s.SaleId) AS ConfirmedOrderCount,
           ISNULL(SUM(s.TotalAmount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalBilled,
           ISNULL(SUM(ISNULL(pay.PaidAmount, 0)), CAST(0.00 AS DECIMAL(12, 2))) AS TotalCollected,
           ISNULL(SUM(s.TotalAmount - ISNULL(pay.PaidAmount, 0)), CAST(0.00 AS DECIMAL(12, 2))) AS TotalReceivable,
           RANK() OVER (ORDER BY ISNULL(SUM(s.TotalAmount - ISNULL(pay.PaidAmount, 0)), 0) DESC) AS ReceivableRank
         FROM dbo.Customer c
         LEFT JOIN dbo.WholeSaleCustomer wsc ON wsc.CustomerId = c.CustomerId
         INNER JOIN dbo.Sale s ON s.CustomerId = c.CustomerId AND s.Status = N'Confirmed'
         OUTER APPLY (
           SELECT SUM(pm.Amount) AS PaidAmount
           FROM dbo.SalePayment sp
           INNER JOIN dbo.Payment pm ON pm.PaymentId = sp.PaymentId
           WHERE sp.SaleId = s.SaleId
         ) pay
         WHERE (@DateFrom IS NULL OR s.SaleDate >= @DateFrom)
           AND (@DateTo IS NULL OR s.SaleDate <= @DateTo)
         GROUP BY c.CustomerId, c.FirstName, c.LastName, c.Type, wsc.BusinessName
         HAVING SUM(s.TotalAmount) > 0
         ORDER BY TotalReceivable DESC, TotalBilled DESC`,
        params,
      );
      return res.recordset;
    }

    case 'stock-valuation': {
      const res = await query(
        `WITH LatestProductCost AS (
           SELECT
             pd.ProductId,
             pd.UnitCost,
             ROW_NUMBER() OVER (
               PARTITION BY pd.ProductId
               ORDER BY p.PurchaseDate DESC, pd.PurchaseDetailId DESC
             ) AS rn
           FROM dbo.PurchaseDetail pd
           INNER JOIN dbo.Purchase p ON p.PurchaseId = pd.PurchaseId
           WHERE p.Status <> N'Cancelled'
         )
         SELECT
           w.WarehouseName,
           c.CategoryName,
           b.BrandName,
           p.ProductName,
           p.Model,
           i.Quantity,
           ISNULL(lpc.UnitCost, CAST(0.00 AS DECIMAL(12, 2))) AS LatestUnitCost,
           CAST(i.Quantity * ISNULL(lpc.UnitCost, 0) AS DECIMAL(12, 2)) AS CostValuation,
           CAST(i.Quantity * p.RetailPrice AS DECIMAL(12, 2)) AS RetailValuation
         FROM dbo.Inventory i
         INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
         INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
         INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
         INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
         LEFT JOIN LatestProductCost lpc ON lpc.ProductId = p.ProductId AND lpc.rn = 1
         WHERE i.Quantity > 0
           AND (@WarehouseId IS NULL OR i.WarehouseId = @WarehouseId)
         ORDER BY CostValuation DESC, p.ProductName ASC`,
        params,
      );
      return res.recordset;
    }

    case 'low-stock': {
      const res = await query(
        `SELECT
           w.WarehouseName,
           c.CategoryName,
           b.BrandName,
           p.ProductName,
           p.Model,
           i.Quantity,
           i.MinStockQuantity,
           (i.MinStockQuantity - i.Quantity) AS Deficit
         FROM dbo.Inventory i
         INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
         INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
         INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
         INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
         WHERE i.Quantity <= i.MinStockQuantity
           AND p.IsActive = 1
           AND w.IsActive = 1
           AND (@WarehouseId IS NULL OR i.WarehouseId = @WarehouseId)
         ORDER BY Deficit DESC, p.ProductName ASC`,
        params,
      );
      return res.recordset;
    }

    case 'supplier-payables': {
      const res = await query(
        `SELECT
           s.SupplierId,
           s.SupplierName,
           s.Phone,
           COUNT(p.PurchaseId) AS PurchaseCount,
           ISNULL(SUM(p.TotalAmount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalPurchased,
           ISNULL(SUM(ISNULL(pay.PaidAmount, 0)), CAST(0.00 AS DECIMAL(12, 2))) AS TotalPaid,
           ISNULL(SUM(p.TotalAmount - ISNULL(pay.PaidAmount, 0)), CAST(0.00 AS DECIMAL(12, 2))) AS BalancePayable
         FROM dbo.Supplier s
         INNER JOIN dbo.Purchase p ON p.SupplierId = s.SupplierId AND p.Status <> N'Cancelled'
         OUTER APPLY (
           SELECT SUM(pm.Amount) AS PaidAmount
           FROM dbo.PurchasePayment pp
           INNER JOIN dbo.Payment pm ON pm.PaymentId = pp.PaymentId
           WHERE pp.PurchaseId = p.PurchaseId
         ) pay
         WHERE (@DateFrom IS NULL OR p.PurchaseDate >= @DateFrom)
           AND (@DateTo IS NULL OR p.PurchaseDate <= @DateTo)
         GROUP BY s.SupplierId, s.SupplierName, s.Phone
         HAVING COUNT(p.PurchaseId) > 0
         ORDER BY BalancePayable DESC, TotalPurchased DESC`,
        params,
      );
      return res.recordset;
    }

    case 'technician-performance': {
      const res = await query(
        `SELECT
           e.EmployeeId,
           (e.FirstName + N' ' + e.LastName) AS TechnicianName,
           COUNT(sa.ServiceAssignmentId) AS TotalAssignments,
           COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) AS CompletedAssignments,
           COUNT(CASE WHEN sa.AssignmentStatus IN (N'Assigned', N'InProgress') THEN 1 END) AS ActiveAssignments,
           COUNT(CASE WHEN sa.AssignmentStatus = N'Reassigned' THEN 1 END) AS ReassignedCount,
           ISNULL(SUM(CASE WHEN sa.AssignmentStatus = N'Completed' THEN so.ServiceCharges ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS CompletedOrderValue,
           RANK() OVER (ORDER BY COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) DESC) AS PerformanceRank
         FROM dbo.Employee e
         INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
         LEFT JOIN dbo.ServiceAssignment sa ON sa.EmployeeId = e.EmployeeId
           AND (@DateFrom IS NULL OR sa.AssignedDate >= @DateFrom)
           AND (@DateTo IS NULL OR sa.AssignedDate <= @DateTo)
         LEFT JOIN dbo.ServiceOrder so ON so.ServiceOrderId = sa.ServiceOrderId
         WHERE r.RoleName = N'Technician'
         GROUP BY e.EmployeeId, e.FirstName, e.LastName
         HAVING COUNT(sa.ServiceAssignmentId) >= 0
         ORDER BY PerformanceRank ASC, TechnicianName ASC`,
        params,
      );
      return res.recordset;
    }

    case 'profit-summary': {
      const res = await query(
        `WITH LatestProductCost AS (
           SELECT
             pd.ProductId,
             pd.UnitCost,
             ROW_NUMBER() OVER (
               PARTITION BY pd.ProductId
               ORDER BY p.PurchaseDate DESC, pd.PurchaseDetailId DESC
             ) AS rn
           FROM dbo.PurchaseDetail pd
           INNER JOIN dbo.Purchase p ON p.PurchaseId = pd.PurchaseId
           WHERE p.Status <> N'Cancelled'
         ),
         SaleLineCosted AS (
           SELECT
             s.SaleId,
             s.SaleType,
             sd.Subtotal AS LineRevenueSubtotal,
             CAST(sd.Quantity AS DECIMAL(12, 2)) * ISNULL(lpc.UnitCost, CAST(0.00 AS DECIMAL(12, 2))) AS LineEstimatedCost
           FROM dbo.Sale s
           INNER JOIN dbo.SaleDetail sd ON sd.SaleId = s.SaleId
           LEFT JOIN LatestProductCost lpc ON lpc.ProductId = sd.ProductId AND lpc.rn = 1
           WHERE s.Status = N'Confirmed'
             AND (@DateFrom IS NULL OR s.SaleDate >= @DateFrom)
             AND (@DateTo IS NULL OR s.SaleDate <= @DateTo)
         )
         SELECT
           SaleType,
           COUNT(DISTINCT SaleId) AS ConfirmedSaleCount,
           ISNULL(SUM(LineRevenueSubtotal), CAST(0.00 AS DECIMAL(12, 2))) AS SalesSubtotal,
           ISNULL(SUM(LineEstimatedCost), CAST(0.00 AS DECIMAL(12, 2))) AS EstimatedCogs,
           ISNULL(SUM(LineRevenueSubtotal - LineEstimatedCost), CAST(0.00 AS DECIMAL(12, 2))) AS EstimatedGrossProfit
         FROM SaleLineCosted
         GROUP BY SaleType`,
        params,
      );
      return res.recordset;
    }

    case 'slow-moving-stock': {
      const res = await query(
        `SELECT
           p.ProductId,
           p.ProductName,
           p.Model,
           b.BrandName,
           c.CategoryName,
           SUM(i.Quantity) AS QuantityOnHand,
           MAX(i.LastUpdatedAt) AS LastStockUpdate
         FROM dbo.Inventory i
         INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
         INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
         INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
         WHERE p.IsActive = 1
           AND (@WarehouseId IS NULL OR i.WarehouseId = @WarehouseId)
           AND NOT EXISTS (
             SELECT 1
             FROM dbo.SaleDetail sd
             INNER JOIN dbo.Sale s ON s.SaleId = sd.SaleId
             WHERE sd.ProductId = p.ProductId
               AND s.Status = N'Confirmed'
               AND s.SaleDate >= DATEADD(DAY, -@SlowMovingDays, SYSUTCDATETIME())
           )
         GROUP BY p.ProductId, p.ProductName, p.Model, b.BrandName, c.CategoryName
         HAVING SUM(i.Quantity) > 0
         ORDER BY QuantityOnHand DESC, p.ProductName ASC`,
        params,
      );
      return res.recordset;
    }
  }
}
