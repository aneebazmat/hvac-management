/* =====================================================================
   01_views.sql  (idempotent: safe to run more than once)
   Read-only SQL views supporting product catalog and analytical reports.
   No DROP TABLE / ALTER TABLE / TRUNCATE / DELETE / UPDATE.
   ===================================================================== */
USE [HVAC_Management];
GO

/* M2: Unified product catalog view joining Brand, Category, and all 4 appliance subtypes. */
CREATE OR ALTER VIEW dbo.vw_ProductCatalog
AS
SELECT
  p.ProductId,
  p.CategoryId,
  c.CategoryName,
  c.IsActive AS CategoryIsActive,
  p.BrandId,
  b.BrandName,
  b.IsActive AS BrandIsActive,
  p.ProductName,
  p.Model,
  p.UnitOfMeasure,
  p.RetailPrice,
  p.WholeSalePrice,
  p.IsSerialTracked,
  p.IsActive,
  CASE
    WHEN ac.ProductId IS NOT NULL THEN N'AC'
    WHEN rf.ProductId IS NOT NULL THEN N'Refrigerator'
    WHEN wm.ProductId IS NOT NULL THEN N'WashingMachine'
    WHEN mw.ProductId IS NOT NULL THEN N'Microwave'
    ELSE N'None'
  END AS ProductKind,
  ac.ACType,
  ac.CoolingCapacity,
  ac.RefrigerantType,
  ac.IsInverter AS ACIsInverter,
  rf.StorageCapacity,
  rf.IsInverter AS RefrigeratorIsInverter,
  wm.LoadCapacity,
  wm.IsInverter AS WashingMachineIsInverter,
  mw.VolumeCapacity,
  mw.PowerOutputWatts
FROM dbo.Product p
INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
LEFT JOIN dbo.AC ac ON ac.ProductId = p.ProductId
LEFT JOIN dbo.Refrigerator rf ON rf.ProductId = p.ProductId
LEFT JOIN dbo.WashingMachine wm ON wm.ProductId = p.ProductId
LEFT JOIN dbo.Microwave mw ON mw.ProductId = p.ProductId;
GO

/* M3: Unified customer directory view joining Customer with optional WholeSaleCustomer details. */
CREATE OR ALTER VIEW dbo.vw_CustomerDirectory
AS
SELECT
  c.CustomerId,
  c.FirstName,
  c.LastName,
  c.Email,
  c.Phone,
  c.Address,
  c.Type,
  ISNULL(c.IsActive, 1) AS IsActive,
  w.BusinessName,
  w.TaxOrRegistrationNumber
FROM dbo.Customer c
LEFT JOIN dbo.WholeSaleCustomer w ON w.CustomerId = c.CustomerId;
GO

/* M5: Per-warehouse inventory levels joined with warehouse, product, brand, and category. */
CREATE OR ALTER VIEW dbo.vw_StockByWarehouse
AS
SELECT
  i.InventoryId,
  i.WarehouseId,
  w.WarehouseName,
  w.WarehouseLocation,
  w.IsActive AS WarehouseIsActive,
  i.ProductId,
  p.ProductName,
  p.Model,
  p.UnitOfMeasure,
  p.RetailPrice,
  p.WholeSalePrice,
  p.IsSerialTracked,
  p.IsActive AS ProductIsActive,
  p.BrandId,
  b.BrandName,
  p.CategoryId,
  c.CategoryName,
  i.Quantity,
  i.MinStockQuantity,
  CASE
    WHEN i.Quantity <= i.MinStockQuantity THEN CAST(1 AS BIT)
    ELSE CAST(0 AS BIT)
  END AS IsLowStock,
  i.LastUpdatedAt
FROM dbo.Inventory i
INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId;
GO

/* M5: Active products at or below their minimum stock threshold per active warehouse. */
CREATE OR ALTER VIEW dbo.vw_LowStock
AS
SELECT
  i.InventoryId,
  i.WarehouseId,
  w.WarehouseName,
  i.ProductId,
  p.ProductName,
  p.Model,
  p.UnitOfMeasure,
  b.BrandName,
  c.CategoryName,
  i.Quantity,
  i.MinStockQuantity,
  (i.MinStockQuantity - i.Quantity) AS Deficit,
  i.LastUpdatedAt
