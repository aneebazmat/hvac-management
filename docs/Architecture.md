# System Architecture — HVAC Management System

> **Status:** Draft (Blueprint Phases 1–3) — Pending User Review & Approval  
> **Database Source of Truth:** `docs/source/HVAC_Management_script_utf8.sql`

---

## 1. High-Level Architecture

The system follows a **two-tier web application architecture** (Next.js frontend + Express TypeScript API) backed by an existing **Microsoft SQL Server (`HVAC_Management`)** database.

```mermaid
flowchart LR
    U["Shop Staff Browser\n(Light / Dark / System UI)"] -->|"HTTPS / HTTP + httpOnly Cookie"| FE["Frontend: Next.js App Router\n(TS + Tailwind + shadcn/ui + TanStack Query)"]
    FE -->|"REST JSON /api/v1"| MW["Express Middleware\n(Helmet, CORS, RateLimit, Auth, RBAC, Zod)"]
    MW --> CTRL["Controllers\n(HTTP Parse & Envelope)"]
    CTRL --> SVC["Services\n(Business Rules & Ownership)"]
    SVC --> REPO["Repositories\n(mssql Parameterized SQL & SP Calls)"]
    REPO -->|"mssql TDS Pool"| DB[("SQL Server: HVAC_Management\nTables, Views, Stored Procs, Indexes")]
```

