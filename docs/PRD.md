# Product Requirements Document (PRD) — HVAC Management System

> **Status:** Draft (Blueprint Phases 1–3) — Pending User Review & Approval  
> **Database Source of Truth:** `docs/source/HVAC_Management_script_utf8.sql` (`HVAC_Management` on Microsoft SQL Server)  
> **Scope:** Private internal operations dashboard for a single HVAC & home-appliance repair and trading shop.

---

## 1. Project Purpose & Problem Statement

A local HVAC and home-appliance repair and trading shop handles year-round appliance services, seasonal peak AC rushes (installations, master washing, gas charging, emergency no-cooling repairs), workshop PCB/compressor repairs, spare parts & refrigerant trading, and off-season AC refurbishment alongside refrigerator, washing machine, and microwave servicing.

Currently, tracking stock across bins/locations, serial-numbered appliances, warranties, two-person dispatch teams (*ustad* + *shagird*), supplier purchases, retail/wholesale invoices, partial payments, and shop expenses manually leads to stockouts, unrecorded credit dues, lost warranty history, and unclear profit visibility.

The **HVAC Management System** solves this by providing a role-based, internal web dashboard built over the existing `HVAC_Management` SQL Server database.

---

## 2. Target Users & Roles

Roles are enforced strictly against the `dbo.Role` table (`DOMAIN_RoleName` constraint):

| Role (`Role.RoleName`) | Typical Shop Persona | Primary Responsibilities |
|---|---|---|
| `Administrator` | Shop Owner / System Admin | Full access to all modules, employee accounts & roles, finance, expenses, reports, and system settings. |
| `Manager` | Operations / Shop Manager | Full operational access across products, customers, warehouses, inventory, procurement, sales, service dispatch, payments, and expenses; read-only view of employees/roles. |
| `Sales Staff` | Counter / Billing & Booking Clerk | Manages customers (retail/wholesale), creates/confirms sales, views paid/due balances on sales & service orders, records sale & service payments, books service orders, views product/stock availability and sales dashboard widgets. |
| `InventoryStaff` | Storekeeper / Procurement Clerk | Manages products/brands/categories, warehouses, stock levels, stock movements/transfers, serial-tracked units, suppliers, and creates purchases (which immediately receive stock). Sees `Purchase.Status` on purchase lists without viewing/creating payments. |
| `Technician` | Field / Workshop Technician | Views assigned service orders and the customer/unit details for those jobs, updates status and completion notes on own assigned orders, and views own employee profile and my-jobs widgets. |

### Employee Types (`Employee.Type`)
- **`Login`**: Core staff with a `LoginEmployee` record (`Username`, `PasswordHash`) who can sign into the dashboard.
- **`NonLogin`**: Seasonal helpers (*shagirds*), daily-wage workers, or partner technicians (*ustads*) tracked in `Employee` for salary/payroll records and `ServiceAssignment` dispatch without dashboard credentials.

---

## 3. Scope & Blueprint Overrides

Because this is a **private internal dashboard for one shop** (and a university database-course project):
- **Included:** Full CRUD and transactional workflows over `HVAC_Management`, Light/Dark/System themes, client + server Zod validation, centralized error handling, structured logging, RBAC security, local deployment guide, and idempotent SQL scripts (seed, views, stored procedures, indexes, analytical reports).
- **Explicitly Excluded (Blueprint Overrides):** Redis, Cloudinary/external file storage, email/SMS services, online payment gateways, AI APIs, public SEO optimization (apply `noindex` and `robots.txt` `Disallow: /` only), staging environments, and CI/CD pipelines.

---

## 4. Functional Requirements (By Module)

### M1 — Auth, Roles & Employees
- Sign in via `LoginEmployee.Username` + password (`bcryptjs` verified) issuing an `httpOnly` JWT cookie (plus `Authorization: Bearer` header support for API testing).
- Sign out (cookie clear) and `GET /auth/me` current user profile & permissions.
- Role listing (`dbo.Role` — 5 fixed roles).
- Employee directory & management (`Employee` with `Type = 'Login' | 'NonLogin'`, `RoleId`, `HireDate`, `Salary`, `IsActive`, plus multi-valued `EmployeeAddress` and `EmployeePhoneNumber`).
- Account provisioning/password management for `Login` employees (`LoginEmployee`), and self-profile view (including for `Technician`).
- Shop Profile Settings view displaying static shop details (`NEXT_PUBLIC_SHOP_NAME`, `NEXT_PUBLIC_SHOP_ADDRESS`, `NEXT_PUBLIC_SHOP_PHONE`, `NEXT_PUBLIC_SHOP_EMAIL`, `NEXT_PUBLIC_SHOP_MAP_EMBED_URL`) — configuration-only, never stored in DB.