FROM dbo.Inventory i
INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
WHERE i.Quantity <= i.MinStockQuantity
  AND p.IsActive = 1
  AND w.IsActive = 1;
GO

/* M6: Purchase header balances joining Purchase, Supplier, Warehouse, Employee, and PurchasePayment totals. */
CREATE OR ALTER VIEW dbo.vw_PurchaseBalance
AS
SELECT
  p.PurchaseId,
  p.SupplierId,
  s.SupplierName,
  p.WarehouseId,
  w.WarehouseName,
  p.EmployeeId,
  (e.FirstName + N' ' + e.LastName) AS EmployeeName,
  p.PurchaseDate,
  p.SupplierInvoiceNumber,
  p.TotalAmount,
  ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))) AS PaidAmount,
  CASE
    WHEN p.Status = N'Cancelled' THEN CAST(0.00 AS DECIMAL(12, 2))
    ELSE (p.TotalAmount - ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))))
  END AS DueAmount,
  p.Status,
  p.Remarks,
  p.CreatedAt
FROM dbo.Purchase p
INNER JOIN dbo.Supplier s ON s.SupplierId = p.SupplierId
INNER JOIN dbo.Warehouse w ON w.WarehouseId = p.WarehouseId
INNER JOIN dbo.Employee e ON e.EmployeeId = p.EmployeeId
OUTER APPLY (
  SELECT SUM(pm.Amount) AS PaidAmount
  FROM dbo.PurchasePayment pp
  INNER JOIN dbo.Payment pm ON pm.PaymentId = pp.PaymentId
  WHERE pp.PurchaseId = p.PurchaseId
) pay;
GO

/* M6: Supplier payables summary across non-cancelled purchases. */
CREATE OR ALTER VIEW dbo.vw_SupplierPayables
AS
SELECT
  s.SupplierId,
  s.SupplierName,
  s.Phone,
  ISNULL(s.IsActive, 1) AS IsActive,
  COUNT(CASE WHEN vb.Status <> N'Cancelled' THEN 1 END) AS PurchaseCount,
  ISNULL(SUM(CASE WHEN vb.Status <> N'Cancelled' THEN vb.TotalAmount ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS TotalPurchased,
  ISNULL(SUM(CASE WHEN vb.Status <> N'Cancelled' THEN vb.PaidAmount ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS TotalPaid,
  ISNULL(SUM(CASE WHEN vb.Status <> N'Cancelled' THEN vb.DueAmount ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS TotalDue
FROM dbo.Supplier s
LEFT JOIN dbo.vw_PurchaseBalance vb ON vb.SupplierId = s.SupplierId
GROUP BY s.SupplierId, s.SupplierName, s.Phone, s.IsActive;
GO

/* M7: Sale balance view showing totals, collected payments, due balance, and computed payment status. */
CREATE OR ALTER VIEW dbo.vw_SaleBalance
AS
SELECT
  s.SaleId,
  s.CustomerId,
  (c.FirstName + N' ' + c.LastName) AS CustomerName,
  c.Type AS CustomerType,
  s.WarehouseId,
  w.WarehouseName,
  s.EmployeeId,
  (e.FirstName + N' ' + e.LastName) AS EmployeeName,
  s.SaleDate,
  s.SaleType,
  s.Subtotal,
  s.DiscountAmount,
  s.TaxAmount,
  s.TotalAmount,
  ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))) AS PaidAmount,
  CASE
    WHEN s.Status = N'Cancelled' THEN CAST(0.00 AS DECIMAL(12, 2))
    ELSE (s.TotalAmount - ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))))
  END AS DueAmount,
  CASE
    WHEN s.Status = N'Cancelled' THEN N'Cancelled'
    WHEN ISNULL(pay.PaidAmount, 0) >= s.TotalAmount AND s.TotalAmount > 0 THEN N'Paid'
    WHEN ISNULL(pay.PaidAmount, 0) > 0 THEN N'Partially Paid'
    WHEN s.TotalAmount = 0 AND s.Status = N'Confirmed' THEN N'Paid'
    ELSE N'Unpaid'
  END AS PaymentStatus,
  s.Status,
  s.Remarks
