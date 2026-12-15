# API Documentation — HVAC Management System

> **Status:** Complete through M10 with full JWT + role-based authorization (`authenticate` + `authorizeRoles` + record/role scoping enabled across all operational endpoints; public showcase/booking endpoints remain public).  
> **Base URL (Local):** `http://localhost:4000/api/v1`

---

## 1. Authentication

- **Primary (Browser):** `httpOnly` cookie named `hvac_token` (`SameSite=Lax` in development; `SameSite=None; Secure` in production for cross-site frontend/API hosting), set on `POST /api/v1/auth/login` and cleared on `POST /api/v1/auth/logout`.
- **Cross-site deployment:** Set `CORS_ORIGIN` to the exact frontend origin (no trailing slash) and `NEXT_PUBLIC_API_URL` to the backend API URL. Cookie-authenticated write requests are also checked against the configured frontend origin. Some browsers block third-party cookies; same-site custom domains are more reliable.
- **Secondary (API Testing / CLI):** `Authorization: Bearer <jwt_token>` header.
- **Eligibility:** Only active employees (`Employee.IsActive = 1`, `Role.IsActive = 1`, `Employee.Type = 'Login'`) with a `LoginEmployee` record can authenticate.

---

## 2. Standard JSON Envelopes

### Success Response
```json
{
  "success": true,
  "data": {}
}
```

### Paginated List Response
Query parameters: `?page=1&pageSize=20&search=&sort=field:asc`
```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 0,
      "totalPages": 0
    }
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error description",
    "details": []
  }
}
```

---

## 3. Standard HTTP & Error Codes

| HTTP Status | Error Code | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Request body, params, or query failed Zod validation. |
| `401` | `UNAUTHORIZED` | Missing, expired, or invalid JWT / invalid login credentials. |
| `403` | `FORBIDDEN` | Authenticated user lacks required Role or resource ownership. |
| `404` | `NOT_FOUND` | Requested record does not exist. |
| `409` | `DUPLICATE_RECORD` | Unique constraint violation (e.g., `Username`, `SerialNumber`, `(BrandId, Model)`). |
| `409` | `REFERENCE_CONFLICT` | Foreign-key or state conflict prevents operation. |
| `422` | `BUSINESS_RULE_VIOLATION` | Domain constraint violated (e.g., insufficient stock, overpayment, invalid state transition). |
| `429` | `RATE_LIMITED` | Too many login attempts. |
| `500` | `INTERNAL_ERROR` | Unhandled server/database error (details hidden from client). |

---

## 4. Module Endpoints

### System
- `GET /api/v1/health` — Public. Executes `SELECT 1 AS ok` against SQL Server and returns `{ status, database, timestamp }`.

### M1 — Auth, Roles & Employees (Implemented)

| Method & Path | Access | Request / Query | Response `data` |
|---|---|---|---|
| `POST /api/v1/auth/login` | Public (rate-limited: 20 / 15min) | `{ username, password }` | `{ user: { employeeId, username, roleId, role, firstName, lastName, email }, token }` + sets `httpOnly` cookie |
| `POST /api/v1/auth/logout` | Public | — | `{ loggedOut: true }` (clears cookie) |
| `GET /api/v1/auth/me` | Authenticated | — | `EmployeeDetail` (own profile, avatar, addresses, phones) |
| `POST /api/v1/auth/me/avatar` | Authenticated | `{ fileName, dataUrl }` or `{ imageUrl: null }` | `{ imageUrl }` (stored in `dbo.MediaAsset` & `dbo.EmployeeMedia`) |
| `PATCH /api/v1/auth/change-password` | Authenticated | `{ currentPassword, newPassword }` | `{ passwordUpdated: true }` |
| `GET /api/v1/roles` | `Administrator`, `Manager` | — | `RoleRecord[]` |
| `GET /api/v1/employees` | `Administrator`, `Manager` | `?page&pageSize&search&sort&roleId&type&isActive` | `{ items: EmployeeSummary[], pagination }` |
| `GET /api/v1/employees/:id` | `Administrator`, `Manager`, `Technician` (own ID only) | `:id` | `EmployeeDetail` |
| `POST /api/v1/employees` | `Administrator` | `{ roleId, firstName, lastName, email?, hireDate, salary, isActive?, type, username?, password?, addresses[], phones[] }` | `EmployeeDetail` (`201`) |
| `PATCH /api/v1/employees/:id` | `Administrator` | Partial employee update + optional `addresses[]` / `phones[]` | `EmployeeDetail` |
| `PATCH /api/v1/employees/:id/reset-password` | `Administrator` | `{ newPassword }` | `{ passwordReset: true }` |
| `DELETE /api/v1/employees/:id` | `Administrator` | `:id` (`?permanent=true` for hard delete) | `{ deactivated: true }` or `{ deleted: true, employeeId }` (`409` if linked history) |