### M2 — Product Catalog
- Manage `Brand` (seeded with 12 AC brands, editable) and `Category` (seeded with 7 broad groups, editable).
- Manage `Product` (`ProductName`, `Model`, `UnitOfMeasure`, `RetailPrice`, `WholeSalePrice`, `IsSerialTracked`, `IsActive`, unique `(BrandId, Model)`).
- Support 4 optional 1:1 appliance subtype tables (determined by subtype table presence, as `Product` has no `Type` column):
  - `AC`: `ACType` (fixed Zod enum: `Split`, `Window`, `Central`, `Cassette (Ceiling-Mounted)`, `Ducted Split`, `Portable`, `VRF / VRV`, `Floor Standing`), `CoolingCapacity` (decimal in **TON**, UI presets for Split/Floor Standing/Window/Portable + custom numeric input), `RefrigerantType` (optional dropdown: `R32`, `R410A`, `R22`), `IsInverter`.
  - `Refrigerator`: `StorageCapacity` (int > 0, liters/cu.ft), `IsInverter`.
  - `WashingMachine`: `LoadCapacity` (decimal > 0, kg), `IsInverter`.
  - `Microwave`: `VolumeCapacity` (int > 0, liters), `PowerOutputWatts` (int > 0).
- Products without a subtype row represent spare parts, installation consumables (copper pipe, brackets, tape), refrigerant cylinders/brazing supplies, or other appliances (e.g., geysers).

### M3 — Customers
- Manage `Customer` (`FirstName`, `LastName`, `Email`, `Phone`, `Address`, `Type = 'Retail' | 'Wholesale'`, `IsActive`).
- When `Type = 'Wholesale'`, require and store 1:1 `WholeSaleCustomer` (`BusinessName`, optional `TaxOrRegistrationNumber`) for commercial clients (clinics, mosques, banks, contractors, dealers).
- Customer history view showing linked sales, service orders, and outstanding balances.

### M4 — Warehouses & Suppliers
- Manage `Warehouse` (`WarehouseName`, `WarehouseLocation`, `IsActive`; seeded with `Main Shop`).
- Manage `Supplier` (`SupplierName`, `ContactPersonName`, `Phone`, `Email`, `Address`, `TaxOrRegistrationNumber`, `IsActive`).

### M5 — Inventory, Stock Movements & Product Units
- View `Inventory` per `(ProductId, WarehouseId)` showing `Quantity`, `MinStockQuantity`, `LastUpdatedAt`, and low-stock indicators (`Quantity <= MinStockQuantity`).
- Record manual stock adjustments (`AdjustmentIn`, `AdjustmentOut`) and inter-warehouse transfers (`TransferOut` + `TransferIn` atomically in a transaction) logged in `StockMovement` with `EmployeeResponsibleId`, `MovementDate`, `CauseType`, `CauseId`, and `Remarks`.
- Manage serial-tracked `ProductUnit` records (`SerialNumber` unique up to 30 chars, `UnitStatus`, `WarrantyStartDate`, `WarrantyEndDate`, `IsPurchasedUnit`, `IsSoldUnit`) including refurbished AC tracking (`UnderRepair` -> `InStock`, `Sold` -> `Returned` -> `UnderRepair` -> `InStock` / `Retired`).

### M6 — Procurement
- Create `Purchase` orders from a `Supplier` into a `Warehouse` with `PurchaseDetail` line items (`ProductId`, `Quantity`, `UnitCost`, `Subtotal`), optional `SupplierInvoiceNumber`, and optional serial numbers for serial-tracked products.
- **Immediate Atomic Stock Receipt:** Creating a `Purchase` receives goods into inventory immediately inside the same SQL transaction: inserts `Purchase` (`Status = 'Unpaid'`, or `'Paid'` only if `TotalAmount = 0`) + `PurchaseDetail` rows, increments `Inventory.Quantity`, inserts `StockMovement` (`MovementType = 'PurchaseIn'`, `CauseType = 'Purchase'`, `CauseId = PurchaseId`), and for serial-tracked products registers `ProductUnit` rows (`UnitStatus = 'InStock'`, `IsPurchasedUnit = 1`) linked via `PurchasedUnit`. There is no separate "Receive Goods" step.
- Record outgoing `PurchasePayment` (`Payment` + `PurchasePayment`) and automatically update `Purchase.Status` (`Unpaid` -> `Partially Paid` -> `Paid`).
- Cancel unpaid purchase (`Status = 'Cancelled'`, reversing stock inside a transaction only if no received serial units have been sold and inventory remains sufficient).