### Fixed Technology Stack
- **Frontend (`/frontend`):** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, `next-themes`, TanStack Query (`@tanstack/react-query`), `react-hook-form`, `zod`, Recharts, Motion (`framer-motion`).
- **Backend (`/backend`):** Node.js, Express, TypeScript, `mssql` (raw parameterized SQL + `request.execute()` stored procedures — **NO ORM**), `zod`, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`, `pino` (structured logging).
- **Database (`/backend/sql`):** Existing Microsoft SQL Server `HVAC_Management` database. Additive SQL objects only (`00_seed_reference_data.sql` through `04_reports.sql`).
- **Excluded Services (per project override):** No Redis, Cloudinary, email/SMTP, payment gateways, AI APIs, staging servers, or CI/CD pipelines.

---

## 2. Repository & Folder Structure

```text
HVAC_Management/
├── docs/
│   ├── source/                      # Original blueprint, requirements, SQL script, diagrams (read-only reference)
│   ├── PRD.md
│   ├── Architecture.md
│   ├── Rules.md
│   ├── PHASES.md
│   ├── Design.md
│   ├── MEMORY.md
│   ├── MODULES.md
│   ├── MODULE_DOCUMENTATION.md
│   ├── API_DOCUMENTATION.md
│   ├── DEPLOYMENT.md
│   └── SQL_REFERENCE.md
├── backend/
│   ├── sql/
│   │   ├── 00_seed_reference_data.sql
│   │   ├── 01_views.sql
│   │   ├── 02_stored_procedures.sql
│   │   ├── 03_indexes.sql
│   │   └── 04_reports.sql
│   ├── scripts/
│   │   ├── apply-sql.ts             # `npm run db:apply -- <file>` runner (splits GO batches safely)
│   │   └── seed-admin.ts            # Idempotent initial Administrator creator
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.ts               # Zod-validated environment config
│   │   │   └── logger.ts            # Pino structured logger (redacts secrets)
│   │   ├── db/
│   │   │   └── pool.ts              # mssql ConnectionPool singleton, query, executeProc & withTransaction
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts   # JWT verification (httpOnly cookie + Bearer header) (M1)
│   │   │   ├── rbac.middleware.ts   # Role guard (RoleName check) (M1)
│   │   │   ├── validate.middleware.ts # Zod body/query/params validator
│   │   │   ├── requestId.middleware.ts
│   │   │   ├── httpLogger.middleware.ts # Pino HTTP logger
│   │   │   └── error.middleware.ts  # Centralized error mapper (AppError, ZodError, mssql errors)
│   │   ├── types/
│   │   │   ├── api.types.ts         # Envelope, pagination, AuthUser
│   │   │   └── express.d.ts         # req.user & req.requestId augmentation
│   │   ├── utils/
│   │   │   ├── appError.ts          # Typed domain error classes
│   │   │   ├── currency.ts          # Shared PKR (Rs.) currency formatter
│   │   │   ├── pagination.ts        # Safe ?page&pageSize&search&sort parser + SQL sort whitelist
│   │   │   └── response.ts          # sendSuccess / sendError helpers
│   │   ├── modules/
│   │   │   ├── health/              # GET /api/v1/health (SELECT 1 DB check)
│   │   │   ├── auth/                # M1: auth.routes.ts, controller, service, repository, schema
│   │   │   ├── employees/           # M1: employees, roles, addresses, phones
│   │   │   ├── catalog/             # M2: brands, categories, products, subtypes (AC/Fridge/Washer/Microwave)
│   │   │   ├── customers/           # M3: retail & wholesale customers
│   │   │   ├── warehouses/          # M4: warehouses
│   │   │   ├── suppliers/           # M4: suppliers
│   │   │   ├── inventory/           # M5: inventory, stock movements, product units
│   │   │   ├── purchases/           # M6: purchases, details, receive, payments
│   │   │   ├── sales/               # M7: sales, details, confirm/cancel, payments
│   │   │   ├── service-orders/      # M8: service types, orders, assignments, parts usage
│   │   │   ├── finance/             # M9: payments, expenses
│   │   │   └── reports/             # M10: dashboard KPIs & analytical reports
│   │   ├── app.ts                   # Express app wiring
│   │   └── server.ts                # Startup & graceful DB pool shutdown
│   ├── tests/                       # Vitest/Supertest unit & integration tests
│   ├── .env.example
│   ├── eslint.config.mjs
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.build.json
│   └── vitest.config.ts
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── (auth)/login/        # Login page + shop footer
    │   │   ├── (dashboard)/         # Authenticated shell (sidebar, topbar, theme toggle)
    │   │   │   ├── page.tsx         # M10 Dashboard
    │   │   │   ├── employees/       # M1
    │   │   │   ├── catalog/         # M2 (Products, Brands, Categories)
    │   │   │   ├── customers/       # M3
    │   │   │   ├── warehouses/      # M4
    │   │   │   ├── suppliers/       # M4
    │   │   │   ├── inventory/       # M5 (Stock, Movements, Serial Units)
    │   │   │   ├── purchases/       # M6
    │   │   │   ├── sales/           # M7 (+ printable invoice route)
    │   │   │   ├── service-orders/  # M8 (+ dispatch board / my jobs)
    │   │   │   ├── finance/         # M9 (Payments, Expenses)
    │   │   │   ├── reports/         # M10
    │   │   │   └── settings/        # M1 (Shop Profile & My Profile)
    │   │   ├── layout.tsx           # Root layout, ThemeProvider, QueryProvider, noindex metadata
    │   │   └── robots.ts            # Disallow: /
    │   ├── components/
    │   │   ├── ui/                  # shadcn/ui primitives
    │   │   ├── providers/           # ThemeProvider (next-themes), QueryProvider (TanStack + MotionConfig)
    │   │   ├── layout/              # AppShell, Sidebar, Topbar, ThemeSwitcher
    │   │   ├── common/              # DataTable, PageHeader, StatCard, StatusBadge, FormDialog/Sheet, ConfirmDialog, EmptyState, ErrorState
    │   │   └── modules/             # Module-specific forms/drawers/cards
    │   ├── lib/
    │   │   ├── api-client.ts        # Fetch wrapper with credentials:'include' & error normalization
    │   │   ├── currency.ts          # Shared PKR (Rs.) currency formatter
    │   │   ├── shop-config.ts       # Reads NEXT_PUBLIC_SHOP_* env vars safely
    │   │   └── utils.ts             # cn() helper
    │   ├── hooks/                   # useAuth, usePermissions, TanStack Query hooks
    │   └── types/                   # Shared API response & domain TypeScript interfaces
    ├── .env.example
    ├── package.json
    └── tsconfig.json
