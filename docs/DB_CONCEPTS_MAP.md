# Database Concepts Map (Viva Reference) — HVAC Management System

This document maps every core relational & SQL Server database concept implemented in `HVAC_Management` to its exact table, SQL object, and application feature.

---

## 1. Normalization & Entity Integrity
- **3NF Schema Separation:** Lookup tables (`Role`, `Brand`, `Category`, `Warehouse`, `ServiceType`) are separated from transactional entities (`Purchase`, `Sale`, `ServiceOrder`) and line details (`PurchaseDetail`, `SaleDetail`).
- **Multi-Valued Attribute Decomposition:** `EmployeeAddress` and `EmployeePhoneNumber` normalize 1:N employee addresses and phone numbers out of `Employee`.

## 2. Supertype / Subtype Inheritance Patterns
1. **`Product` (Supertype) -> `AC`, `Refrigerator`, `WashingMachine`, `Microwave` (1:1 Subtypes):**
   - Implemented via shared primary key (`ProductId` PK + FK with `ON DELETE CASCADE` in subtype tables) in M2 (`backend/src/modules/catalog/`).
   - Non-appliance spare parts, copper piping, and refrigerants exist purely in `Product` (`ProductKind = 'None'`).
2. **`Employee` (Supertype) -> `LoginEmployee` (1:1 Optional Subtype):**
   - `Employee.Type` (`'Login'` | `'NonLogin'`) determines whether an employee has credentials in `LoginEmployee` (`Username`, `PasswordHash`, `LastLoginAt`). Implemented in M1.
3. **`Customer` (Supertype) -> `WholeSaleCustomer` (1:1 Optional Subtype):**
   - `Customer.Type` (`'Retail'` | `'Wholesale'`) governs `WholeSaleCustomer` (`BusinessName`, `TaxOrRegistrationNumber`) and unlocks `Wholesale` sale pricing in M3 & M7.
4. **`Payment` (Supertype) -> `PurchasePayment`, `SalePayment`, `ServiceOrderPayment` (1:1 Subtype Links):**
   - `Payment.Type` and `PaymentDirection` (`'Incoming'` | `'Outgoing'`) classify unified cash flow while link tables enforce exact foreign-key attachment to `Purchase`, `Sale`, or `ServiceOrder` (M6, M7, M8, M9).

## 3. Domain, Check, Unique & Referential Constraints
- **CHECK Constraints:**
  - `Role.RoleName` (`Administrator`, `Manager`, `Sales Staff`, `InventoryStaff`, `Technician`)
  - `AC.ACType` (8 fixed types), `AC.CoolingCapacity >= 0`, `Inventory.Quantity >= 0`, `Inventory.MinStockQuantity >= 0`
  - `StockMovement.MovementType` (`PurchaseIn`, `SaleOut`, `TransferIn`, `TransferOut`, `AdjustmentIn`, `AdjustmentOut`, `ReturnIn`) & `Quantity > 0`
  - `ProductUnit.UnitStatus` (`InStock`, `Sold`, `Returned`, `UnderRepair`, `Retired`) & `CK_ProductUnit_WarrantyDates` (`WarrantyEndDate >= WarrantyStartDate`)
  - `Sale.Status` (`Draft`, `Confirmed`, `Cancelled`), `Sale.SaleType` (`Retail`, `Wholesale`), `TotalAmount >= 0`
  - `Purchase.Status` (`Unpaid`, `Partially Paid`, `Paid`, `Cancelled`), `ServiceOrder.Status`, `ServiceAssignment.AssignmentStatus`, `CK_ServiceOrder_ScheduleDates`, `CK_ServiceAssignment_AssignmentDates`, `Expense.ExpenseCategory`
- **UNIQUE Constraints:** `Product (BrandId, Model)`, `Inventory (ProductId, WarehouseId)`, `ProductUnit.SerialNumber`, `LoginEmployee.Username`, `Brand.BrandName`, `Category.CategoryName`, `Warehouse.WarehouseName`, `Supplier.SupplierName`, `ServiceType.ServiceName`.
- **SQL Error Mapping (`backend/src/middleware/error.middleware.ts`):** Maps SQL Server `2627`/`2601` -> `409 DUPLICATE_RECORD`, `547` -> `409 REFERENCE_CONFLICT`, `515` -> `400 VALIDATION_ERROR`, and custom `THROW 50001+` -> `422 BUSINESS_RULE_VIOLATION`.