### M7 — Sales
- Create `Sale` in `Draft` status for `Retail` or `Wholesale` customer from a `Warehouse`, adding `SaleDetail` lines (defaulting `UnitPrice` to `Product.RetailPrice` or `Product.WholeSalePrice`), `DiscountAmount`, `TaxAmount` (defaults to `0` or computed from optional `DEFAULT_TAX_RATE` config, remaining editable per sale), and computed `Subtotal` / `TotalAmount`.
- Confirm sale inside a DB transaction: verify sufficient `Inventory.Quantity`, decrement inventory, log `StockMovement` (`SaleOut`, `CauseType = 'Sale'`, `CauseId = SaleId`), assign selected `InStock` `ProductUnit`s for serial-tracked items (`UnitStatus = 'Sold'`, `IsSoldUnit = 1`, warranty dates if applicable, insert `SoldUnit`), and set `Sale.Status = 'Confirmed'`.
- Cancel sale (`Draft` -> `Cancelled` directly; `Confirmed` -> `Cancelled` inside transaction with `ReturnIn` stock movement and `ProductUnit.UnitStatus = 'Returned'`).
- Record incoming `SalePayment` (`Payment` + `SalePayment`) and compute paid/due amounts dynamically.
- Printable invoice view featuring shop profile from `NEXT_PUBLIC_SHOP_*` and consistent `PKR` (`Rs.`) formatting.

### M8 — Service Orders & Technician Assignment
- Browse seeded `ServiceType`s (`Installation`, `Repairing`, `Maintenance`, `Inspection`) and allow `Administrator`/`Manager` to update `DefaultCharges` and `Description` (without adding disallowed `ServiceName`s).
- Create `ServiceOrder` for a `Customer` with `ServiceTypeId`, optional `ProductUnitId` (nullable for external/non-shop units), `OrderDate`, optional `ScheduleDate >= OrderDate`, `ServiceAddress`, `ServiceCharges`, `ProblemDescription`, and `WarrantyExpiryDate`.
- Assign one or more technicians via `ServiceAssignment` (supporting 2-person *ustad* + *shagird* motorcycle teams, including `NonLogin` helpers).
- Dispatch board and Technician "My Jobs" view: technicians update `AssignmentStatus`/`ServiceOrder.Status` and `CompletionNotes` on their own assigned orders.
- Optional spare parts / gas consumption logging during service via `StockMovement` (`SaleOut` or `AdjustmentOut` with `CauseType = 'ServiceOrder'`, `CauseId = ServiceOrderId`).
- Record incoming `ServiceOrderPayment` (`Payment` + `ServiceOrderPayment`).

### M9 — Finance
- Unified `Payment` ledger showing all `Incoming` and `Outgoing` payments across `SalePayment`, `PurchasePayment`, `ServiceOrderPayment`, and `Other` (`PaymentMethod`: `Cash`, `Card`, `BankTransfer`, `Other`).
- Record standalone `Payment` (`Type = 'Other'`) where authorized (`Administrator` / `Manager`).
- Manage `Expense` records (`ExpenseCategory`: `Rent`, `Utilities`, `Transport`, `Salaries`, `Maintenance`, `Other`; `Amount`, `ExpenseDate`, `Description`, `PaymentMethod`, `ReferenceNumber`) — including seasonal technician commission payouts or outsourced PCB repair costs.
- Computed cash-flow summary (Incoming Payments minus Outgoing Payments minus Expenses) and gross/net profit views.

