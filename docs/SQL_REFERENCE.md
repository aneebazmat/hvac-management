# SQL Reference — HVAC Management System

> **Rule:** Every seed section, view, stored procedure, index, and report query added in `/backend/sql/` must be documented here with one line explaining what it does and which module/feature uses it.  
> **Status:** Complete through M10 (`00_seed_reference_data.sql`, `01_views.sql`, `02_stored_procedures.sql`, `03_indexes.sql`, `04_reports.sql`, and `05_media_and_settings.sql` all verified and applied to `HVAC_Management`).

---

## 1. `backend/sql/00_seed_reference_data.sql`

*(Applied to `HVAC_Management` after user review & OK.)*

| Section / Object | Type | What It Does | Used By Module / Feature |
|---|---|---|---|
| `dbo.Role` seed (5 rows) | Seed `INSERT` | Inserts `Administrator`, `Manager`, `Sales Staff`, `InventoryStaff`, `Technician` idempotently. | M1 Auth, RBAC & Employees |
| `dbo.ServiceType` seed (4 rows) | Seed `INSERT` | Inserts `Installation`, `Repairing`, `Maintenance`, `Inspection` with default charges `0`. | M8 Service Orders |
| `dbo.Brand` seed (12 rows) | Seed `INSERT` | Inserts 12 standard HVAC brands (`Super General`, `O General`, `Midea`, `Gree`, etc.). | M2 Product Catalog |
| `dbo.Category` seed (7 rows) | Seed `INSERT` | Inserts 7 broad product categories (`Air Conditioner`, `Refrigerator`, `Washing Machine`, `Microwave Oven`, `Spare Parts`, `Installation Consumables`, `Gas & Brazing`). | M2 Product Catalog |
| `dbo.Warehouse` seed (1 row) | Seed `INSERT` | Inserts default `Main Shop` warehouse location. | M4 Warehouses & M5 Inventory |

---

## 2. `backend/sql/01_views.sql`

*(Applied to `HVAC_Management`; M5–M9 views are additionally listed in the registry below.)*

| View Name | Type | What It Does | Used By Module / Feature |
|---|---|---|---|
| `dbo.vw_ProductCatalog` | View | Joins `Product`, `Brand`, `Category`, and `LEFT JOIN`s `AC`, `Refrigerator`, `WashingMachine`, `Microwave` with derived `ProductKind`. | M2 Product Catalog (products list & lookup) |
| `dbo.vw_CustomerDirectory` | View | Joins `Customer` with `LEFT JOIN dbo.WholeSaleCustomer` and normalizes nullable `IsActive`. | M3 Customers (directory & lookup) |

---

## 3. `backend/sql/02_stored_procedures.sql`

*(Applied to `HVAC_Management` — 8 stored procedures registered in the M5–M10 object table below.)*

| Procedure Name | Type | What It Does | Used By Module / Feature |
|---|---|---|---|
| `dbo.sp_AdjustStock` .. `dbo.sp_AssignTechnician` | Stored Procedures | See complete M5–M10 registry below (`8` procedures total). | M5–M9 |

---

## 4. `backend/sql/03_indexes.sql`

*(Applied to `HVAC_Management` — 11 nonclustered indexes total; M5–M9 indexes are registered below.)*

| Index Name | Table | What It Does | Used By Module / Feature |
|---|---|---|---|
| `IX_Supplier_IsActive_SupplierName` | `dbo.Supplier` | Covers `(IsActive, SupplierName)` with `ContactPersonName, Phone, Email` for supplier directory searches. | M4 Suppliers |

---

## 5. `backend/sql/04_reports.sql`

*(Applied to `HVAC_Management` — 9 analytical report queries `R1`–`R9` registered in the table below.)*

| Query ID / Name | SQL Techniques | What It Does | Used By Module / Feature |
|---|---|---|---|
| `R1`–`R9` | `JOIN`, `GROUP BY`, `HAVING`, `CTE`, `OUTER APPLY`, `NOT EXISTS`, Window Functions | See complete `R1: Sales by Period` .. `R9: Slow-Moving Stock` entries below. | M10 Dashboard & Reports |