### M2 — Product Catalog (Implemented)

| Method & Path | Access | Request / Query | Response `data` |
|---|---|---|---|
| `GET /api/v1/brands` | All 5 roles | `?page&pageSize&search&sort&isActive` | `{ items: BrandRecord[], pagination }` |
| `GET /api/v1/brands/:id` | All 5 roles | `:id` | `BrandRecord` |
| `POST /api/v1/brands` | `Administrator`, `Manager`, `InventoryStaff` | `{ brandName, isActive? }` | `BrandRecord` (`201`) |
| `PATCH /api/v1/brands/:id` | `Administrator`, `Manager`, `InventoryStaff` | `{ brandName?, isActive? }` | `BrandRecord` |
| `DELETE /api/v1/brands/:id` | `Administrator`, `Manager`, `InventoryStaff` | `:id` (`?permanent=true` for hard delete) | `BrandRecord` (`IsActive = 0`) or `{ deleted: true, brandId }` (`409` if products exist) |
| `GET /api/v1/categories` | All 5 roles | `?page&pageSize&search&sort&isActive` | `{ items: CategoryRecord[], pagination }` |
| `GET /api/v1/categories/:id` | All 5 roles | `:id` | `CategoryRecord` |
| `POST /api/v1/categories` | `Administrator`, `Manager`, `InventoryStaff` | `{ categoryName, description?, isActive? }` | `CategoryRecord` (`201`) |
| `PATCH /api/v1/categories/:id` | `Administrator`, `Manager`, `InventoryStaff` | `{ categoryName?, description?, isActive? }` | `CategoryRecord` |
| `DELETE /api/v1/categories/:id` | `Administrator`, `Manager`, `InventoryStaff` | `:id` (`?permanent=true` for hard delete) | `CategoryRecord` (`IsActive = 0`) or `{ deleted: true, categoryId }` (`409` if products exist) |
| `GET /api/v1/products` | All 5 roles | `?page&pageSize&search&sort&categoryId&brandId&kind&isActive&isSerialTracked` | `{ items: ProductRecord[], pagination }` |
| `GET /api/v1/products/:id` | All 5 roles | `:id` | `ProductRecord` (with derived `kind` + subtype object) |
| `POST /api/v1/products` | `Administrator`, `Manager`, `InventoryStaff` | Discriminated union by `kind` (`AC` \| `Refrigerator` \| `WashingMachine` \| `Microwave` \| `None`) | `ProductRecord` (`201`) |
| `PATCH /api/v1/products/:id` | `Administrator`, `Manager`, `InventoryStaff` | Partial/full payload matching existing `kind` (cannot change `kind`) | `ProductRecord` |
| `PATCH /api/v1/products/:id/activate` | `Administrator`, `Manager`, `InventoryStaff` | `:id` | `ProductRecord` (`IsActive = 1`) |
| `DELETE /api/v1/products/:id` | `Administrator`, `Manager`, `InventoryStaff` | `:id` (`?permanent=true` for hard delete) | `{ deactivated: true }` or `{ deleted: true, productId }` (`409` if stock/units/orders exist) |

### M3 — Customers (Implemented)