FROM dbo.Sale s
INNER JOIN dbo.Customer c ON c.CustomerId = s.CustomerId
INNER JOIN dbo.Warehouse w ON w.WarehouseId = s.WarehouseId
INNER JOIN dbo.Employee e ON e.EmployeeId = s.EmployeeId
OUTER APPLY (
  SELECT SUM(pm.Amount) AS PaidAmount
  FROM dbo.SalePayment sp
  INNER JOIN dbo.Payment pm ON pm.PaymentId = sp.PaymentId
  WHERE sp.SaleId = s.SaleId
) pay;
GO

/* M7: Daily sales summary for Confirmed sales grouped by day and SaleType. */
CREATE OR ALTER VIEW dbo.vw_SalesSummary
AS
SELECT
  CAST(vb.SaleDate AS DATE) AS SaleDay,
  vb.SaleType,
  COUNT(*) AS OrderCount,
  ISNULL(SUM(vb.Subtotal), CAST(0.00 AS DECIMAL(12, 2))) AS TotalSubtotal,
  ISNULL(SUM(vb.DiscountAmount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalDiscount,
  ISNULL(SUM(vb.TaxAmount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalTax,
  ISNULL(SUM(vb.TotalAmount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalRevenue,
  ISNULL(SUM(vb.PaidAmount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalCollected
FROM dbo.vw_SaleBalance vb
WHERE vb.Status = N'Confirmed'
GROUP BY CAST(vb.SaleDate AS DATE), vb.SaleType;
GO

/* M8: Service order overview joining customer, service type, unit, assigned technicians, and payment totals. */
CREATE OR ALTER VIEW dbo.vw_ServiceOrderOverview
AS
SELECT
  so.ServiceOrderId,
  so.CustomerId,
  (c.FirstName + N' ' + c.LastName) AS CustomerName,
  c.Phone AS CustomerPhone,
  so.ServiceTypeId,
  st.ServiceName,
  so.ProductUnitId,
  pu.SerialNumber AS UnitSerialNumber,
  pr.ProductName AS UnitProductName,
  so.CreatedByEmployeeId,
  so.OrderDate,
  so.ScheduleDate,
  so.ServiceAddress,
  so.Status,
  so.ServiceCharges,
  ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))) AS PaidAmount,
  CASE
    WHEN so.Status = N'Cancelled' THEN CAST(0.00 AS DECIMAL(12, 2))
    ELSE (so.ServiceCharges - ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))))
  END AS DueAmount,
  CASE
    WHEN so.Status = N'Cancelled' THEN N'Cancelled'
    WHEN ISNULL(pay.PaidAmount, 0) >= so.ServiceCharges AND so.ServiceCharges > 0 THEN N'Paid'
    WHEN ISNULL(pay.PaidAmount, 0) > 0 THEN N'Partially Paid'
    WHEN so.ServiceCharges = 0 AND so.Status = N'Completed' THEN N'Paid'
    ELSE N'Unpaid'
  END AS PaymentStatus,
  team.AssignedTeam,
  ISNULL(team.ActiveAssignmentCount, 0) AS ActiveAssignmentCount,
  so.ProblemDescription,
  so.CompletionNotes,
  so.WarrantyExpiryDate
FROM dbo.ServiceOrder so
INNER JOIN dbo.Customer c ON c.CustomerId = so.CustomerId
INNER JOIN dbo.ServiceType st ON st.ServiceTypeId = so.ServiceTypeId
LEFT JOIN dbo.ProductUnit pu ON pu.ProductUnitId = so.ProductUnitId
LEFT JOIN dbo.Product pr ON pr.ProductId = pu.ProductId
OUTER APPLY (
  SELECT SUM(pm.Amount) AS PaidAmount
  FROM dbo.ServiceOrderPayment sop
  INNER JOIN dbo.Payment pm ON pm.PaymentId = sop.PaymentId
  WHERE sop.ServiceOrderId = so.ServiceOrderId
) pay
OUTER APPLY (
  SELECT
    STRING_AGG(e.FirstName + N' ' + e.LastName, N', ') AS AssignedTeam,
    COUNT(*) AS ActiveAssignmentCount
  FROM dbo.ServiceAssignment sa
  INNER JOIN dbo.Employee e ON e.EmployeeId = sa.EmployeeId
  WHERE sa.ServiceOrderId = so.ServiceOrderId
    AND sa.AssignmentStatus IN (N'Assigned', N'InProgress')
) team;
GO

/* M8: Technician workload counts for dispatch planning. */
CREATE OR ALTER VIEW dbo.vw_TechnicianWorkload
AS
SELECT
  e.EmployeeId,
  (e.FirstName + N' ' + e.LastName) AS TechnicianName,
  ISNULL(e.IsActive, 1) AS IsActive,
  COUNT(CASE WHEN sa.AssignmentStatus = N'Assigned' THEN 1 END) AS AssignedCount,
  COUNT(CASE WHEN sa.AssignmentStatus = N'InProgress' THEN 1 END) AS InProgressCount,
  COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) AS CompletedCount
FROM dbo.Employee e
INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
LEFT JOIN dbo.ServiceAssignment sa ON sa.EmployeeId = e.EmployeeId
WHERE r.RoleName = N'Technician'
GROUP BY e.EmployeeId, e.FirstName, e.LastName, e.IsActive;
GO

/* M9: Unified cash inflow/outflow view combining Payment records and operating Expenses. */
CREATE OR ALTER VIEW dbo.vw_MoneyFlow
AS
SELECT
  N'Payment' AS FlowSource,
  p.PaymentId AS SourceId,
  p.PaymentDate AS FlowDate,
  p.PaymentDirection AS Direction,
  p.Type AS CategoryOrType,
  p.PaymentMethod,
  p.Amount,
  p.EmployeeResponsibleId AS EmployeeId,
  (e.FirstName + N' ' + e.LastName) AS EmployeeName,
  p.ReferenceNumber,
  COALESCE(
    CASE WHEN sp.SaleId IS NOT NULL THEN CONCAT(N'Sale INV-', sp.SaleId) END,
    CASE WHEN pp.PurchaseId IS NOT NULL THEN CONCAT(N'Purchase PO #', pp.PurchaseId) END,
    CASE WHEN sop.ServiceOrderId IS NOT NULL THEN CONCAT(N'Service SRV-', sop.ServiceOrderId) END,
    N'Standalone Payment'
  ) AS Description
FROM dbo.Payment p
INNER JOIN dbo.Employee e ON e.EmployeeId = p.EmployeeResponsibleId
LEFT JOIN dbo.SalePayment sp ON sp.PaymentId = p.PaymentId
LEFT JOIN dbo.PurchasePayment pp ON pp.PaymentId = p.PaymentId
LEFT JOIN dbo.ServiceOrderPayment sop ON sop.PaymentId = p.PaymentId

UNION ALL

SELECT
  N'Expense' AS FlowSource,
  ex.ExpenseId AS SourceId,
  ISNULL(ex.ExpenseDate, SYSUTCDATETIME()) AS FlowDate,
  N'Outgoing' AS Direction,
  ex.ExpenseCategory AS CategoryOrType,
  ex.PaymentMethod,
  ex.Amount,
  ex.EmployeeId,
  (e.FirstName + N' ' + e.LastName) AS EmployeeName,
  ex.ReferenceNumber,
  ex.Description
FROM dbo.Expense ex
INNER JOIN dbo.Employee e ON e.EmployeeId = ex.EmployeeId;
GO

/* M9: Monthly estimated profit combining Confirmed sales (using latest non-cancelled PurchaseDetail UnitCost), Completed service income, and Expenses. */
CREATE OR ALTER VIEW dbo.vw_MonthlyProfit
AS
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
MonthlySaleHeaders AS (
  SELECT
    FORMAT(s.SaleDate, 'yyyy-MM') AS YearMonth,
    SUM(s.Subtotal) AS ConfirmedSalesSubtotal,
    SUM(s.TotalAmount) AS ConfirmedSalesRevenue
  FROM dbo.Sale s
  WHERE s.Status = N'Confirmed'
  GROUP BY FORMAT(s.SaleDate, 'yyyy-MM')
),
MonthlySaleCosts AS (
  SELECT
    FORMAT(s.SaleDate, 'yyyy-MM') AS YearMonth,
    SUM(CAST(sd.Quantity AS DECIMAL(12, 2)) * ISNULL(lpc.UnitCost, CAST(0.00 AS DECIMAL(12, 2)))) AS EstimatedSalesCogs
  FROM dbo.Sale s
  INNER JOIN dbo.SaleDetail sd ON sd.SaleId = s.SaleId
  LEFT JOIN LatestProductCost lpc ON lpc.ProductId = sd.ProductId AND lpc.rn = 1
  WHERE s.Status = N'Confirmed'
  GROUP BY FORMAT(s.SaleDate, 'yyyy-MM')
),
MonthlyServices AS (
  SELECT
    FORMAT(so.OrderDate, 'yyyy-MM') AS YearMonth,
    SUM(so.ServiceCharges) AS CompletedServiceIncome
  FROM dbo.ServiceOrder so
  WHERE so.Status = N'Completed'
  GROUP BY FORMAT(so.OrderDate, 'yyyy-MM')
),
MonthlyExpenses AS (
  SELECT
    FORMAT(ISNULL(ex.ExpenseDate, SYSUTCDATETIME()), 'yyyy-MM') AS YearMonth,
    SUM(ex.Amount) AS TotalExpenses
  FROM dbo.Expense ex
  GROUP BY FORMAT(ISNULL(ex.ExpenseDate, SYSUTCDATETIME()), 'yyyy-MM')
),
AllMonths AS (
  SELECT YearMonth FROM MonthlySaleHeaders
  UNION
  SELECT YearMonth FROM MonthlyServices
  UNION
  SELECT YearMonth FROM MonthlyExpenses
)
SELECT
  m.YearMonth,
  ISNULL(mh.ConfirmedSalesSubtotal, CAST(0.00 AS DECIMAL(12, 2))) AS ConfirmedSalesSubtotal,
  ISNULL(mh.ConfirmedSalesRevenue, CAST(0.00 AS DECIMAL(12, 2))) AS ConfirmedSalesRevenue,
  ISNULL(mc.EstimatedSalesCogs, CAST(0.00 AS DECIMAL(12, 2))) AS EstimatedSalesCogs,
  CAST(
    ISNULL(mh.ConfirmedSalesSubtotal, 0.00) - ISNULL(mc.EstimatedSalesCogs, 0.00)
    AS DECIMAL(12, 2)
  ) AS EstimatedGrossProfit,
  ISNULL(msvc.CompletedServiceIncome, CAST(0.00 AS DECIMAL(12, 2))) AS CompletedServiceIncome,
  ISNULL(mex.TotalExpenses, CAST(0.00 AS DECIMAL(12, 2))) AS TotalExpenses,
  CAST(
    (ISNULL(mh.ConfirmedSalesSubtotal, 0.00) - ISNULL(mc.EstimatedSalesCogs, 0.00))
    + ISNULL(msvc.CompletedServiceIncome, 0.00)
    - ISNULL(mex.TotalExpenses, 0.00)
    AS DECIMAL(12, 2)
  ) AS EstimatedNetProfit
FROM AllMonths m
LEFT JOIN MonthlySaleHeaders mh ON mh.YearMonth = m.YearMonth
LEFT JOIN MonthlySaleCosts mc ON mc.YearMonth = m.YearMonth
LEFT JOIN MonthlyServices msvc ON msvc.YearMonth = m.YearMonth
LEFT JOIN MonthlyExpenses mex ON mex.YearMonth = m.YearMonth;
GO