---

### M5 Added SQL Objects (`01_views.sql`, `02_stored_procedures.sql`, `03_indexes.sql`)

| Object | File | Purpose | Used By |
| --- | --- | --- | --- |
| `dbo.vw_StockByWarehouse` | `backend/sql/01_views.sql` | Joins `Inventory`, `Warehouse`, `Product`, `Brand`, `Category` with computed `IsLowStock` flag. | M5 Inventory overview / Reporting |
| `dbo.vw_LowStock` | `backend/sql/01_views.sql` | Lists active products in active warehouses where `Quantity <= MinStockQuantity` with `Deficit`. | M5 Low-Stock Alerts & M10 Dashboard |
| `dbo.sp_AdjustStock` | `backend/sql/02_stored_procedures.sql` | Atomically adjusts `Inventory` (`In`/`Out`), guards against negative stock (`THROW 50005`), updates `LastUpdatedAt`, and logs an immutable `StockMovement` (`AdjustmentIn`/`AdjustmentOut`). | `POST /api/v1/inventory/adjustments` |
| `dbo.sp_TransferStock` | `backend/sql/02_stored_procedures.sql` | Atomically deducts source warehouse stock, upserts destination warehouse stock, and inserts paired `TransferOut` + `TransferIn` `StockMovement` rows. | `POST /api/v1/inventory/transfers` |
| `IX_StockMovement_ProductId_MovementDate` | `backend/sql/03_indexes.sql` | Speeds up product movement timeline and date-range audit queries. | M5 `GET /api/v1/stock-movements` |
| `IX_Inventory_WarehouseId` | `backend/sql/03_indexes.sql` | Covering index on `Inventory(WarehouseId, ProductId)` for per-warehouse stock tables. | M5 `GET /api/v1/inventory` |
| `dbo.vw_PurchaseBalance` | `backend/sql/01_views.sql` | Purchase header with computed `PaidAmount`, `DueAmount`, Supplier, Warehouse, and Employee names. | M6 `GET /api/v1/purchases` |
| `dbo.vw_SupplierPayables` | `backend/sql/01_views.sql` | Aggregated non-cancelled purchase count, total purchased, paid, and payable balance per supplier. | M6 `GET /api/v1/purchases/payables` |
| `dbo.sp_CreatePurchase` | `backend/sql/02_stored_procedures.sql` | Atomically creates `Purchase` + `PurchaseDetail`, receives stock into `Inventory` (`PurchaseIn` `StockMovement`), and creates `ProductUnit` + `PurchasedUnit` links. | M6 `POST /api/v1/purchases` |
| `dbo.sp_RecordPayment` | `backend/sql/02_stored_procedures.sql` | Shared transactional payment procedure preventing overpayment (`50012`), creating `Payment` + link row, and recalculating `Purchase.Status`. | M6/M7/M8/M9 Payments |
| `dbo.sp_CancelPurchase` | `backend/sql/02_stored_procedures.sql` | Cancels unpaid purchases whose units are still `InStock`, reverses stock via `AdjustmentOut` (`PurchaseCancel`), and retires linked serial units. | M6 `POST /api/v1/purchases/:id/cancel` |
| `IX_Purchase_SupplierId_PurchaseDate` | `backend/sql/03_indexes.sql` | Speeds up supplier purchase history and date-range procurement queries. | M6 `/purchases` & `/suppliers/[id]` |
| `IX_PurchasePayment_PurchaseId` | `backend/sql/03_indexes.sql` | Accelerates `SUM(Amount)` aggregation per purchase order. | M6 `vw_PurchaseBalance` & Payments |
| `dbo.vw_SaleBalance` | `backend/sql/01_views.sql` | Sale header with computed `PaidAmount`, `DueAmount`, `PaymentStatus`, Customer, Warehouse, and Employee names. | M7 `GET /api/v1/sales` |
| `dbo.vw_SalesSummary` | `backend/sql/01_views.sql` | Daily revenue and collection summary across Confirmed sales grouped by day and `SaleType`. | M7 / M10 Sales Analytics |
| `dbo.sp_ConfirmSale` | `backend/sql/02_stored_procedures.sql` | Atomically confirms a `Draft` sale, deducts warehouse `Inventory`, inserts `SaleOut` `StockMovement`, creates `SoldUnit` links, and marks serial `ProductUnit`s `Sold`. | M7 `POST /api/v1/sales/:id/confirm` |
| `dbo.sp_CancelSale` | `backend/sql/02_stored_procedures.sql` | Cancels `Draft` sales or unpaid `Confirmed` sales, restoring `Inventory` (`ReturnIn` `StockMovement`), resetting `ProductUnit`s to `InStock`, and removing `SoldUnit` links. | M7 `POST /api/v1/sales/:id/cancel` |
| `IX_Sale_CustomerId_SaleDate` | `backend/sql/03_indexes.sql` | Speeds up customer sales history and date-range invoice queries. | M7 `/sales` & `/customers/[id]` |
| `IX_SalePayment_SaleId` | `backend/sql/03_indexes.sql` | Accelerates `SUM(Amount)` payment aggregation per sale order. | M7 `vw_SaleBalance` & Payments |
| `dbo.vw_ServiceOrderOverview` | `backend/sql/01_views.sql` | Service order overview joining Customer, `ServiceType`, optional `ProductUnit`, active technician team (`STRING_AGG`), and paid/due balances. | M8 `/service-orders` |
| `dbo.vw_TechnicianWorkload` | `backend/sql/01_views.sql` | Active `Technician` employees with counts of `Assigned`, `InProgress`, and `Completed` assignments. | M8 Dispatch & Workload |
| `dbo.sp_AssignTechnician` | `backend/sql/02_stored_procedures.sql` | Atomically assigns `1..n` active `Technician` employees to an open `ServiceOrder` and transitions `Pending` -> `Assigned`. | M8 `POST /api/v1/service-orders/:id/assignments` |
| `IX_ServiceOrder_Status_ScheduleDate` | `backend/sql/03_indexes.sql` | Speeds up high-volume seasonal service dispatch board and schedule queries. | M8 `/service-orders` |
| `IX_ServiceAssignment_EmployeeId_Status` | `backend/sql/03_indexes.sql` | Accelerates technician assignment workload and per-technician job queries. | M8 Dispatch & Technician Filters |
| `dbo.vw_MoneyFlow` | `backend/sql/01_views.sql` | `UNION ALL` combining `Payment` (`Incoming`/`Outgoing`) and `Expense` (`Outgoing`) rows. | M9 Cash Flow / Audit |
| `dbo.vw_MonthlyProfit` | `backend/sql/01_views.sql` | Monthly estimated profit aggregating Confirmed sales subtotal/COGS, Completed service income, and Expenses. | M9 / M10 Profit Analytics |
| `M9 Profit CTE Query` | `backend/sql/04_reports.sql` | CTE (`LatestProductCost` + `ROW_NUMBER()` over `PurchaseDetail`) computing Confirmed sales margin by `SaleType`. | M9 / M10 Analytical Reports |
| `IX_Payment_Date_Type_Direction` | `backend/sql/03_indexes.sql` | Accelerates unified payment ledger & cash-flow aggregations. | M9 `/finance` & `/payments` |
| `IX_Expense_Date_Category` | `backend/sql/03_indexes.sql` | Accelerates operating expense queries & category chip totals. | M9 `/finance` & `/expenses` |
| `R1: Sales by Period` | `backend/sql/04_reports.sql` | Monthly Confirmed sales revenue with running cumulative sum (`SUM() OVER`, `CTE`, `GROUP BY`). | M10 `/reports` (`sales-by-period`) & Dashboard |
| `R2: Top Selling Products` | `backend/sql/04_reports.sql` | Ranks Confirmed product sales (`Multi-table INNER JOIN`, `GROUP BY`, `RANK() OVER`). | M10 `/reports` (`sales-by-product`) & Dashboard |
| `R3: Customer Receivables` | `backend/sql/04_reports.sql` | Customer billing, collected payments, and due rank (`LEFT JOIN`, `OUTER APPLY`, `GROUP BY + HAVING`, `RANK() OVER`). | M10 `/reports` (`customer-receivables`) & Dashboard |
| `R4: Stock Valuation` | `backend/sql/04_reports.sql` | Values warehouse stock using latest `PurchaseDetail.UnitCost` (`CTE`, `ROW_NUMBER() OVER`, `LEFT JOIN`). | M10 `/reports` (`stock-valuation`) |
| `R5: Low-Stock Replenishment` | `backend/sql/04_reports.sql` | Active items at/below minimum stock (`dbo.vw_LowStock`, `INNER JOIN`). | M10 `/reports` (`low-stock`) & Dashboard |
| `R6: Supplier Payables` | `backend/sql/04_reports.sql` | Non-cancelled supplier purchases, paid totals, and payables (`INNER JOIN`, `OUTER APPLY`, `GROUP BY + HAVING`). | M10 `/reports` (`supplier-payables`) & Dashboard |
| `R7: Technician Performance` | `backend/sql/04_reports.sql` | Technician assignment completion metrics & rank (`LEFT JOIN`, `GROUP BY + HAVING`, `RANK() OVER`). | M10 `/reports` (`technician-performance`) & Dashboard |
| `R8: Sales Profit Summary` | `backend/sql/04_reports.sql` | Estimated gross profit by `SaleType` (`LatestProductCost` `CTE`, `ROW_NUMBER() OVER`, `LEFT JOIN`). | M10 `/reports` (`profit-summary`) & Finance |
| `R9: Slow-Moving Stock` | `backend/sql/04_reports.sql` | Positive stock with zero Confirmed sales in lookback days (`NOT EXISTS`, `INNER JOIN`, `GROUP BY + HAVING`). | M10 `/reports` (`slow-moving-stock`) |
| `dbo.MediaAsset` | `backend/sql/05_media_and_settings.sql` | Stores uploaded PNG/JPG/WEBP/GIF image binaries in SQL Server (`VARBINARY(MAX)`) with SHA-256 deduplication. | Media Upload & `/api/v1/media/assets/:id` |
| `IX_MediaAsset_Sha256` | `backend/sql/05_media_and_settings.sql` | Index on `(Sha256, MimeType)` to deduplicate identical uploaded images in `dbo.MediaAsset`. | `POST /api/v1/media/upload` |
| `dbo.ProductMedia` | `backend/sql/05_media_and_settings.sql` | Maps `ProductId` to `MediaAssetId` or `ImageUrl` without modifying `dbo.Product`. | M2 Catalog & Public Showcase |
| `dbo.ShopProfileSetting` | `backend/sql/05_media_and_settings.sql` | Singleton row storing editable shop name, address, phone, email, map embed URL, tax rate, and branding image URLs. | Settings (`/settings`) & Public Website |
| `dbo.EmployeeMedia` | `backend/sql/06_employee_media.sql` | Maps `EmployeeId` to `MediaAssetId` or `ImageUrl` without modifying `dbo.Employee`. | M1 Employees & `My Profile` Avatar Upload |
| `dbo.BlogPost` | `backend/sql/07_website_tables.sql` | Stores Dubai HVAC articles in SQL Server (eliminates local static blog JSON). | `/blog` & `/blog/[slug]` |
| `dbo.CustomerReview` | `backend/sql/07_website_tables.sql` | Stores verified customer ratings and testimonials in SQL Server. | Home / About Customer Reviews |
| `dbo.ContactInquiry` | `backend/sql/07_website_tables.sql` | Stores website contact form inquiries and follow-up status (`New`, `InReview`, `Resolved`) in SQL Server. | `/contact` & Inquiries Management |
| `dbo.SiteSlide` | `backend/sql/07_website_tables.sql` | Stores page-keyed public hero/showcase slides linked to `dbo.MediaAsset`. | `GET /api/v1/public/slides` & Public Sliders |