## 4. ACID Transactions & Row-Level Concurrency Locking
- **`SET XACT_ABORT ON` + `WITH (UPDLOCK, HOLDLOCK)`:** Prevents phantom reads, negative inventory races, and double-spending payments across concurrent requests.
- **T-SQL Stored Procedure Transactions (`backend/sql/02_stored_procedures.sql`):**
  - `dbo.sp_AdjustStock` (M5)
  - `dbo.sp_TransferStock` (M5 — dual `TransferOut` + `TransferIn` atomicity)
  - `dbo.sp_CreatePurchase` (M6 — order + lines + `Inventory` + `PurchaseIn` + `ProductUnit` + `PurchasedUnit`)
  - `dbo.sp_RecordPayment` (M6/M7/M8/M9 — overpayment guard + status recalculation)
  - `dbo.sp_CancelPurchase` (M6)
  - `dbo.sp_ConfirmSale` (M7 — `SaleOut` deduction + `SoldUnit` + warranty dates)
  - `dbo.sp_CancelSale` (M7 — `ReturnIn` restoration + unit restock)
  - `dbo.sp_AssignTechnician` (M8 — multi-tech assignment + `Pending -> Assigned`)
- **Node `mssql` Explicit Transactions (`withTransaction`):** M2 product + subtype creation/update, M3 customer + wholesale update, M7 `Draft` sale creation/replacement, M8 order cancellation & assignment status progression.

## 5. Views (`backend/sql/01_views.sql`)
- Catalog & Master Data: `dbo.vw_ProductCatalog`, `dbo.vw_CustomerDirectory`
- Inventory: `dbo.vw_StockByWarehouse`, `dbo.vw_LowStock`
- Procurement & Sales: `dbo.vw_PurchaseBalance`, `dbo.vw_SupplierPayables`, `dbo.vw_SaleBalance`, `dbo.vw_SalesSummary`
- Service Operations: `dbo.vw_ServiceOrderOverview`, `dbo.vw_TechnicianWorkload`
- Finance (`UNION ALL` & CTE): `dbo.vw_MoneyFlow`, `dbo.vw_MonthlyProfit`

## 6. Non-Clustered Covering & Filtered Indexes (`backend/sql/03_indexes.sql`)
- `IX_Supplier_IsActive_SupplierName`
- `IX_StockMovement_ProductId_MovementDate`, `IX_Inventory_WarehouseId`
- `IX_Purchase_SupplierId_PurchaseDate`, `IX_PurchasePayment_PurchaseId`
- `IX_Sale_CustomerId_SaleDate`, `IX_SalePayment_SaleId`
- `IX_ServiceOrder_Status_ScheduleDate`, `IX_ServiceAssignment_EmployeeId_Status` (seasonal peak performance)
- `IX_Payment_Date_Type_Direction`, `IX_Expense_Date_Category`

## 7. Analytical SQL Queries (`backend/sql/04_reports.sql` & `/api/v1/reports/:key`)
- **Multi-table `INNER JOIN`:** R2 Top Selling Products, R5 Low-Stock Replenishment
- **`LEFT JOIN` + `OUTER APPLY` Subquery:** R3 Customer Receivables, R6 Supplier Payables, R7 Technician Performance
- **`GROUP BY` + `HAVING`:** R3 (`HAVING SUM(TotalAmount) > 0`), R6 (`HAVING COUNT(PurchaseId) > 0`), R9 (`HAVING SUM(Quantity) > 0`)
- **`NOT EXISTS` Anti-Join Subquery:** R9 Slow-Moving / Dormant Stock (zero Confirmed sales in N days)
- **Common Table Expressions (CTEs):** R1 `MonthlySales`, R4 & R8 `LatestProductCost` / `SaleLineCosted`
- **Window Functions:**
  - `SUM(TotalRevenue) OVER (ORDER BY Period ASC ROWS UNBOUNDED PRECEDING)` (R1 cumulative revenue)
  - `RANK() OVER (...)` (R2 top products, R3 receivables rank, R7 technician rank)
  - `ROW_NUMBER() OVER (PARTITION BY ProductId ORDER BY PurchaseDate DESC, PurchaseDetailId DESC)` (R4 stock valuation & R8 profit COGS lookup)