| Method & Path | Access | Request / Query | Response `data` |
|---|---|---|---|
| `GET /api/v1/customers` | `Administrator`, `Manager`, `Sales Staff`, `Technician` (own jobs) | `?page&pageSize&search&sort&type&isActive` | `{ items: CustomerRecord[], pagination }` |
| `GET /api/v1/customers/:id` | `Administrator`, `Manager`, `Sales Staff`, `Technician` (own jobs) | `:id` | `CustomerRecord` (incl. `businessName`, `taxOrRegistrationNumber`) |
| `POST /api/v1/customers` | `Administrator`, `Manager`, `Sales Staff` | `{ firstName, lastName, email?, phone?, address?, type, isActive?, businessName?, taxOrRegistrationNumber? }` | `CustomerRecord` (`201`) |
| `PATCH /api/v1/customers/:id` | `Administrator`, `Manager`, `Sales Staff` | Same + `confirmRemoveWholesaleDetails?` when downgrading `Wholesale -> Retail` | `CustomerRecord` (`409` if unconfirmed downgrade) |
| `DELETE /api/v1/customers/:id` | `Administrator`, `Manager`, `Sales Staff` | `:id` (`?permanent=true` for hard delete) | `{ deactivated: true }` or `{ deleted: true, customerId }` (`409` if sales/services exist) |

### M4 — Warehouses & Suppliers (Implemented)

| Method & Path | Access | Request / Query | Response `data` |
|---|---|---|---|
| `GET /api/v1/warehouses` | All 5 roles | `?page&pageSize&search&sort&isActive` | `{ items: WarehouseRecord[], pagination }` |
| `GET /api/v1/warehouses/:id` | All 5 roles | `:id` | `WarehouseRecord` |
| `POST /api/v1/warehouses` | `Administrator`, `Manager`, `InventoryStaff` | `{ warehouseName, warehouseLocation?, isActive? }` | `WarehouseRecord` (`201`, `409` on duplicate) |
| `PATCH /api/v1/warehouses/:id` | `Administrator`, `Manager`, `InventoryStaff` | `{ warehouseName?, warehouseLocation?, isActive? }` | `WarehouseRecord` (`422` if deactivating with stock > 0) |
| `DELETE /api/v1/warehouses/:id` | `Administrator`, `Manager`, `InventoryStaff` | `:id` (`?permanent=true` for hard delete) | `WarehouseRecord` (`IsActive = 0`) or `{ deleted: true, warehouseId }` (`409`/`422` if stock/history exists) |
| `GET /api/v1/suppliers` | `Administrator`, `Manager`, `InventoryStaff` | `?page&pageSize&search&sort&isActive` | `{ items: SupplierRecord[], pagination }` |
| `GET /api/v1/suppliers/:id` | `Administrator`, `Manager`, `InventoryStaff` | `:id` | `SupplierRecord` |
| `POST /api/v1/suppliers` | `Administrator`, `Manager`, `InventoryStaff` | `{ supplierName, contactPersonName?, phone, email?, address?, taxOrRegistrationNumber?, isActive? }` | `SupplierRecord` (`201`, `409` on duplicate) |
| `PATCH /api/v1/suppliers/:id` | `Administrator`, `Manager`, `InventoryStaff` | Partial supplier update | `SupplierRecord` |
| `DELETE /api/v1/suppliers/:id` | `Administrator`, `Manager`, `InventoryStaff` | `:id` (`?permanent=true` for hard delete) | `SupplierRecord` (`IsActive = 0`) or `{ deleted: true, supplierId }` (`409` if purchases exist) |

