/* =====================================================================
   03_indexes.sql  (idempotent: safe to run more than once)
   Non-clustered covering & lookup indexes for query performance.
   No DROP TABLE / ALTER TABLE / TRUNCATE / DELETE / UPDATE.
   ===================================================================== */
USE [HVAC_Management];
GO

/* M4: Filtered/covering index for active supplier directory searches */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_Supplier_IsActive_SupplierName'
    AND object_id = OBJECT_ID(N'dbo.Supplier')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_Supplier_IsActive_SupplierName]
  ON dbo.Supplier (IsActive, SupplierName)
  INCLUDE (ContactPersonName, Phone, Email);
END
GO

/* M5: Movement history index for product timeline queries */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_StockMovement_ProductId_MovementDate'
    AND object_id = OBJECT_ID(N'dbo.StockMovement')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_StockMovement_ProductId_MovementDate]
  ON dbo.StockMovement (ProductId, MovementDate DESC)
  INCLUDE (WarehouseId, MovementType, Quantity, CauseType, CauseId, EmployeeResponsibleId);
END
GO

/* M5: Warehouse stock lookup covering index */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_Inventory_WarehouseId'
    AND object_id = OBJECT_ID(N'dbo.Inventory')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_Inventory_WarehouseId]
  ON dbo.Inventory (WarehouseId, ProductId)
  INCLUDE (Quantity, MinStockQuantity, LastUpdatedAt);
END
GO

/* M6: Purchase lookup by supplier & date */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_Purchase_SupplierId_PurchaseDate'
    AND object_id = OBJECT_ID(N'dbo.Purchase')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_Purchase_SupplierId_PurchaseDate]
  ON dbo.Purchase (SupplierId, PurchaseDate DESC)
  INCLUDE (WarehouseId, TotalAmount, Status);
END
GO

/* M6: Fast payment aggregation per purchase */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_PurchasePayment_PurchaseId'
    AND object_id = OBJECT_ID(N'dbo.PurchasePayment')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_PurchasePayment_PurchaseId]
  ON dbo.PurchasePayment (PurchaseId);
END
GO

/* M7: Sale lookup by customer & date */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_Sale_CustomerId_SaleDate'
    AND object_id = OBJECT_ID(N'dbo.Sale')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_Sale_CustomerId_SaleDate]
  ON dbo.Sale (CustomerId, SaleDate DESC)
  INCLUDE (WarehouseId, SaleType, TotalAmount, Status);
END
GO

/* M7: Fast payment aggregation per sale */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_SalePayment_SaleId'
    AND object_id = OBJECT_ID(N'dbo.SalePayment')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_SalePayment_SaleId]
  ON dbo.SalePayment (SaleId);
END
GO

/* M8: Seasonal dispatch board & schedule lookup index */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_ServiceOrder_Status_ScheduleDate'
    AND object_id = OBJECT_ID(N'dbo.ServiceOrder')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_ServiceOrder_Status_ScheduleDate]
  ON dbo.ServiceOrder (Status, ScheduleDate DESC, OrderDate DESC)
  INCLUDE (CustomerId, ServiceTypeId, ServiceCharges);
END
GO

/* M8: Technician assignment workload & My Jobs lookup */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_ServiceAssignment_EmployeeId_Status'
    AND object_id = OBJECT_ID(N'dbo.ServiceAssignment')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_ServiceAssignment_EmployeeId_Status]
  ON dbo.ServiceAssignment (EmployeeId, AssignmentStatus)
  INCLUDE (ServiceOrderId, AssignedDate, CompletionDate);
END
GO

/* M9: Payment ledger & cash-flow lookup index */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_Payment_Date_Type_Direction'
    AND object_id = OBJECT_ID(N'dbo.Payment')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_Payment_Date_Type_Direction]
  ON dbo.Payment (PaymentDate DESC, Type, PaymentDirection)
  INCLUDE (Amount, PaymentMethod, EmployeeResponsibleId, ReferenceNumber);
END
GO

/* M9: Operating expense summary lookup index */
IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = N'IX_Expense_Date_Category'
    AND object_id = OBJECT_ID(N'dbo.Expense')
)
BEGIN
  CREATE NONCLUSTERED INDEX [IX_Expense_Date_Category]
  ON dbo.Expense (ExpenseDate DESC, ExpenseCategory)
  INCLUDE (Amount, PaymentMethod, EmployeeId, Description);
END
GO