### M10 — Dashboard & Reports
- Role-aware Dashboard KPIs and charts (Recharts):
  - `Administrator` / `Manager`: revenue, expenses, net cash flow, sales vs purchase trends, service order status breakdown, low-stock alerts, pending dues.
  - `Sales Staff`: sales widgets (today's sales, pending sale/service dues, recent orders).
  - `InventoryStaff`: stock widgets (low-stock items, stock valuation/summary, recent stock movements, pending purchase receipts).
  - `Technician`: my jobs widgets (assigned/in-progress jobs, upcoming scheduled visits).
- SQL-driven Report views (`04_reports.sql` using JOINs, GROUP BY, HAVING, subqueries, CTEs, and window functions): Sales Summary, Receivables/Payables Aging, Inventory Valuation & Low Stock, Technician Workload & Service Revenue, Monthly Cash Flow & Profit/Loss.

---

## 5. Role-Based Access Control (RBAC) Matrix

`R` = Read, `W` = Create/Update (and soft-delete where applicable), `-` = No access.  
Enforced strictly in backend middleware and service-level ownership checks; the frontend hides unauthorized UI only for UX.

| Area | Administrator | Manager | Sales Staff | InventoryStaff | Technician |
|---|---|---|---|---|---|
| Employees, roles, login accounts | R W | R | - | - | R (own profile only) |
| Customers | R W | R W | R W | - | R (only customers of own assigned jobs) |
| Brands / Categories / Products | R W | R W | R | R W | R |
| Warehouses, Inventory, Stock movements, Units | R W | R W | R | R W | R |
| Suppliers & Purchases | R W | R W | - | R W (create purchase with immediate stock-in; sees `Purchase.Status` on list, no payment access) | - |
| Sales | R W | R W | R W | R | - |
| Service orders & assignments | R W | R W | R W (create/schedule) | - | R, and W only on own assigned orders (status, completion notes) |
| Payments | R W | R W | R (paid/due balances & payment history on Sale/ServiceOrder screens only; no Finance Payments ledger or PurchasePayments) & W (create Sale + ServiceOrder payments only) | - | - |
| Expenses | R W | R W | - | - | - |
| Dashboard / Reports | All | All | Sales widgets | Stock widgets | My jobs |

---

## 6. Entity Status Workflows

### 6.1 Sale (`Sale.Status`)
- **`Draft`** -> **`Confirmed`** (deducts `Inventory`, creates `SaleOut` `StockMovement`, marks `SoldUnit` & `ProductUnit.UnitStatus = 'Sold'`).
- **`Draft`** -> **`Cancelled`** (no stock impact).
- **`Confirmed`** -> **`Cancelled`** (only if authorized; reverses `Inventory` via `ReturnIn` `StockMovement` and sets `ProductUnit.UnitStatus = 'Returned'`).

### 6.2 Purchase (`Purchase.Status`)
- `Purchase.Status` tracks payment settlement per DB constraint (`Unpaid`, `Partially Paid`, `Paid`, `Cancelled`), while stock is received immediately upon Purchase creation:
  - Created as **`Unpaid`** (or **`Paid`** if `TotalAmount = 0`), with `Inventory`, `StockMovement` (`PurchaseIn`), and `ProductUnit`/`PurchasedUnit` committed in the same transaction.
  - **`Unpaid`** -> **`Partially Paid`** when `SUM(PurchasePayment) > 0 AND < TotalAmount`.
  - **`Unpaid` / `Partially Paid`** -> **`Paid`** when `SUM(PurchasePayment) >= TotalAmount`.
  - **`Unpaid`** -> **`Cancelled`** (allowed only if no payments are recorded, sufficient `Inventory` remains to reverse `PurchaseIn`, and no associated `ProductUnit`s have been sold).

### 6.3 ServiceOrder (`ServiceOrder.Status`) & ServiceAssignment (`AssignmentStatus`)
- `ServiceOrder.Status`: **`Pending`** -> **`Assigned`** (when ≥ 1 active `ServiceAssignment` created) -> **`InProgress`** -> **`Completed`** (sets `CompletionNotes`). Any non-completed order may transition to **`Cancelled`**.
- `ServiceAssignment.AssignmentStatus`: **`Assigned`** -> **`InProgress`** -> **`Completed`** (sets `CompletionDate >= AssignedDate`) or **`Reassigned`**.

### 6.4 ProductUnit (`ProductUnit.UnitStatus`)
- **`InStock`** -> **`Sold`** (via confirmed `Sale`), **`UnderRepair`** (workshop/refurbishment), or **`Retired`** (scrapped).
- **`Sold`** -> **`Returned`** (sale cancellation/return) or **`UnderRepair`** (warranty/repair intake).
- **`Returned`** -> **`UnderRepair`**, **`InStock`** (checked OK), or **`Retired`**.
- **`UnderRepair`** -> **`InStock`** (refurbished & ready for resale) or **`Retired`** (unrepairable).

---

## 7. Non-Functional Requirements

1. **Security:** `httpOnly` JWT cookies (`SameSite=Lax`), `bcryptjs` password hashing, Helmet security headers, strict CORS origin whitelist, rate limiting on auth login, Zod validation on all inputs, parameterized SQL only, no stack traces or secrets in responses/logs.
2. **Data Integrity:** Multi-table mutations execute inside atomic SQL transactions (stored procedures preferred). Columns without SQL defaults (`Inventory.LastUpdatedAt`, `StockMovement.MovementDate`, `Purchase.PurchaseDate`, `ServiceOrder.OrderDate`, `ServiceOrder.Status`, `ServiceAssignment.AssignedDate`, `ServiceAssignment.AssignmentStatus`, etc.) are always supplied explicitly.
3. **UI/UX & Themes:** Responsive desktop/tablet/mobile dashboard layout with Light, Dark, and System theme switching (`next-themes`) and accessible contrast; purposeful motion with `prefers-reduced-motion` support.
4. **Search Engine Exclusion:** Internal app; `robots.txt` disallows all crawling and HTML metadata includes `noindex, nofollow`.
5. **Observability:** Structured JSON logs (`pino` with request IDs, durations, and sanitized error logs — never logging passwords or tokens).
6. **Currency & Tax Formatting:** All monetary values use **PKR** (`Rs.`) formatted by one shared currency helper on frontend and backend. `Sale.TaxAmount` defaults to `0` (or optional `DEFAULT_TAX_RATE` config, default `0`) and remains editable per sale.
7. **Shop Profile Configuration:** Uses temporary demo values locally for `NEXT_PUBLIC_SHOP_*` until real shop details are set in environment variables; third-party details from reference websites are never used.

---

## 8. Known Schema-vs-Requirements Gaps & Proposed Handling

Per `docs/source/SCHEMA_SUMMARY.md` and `docs/source/Requirements.md`, existing tables **must not be altered**. Each gap is handled cleanly at the SQL view/procedure and backend service layer:

| # | Gap Identified | Proposed Handling (No Schema Change) |
|---|---|---|
| 1 | **Multiple services per order** (`Requirements.md` mentions multiple services in one order; `ServiceOrder` has one `ServiceTypeId`). | Enforce 1 `ServiceTypeId` per `ServiceOrder`; if a customer needs both Installation and Repairing, create linked/separate `ServiceOrder`s for the same customer/unit and note cross-reference in `ProblemDescription`. Multiple technicians per order are natively supported via `ServiceAssignment`. |
| 2 | **Spare parts consumed in a service order** (`Requirements.md` mentions products used in service; no `ServiceOrderProduct` table exists). | Record parts/gas consumed on a service order as `StockMovement` rows (`MovementType = 'AdjustmentOut'` or `'SaleOut'`, `CauseType = 'ServiceOrder'`, `CauseId = ServiceOrderId`) inside a transaction, decrementing `Inventory.Quantity`. Alternatively, bill parts via a linked `Sale`. |
| 3 | **No `Profit` or `MoneyFlow` tables** (`Requirements.md` mentions `Profit` and `MoneyFlow` tables). | Compute Cash Flow (`vw_CashFlow`) and Profit/Loss (`vw_ProfitSummary` and `04_reports.sql` CTEs) dynamically from `Sale`, `Purchase`, `Payment` (`PaymentDirection`), and `Expense`. |
| 4 | **No seed data in base schema script** (`Role`, `ServiceType`, initial `Administrator` missing). | Seed the 5 `Role`s, 4 `ServiceType`s, 12 `Brand`s, 7 `Category` rows, and `Main Shop` `Warehouse` via idempotent `backend/sql/00_seed_reference_data.sql`; create the initial `Administrator` account via an idempotent CLI bootstrap/seed script (`npm run db:seed-admin`) reading env/prompt credentials (no hardcoded passwords). |
| 5 | **No `PaymentStatus` column on `Sale`** (`Sale.Status` is `Draft`/`Confirmed`/`Cancelled`). | Compute `PaidAmount`, `BalanceDue`, and derived `PaymentStatus` (`Unpaid`, `Partially Paid`, `Paid`) in `vw_SaleSummary` and API responses by aggregating `Payment` joined through `SalePayment`. |
| 6 | **Technician commission splits (50/50, 60/40) & outsourced PCB repair costs** (`Requirements.md`). | Record seasonal technician commission payouts as `Expense` (`ExpenseCategory = 'Salaries'`) and outsourced PCB repairs as `Expense` (`ExpenseCategory = 'Maintenance'`), referencing the `ServiceOrderId` in `Description`/`ReferenceNumber`. |
| 7 | **Winter appliances (e.g., geysers) & refurbished ACs** (`Requirements.md`). | Store geysers and miscellaneous appliances as `Product` rows without a subtype table (using `Product` + `Category`). Track refurbished ACs via `ProductUnit.UnitStatus` transitions (`Returned`/`UnderRepair` -> `InStock` -> `Sold`). |