### Planned Endpoint Groups (M5–M10 Skeleton)
- **M5 Inventory & Units:** `/inventory/*`, `/stock-movements/*`, `/product-units/*`
- **M6 Procurement:** `/purchases/*`
- **M7 Sales:** `/sales/*`
- **M8 Service Orders:** `/service-types/*`, `/service-orders/*`
- **M9 Finance:** `/payments/*`, `/expenses/*`
- **M5 Inventory, Stock Movements & Product Units:**
  - `GET /api/v1/inventory`: Paginated per-warehouse stock list (`?warehouseId&categoryId&brandId&lowStockOnly&search&sort&page&pageSize`).
  - `PUT /api/v1/inventory/:id/min-stock`: Update `MinStockQuantity` (`>= 0`) and `LastUpdatedAt`.
  - `POST /api/v1/inventory/adjustments`: Atomic stock adjustment via `dbo.sp_AdjustStock` (`{ warehouseId, productId, direction: "In"|"Out", quantity, employeeResponsibleId?, remarks? }`).
  - `POST /api/v1/inventory/transfers`: Atomic warehouse transfer via `dbo.sp_TransferStock` (`{ fromWarehouseId, toWarehouseId, productId, quantity, employeeResponsibleId?, remarks? }`).
  - `GET /api/v1/stock-movements`: Immutable stock ledger (`?productId&warehouseId&movementType&causeType&dateFrom&dateTo&search&sort&page&pageSize`).
  - `GET /api/v1/product-units`: Paginated serial-tracked unit list (`?productId&unitStatus&search&sort&page&pageSize`).
  - `GET /api/v1/product-units/:id`: Unit detail + `PurchasedUnit`/`SoldUnit` link IDs + recent `StockMovement` entries.
  - `POST /api/v1/product-units`: Register serial unit (enforces `Product.IsSerialTracked = true`, unique `SerialNumber`, `WarrantyEndDate >= WarrantyStartDate`).
  - `PATCH /api/v1/product-units/:id`: Update `UnitStatus` (validated transition graph) and warranty dates.
- **M6 Procurement:**
  - `GET /api/v1/purchases`: Paginated purchase list (`?supplierId&warehouseId&status&dateFrom&dateTo&search&sort&page&pageSize`).
  - `GET /api/v1/purchases/payables`: Aggregated supplier payable balances (`TotalPurchased`, `TotalPaid`, `TotalDue`).
  - `GET /api/v1/purchases/:id`: Full purchase order detail with `lines`, `serialUnits`, `paidAmount`/`dueAmount`, and `payments` timeline.
  - `POST /api/v1/purchases`: Atomic purchase creation + immediate stock receipt (`PurchaseIn`, `ProductUnit`, `PurchasedUnit`) via `dbo.sp_CreatePurchase`.
  - `PATCH /api/v1/purchases/:id`: Update purchase metadata (`purchaseDate`, `supplierInvoiceNumber`, `remarks`) while status is not `Cancelled` (`409` if `Cancelled`).
  - `POST /api/v1/purchases/:id/payments`: Record `Outgoing` `PurchasePayment` via `dbo.sp_RecordPayment`, recalculating `Unpaid`/`Partially Paid`/`Paid` and blocking overpayment.
  - `POST /api/v1/purchases/:id/cancel`: Cancel unpaid purchase via `dbo.sp_CancelPurchase`, reversing stock (`AdjustmentOut`, `PurchaseCancel`) and retiring units.
- **M7 Sales:**
  - `GET /api/v1/sales`: Paginated sales list (`?customerId&warehouseId&status&saleType&dateFrom&dateTo&search&sort&page&pageSize`).
  - `GET /api/v1/sales/:id`: Full sale order detail with `lines`, `soldUnits`, `paidAmount`/`dueAmount`/`paymentStatus`, and `payments`.
  - `POST /api/v1/sales`: Create a `Draft` sale (defaults line prices from `RetailPrice` / `WholeSalePrice`, enforces `Wholesale` customer match, calculates `Subtotal`/`TotalAmount >= 0`).
  - `PUT /api/v1/sales/:id`: Replace lines/pricing of an existing `Draft` sale inside a transaction (`422` if not `Draft`).
  - `POST /api/v1/sales/:id/confirm`: Atomic confirmation via `dbo.sp_ConfirmSale` (deducts `Inventory`, logs `SaleOut`, binds selected `InStock` `ProductUnit`s via `SoldUnit` with optional warranty dates).
  - `POST /api/v1/sales/:id/cancel`: Cancels `Draft` or unpaid `Confirmed` sale via `dbo.sp_CancelSale` (restores stock via `ReturnIn` and sets `ProductUnit`s back to `InStock`).
  - `DELETE /api/v1/sales/:id`: Permanently delete an unpaid `Draft` sale (`SaleDetail` + `Sale`; `409` if not `Draft` or has payments).
  - `POST /api/v1/sales/:id/payments`: Record `Incoming` `SalePayment` via `dbo.sp_RecordPayment` (rejects overpayment).