```

---

## 3. Backend Layering & Request Lifecycle

Every backend module strictly separates four layers:

1. **Routes (`*.routes.ts`):** Attaches `authenticate`, `authorizeRoles([...])`, and `validate(zodSchema)` middleware; maps HTTP paths to controller methods.
2. **Controller (`*.controller.ts`):** Extracts validated `req.body`, `req.params`, `req.query`, and `req.user`; calls service; formats response via `sendSuccess(...)`. Contains **zero SQL and zero business logic**.
3. **Service (`*.service.ts`):** Enforces business rules not covered by SQL constraints (e.g., ownership checks for `Technician`, state-transition guards, subtotal/total verification, `Employee.Type === 'Login'` check) and orchestrates repository calls.
4. **Repository (`*.repository.ts`):** Executes parameterized `sql.Request` queries (`request.input(...)`) or stored procedures (`request.execute(...)`) via `mssql`. Maps raw SQL recordsets to clean TypeScript DTOs.

### Validation & Error Handling Flow
- **Validation:** Every `POST`/`PUT`/`PATCH` body, route `:id` param, and list query string is parsed with Zod before reaching the controller.
- **Centralized Error Middleware:** Catches:
  - `AppError` subclasses (`ValidationError` 400, `UnauthorizedError` 401, `ForbiddenError` 403, `NotFoundError` 404, `ConflictError` 409, `BusinessRuleError` 422).
  - `ZodError` -> 400 `VALIDATION_ERROR` with field-level `details`.
  - `mssql` errors (e.g., unique constraint violation `2627`/`2601` -> 409 `DUPLICATE_RECORD`; FK violation `547` -> 409 `REFERENCE_CONFLICT`; custom `THROW 50001+` from stored procedures -> mapped cleanly to 400/409/422).
  - Unexpected errors -> 500 `INTERNAL_ERROR` (logged with `requestId` + stack internally; generic safe message returned to client).

---

## 4. API Conventions

- **Base Path:** `/api/v1` (plus `GET /api/v1/health` for DB connectivity check).
- **Success Response Envelope:**
  ```json
  {
    "success": true,
    "data": { ... }
  }
  ```
- **Error Response Envelope:**
  ```json
  {
    "success": false,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable summary",
      "details": [ ... ]
    }
  }
  ```
- **Pagination, Search & Sort Convention:**
  List endpoints accept `?page=1&pageSize=20&search=...&sort=field:asc|desc` (with optional module-specific filters such as `status`, `warehouseId`, `dateFrom`, `dateTo`).
  - `pageSize` is clamped (`1 <= pageSize <= 100`, default `20`).
  - `sort` columns are strictly mapped against an explicit per-endpoint whitelist before building `ORDER BY` (preventing SQL injection).
  - Paginated `data` shape:
    ```json
    {
      "items": [ ... ],
      "pagination": {
        "page": 1,
        "pageSize": 20,
        "total": 48,
        "totalPages": 3
      }
    }
    ```

---

## 5. Authentication & Authorization Data Flow

1. **Login (`POST /api/v1/auth/login`):**
   - Query `Employee` joined with `LoginEmployee` and `Role` where `Username = @username`.
   - Reject if user not found, `Employee.IsActive = 0`, `Role.IsActive = 0`, or `Employee.Type <> 'Login'`.
   - Compare password with `bcryptjs.compare`.
   - Sign JWT containing `{ sub: employeeId, username, role: roleName }` with expiry (`JWT_EXPIRES_IN`, e.g., `8h`).
   - Set `httpOnly`, `sameSite: 'lax'`, `secure: NODE_ENV === 'production'` cookie (`hvac_token`), and also return user summary (never `PasswordHash`) so API clients may optionally read/test or rely on cookies.
2. **Request Authentication (`auth.middleware.ts`):**
   - Extract JWT from `req.cookies.hvac_token`, falling back to `Authorization: Bearer <token>`.
   - Verify signature & expiry; attach `req.user = { employeeId, username, role }`.
   - Re-verify active status where sensitive or via lightweight DB lookup if required.
3. **RBAC (`rbac.middleware.ts` & Service Ownership):**
   - Middleware enforces role membership per route.
   - Service layer enforces row-level ownership (e.g., `Technician` reading `Customer` only if linked via an assigned `ServiceOrder`; `Technician` updating only `ServiceOrder`/`ServiceAssignment` assigned to their `EmployeeId`).

---

## 6. Database Strategy: T-SQL Stored Procedures vs Node Queries

### Guiding Rule
- **Multi-table atomic writes, stock/unit state transitions, and payment status recalculations** -> **T-SQL Stored Procedures** in `02_stored_procedures.sql` using `SET XACT_ABORT ON; BEGIN TRAN ... COMMIT TRAN` (with `TRY/CATCH` + `ROLLBACK` + `THROW`), invoked from Node via `request.execute('dbo.usp_...')`.
- **Single-table CRUD, dynamic search/pagination lists, and supertype+1:1 subtype inserts** -> **Parameterized raw SQL** in Node repositories (wrapping supertype+subtype pairs in `sql.Transaction` when multi-table, e.g., `Product` + `AC`, `Customer` + `WholeSaleCustomer`, `Employee` + `LoginEmployee`/`EmployeePhoneNumber`/`EmployeeAddress`).
- **Aggregated summaries & complex analytics** -> **Views** (`01_views.sql`) and **Report Queries** (`04_reports.sql`).

### Operation-by-Operation Decision Table

| Module | Operation | Implementation Choice | Rationale |
|---|---|---|---|
| M1 | Login lookup, Employee list/detail | Node Parameterized SQL | Simple joins + dynamic pagination/sorting |
| M1 | Create/Update Employee + Phones/Addresses/Login | Node `sql.Transaction` | Variable array of phones/addresses easy to sync in Node tx |
| M2 | Brand, Category, Product list/detail (`vw_ProductCatalog`) | Node SQL + View | Dynamic search/filter across brand, category, and subtype attributes |
| M2 | Create/Update Product + Subtype (`AC`/`Refrigerator`/`WashingMachine`/`Microwave`) | Node `sql.Transaction` | Conditional 1:1 subtype insert/update based on category/payload |
| M3 | Customer CRUD (+ `WholeSaleCustomer`) | Node `sql.Transaction` | Conditional 1:1 subtype insert/update |
| M4 | Warehouse & Supplier CRUD | Node Parameterized SQL | Single-table operations |
| M5 | Stock Adjustment (`AdjustmentIn`/`AdjustmentOut`) | **Stored Procedure** `usp_AdjustStock` | Atomic `Inventory` upsert/update + `StockMovement` log + non-negative stock guard |
| M5 | Warehouse Stock Transfer | **Stored Procedure** `usp_TransferStock` | Atomic `TransferOut` + `TransferIn` across two `Inventory` rows & two `StockMovement` rows |
| M5 | ProductUnit status transitions (e.g., Refurbishment) | Node Parameterized SQL / SP | Validated state machine transitions |
| M6 | Create Purchase + Details (immediate stock receipt, with optional serials) | **Stored Procedure** `usp_CreatePurchase` | Atomic `Purchase` + `PurchaseDetail` + `Inventory` increment + `PurchaseIn` `StockMovement` + `ProductUnit`/`PurchasedUnit` creation |
| M6 | Cancel Unpaid Purchase | **Stored Procedure** `usp_CancelPurchase` | Atomic reversal `AdjustmentOut` `StockMovement` + `Inventory` decrement + `Purchase.Status = 'Cancelled'` (verifying no payments & no sold units) |
| M6 | Record Purchase Payment | **Stored Procedure** `usp_RecordPurchasePayment` | Atomic `Payment` + `PurchasePayment` + recalculates `Purchase.Status` (`Partially Paid`/`Paid`) |
| M7 | Create/Edit Draft Sale | Node `sql.Transaction` | Draft header + `SaleDetail` lines without touching stock yet |
| M7 | Confirm Sale | **Stored Procedure** `usp_ConfirmSale` | Atomic stock check, `Inventory` decrement, `SaleOut` `StockMovement`, `ProductUnit` -> `Sold` + `SoldUnit`, `Sale.Status = 'Confirmed'` |
| M7 | Cancel Confirmed Sale | **Stored Procedure** `usp_CancelSale` | Atomic `ReturnIn` stock restoration, `ProductUnit` -> `Returned`, `Sale.Status = 'Cancelled'` |
| M7 | Record Sale Payment | **Stored Procedure** `usp_RecordSalePayment` | Atomic `Payment` (`Incoming`) + `SalePayment` + overpayment check against `Sale.TotalAmount` |
| M8 | Assign Technician(s) to ServiceOrder | **Stored Procedure** `usp_AssignServiceOrder` | Atomic `ServiceAssignment` insert + sets `ServiceOrder.Status = 'Assigned'` if `Pending` |
| M8 | Technician Update / Complete ServiceOrder | **Stored Procedure** `usp_UpdateServiceOrderProgress` | Atomic `ServiceAssignment` & `ServiceOrder` status/notes sync + optional completion date |
| M8 | Record Spare Parts Used on ServiceOrder | **Stored Procedure** `usp_ConsumeServiceParts` | Atomic `Inventory` decrement + `StockMovement` (`AdjustmentOut`, `CauseType = 'ServiceOrder'`) |
| M8 | Record Service Order Payment | **Stored Procedure** `usp_RecordServicePayment` | Atomic `Payment` (`Incoming`) + `ServiceOrderPayment` |
| M9 | Record Expense / Standalone Other Payment | Node Parameterized SQL | Single-table insert with validation |
| M9–M10 | Cash Flow, Profit, KPIs, Reports | **Views (`01_views.sql`) + Report Queries (`04_reports.sql`)** | Reusable SQL aggregations, CTEs, HAVING, subqueries, window functions |

### Shared Formatting & Tax Config
- **Currency Formatting:** Use one shared `formatCurrency(amount)` helper in both `/backend` and `/frontend` formatting **PKR** with symbol `Rs.` (e.g., `Rs. 45,000` / `Rs. 45,000.00`).
- **Tax Default:** Optional `DEFAULT_TAX_RATE` env config (default `0`). `Sale.TaxAmount` defaults to `0` (or `Subtotal * DEFAULT_TAX_RATE`) and remains editable per sale.

### Columns Without DB Defaults (Mandatory Explicit Supply)
Per `SCHEMA_SUMMARY.md`, backend/SQL procedures MUST always supply:
- `Inventory.LastUpdatedAt` (`SYSUTCDATETIME()` / `GETDATE()`)
- `StockMovement.MovementDate`
- `Purchase.PurchaseDate`
- `ServiceOrder.OrderDate` and `ServiceOrder.Status`
- `ServiceAssignment.AssignedDate` and `ServiceAssignment.AssignmentStatus`
- `Customer.Type`, `Employee.Type`
- `Payment.Type`, `Payment.PaymentMethod`, `Payment.PaymentDirection`, `Payment.EmployeeResponsibleId`

---

## 7. SQL Additive Script Workflow

All new database objects reside in `/backend/sql/` and must be **idempotent** (`CREATE OR ALTER VIEW/PROCEDURE`, `IF NOT EXISTS`) and well-commented:
1. `00_seed_reference_data.sql` — 5 Roles, 4 ServiceTypes, 12 Brands, 7 Categories, default `Main Shop` Warehouse.
2. `01_views.sql` — Read-optimized views (`vw_ProductCatalog`, `vw_SaleSummary`, `vw_PurchaseSummary`, `vw_LowStockInventory`, `vw_CashFlow`, etc.).
3. `02_stored_procedures.sql` — Transactional stored procedures (`usp_*`).
4. `03_indexes.sql` — Non-clustered covering/filtering indexes for common joins and searches.
5. `04_reports.sql` — Analytical queries (JOINs, GROUP BY, HAVING, subqueries, CTEs, window functions).

**Execution Gate:** SQL files are only applied to SQL Server via `npm run db:apply -- <file>` **after** the user reviews the file and explicitly approves execution. Every object must be documented in `docs/SQL_REFERENCE.md`.
