/* =====================================================================
   04_reports.sql  (idempotent read-only analytical report queries)
   Demonstrates: multi-table JOINs, LEFT JOIN, GROUP BY + HAVING,
   subqueries & NOT EXISTS, CTEs, and window functions (RANK / SUM OVER / ROW_NUMBER).
   No DROP TABLE / ALTER TABLE / TRUNCATE / DELETE / UPDATE.
   ===================================================================== */
USE [HVAC_Management];
GO

/* =====================================================================
   R1. Sales by Period with Running Cumulative Revenue
   Concepts: GROUP BY, Window Function (SUM() OVER ORDER BY)
   ===================================================================== */
WITH MonthlySales AS (
  SELECT
    FORMAT(s.SaleDate, 'yyyy-MM') AS Period,
    COUNT(*) AS OrderCount,
    SUM(s.Subtotal) AS SubtotalAmount,
    SUM(s.DiscountAmount) AS DiscountAmount,
    SUM(s.TaxAmount) AS TaxAmount,
    SUM(s.TotalAmount) AS TotalRevenue
  FROM dbo.Sale s
  WHERE s.Status = N'Confirmed'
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
ORDER BY Period ASC;
GO

/* =====================================================================
   R2. Top Selling Products Ranked by Revenue
   Concepts: Multi-table INNER JOIN, GROUP BY, Window Function (RANK() OVER)
   ===================================================================== */
SELECT TOP 25
  RANK() OVER (ORDER BY SUM(sd.Subtotal) DESC, SUM(sd.Quantity) DESC) AS SalesRank,
  p.ProductId,
  p.ProductName,
  p.Model,
  b.BrandName,
  c.CategoryName,
  SUM(sd.Quantity) AS UnitsSold,
  SUM(sd.Subtotal) AS TotalSalesAmount,
  AVG(sd.UnitPrice) AS AvgSellingPrice
FROM dbo.SaleDetail sd
INNER JOIN dbo.Sale s ON s.SaleId = sd.SaleId
INNER JOIN dbo.Product p ON p.ProductId = sd.ProductId
INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
WHERE s.Status = N'Confirmed'
GROUP BY p.ProductId, p.ProductName, p.Model, b.BrandName, c.CategoryName
ORDER BY SalesRank ASC;
GO

/* =====================================================================
   R3. Customer Sales & Receivables Aging Summary
   Concepts: LEFT JOIN, Subquery/OUTER APPLY, GROUP BY + HAVING, RANK() OVER
   ===================================================================== */
SELECT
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
GROUP BY c.CustomerId, c.FirstName, c.LastName, c.Type, wsc.BusinessName
HAVING SUM(s.TotalAmount) > 0
ORDER BY TotalReceivable DESC, TotalBilled DESC;
GO

/* =====================================================================
   R4. Inventory Stock Valuation by Warehouse & Product
   Concepts: CTE, ROW_NUMBER() OVER, Multi-table JOIN, Retail vs Cost Margin
   ===================================================================== */
WITH LatestProductCost AS (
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
ORDER BY CostValuation DESC, p.ProductName ASC;
GO

/* =====================================================================
   R5. Low-Stock Replenishment Report
   Concepts: View (dbo.vw_LowStock), Multi-table JOIN
   ===================================================================== */
SELECT
  WarehouseName,
  CategoryName,
  BrandName,
  ProductName,
  Model,
  Quantity,
  MinStockQuantity,
  Deficit,
  LastUpdatedAt
FROM dbo.vw_LowStock
ORDER BY Deficit DESC, ProductName ASC;
GO

/* =====================================================================
   R6. Supplier Payables Report
   Concepts: LEFT JOIN, Subquery, GROUP BY + HAVING
   ===================================================================== */
SELECT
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
GROUP BY s.SupplierId, s.SupplierName, s.Phone
HAVING COUNT(p.PurchaseId) > 0
ORDER BY BalancePayable DESC, TotalPurchased DESC;
GO

/* =====================================================================
   R7. Technician Service Performance Report
   Concepts: Multi-table JOIN, LEFT JOIN, GROUP BY + HAVING, RANK() OVER
   ===================================================================== */
SELECT
  e.EmployeeId,
  (e.FirstName + N' ' + e.LastName) AS TechnicianName,
  ISNULL(e.IsActive, 1) AS IsActive,
  COUNT(sa.ServiceAssignmentId) AS TotalAssignments,
  COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) AS CompletedAssignments,
  COUNT(CASE WHEN sa.AssignmentStatus IN (N'Assigned', N'InProgress') THEN 1 END) AS ActiveAssignments,
  COUNT(CASE WHEN sa.AssignmentStatus = N'Reassigned' THEN 1 END) AS ReassignedCount,
  ISNULL(SUM(CASE WHEN sa.AssignmentStatus = N'Completed' THEN so.ServiceCharges ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS CompletedOrderValue,
  RANK() OVER (ORDER BY COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) DESC) AS PerformanceRank
FROM dbo.Employee e
INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
LEFT JOIN dbo.ServiceAssignment sa ON sa.EmployeeId = e.EmployeeId
LEFT JOIN dbo.ServiceOrder so ON so.ServiceOrderId = sa.ServiceOrderId
WHERE r.RoleName = N'Technician'
GROUP BY e.EmployeeId, e.FirstName, e.LastName, e.IsActive
HAVING COUNT(sa.ServiceAssignmentId) >= 0
ORDER BY PerformanceRank ASC, TechnicianName ASC;
GO

/* =====================================================================
   R8. CTE-Based Profit Summary by Month & SaleType
   Concepts: CTE, ROW_NUMBER() OVER, Multi-table JOIN, Window SUM() OVER
   ===================================================================== */
WITH LatestProductCost AS (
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
)
SELECT
  SaleType,
  COUNT(DISTINCT SaleId) AS ConfirmedSaleCount,
  ISNULL(SUM(LineRevenueSubtotal), CAST(0.00 AS DECIMAL(12, 2))) AS SalesSubtotal,
  ISNULL(SUM(LineEstimatedCost), CAST(0.00 AS DECIMAL(12, 2))) AS EstimatedCogs,
  ISNULL(SUM(LineRevenueSubtotal - LineEstimatedCost), CAST(0.00 AS DECIMAL(12, 2))) AS EstimatedGrossProfit
FROM SaleLineCosted
GROUP BY SaleType;
GO

/* =====================================================================
   R9. Slow-Moving / Dormant Stock Report (No Confirmed Sale in Last 60 Days)
   Concepts: Subquery with NOT EXISTS, Multi-table JOIN, GROUP BY + HAVING
   ===================================================================== */
SELECT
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
  AND NOT EXISTS (
    SELECT 1
    FROM dbo.SaleDetail sd
    INNER JOIN dbo.Sale s ON s.SaleId = sd.SaleId
    WHERE sd.ProductId = p.ProductId
      AND s.Status = N'Confirmed'
      AND s.SaleDate >= DATEADD(DAY, -60, SYSUTCDATETIME())
  )
GROUP BY p.ProductId, p.ProductName, p.Model, b.BrandName, c.CategoryName
HAVING SUM(i.Quantity) > 0
ORDER BY QuantityOnHand DESC, p.ProductName ASC;
GO