- **M8 Service Orders & Technician Assignment:**
  - `GET /api/v1/service-types`, `PATCH /api/v1/service-types/:id`: List and update `DefaultCharges` / `Description` / `IsActive` (fixed `ServiceName` CHECK constraints untouched).
  - `GET /api/v1/service-orders`: Paginated jobs (`?status&serviceTypeId&customerId&technicianId&dateFrom&dateTo&search&sort&page&pageSize`).
  - `GET /api/v1/service-orders/workloads`: Active technician workload counts (`Assigned`, `InProgress`, `Completed`).
  - `GET /api/v1/service-orders/:id`: Full detail with `assignments` timeline, `payments` timeline, and `paidAmount`/`dueAmount`/`paymentStatus`.
  - `POST /api/v1/service-orders`: Book `Pending` order (`ScheduleDate >= OrderDate`, charges defaulting to `ServiceType.DefaultCharges`).
  - `PUT /api/v1/service-orders/:id`: Update order details while not `Completed` or `Cancelled` (`409` otherwise).
  - `POST /api/v1/service-orders/:id/assignments`: Assign `1..n` active `Technician` employees via `dbo.sp_AssignTechnician`.
  - `POST /api/v1/service-orders/:id/cancel`: Cancel open unpaid order cleanly (`409` if Completed/Cancelled, `422` if paid).
  - `DELETE /api/v1/service-orders/:id`: Permanently delete an unpaid `Pending` or `Cancelled` service order (`ServiceAssignment` + `ServiceOrder`; `409` if in progress/completed or paid).
  - `POST /api/v1/service-orders/:id/payments`: Record `Incoming` `ServiceOrderPayment` via `dbo.sp_RecordPayment`.
  - `POST /api/v1/assignments/:id/reassign`: Mark old assignment `Reassigned` and insert new active `Assigned` technician in one transaction.
  - `PATCH /api/v1/assignments/:id/status`: Enforce `Assigned -> InProgress -> Completed` (`409` on invalid step); final completion requires `completionNotes` & final `ServiceCharges` and marks `ServiceOrder` `Completed`.
- **M9 Finance:**
  - `GET /api/v1/payments`: Unified payments ledger (`?type&direction&method&employeeId&dateFrom&dateTo&search&sort&page&pageSize`) with linked entity metadata (`Sale`, `Purchase`, `ServiceOrder`).
  - `POST /api/v1/payments/other`: Record standalone `Type = "Other"` payment (`Incoming` or `Outgoing`) via `dbo.sp_RecordPayment`.
  - `PATCH /api/v1/payments/:id`: Update `paymentMethod`, `paymentDate`, `referenceNumber` on any payment, plus `amount` & `paymentDirection` on standalone `Type = "Other"` payments (`422` if changing amount/direction of linked payment).
  - `DELETE /api/v1/payments/:id`: Delete standalone `Type = "Other"` payments (`409` for linked Sale/Purchase/ServiceOrder payments).
  - `GET /api/v1/expenses`: Paginated operating expenses (`?category&paymentMethod&employeeId&dateFrom&dateTo&search&sort&page&pageSize`).
  - `POST /api/v1/expenses`, `PATCH /api/v1/expenses/:id`, `DELETE /api/v1/expenses/:id`: Operating expense CRUD across 6 fixed categories (`Rent`, `Utilities`, `Transport`, `Salaries`, `Maintenance`, `Other`).
  - `GET /api/v1/finance/cash-flow`: Daily or monthly Cash In vs Cash Out (`Outgoing` payments + `Expense`s) series and totals (`?from&to&groupBy=day|month`).
  - `GET /api/v1/finance/profit-summary`: Confirmed sales revenue, estimated COGS (latest non-cancelled `PurchaseDetail.UnitCost`), estimated gross profit, completed service income, expense category totals, and estimated net profit (`?from&to`).
- **M10 Dashboard & Reports:**
  - `GET /api/v1/dashboard`: Role-aware KPIs (`todaySales`, `monthRevenue`, `openServiceOrders`, `lowStockItems`, `supplierPayables`, `customerReceivables`, `monthExpenses`, `myOpenJobs`), 4 Recharts datasets, and recent shop activity (`?roleView&technicianId`).
  - `GET /api/v1/reports`: Catalog of all 9 SQL-backed reports with SQL concept annotations.
  - `GET /api/v1/reports/:key`: Execute report (`sales-by-period`, `sales-by-product`, `customer-receivables`, `stock-valuation`, `low-stock`, `supplier-payables`, `technician-performance`, `profit-summary`, `slow-moving-stock`) with optional `?from&to&warehouseId&topN&slowMovingDays&format=json|csv`.
- **Shop Profile & Public Website:**
  - `GET /api/v1/shop-profile` (Public read), `PATCH /api/v1/shop-profile` (`Administrator` only): Read and update editable shop branding/contact/map/tax/picture config (`logoUrl`, `shopImageUrl`, `heroImageUrl`) persisted in SQL Server `dbo.ShopProfileSetting`.
  - `POST /api/v1/media/upload`, `GET /api/v1/media/assets/:id`, `GET /api/v1/media/product-images`, `PUT /api/v1/media/product-images/:productId`, `GET /api/v1/media/employee-images`, `PUT /api/v1/media/employee-images/:employeeId`: Store PNG/JPG/WEBP/GIF images as `VARBINARY(MAX)` in SQL Server `dbo.MediaAsset` and map product/employee pictures in `dbo.ProductMedia` & `dbo.EmployeeMedia`.
  - `GET /api/v1/blog`, `GET /api/v1/blog/:slug`, `POST /api/v1/blog`, `PATCH /api/v1/blog/:id`, `DELETE /api/v1/blog/:id`: Dubai HVAC Blog CRUD (`backend/data/blog-posts.json`, auto-seeds 6 Dubai HVAC articles across `Summer Prep`, `Energy & DEWA`, `Technical Guide`, `Commercial HVAC`, `Maintenance`, and `AMC & Guides`; supports `?search&category&publishedOnly`).
  - `GET /api/v1/inquiries`, `POST /api/v1/inquiries`, `PATCH /api/v1/inquiries/:id`, `DELETE /api/v1/inquiries/:id`: Contact Us inquiry submission and status tracking (`New` / `InReview` / `Resolved`, persisted in `backend/data/inquiries.json`; supports `?status&search`).
  - `GET /api/v1/public/stats`: Non-PII live public milestones + 15+ year heritage cumulative totals (`establishedYear`, `yearsOfService`, `customersServed`, `completedServices`, `totalServiceOrders`, `confirmedSales`, `activeProducts`, `activeBrands`, `unitsDelivered`, `totalCustomersServed`, `totalJobsHandled`, `totalUnitsDelivered`).
  - `GET /api/v1/public/reviews`, `POST /api/v1/public/reviews`, `DELETE /api/v1/public/reviews/:id`: Public verified customer reviews & rating summary (`backend/data/customer-reviews.json`), public submission, and `Administrator`/`Manager` moderation delete.
  - `POST /api/v1/public/book-service`: Transactional online booking from `/services` (`withTransaction` validating active `dbo.ServiceType`, finding-or-creating `dbo.Customer` by `Phone`, and inserting a `Pending` `dbo.ServiceOrder`).
  - `POST /api/v1/public/book-product`: Transactional product booking from the public **All Products** configurator (`withTransaction` validating active `dbo.Product`, finding-or-creating `dbo.Customer` by `Phone`, and inserting a `Draft` `dbo.Sale` + `dbo.SaleDetail`, or logging an inquiry if no default employee/warehouse exists yet).
  - `GET /api/v1/public/slides`: Public hero/gallery slides ordered by `PageKey, SortOrder` from `dbo.SiteSlide` (linked to `dbo.MediaAsset`).
