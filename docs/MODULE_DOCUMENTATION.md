# Module Technical Documentation — HVAC Management System

> **Standard:** Follows Blueprint Section 4.1 & 4.2.  
> **Rule:** Every module (`M1`–`M10`) must have all 18 sections completed alongside its implementation, documenting **actual** implemented behavior (never planned assumptions).

---

## Reusable 18-Section Module Documentation Template

Copy this template for each module when implementing it in Phase 7:

```markdown
---

## Module M<X>: <Module Name>

### 1. Module Overview
- **What is this module?** ...
- **What does it do?** ...
- **What problem does it solve?** ...

### 2. Purpose and Requirements
- **Why is this module necessary?** ...
- **PRD / Requirements fulfilled:** ...
- **Target users & roles:** ...

### 3. Features and Responsibilities
- **Implemented features:** ...
- **Planned / deferred features (if any):** ...

### 4. Dependencies
- **Module dependencies:** ...
- **External services / APIs:** ...
- **Libraries & packages:** ...

### 5. Architecture and Internal Structure
- **Module architecture:** ...
- **Folders & files:** (backend routes/controller/service/repository/schema + frontend pages/components/hooks)
- **Component responsibilities:** ...

### 6. Working Flow
- **Step-by-step process:** ...
- **Frontend -> API -> Service -> Repository -> Database flow:** ...
- **Flowchart / Sequence diagram (Mermaid where helpful):** ...

### 7. Frontend Implementation
- **Pages, components, forms & UI elements:** ...
- **State management (TanStack Query keys/mutations, react-hook-form):** ...
- **Backend communication:** ...
- **Loading, success & error states:** ...

### 8. Backend Implementation
- **Routes, controllers, services & middleware:** ...
- **Request processing:** ...
- **Response generation:** ...

### 9. Database Implementation
- **Tables used:** ...
- **Fields, relationships, constraints & indexes:** ...
- **Views / Stored Procedures / Queries used (`SQL_REFERENCE.md`):** ...
- **Read/write & transaction behavior:** ...

### 10. Validation
- **Validated inputs (body, params, query, forms):** ...
- **Zod schemas (frontend & backend):** ...
- **Business rules & validation error messages:** ...

### 11. Security
- **Authentication & RBAC permissions:** ...
- **Ownership / row-level checks:** ...
- **Input sanitization & sensitive data protection:** ...

### 12. Integrations
- **Interactions with other modules:** ...
- **Data exchanged:** ...

### 13. Libraries and Tools
- **Libraries used & justification:** ...

### 14. Configuration
- **Environment variables & settings (no secrets):** ...

### 15. Error Handling
- **Common errors & HTTP/domain codes:** ...
- **Recovery behavior & known limitations:** ...

### 16. Testing and Results
- **Test cases & scenarios (functional, validation, RBAC, Light/Dark/System themes, responsive, accessibility):** ...
- **Actual tests executed & results:** ...
- **Pending / failed tests:** ...

### 17. Usage Guide
- **How to access & use (step-by-step):** ...
- **Examples:** ...

### 18. Maintenance and Troubleshooting
- **How to maintain or extend:** ...
- **Common issues & solutions:** ...
```

---

## Module Sections Index (To Be Populated During Phase 7)

| Module | Name | Documentation Status |
|---|---|---|
| M1 | Auth, Roles & Employees | Completed (v1) |
| M2 | Product Catalog | Completed (v1) |
| M3 | Customers | Completed (v1) |
| M4 | Warehouses & Suppliers | Completed (v1) |
| M5 | Inventory, Stock Movements & Product Units | Pending Implementation |
| M6 | Procurement | Pending Implementation |
| M7 | Sales | Pending Implementation |
| M8 | Service Orders & Technician Assignment | Pending Implementation |
| M9 | Finance | Pending Implementation |
| M10 | Dashboard & Reports | Pending Implementation |

---

## Module M1: Auth, Roles & Employees

### 1. Module Overview
- **What is this module?** The authentication, role-based access control (RBAC), staff directory, and profile management module of the HVAC Management System.
- **What does it do?** Authenticates `Login` employees using JWTs (`httpOnly` cookies + `Authorization: Bearer` header fallback), enforces role permissions across backend routes, manages permanent and seasonal employees (`Login` and `NonLogin` types, multi-valued phones/addresses), supports password changes and admin password resets, and surfaces Shop Profile + My Profile settings.
- **What problem does it solve?** Secures internal shop operations against unauthorized access while tracking both app-using core staff and non-login seasonal helpers (*shagirds*) / freelance technicians (*ustads*) in a single `Employee` table.

### 2. Purpose and Requirements
- **Why is this module necessary?** Every transactional module (`M2`–`M10`) requires an authenticated `EmployeeId` (`EmployeeResponsibleId`, `CreatedByEmployeeId`, `ServiceAssignment.EmployeeId`) and role enforcement (`Administrator`, `Manager`, `Sales Staff`, `InventoryStaff`, `Technician`).
- **PRD / Requirements fulfilled:** PRD M1 (`Auth, Roles & Employees`), RBAC Matrix (Section 5), `Requirements.md` permanent core vs seasonal workforce (`Login` / `NonLogin`), and `REFERENCE_DATA.md` Shop Profile (`NEXT_PUBLIC_SHOP_*`).
- **Target users & roles:** `Administrator` (full R/W), `Manager` (read-only directory), all `Login` roles (`login`, `logout`, `me`, `change-password`), and `Technician` (own profile read).

### 3. Features and Responsibilities
- **Implemented features:**
  - `POST /auth/login` with `bcryptjs` verification, `Employee.Type = 'Login'` & `IsActive = 1` checks, rate limiting (20/15m), `httpOnly` cookie issuance + Bearer token return.
  - `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/change-password`.
  - `GET /roles` (`Administrator`, `Manager`).
  - `GET /employees` (paginated, searchable, sortable, filterable by role/type/active status), `GET /employees/:id` (with `Technician` own-profile enforcement), `POST /employees`, `PATCH /employees/:id`, `PATCH /employees/:id/reset-password`, `DELETE /employees/:id` (soft-delete `IsActive = 0`, self-deactivation prevented).
  - Idempotent CLI admin bootstrap (`backend/scripts/seed-admin.ts` via `npm run db:seed-admin`).
  - Frontend `/login` form, `AppShell` session gate, role-filtered `Sidebar`, `Topbar` user menu + Sign Out, `/employees` DataTable + `EmployeeFormSheet` + `EmployeeDetailSheet` + `ResetPasswordDialog`, and `/settings` My Profile + Change Password + Shop Profile.
- **Pending live verification:** Seeding `dbo.Role` via `backend/sql/00_seed_reference_data.sql` and running `npm run db:seed-admin` await explicit user OK.

### 4. Dependencies
- **Module dependencies:** Core Setup (Phases 4–6).
- **External services / APIs:** None.
- **Libraries & packages:** `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `express-rate-limit`, `zod`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`.

### 5. Architecture and Internal Structure
- **Backend:**
  - `backend/src/utils/jwt.ts` — JWT sign/verify helpers.
  - `backend/src/middleware/auth.middleware.ts` — Extracts cookie or Bearer token, verifies JWT, and re-validates active `Login` status in SQL Server.
  - `backend/src/middleware/rbac.middleware.ts` — `authorizeRoles(...roles)` middleware.
  - `backend/src/modules/auth/*` — `auth.schema.ts`, `auth.repository.ts`, `auth.service.ts`, `auth.controller.ts`, `auth.routes.ts`.
  - `backend/src/modules/employees/*` — `employees.schema.ts`, `employees.repository.ts`, `employees.service.ts`, `employees.controller.ts`, `employees.routes.ts`.
  - `backend/scripts/seed-admin.ts` — Interactive/env-driven initial `Administrator` creator.
- **Frontend:**
  - `frontend/src/types/auth.ts`, `frontend/src/lib/permissions.ts`, `frontend/src/lib/validations/{auth,employees}.ts`.
  - `frontend/src/hooks/{use-auth,use-employees}.ts`.
  - `frontend/src/components/layout/{app-shell,sidebar,topbar}.tsx`.
  - `frontend/src/components/modules/employees/{employee-form-sheet,employee-detail-sheet,reset-password-dialog}.tsx`.
  - `frontend/src/app/(auth)/login/page.tsx`, `frontend/src/app/(dashboard)/{employees,settings}/page.tsx`.

### 6. Working Flow
```mermaid
sequenceDiagram
    participant B as Browser (/login)
    participant API as Express /api/v1/auth/login
    participant DB as SQL Server (HVAC_Management)
    B->>API: POST { username, password }
    API->>DB: SELECT Employee + Role + LoginEmployee
    API->>API: Check IsActive=1, Type='Login', bcrypt.compare
    API-->>B: Set-Cookie hvac_token (HttpOnly) + { user, token }
    B->>API: GET /api/v1/auth/me (cookie sent automatically)
    API->>DB: Verify active Employee & Role
    API-->>B: EmployeeDetail -> AppShell unlocks role-filtered UI
```

### 7. Frontend Implementation
- `AppShell` queries `/auth/me` via `useAuth()`; while loading, renders skeleton placeholders; on unauthenticated `401`, redirects to `/login`.
- `Sidebar` filters navigation groups via `canAccessNav(user.roleName, item.href)`.
- `/employees` uses `DataTable` with server-side pagination/search/sort and filter dropdowns (`Role`, `Type`, `Status`); `Manager` gets read-only actions while `Administrator` gets New, Edit, Reset Password, and Deactivate actions.
- `/settings` displays the logged-in user's profile (`phones`, `addresses`, `hireDate`, `roleName`), a Change Password form, and the read-only Shop Profile + Google Maps embed.

### 8. Backend Implementation
- Strict 4-layer separation (`routes -> controller -> service -> repository`).
- `employees.service.ts` enforces row-level ownership (`Technician` can only fetch `:id === req.user.employeeId`), prevents self-deactivation, prevents self-role demotion, and requires a password when promoting `NonLogin` -> `Login`.
- `employees.repository.ts` uses `withTransaction` to insert/update `Employee`, `LoginEmployee`, `EmployeeAddress`, and `EmployeePhoneNumber` atomically.

### 9. Database Implementation
- **Tables used:** `dbo.Role`, `dbo.Employee`, `dbo.LoginEmployee`, `dbo.EmployeeAddress`, `dbo.EmployeePhoneNumber`.
- **Constraints honored:** `DOMAIN_RoleName`, `DOMAIN_Type` (`Login` / `NonLogin`), `Salary >= 0`, `UQ` on `Role.RoleName` and `LoginEmployee.Username`.
- **Missing DB defaults supplied:** `Employee.Type`, `Employee.IsActive` (explicitly passed on insert).

### 10. Validation
- **Backend Zod:** `loginSchema`, `changePasswordSchema`, `employeeListQuerySchema`, `createEmployeeSchema`, `updateEmployeeSchema`, `resetPasswordSchema`, `employeeIdParamSchema`.
- **Frontend Zod:** `loginSchema`, `changePasswordSchema`, `employeeFormSchema`, `resetPasswordFormSchema` matching backend constraints.

### 11. Security
- Passwords hashed with `bcryptjs` (`BCRYPT_SALT_ROUNDS = 10`).
- JWT stored in `httpOnly`, `SameSite=Lax` cookie (`Secure` in production); Bearer header accepted for API testing.
- `authenticate` middleware queries SQL Server on every request so deactivated accounts or demoted `NonLogin` staff are immediately rejected.
- `POST /auth/login` rate-limited (20 requests / 15 minutes).
- `pino` logger redacts `authorization`, `cookie`, `password`, `PasswordHash`, and `token`.

### 12. Integrations
- Provides `req.user` (`employeeId`, `username`, `role`) and `authorizeRoles(...)` to all downstream modules (`M2`–`M10`).
- Provides `useAuth()` and `permissions.ts` to `AppShell`, `Sidebar`, `Topbar`, and every module page.

### 13. Libraries and Tools
- `bcryptjs` (pure JS bcrypt hashing without native build issues on Windows), `jsonwebtoken` (HS256 JWT), `cookie-parser`, `express-rate-limit`, `zod`, `react-hook-form`, `@tanstack/react-query`.

### 14. Configuration
- Backend: `JWT_SECRET` (min 32 chars), `JWT_EXPIRES_IN`, `COOKIE_NAME`.
- Seed CLI optional env vars: `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_EMAIL`.

### 15. Error Handling
- Invalid credentials, inactive employee/role, or `NonLogin` type all return uniform `401 UNAUTHORIZED` (`Invalid username or password` / `Account is inactive or not permitted to sign in`) to avoid user enumeration.
- Duplicate `LoginEmployee.Username` maps SQL `2627`/`2601` to `409 DUPLICATE_RECORD`.
- Self-deactivation or self-role removal returns `422 BUSINESS_RULE_VIOLATION`.

### 16. Testing and Results
- **Backend (`tests/auth-and-employees.test.ts` — 6 tests, mocked DB pool):** Verified login + `httpOnly` cookie, `NonLogin` rejection (`401`), unauthenticated `/auth/me` (`401`), `Technician` own-profile (`200`) vs other profile (`403`), `Manager` create block (`403`), `Login` validation (`400`), and `Administrator` self-deactivation guard (`422`). **All 6 passed** (11/11 total backend tests passed).
- **Frontend (`tests/m1-auth-rbac.test.tsx` & `tests/theme-and-settings.test.tsx`):** Verified RBAC permission helpers across all 5 roles, `employeeFormSchema` `Login` vs `NonLogin` conditional validation, `ThemeSwitcher`, and `SettingsShopProfilePage`. **All 8 frontend tests passed.**
- **Pending live DB integration test:** End-to-end live login + employee CRUD against SQL Server pending user OK to run `00_seed_reference_data.sql` and `db:seed-admin`.

### 17. Usage Guide
1. Apply `backend/sql/00_seed_reference_data.sql` via `npm run db:apply -- sql/00_seed_reference_data.sql` (creates the 5 `Role` rows).
2. Run `cd backend; npm run db:seed-admin` to create the initial `Administrator` account.
3. Open `http://localhost:3000/login` and sign in.
4. Navigate to **Employees** (`/employees`) to add staff (`Login` or `NonLogin`), manage phones/addresses, or reset passwords.
5. Navigate to **Shop Profile & Settings** (`/settings`) to view your own profile or change your password.

### 18. Maintenance and Troubleshooting
- **Forgot Admin Password:** Re-run `npm run db:seed-admin` with a new username or reset via an active `Administrator` in `/employees`.
- **401 on Valid Cookie:** Confirm `CORS_ORIGIN` in `backend/.env` matches the frontend origin (`http://localhost:3000`) and `NEXT_PUBLIC_API_URL` uses the same hostname (`localhost` vs `127.0.0.1`) so cookies are sent on XHR/fetch requests.

---

## Module M2: Product Catalog

### 1. Module Overview
- **What is this module?** The product master catalog managing brands, broad product categories, base products, and appliance subtype specifications (`AC`, `Refrigerator`, `WashingMachine`, `Microwave`, or subtype-less spare parts/consumables/gases).
- **What does it do?** Provides full CRUD + soft-delete (`IsActive`) for `Brand`, `Category`, and `Product` (inserting/updating the base `Product` and its 1:1 subtype row atomically), along with 8 original SVG AC-type illustrations and TON cooling capacity presets.
- **What problem does it solve?** Separates product models/pricing/specs from physical serialized units (`M5`) and eliminates free-text AC-type typos via Zod enums and centralized reference lookups.

### 2. Purpose and Requirements
- **Why is this module necessary?** Procurement (`M6`), Sales (`M7`), and Inventory (`M5`) all reference `ProductId` and rely on `RetailPrice`, `WholeSalePrice`, and `IsSerialTracked`.
- **PRD / Requirements fulfilled:** PRD M2 (`Product Catalog`), `REFERENCE_DATA.md` AC types / TON units / Refrigerants (`R32`/`R410A`/`R22`), and `Requirements.md` appliance subtypes + spare parts/gases.
- **Target users & roles:** `Administrator`, `Manager`, and `InventoryStaff` (`R W`); `Sales Staff` and `Technician` (`R`).

### 3. Features and Responsibilities
- **Implemented features:**
  - `/brands` & `/categories` CRUD + activate/deactivate + search/sort/pagination.
  - `/products` list with `LEFT JOIN` subtype resolution (`kind`), filters (`categoryId`, `brandId`, `kind`, `isActive`, `isSerialTracked`), search, and sort.
  - Transactional `POST /products` & `PATCH /products/:id` (discriminated union by `kind`, enforcing immutable `kind` after creation, verifying active Brand & Category, and `IsSerialTracked` defaults).
  - 8 original 4:3 SVG AC-type illustrations (`frontend/public/ac-types/*.svg`) mapped in `frontend/src/lib/constants/ac-types.ts`.
  - Frontend `/catalog` (Products table + kind-switching `ProductFormSheet` + wholesale>retail non-blocking warning + TON presets) and `/catalog/brands-categories` (2-tab Brands & Categories page).
- **SQL view staged:** `dbo.vw_ProductCatalog` in `backend/sql/01_views.sql` (pending user OK to apply).

### 4. Dependencies
- **Module dependencies:** M1 (Auth & RBAC).
- **External services / APIs:** None.
- **Libraries & packages:** `zod`, `mssql`, `react-hook-form`, `@tanstack/react-query`, `next/image`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/catalog/catalog.{schema,repository,service,controller,routes}.ts`, `backend/sql/01_views.sql`.
- **Frontend:** `frontend/src/lib/constants/ac-types.ts`, `frontend/public/ac-types/*.svg`, `frontend/src/types/catalog.ts`, `frontend/src/lib/validations/catalog.ts`, `frontend/src/hooks/use-catalog.ts`, `frontend/src/components/modules/catalog/{ac-type-illustration,product-form-sheet}.tsx`, `frontend/src/app/(dashboard)/catalog/{page,brands-categories/page}.tsx`.

### 6. Working Flow
1. User opens `/catalog` (fetches `/products`, `/brands`, `/categories`).
2. User clicks **New Product** and selects `kind` (`AC`, `Refrigerator`, `WashingMachine`, `Microwave`, `None`).
3. `ProductFormSheet` toggles subtype fields and auto-sets `IsSerialTracked` (`true` for appliances, `false` for `None`); selecting `ACType` updates the SVG preview and TON preset buttons.
4. `POST /api/v1/products` validates the discriminated union with Zod, checks `Brand.IsActive` & `Category.IsActive`, and executes `INSERT dbo.Product` + subtype `INSERT` in `withTransaction`.

### 7. Frontend Implementation
- `/catalog`: `DataTable` with AC illustration thumbnails (`ACTypeIllustration` using `next/image` + `dark:invert` + fallback icon), kind badges, specification summaries, retail/wholesale PKR columns, and 4 filter dropdowns.
- `/catalog/brands-categories`: Single page with accessible `tablist` switching between **Brands** and **Categories** tables + `FormDialog` modals.

### 8. Backend Implementation
- `catalog.routes.ts` mounts `/brands`, `/categories`, and `/products` with `authenticate`, `authorizeRoles`, and `validate`.
- `catalog.service.ts` validates active brand/category and blocks post-creation `kind` changes (`422 BUSINESS_RULE_VIOLATION`).
- `catalog.repository.ts` uses `withTransaction` for atomic `Product` + subtype writes and `LEFT JOIN` reads.

### 9. Database Implementation
- **Tables used:** `dbo.Brand`, `dbo.Category`, `dbo.Product`, `dbo.AC`, `dbo.Refrigerator`, `dbo.WashingMachine`, `dbo.Microwave`.
- **View:** `dbo.vw_ProductCatalog` (`backend/sql/01_views.sql`).
- **Constraints honored:** `UQ_BrandId_Model`, `RetailPrice >= 0`, `WholeSalePrice >= 0`, `CoolingCapacity >= 0`, `StorageCapacity > 0`, `LoadCapacity > 0`, `VolumeCapacity > 0`, `PowerOutputWatts > 0`.

### 10. Validation
- Backend & Frontend Zod schemas enforce discriminated-union subtype fields, `AC_TYPES` enum (8 fixed values), `REFRIGERANT_TYPES` enum (`R32`, `R410A`, `R22`), and non-negative prices/capacities.

### 11. Security
- Read routes allow all 5 roles; write/soft-delete routes restrict to `Administrator`, `Manager`, and `InventoryStaff` (`Sales Staff` and `Technician` receive `403 FORBIDDEN`).
- All SQL queries are strictly parameterized with whitelisted `ORDER BY` columns.

### 12. Integrations
- Supplies products, pricing (`RetailPrice`/`WholeSalePrice`), `IsSerialTracked`, brands, and categories to M5 (Inventory/Units), M6 (Procurement), and M7 (Sales).

### 13. Libraries and Tools
- `next/image` for lazy-loaded local SVG illustrations; `zod` discriminated unions for polymorphic subtype validation.

### 14. Configuration
- `AC_TYPE_IMAGE_EXT` and `AC_TYPE_SLUG_MAP` centralized in `frontend/src/lib/constants/ac-types.ts`.

### 15. Error Handling
- Duplicate `(BrandId, Model)` or duplicate `BrandName`/`CategoryName` maps SQL `2627`/`2601` to `409 DUPLICATE_RECORD`.
- Inactive Brand/Category returns `400 VALIDATION_ERROR`.
- Attempting to change `kind` on `PATCH` returns `422 BUSINESS_RULE_VIOLATION`.

### 16. Testing and Results
- **Backend (`tests/catalog.test.ts` — 4 tests, mocked `db/pool`):** Verified `Sales Staff` read (`200`) / write block (`403`), `InventoryStaff` atomic `AC` create (`201`), invalid `ACType` & inactive `Brand` rejection (`400`), `kind` change block (`422`), and duplicate `(BrandId, Model)` mapping (`409`). All 4 passed (15/15 total backend tests passed).
- **Frontend (`tests/m2-catalog.test.tsx` — 4 tests):** Verified all 8 `ACType` SVG files exist on disk, `ACTypeIllustration` renders & falls back on error, `canWriteCatalog` RBAC helper, and `productFormSchema` Microwave validation. All 4 passed (12/12 total frontend tests passed).
- **Pending live DB test:** Applying `00_seed_reference_data.sql` + `01_views.sql` and testing live CRUD against SQL Server awaits user OK.

### 17. Usage Guide
1. Open **Catalog** (`/catalog`) to browse/filter products or click **New Product** to add an AC, Refrigerator, Washing Machine, Microwave, or spare part.
2. Click **Brands & Categories** (`/catalog/brands-categories`) to manage brands and categories across the two tabs.

### 18. Maintenance and Troubleshooting
- To switch AC illustrations from `.svg` to `.webp`, replace files in `frontend/public/ac-types/` with matching slugs and update `AC_TYPE_IMAGE_EXT` in `frontend/src/lib/constants/ac-types.ts`.

---

## Module M3: Customers

### 1. Module Overview
- **What is this module?** The customer directory module handling both `Retail` (homeowner/walk-in) and `Wholesale` (commercial/institutional) customers.
- **What does it do?** Provides full CRUD + soft-delete (`IsActive = 0`) for `Customer` and conditional 1:1 `WholeSaleCustomer` records (`BusinessName`, `TaxOrRegistrationNumber`), with a confirmation guard before downgrading a `Wholesale` customer to `Retail`.
- **What problem does it solve?** Separates personal contact info from commercial business details using SQL Server supertype/subtype inheritance without duplicating tables or silently losing business metadata.

### 2. Purpose and Requirements
- **Why is this module necessary?** Sales (`M7`) and Service Orders (`M8`) link directly to `CustomerId`, and `Sale.SaleType = 'Wholesale'` requires `Customer.Type = 'Wholesale'`.
- **PRD / Requirements fulfilled:** PRD M3 (`Customers`), `Requirements.md` customer & business-customer inheritance.
- **Target users & roles:** Intended for `Administrator`, `Manager`, `Sales Staff` (`R W`), and `Technician` (`R` for customers of own jobs). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- **Implemented features:**
  - `GET /api/v1/customers` (paginated, search across name/phone/email/business/tax#, filter by `Type` & `IsActive`, sortable).
  - `GET /api/v1/customers/:id`, `POST /api/v1/customers`, `PATCH /api/v1/customers/:id`, `DELETE /api/v1/customers/:id`.
  - Transactional insert/update of `Customer` + `WholeSaleCustomer`.
  - Safe `Wholesale -> Retail` downgrade guard (`409 WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED` unless `confirmRemoveWholesaleDetails: true`).
  - Frontend `/customers` DataTable + `CustomerFormSheet` (soft contact warning + Pakistani phone format hint + downgrade `ConfirmDialog`) and `/customers/[id]` profile page with placeholder tabs for M7 Sales History and M8 Service History.
- **SQL view staged:** `dbo.vw_CustomerDirectory` in `backend/sql/01_views.sql`.

### 4. Dependencies
- **Module dependencies:** M1 (Core layout & API conventions).
- **External services / APIs:** None.
- **Libraries & packages:** `zod`, `mssql`, `react-hook-form`, `@tanstack/react-query`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/customers/customers.{schema,repository,service,controller,routes}.ts`, `backend/sql/01_views.sql` (`vw_CustomerDirectory`).
- **Frontend:** `frontend/src/types/customers.ts`, `frontend/src/lib/validations/customers.ts`, `frontend/src/hooks/use-customers.ts`, `frontend/src/components/modules/customers/customer-form-sheet.tsx`, `frontend/src/app/(dashboard)/customers/{page,[id]/page}.tsx`.

### 6. Working Flow
1. Creating a `Wholesale` customer validates `businessName` via Zod, inserts `Customer`, and inserts `WholeSaleCustomer` inside `withTransaction`.
2. Editing a `Wholesale` customer to `Retail` returns `409 WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED` if a `WholeSaleCustomer` row exists; the UI opens a `ConfirmDialog` and re-submits with `confirmRemoveWholesaleDetails: true` only on confirmation.

### 7. Frontend Implementation
- `/customers`: `DataTable` with `Retail`/`Wholesale` badges, business name subtitle, filters, and `CustomerFormSheet`.
- `/customers/[id]`: Profile card + `Sales History (M7)` and `Service History (M8)` placeholder tabs (no faked data).

### 8. Backend Implementation
- `customers.service.ts` checks `hasWholeSaleRow(customerId)` on `Wholesale -> Retail` transitions.
- `customers.repository.ts` uses `ISNULL(c.IsActive, 1)` to handle the nullable `Customer.IsActive` column safely.

### 9. Database Implementation
- **Tables used:** `dbo.Customer`, `dbo.WholeSaleCustomer`.
- **View:** `dbo.vw_CustomerDirectory` (`backend/sql/01_views.sql`).
- **Constraints honored:** `DOMAIN_Customer_Type` (`Retail` / `Wholesale`), `FK_WholeSaleCustomer_Customer` (`ON DELETE CASCADE`).
- **Missing DB default supplied:** `Customer.Type` explicitly supplied on every insert/update.

### 10. Validation
- Zod schemas enforce `firstName`, `lastName`, `Type` enum, valid email when non-empty, and `businessName` required when `Type = 'Wholesale'`. Phone/email presence and Pakistani phone pattern are non-blocking UI hints.

### 11. Security
- Parameterized queries + whitelisted `ORDER BY` columns. *(Auth/RBAC gates temporarily removed per user request; planned RBAC is documented in `API_DOCUMENTATION.md`.)*

### 12. Integrations
- Provides customer lookup and `Retail`/`Wholesale` type validation for M7 (Sales) and M8 (Service Orders), which will also populate the `/customers/[id]` history tabs.

### 13. Libraries and Tools
- `zod`, `react-hook-form`, `@tanstack/react-query`, `mssql`.

### 14. Configuration
- None beyond core DB/API config.

### 15. Error Handling
- `409 WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED` when attempting `Wholesale -> Retail` without `confirmRemoveWholesaleDetails: true`.
- `404 NOT_FOUND` when customer ID does not exist.

### 16. Testing and Results
- **Backend (`tests/customers.test.ts` — 5 tests, mocked `db/pool`):** Verified list with wholesale fields, transactional `Wholesale` insert, `businessName` validation (`400`), `Wholesale -> Retail` confirmation guard (`409` then `200`), and soft-deactivate (`200`). **All 5 passed** (18/18 total backend tests passed).
- **Frontend (`tests/m3-customers.test.tsx` — 3 tests):** Verified `customerFormSchema` wholesale requirement, blank contact allowance, and `isStandardPakistaniPhone` hints. **All tests passed.**

### 17. Usage Guide
1. Open **Customers** (`/customers`) to search/filter or click **New Customer**.
2. Choose **Wholesale** to reveal Business Name and Tax/Registration Number fields.
3. Click any customer name or eye icon to open `/customers/[id]`.

### 18. Maintenance and Troubleshooting
- When implementing M7 and M8, replace the empty-state placeholders in `frontend/src/app/(dashboard)/customers/[id]/page.tsx` with live `Sales` and `ServiceOrder` queries.

---

## Module M4: Warehouses & Suppliers

### 1. Module Overview
- **What is this module?** The master directory for physical storage locations (`Warehouse`) and product/parts vendors (`Supplier`).
- **What does it do?** Provides paginated, searchable CRUD + soft-delete (`IsActive`) for both `Warehouse` and `Supplier`, prevents deactivating a warehouse holding positive stock, and provides a Supplier profile detail page.
- **What problem does it solve?** Enables multi-location inventory tracking (`M5`) and supplier procurement (`M6`).

### 2. Purpose and Requirements
- **Why is this module necessary?** `Inventory` and `StockMovement` require `WarehouseId`, and `Purchase` requires both `WarehouseId` and `SupplierId`.
- **PRD / Requirements fulfilled:** PRD M4 (`Warehouses & Suppliers`), `Requirements.md` multi-location storage & supplier tracking.
- **Target users & roles:** Intended for `Administrator`, `Manager`, `InventoryStaff` (`R W` on both; `Sales Staff` & `Technician` `R` on Warehouses). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- `/warehouses`: CRUD + activate/deactivate (`IsActive`), `Inventory.Quantity > 0` deactivation guard (`422`), unique `WarehouseName` (`409`).
- `/suppliers`: CRUD + activate/deactivate (`IsActive`), required `Phone`, unique `SupplierName` (`409`).
- `/suppliers/[id]`: Vendor profile view + placeholder **Purchase History (M6)** tab.
- `backend/sql/03_indexes.sql`: Filtered/covering index `IX_Supplier_IsActive_SupplierName` (staged, pending user OK).

### 4. Dependencies
- **Module dependencies:** M1 (Core layout & API conventions). Soft read dependency on `dbo.Inventory` for warehouse deactivation guard.
- **External services / APIs:** None.
- **Libraries & packages:** `zod`, `mssql`, `react-hook-form`, `@tanstack/react-query`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/warehouses/*`, `backend/src/modules/suppliers/*`, `backend/sql/03_indexes.sql`.
- **Frontend:** `frontend/src/types/supply.ts`, `frontend/src/lib/validations/supply.ts`, `frontend/src/hooks/use-supply.ts`, `frontend/src/app/(dashboard)/warehouses/page.tsx`, `frontend/src/app/(dashboard)/suppliers/{page,[id]/page}.tsx`.

### 6. Working Flow
- Deactivating a `Warehouse` (`DELETE /api/v1/warehouses/:id` or `PATCH` with `isActive: false`) queries `SUM(Quantity) FROM dbo.Inventory WHERE WarehouseId = @id AND Quantity > 0`; if `> 0`, it rejects with `422 BUSINESS_RULE_VIOLATION`.

### 7. Frontend Implementation
- `/warehouses`: `DataTable` + `FormDialog` + `ConfirmDialog`.
- `/suppliers`: `DataTable` + `FormSheet` + `ConfirmDialog`.
- `/suppliers/[id]`: Profile card + `Purchase History (M6)` empty-state tab.

### 8. Backend Implementation
- `warehouses.service.ts` enforces `ensureNoPositiveInventory(warehouseId)` before any deactivation.
- `suppliers.service.ts` & `suppliers.repository.ts` handle parameterized CRUD and SQL `2627`/`2601` -> `409 DUPLICATE_RECORD`.

### 9. Database Implementation
- **Tables used:** `dbo.Warehouse`, `dbo.Supplier`, `dbo.Inventory` (read-only check).
- **Index staged:** `IX_Supplier_IsActive_SupplierName` in `backend/sql/03_indexes.sql`.

### 10. Validation
- `warehouseFormSchema` / `createWarehouseSchema`: `warehouseName` required (`<= 100`), optional `warehouseLocation` (`<= 250`).
- `supplierFormSchema` / `createSupplierSchema`: `supplierName` required (`<= 100`), `phone` required (`3..25`), optional email/address/contact/tax#.

### 11. Security
- Parameterized SQL + explicit sort-column whitelists. *(Auth/RBAC gates temporarily removed per user request.)*

### 12. Integrations
- Supplies `WarehouseId` to M5 (Inventory), M6 (Procurement), and M7 (Sales), and `SupplierId` to M6 (which will also populate the `/suppliers/[id]` Purchase History tab).

### 13. Libraries and Tools
- `zod`, `react-hook-form`, `@tanstack/react-query`, `mssql`.

### 14. Configuration
- None beyond core DB/API config.

### 15. Error Handling
- `409 DUPLICATE_RECORD` on duplicate `WarehouseName` or `SupplierName`.
- `422 BUSINESS_RULE_VIOLATION` when attempting to deactivate a warehouse holding positive stock.

### 16. Testing and Results
- **Backend (`tests/warehouses-suppliers.test.ts` — 3 tests, mocked `db/pool`):** Verified non-empty warehouse deactivation block (`422`), empty warehouse deactivation (`200`) + duplicate name (`409`), and supplier required `Phone` (`400`) + create (`201`).
- **Frontend (`tests/m4-supply.test.tsx` — 2 tests):** Verified `warehouseFormSchema` and `supplierFormSchema` validation. **All 17 frontend tests passed.**

### 17. Usage Guide
1. Manage storerooms/godowns under **Warehouses** (`/warehouses`).
2. Manage parts/unit vendors under **Suppliers** (`/suppliers`) and click any supplier to view `/suppliers/[id]`.

### 18. Maintenance and Troubleshooting
- When implementing M6, wire the **Purchase History (M6)** tab in `frontend/src/app/(dashboard)/suppliers/[id]/page.tsx` to `GET /api/v1/purchases?supplierId=...`.

---

## Module M5: Inventory, Stock Movements & Product Units

### 1. Module Overview
- **What is this module?** Operational stock control, immutable audit-trail ledger, and individual serial-unit tracking across warehouses.
- **What does it do?** Tracks per-warehouse quantities and `MinStockQuantity` thresholds (`Inventory`), executes atomic adjustments (`sp_AdjustStock`) and inter-warehouse transfers (`sp_TransferStock`) producing immutable `StockMovement` rows, and manages individual `ProductUnit` serial records (including manual/refurbished intake, status lifecycle, and warranty dates).
- **What problem does it solve?** Prevents negative stock, eliminates un-audited stock changes by pairing every inventory delta with a `StockMovement` row inside the same SQL transaction, highlights low-stock SKUs, and tracks individual serialized units (ACs, refrigerators, refurbished equipment).

### 2. Purpose and Requirements
- **Why is this module necessary?** M6 (Procurement), M7 (Sales), and M8 (Service Orders) rely on `Inventory`, `StockMovement`, and `ProductUnit` consistency rules and shared transactional helpers.
- **PRD / Requirements fulfilled:** PRD M5 (`Inventory, Stock Movements & Product Units`), `SCHEMA_SUMMARY.md` explicit `LastUpdatedAt`/`MovementDate` population rules and zero-negative stock enforcement.
- **Target users & roles:** Intended for `Administrator`, `Manager`, and `InventoryStaff` (`R W` on Inventory/Movements/Units; `Sales Staff` & `Technician` `R`). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- `/inventory` (**Stock Levels** tab): Warehouse/Category/Brand/`Low Stock Only` filters, search, `Min Stock` threshold edit dialog, `Adjust Stock` dialog, and `Transfer Stock` dialog.
- `/inventory` (**Movement History** tab): Read-only `StockMovement` ledger filtered by warehouse, movement type (`PurchaseIn`, `SaleOut`, `TransferIn`, `TransferOut`, `AdjustmentIn`, `AdjustmentOut`, `ReturnIn`), date range, cause type, and search.
- `/inventory` (**Serial Units** tab): Paginated `ProductUnit` registry, **Register Serial Unit** dialog (restricted to active `IsSerialTracked = true` products), **Update Serial Unit** dialog (status + warranty dates), and **Unit Detail Drawer** (`FormSheet`) showing `PurchasedUnit`/`SoldUnit` link IDs and recent product stock movements.
- Shared backend helper `applyStockDeltaInTx` exported from `inventory.repository.ts` for M6/M7 transactions.
- Additive SQL objects staged in `backend/sql/01_views.sql`, `backend/sql/02_stored_procedures.sql`, and `backend/sql/03_indexes.sql`.

### 4. Dependencies
- **Module dependencies:** M1 (`Employee` for `EmployeeResponsibleId`), M2 (`Product`, `Brand`, `Category`), M4 (`Warehouse`).
- **External services / APIs:** None.
- **Libraries & packages:** `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `lucide-react`, `sonner`.

### 5. Architecture and Internal Structure
- **Backend:**
  - `backend/src/modules/inventory/inventory.schema.ts`
  - `backend/src/modules/inventory/inventory.helper.ts` (`resolveResponsibleEmployeeId` open-mode fallback)
  - `backend/src/modules/inventory/inventory.repository.ts` (`applyStockDeltaInTx` + CRUD/queries + `executeProc`)
  - `backend/src/modules/inventory/inventory.service.ts`
  - `backend/src/modules/inventory/inventory.controller.ts`
  - `backend/src/modules/inventory/inventory.routes.ts`
  - SQL: `backend/sql/01_views.sql`, `backend/sql/02_stored_procedures.sql`, `backend/sql/03_indexes.sql`
- **Frontend:**
  - `frontend/src/types/inventory.ts`
  - `frontend/src/lib/validations/inventory.ts`
  - `frontend/src/hooks/use-inventory.ts`
  - `frontend/src/components/inventory/stock-dialogs.tsx`
  - `frontend/src/components/inventory/product-unit-dialogs.tsx`
  - `frontend/src/app/(dashboard)/inventory/page.tsx`

### 6. Working Flow
- **Adjustment:** UI form validates -> `POST /api/v1/inventory/adjustments` -> resolves `EmployeeResponsibleId` -> `executeProc('dbo.sp_AdjustStock')` locks `dbo.Inventory WITH (UPDLOCK, HOLDLOCK)` inside a T-SQL `TRANSACTION`, blocks negative quantity (`THROW 50005`), upserts `Inventory` with `SYSUTCDATETIME()`, and inserts `StockMovement` (`AdjustmentIn`/`AdjustmentOut`).
- **Transfer:** UI form ensures `fromWarehouseId !== toWarehouseId` -> `POST /api/v1/inventory/transfers` -> `executeProc('dbo.sp_TransferStock')` atomically deducts source, upserts destination, and inserts both `TransferOut` and `TransferIn` `StockMovement` rows.
- **Serial Unit:** `POST /api/v1/product-units` checks `Product.IsSerialTracked = true` (`422` otherwise) and unique `SerialNumber` (`409` otherwise); `PATCH /api/v1/product-units/:id` enforces valid status transitions and `WarrantyEndDate >= WarrantyStartDate`.

### 7. Frontend Implementation
- **Pages & dialogs:** `/inventory` renders 3 tabs (`Stock Levels`, `Movement History`, `Serial Units`) backed by `DataTable`, `AdjustStockDialog`, `TransferStockDialog`, `MinStockDialog`, `CreateProductUnitDialog`, `EditProductUnitDialog`, and `ProductUnitDetailSheet`.
- **State management:** TanStack Query keys `['inventory', params]`, `['stock-movements', params]`, `['product-units', params]`; mutations invalidate `inventory`, `stock-movements`, `product-units`, and `warehouses` caches.

### 8. Backend Implementation
- Mounted routers in `backend/src/app.ts`: `/api/v1/inventory`, `/api/v1/stock-movements`, `/api/v1/product-units`.
- Every async controller handler uses `try/catch -> next(err)` so operational errors (`AppError`) and T-SQL `THROW 50001+` errors reach `errorHandler` cleanly.

### 9. Database Implementation
- **Tables used:** `dbo.Inventory`, `dbo.StockMovement`, `dbo.ProductUnit`, `dbo.PurchasedUnit`, `dbo.SoldUnit`, `dbo.Product`, `dbo.Warehouse`, `dbo.Employee`.
- **Staged SQL objects (pending user OK to apply):**
  - Views (`01_views.sql`): `dbo.vw_StockByWarehouse`, `dbo.vw_LowStock`
  - Stored Procedures (`02_stored_procedures.sql`): `dbo.sp_AdjustStock`, `dbo.sp_TransferStock`
  - Indexes (`03_indexes.sql`): `IX_StockMovement_ProductId_MovementDate`, `IX_Inventory_WarehouseId`

### 10. Validation
- `adjustStockSchema` / `adjustStockFormSchema`: positive integer `quantity`, valid `warehouseId`/`productId`, `direction` in `In | Out`.
- `transferStockSchema` / `transferStockFormSchema`: `fromWarehouseId !== toWarehouseId`, positive integer `quantity`.
- `createProductUnitSchema` / `updateProductUnitSchema`: `WarrantyEndDate >= WarrantyStartDate`; backend enforces `Product.IsSerialTracked = true`, unique `SerialNumber`, and `ALLOWED_UNIT_TRANSITIONS` (`Sold` cannot jump directly to `InStock` without `Returned` or `UnderRepair`).

### 11. Security
- Parameterized SQL & stored-procedure bindings only; `resolveOrderBy` uses explicit sort column whitelists; `StockMovement` has no update/delete endpoints (immutable audit trail). *(Auth/RBAC gates temporarily removed per user request.)*

### 12. Integrations
- Consumes M2 (`Product` active & `IsSerialTracked`), M4 (`Warehouse`), and M1 (`Employee` for `EmployeeResponsibleId`).
- Provides `applyStockDeltaInTx` and `resolveResponsibleEmployeeId` for M6 (`Purchase`) and M7 (`Sale`) stock updates.

### 13. Libraries and Tools
- `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `vitest`, `supertest`.

### 14. Configuration
- No new environment variables added.

### 15. Error Handling
- T-SQL `THROW 50001..50006` errors from `sp_AdjustStock` / `sp_TransferStock` map to HTTP `422 BUSINESS_RULE_VIOLATION` via `error.middleware.ts`.
- Duplicate `SerialNumber` maps to `409 CONFLICT`; non-serial-tracked product unit creation and invalid unit status transitions map to `422 BUSINESS_RULE_VIOLATION`; `fromWarehouseId === toWarehouseId` maps to `400 VALIDATION_ERROR`.

### 16. Testing and Results
- **Backend (`tests/inventory.test.ts` — 5 tests, mocked `db/pool`):** Verified inventory low-stock filter + `minStockQuantity` update, `sp_AdjustStock` employee fallback + `50005 -> 422` mapping, same-warehouse transfer `400` + `sp_TransferStock` `201`, `ProductUnit` `IsSerialTracked=0` (`422`) / duplicate serial (`409`) / bad warranty dates (`400`), and `ProductUnit` detail history + invalid `Sold -> InStock` transition (`422`). **All 26 backend tests across 6 files passed.**
- **Frontend (`tests/m5-inventory.test.tsx` — 3 tests):** Verified transfer/adjustment form validation, unit serial & warranty date validation, and `StatusBadge` rendering (`UnderRepair`, `AdjustmentOut`). **All 20 frontend tests across 7 files passed.**
- **Production Build Verification:** Isolated `next build` compiled all 14 routes including `/inventory` with exit code `0`.

### 17. Usage Guide
1. Open **Inventory** (`/inventory`) from the sidebar.
2. Filter or search stock levels, toggle **Low Stock Only**, click **Min Stock** to adjust thresholds, or use **Adjust Stock** / **Transfer Stock**.
3. Switch to **Movement History** to audit immutable stock changes or **Serial Units** to register and inspect serial-tracked appliances.

### 18. Maintenance and Troubleshooting
- Apply `backend/sql/01_views.sql`, `backend/sql/02_stored_procedures.sql`, and `backend/sql/03_indexes.sql` in SQL Server (after user `OK`) before calling `POST /api/v1/inventory/adjustments` or `/transfers` against the live DB.

---

## Module M6: Procurement

### 1. Module Overview
- **What is this module?** End-to-end supplier procurement workflow combining purchase order creation, immediate warehouse stock receipt, outgoing supplier payments, and safe cancellations.
- **What does it do?** Creates `Purchase` and `PurchaseDetail` records while atomically adding `Inventory`, recording `PurchaseIn` `StockMovement` rows, creating `ProductUnit` + `PurchasedUnit` links for serial-tracked goods, recording `PurchasePayment` installments via shared `sp_RecordPayment`, and reversing stock cleanly on cancellation (`sp_CancelPurchase`).
- **What problem does it solve?** Eliminates split/inconsistent purchase-vs-inventory state by receiving stock immediately inside the creation transaction (since the DB `Purchase.Status` constraint only permits `Unpaid`, `Partially Paid`, `Paid`, `Cancelled`), enforces exact serial-count matching, and prevents overpayments or cancelling sold stock.

### 2. Purpose and Requirements
- **Why is this module necessary?** Connects M4 (`Supplier` & `Warehouse`) and M2 (`Product`) to M5 (`Inventory` & `ProductUnit`) and M9 (`Payment` cash outflow).
- **PRD / Requirements fulfilled:** PRD M6 (`Procurement`), immediate purchase receipt decision, supplier payables tracking, and M4 Supplier Detail integration.
- **Target users & roles:** Intended for `Administrator`, `Manager` (`R W`), and `InventoryStaff` (`R W` on Purchases, no Payment access once RBAC is re-enabled). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- `/purchases`: Paginated purchase ledger (`DataTable` with Supplier, Status, Date range filters, PKR Total/Paid/Due).
- `CreatePurchaseDialog`: Multi-line purchase form (`useFieldArray`) with active Supplier/Warehouse/Product pickers, live PKR total, and serial number validation (`entered / qty` badge).
- `/purchases/[id]`: Detail view with PKR StatCards (`Total`, `Paid`, `Due`), line items & serial unit badges, Payments timeline, `RecordPaymentDialog`, and `CancelPurchaseDialog`.
- `/suppliers/[id]`: Wired the **Purchase History** tab directly to `GET /api/v1/purchases?supplierId=...`.
- Shared stored procedure `dbo.sp_RecordPayment` supporting `PurchasePayment`, `SalePayment`, `ServiceOrderPayment`, and `Other`.

### 4. Dependencies
- **Module dependencies:** M1 (`Employee`), M2 (`Product`), M4 (`Supplier`, `Warehouse`), M5 (`Inventory`, `StockMovement`, `ProductUnit`, `resolveResponsibleEmployeeId`).
- **External services / APIs:** None.
- **Libraries & packages:** `mssql`, `zod`, `react-hook-form` (`useFieldArray`), `@tanstack/react-query`, `lucide-react`, `sonner`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/purchases/{purchases.schema,purchases.repository,purchases.service,purchases.controller,purchases.routes}.ts`, `backend/sql/{01_views,02_stored_procedures,03_indexes}.sql`.
- **Frontend:** `frontend/src/types/purchases.ts`, `frontend/src/lib/validations/purchases.ts`, `frontend/src/hooks/use-purchases.ts`, `frontend/src/components/purchases/{create-purchase-dialog,purchase-action-dialogs}.tsx`, `frontend/src/app/(dashboard)/purchases/{page,[id]/page}.tsx`, and updated `frontend/src/app/(dashboard)/suppliers/[id]/page.tsx`.

### 6. Working Flow
- **Purchase Creation:** UI validates line items & serial counts -> `POST /api/v1/purchases` checks active products & serial counts -> `sp_CreatePurchase` creates `Purchase` (`Status = 'Unpaid'`), inserts `PurchaseDetail`, upserts `Inventory` (`LastUpdatedAt`), writes `PurchaseIn` `StockMovement`, and inserts `ProductUnit` (`InStock`, `IsPurchasedUnit = 1`) + `PurchasedUnit` rows in one transaction.
- **Payment:** `POST /api/v1/purchases/:id/payments` -> `sp_RecordPayment` locks `Purchase`, blocks overpayment (`THROW 50012`), inserts `Payment` (`Outgoing`, `PurchasePayment`) + `PurchasePayment`, and recalculates `Unpaid` / `Partially Paid` / `Paid`.
- **Cancel:** `POST /api/v1/purchases/:id/cancel` -> `sp_CancelPurchase` verifies zero payments (`50013`) and all serial units still `InStock` (`50014`), reverses `Inventory` via `AdjustmentOut` (`PurchaseCancel`), retires linked units, and marks `Purchase.Status = 'Cancelled'`.

### 7. Frontend Implementation
- Uses `DataTable`, `StatCard`, `StatusBadge`, `FormSheet`, `FormDialog`, and shared `formatCurrency()` (`Rs.`).
- TanStack Query invalidates `purchases`, `supplier-payables`, `inventory`, `stock-movements`, and `product-units` after purchase creation or cancellation.

### 8. Backend Implementation
- Routes mounted at `/api/v1/purchases`; async controller handlers delegate to `next(err)` so SQL errors (`50001..50014`) cleanly return `422 BUSINESS_RULE_VIOLATION`.

### 9. Database Implementation
- **Tables used:** `dbo.Purchase`, `dbo.PurchaseDetail`, `dbo.PurchasedUnit`, `dbo.Payment`, `dbo.PurchasePayment`, `dbo.Inventory`, `dbo.StockMovement`, `dbo.ProductUnit`.
- **SQL objects added:** `dbo.vw_PurchaseBalance`, `dbo.vw_SupplierPayables`, `dbo.sp_CreatePurchase`, `dbo.sp_RecordPayment`, `dbo.sp_CancelPurchase`, `IX_Purchase_SupplierId_PurchaseDate`, `IX_PurchasePayment_PurchaseId`.

### 10. Validation
- `createPurchaseSchema` / `createPurchaseFormSchema`: positive quantity, non-negative unitCost, no duplicate serials across lines, serial count === `quantity` when `IsSerialTracked`, `0` otherwise.
- `recordPurchasePaymentSchema`: `amount > 0` and `<= remaining due`.

### 11. Security
- Parameterized SQL & stored-procedure bindings only; explicit sort-column whitelist in `purchases.repository.ts`. *(Auth/RBAC gates temporarily removed per user request.)*

### 12. Integrations
- **M4 (`/suppliers/[id]`):** Populates live supplier purchase history and payable status.
- **M5 (`/inventory`):** Automatically reflects `PurchaseIn` / `PurchaseCancel` quantities, `StockMovement` audit rows, and `ProductUnit` serial intake.
- **M7 / M8 / M9:** Reuses `dbo.sp_RecordPayment`.

### 13. Libraries and Tools
- `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `vitest`, `supertest`.

### 14. Configuration
- No new environment variables required.

### 15. Error Handling
- `422 BUSINESS_RULE_VIOLATION`: serial mismatch, inactive supplier/warehouse/product, overpayment (`50012`), cancel with payments (`50013`), cancel with sold units (`50014`), or insufficient stock to reverse cancellation (`50005`).

### 16. Testing and Results
- **Backend (`tests/purchases.test.ts` — 4 tests, mocked `db/pool`):** Verified serial-count mismatch rejection (`422`), `sp_CreatePurchase` atomic detail return (`201`), `sp_RecordPayment` partial pay + `50012` overpayment block (`422`), `sp_CancelPurchase` payment guard (`422`) & success (`200`), and `supplierId` filtering + payables summary. **All 30 backend tests across 7 files passed.**
- **Frontend (`tests/m6-purchases.test.tsx` — 3 tests):** Verified `parseSerialText`, `createPurchaseFormSchema` / `recordPurchasePaymentFormSchema`, and `StatusBadge` purchase variants. **All 23 frontend tests across 8 files passed.**
- **Production Build Verification:** Isolated `next build` compiled all 16 routes including `/purchases`, `/purchases/[id]`, and `/suppliers/[id]` with exit code `0`.

### 17. Usage Guide
1. Open **Purchases** (`/purchases`) and click **New Purchase** to select Supplier, Warehouse, products, costs, and serials (for serial-tracked items).
2. Open any PO (`/purchases/[id]`) to view received items, attached serials, and click **Record Payment** or **Cancel Purchase**.
3. Open any Supplier (`/suppliers/[id]`) -> **Purchase History** to review vendor orders and dues.

### 18. Maintenance and Troubleshooting
- `npm run db:apply -- sql/00_seed_reference_data.sql` failed with `The INSERT permission was denied on the object 'Role'` because `DB_USER` lacks SQL Server permissions on `HVAC_Management`; grant `db_datareader`, `db_datawriter`, and `db_ddladmin` (or `db_owner`) to `DB_USER` in SSMS, then apply `00`..`03` via `npm run db:apply`.

---

## Module M7: Sales

### 1. Module Overview
- **What is this module?** Customer sales order management (`Draft -> Confirmed / Cancelled`), transactional warehouse fulfillment, serial warranty assignment, incoming customer payment collection, and printable sales invoices.
- **What does it do?** Lets staff draft Retail or Wholesale orders with automatic price defaults, edit Drafts safely, confirm sales atomically via `sp_ConfirmSale` (deducting `Inventory`, logging `SaleOut`, assigning `SoldUnit`s with optional warranty dates), collect `SalePayment` installments via `sp_RecordPayment`, cancel unpaid confirmed sales (`sp_CancelSale` restoring stock via `ReturnIn`), and print clean shop-branded invoices.
- **What problem does it solve?** Prevents overselling warehouse inventory, enforces Wholesale customer eligibility, pairs every serial-tracked item sold with a customer invoice and warranty window, and cleanly separates draft quotes from inventory-impacting confirmed sales.

### 2. Purpose and Requirements
- **Why is this module necessary?** Connects M3 (`Customer`), M2 (`Product` pricing), M4 (`Warehouse`), and M5 (`Inventory`, `ProductUnit`, `StockMovement`) to revenue generation and M9 cash inflow.
- **PRD / Requirements fulfilled:** PRD M7 (`Sales`), Retail vs Wholesale pricing rules, `DEFAULT_TAX_RATE` default (`0`), printable invoice, and M3 Customer Detail Sales History tab integration.
- **Target users & roles:** Intended for `Administrator`, `Manager` (override unit price), `Sales Staff` (`R W` on sales & `SalePayment`), and `InventoryStaff` (`R`). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- `/sales`: Paginated sales ledger with Status, SaleType (`Retail`/`Wholesale`), Date range, and Search filters plus PKR Total / Paid / Due columns.
- `SaleFormSheet`: Create & edit `Draft` sales with automatic `RetailPrice`/`WholeSalePrice` defaults, Wholesale customer eligibility warning, Discount (`Rs.`), optional `DEFAULT_TAX_RATE` quick-apply, and live Subtotal/Total preview.
- `/sales/[id]` & `SaleActionDialogs`: Detail view with `Edit Draft`, `Confirm Sale` (multi-select `InStock` serial unit picker + warranty start/end dates), `Collect Payment`, `Cancel Sale`, and link to printable invoice.
- `/sales/[id]/invoice`: Clean print stylesheet view (`@media print` hiding app chrome) branded with `shopConfig`.
- `/customers/[id]`: Wired **Sales History** tab directly to `GET /api/v1/sales?customerId=...`.

### 4. Dependencies
- **Module dependencies:** M1 (`Employee`), M2 (`Product` pricing & `IsSerialTracked`), M3 (`Customer` & `Type`), M4 (`Warehouse`), M5 (`Inventory`, `ProductUnit`, `StockMovement`), M6 (`sp_RecordPayment`).
- **External services / APIs:** None.
- **Libraries & packages:** `mssql`, `zod`, `react-hook-form` (`useFieldArray`), `@tanstack/react-query`, `lucide-react`, `sonner`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/sales/{sales.schema,sales.repository,sales.service,sales.controller,sales.routes}.ts`, `backend/sql/{01_views,02_stored_procedures,03_indexes}.sql`.
- **Frontend:** `frontend/src/types/sales.ts`, `frontend/src/lib/validations/sales.ts`, `frontend/src/hooks/use-sales.ts`, `frontend/src/components/sales/{sale-form-sheet,sale-action-dialogs}.tsx`, `frontend/src/app/(dashboard)/sales/{page,[id]/page,[id]/invoice/page}.tsx`, and updated `frontend/src/app/(dashboard)/customers/[id]/page.tsx`.

### 6. Working Flow
- **Draft Creation/Update:** `POST /api/v1/sales` & `PUT /api/v1/sales/:id` check active Customer/Warehouse/Products, enforce `Wholesale` customer match, calculate `TotalAmount = Subtotal - Discount + Tax (>= 0)`, and persist `Status = 'Draft'`.
- **Confirmation:** `POST /api/v1/sales/:id/confirm` invokes `sp_ConfirmSale`, verifying `Draft`, matching serial counts (`IsSerialTracked`), deducting `Inventory` (`50005` if insufficient), writing `SaleOut`, updating `ProductUnit` to `Sold` (`IsSoldUnit = 1`) + `SoldUnit` links, and flipping `Sale.Status = 'Confirmed'`.
- **Cancellation:** `POST /api/v1/sales/:id/cancel` invokes `sp_CancelSale` (`Draft -> Cancelled`, or unpaid `Confirmed -> ReturnIn + InStock + delete SoldUnit + Cancelled`).

### 7. Frontend Implementation
- Uses `DataTable`, `StatCard`, `StatusBadge`, `FormSheet`, `FormDialog`, `shopConfig`, and shared `formatCurrency()` (`Rs.`).
- Print stylesheet view under `/sales/[id]/invoice` uses `print:hidden` controls and crisp print typography.

### 8. Backend Implementation
- Mounted at `/api/v1/sales`; async controller handlers delegate to `next(err)` for clean `400`/`404`/`422` mapping.

### 9. Database Implementation
- **Tables used:** `dbo.Sale`, `dbo.SaleDetail`, `dbo.SoldUnit`, `dbo.SalePayment`, `dbo.Payment`, `dbo.Inventory`, `dbo.StockMovement`, `dbo.ProductUnit`.
- **SQL objects staged (`01_views.sql`, `02_stored_procedures.sql`, `03_indexes.sql`):** `dbo.vw_SaleBalance`, `dbo.vw_SalesSummary`, `dbo.sp_ConfirmSale`, `dbo.sp_CancelSale`, `IX_Sale_CustomerId_SaleDate`, `IX_SalePayment_SaleId`.

### 10. Validation
- Enforces `SaleType = 'Wholesale'` requires `Customer.Type = 'Wholesale'`, `TotalAmount >= 0`, `Draft`-only edits, exact serial unit selection matching line quantities, `WarrantyEndDate >= WarrantyStartDate`, and positive non-overpaying `SalePayment`s.

### 11. Security
- Parameterized SQL & stored-procedure bindings only; explicit sort-column whitelist in `sales.repository.ts`. *(Auth/RBAC gates temporarily removed per user request.)*

### 12. Integrations
- **M3 (`/customers/[id]`):** Displays customer invoices and due balances.
- **M5 (`/inventory`):** Reflects `SaleOut`, `ReturnIn` (`SaleCancel`), and `ProductUnit` `Sold`/`InStock` state changes.

### 13. Libraries and Tools
- `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `vitest`, `supertest`.

### 14. Configuration
- `DEFAULT_TAX_RATE` (`backend/src/config/env.ts`, default `0`) and `NEXT_PUBLIC_DEFAULT_TAX_RATE` (`frontend/src/lib/shop-config.ts`, default `0`).

### 15. Error Handling
- `422 BUSINESS_RULE_VIOLATION` on Wholesale customer mismatch, editing non-Draft sales, insufficient stock (`50005`), invalid/non-`InStock` serial unit (`50015`), overpayment (`50012`), or cancelling paid sales (`50013`).

### 16. Testing and Results
- **Backend (`tests/sales.test.ts` — 4 tests, mocked `db/pool`):** Verified Wholesale customer mismatch (`422`), negative total (`400`), Draft create with `RetailPrice` default (`201`) & non-Draft edit block (`422`), `sp_ConfirmSale` (`200`) & `50005` block (`422`), and `SalePayment` (`201`) + paid-sale cancel block (`422`). **All 34 backend tests across 8 files passed.**
- **Frontend (`tests/m7-sales.test.tsx` — 2 tests):** Verified `saleFormSchema`, `recordSalePaymentFormSchema`, and `StatusBadge` (`Draft`, `Confirmed`). **All 25 frontend tests across 9 files passed.**
- **Production Build Verification:** Isolated `next build` compiled all 19 routes including `/sales`, `/sales/[id]`, `/sales/[id]/invoice`, and `/customers/[id]` with exit code `0`.

### 17. Usage Guide
1. Open **Sales** (`/sales`) -> **New Draft Sale** to draft a Retail or Wholesale invoice.
2. Open the Draft (`/sales/[id]`) to adjust lines or click **Confirm Sale** (selecting serial units for tracked products).
3. Click **Collect Payment** for installments or **Printable Invoice** for customer copy.

### 18. Maintenance and Troubleshooting
- Remember to apply updated `01_views.sql`, `02_stored_procedures.sql`, and `03_indexes.sql` (`OK apply SQL`) so `sp_ConfirmSale`, `sp_CancelSale`, `vw_SaleBalance`, and `vw_SalesSummary` exist in SQL Server.

---

## Module M8: Service Orders & Technician Assignment

### 1. Module Overview
- **What is this module?** Field & workshop HVAC service management covering `ServiceType` rates, customer `ServiceOrder` booking, multi-technician `ServiceAssignment` dispatching (e.g. ustad + shagird teams), job status progression, and service payment collection.
- **What does it do?** Provides a Dispatch Board (Kanban columns) and List View at `/service-orders`, manages assignments atomically (`sp_AssignTechnician`, `reassign`, `Assigned -> InProgress -> Completed`), requires completion notes & final charges when finishing the last active assignment, collects `ServiceOrderPayment` via shared `sp_RecordPayment`, and links Customer service history into `/customers/[id]`.
- **What problem does it solve?** Coordinates peak summer AC repair/installation surges cleanly across multi-technician teams while preserving full assignment history (`Reassigned` vs active) and preventing premature completion or overpayments.

### 2. Purpose and Requirements
- **Why is this module necessary?** Connects M3 (`Customer`) and M5 (`ProductUnit`) to field/workshop service revenue and technician operations.
- **PRD / Requirements fulfilled:** PRD M8 (`Service Orders & Technician Assignment`), seasonal workload indexes, multi-tech assignment, workflow `409` guards, and M3 Customer Service History integration.
- **Target users & roles:** Intended for `Administrator`, `Manager`, `Sales Staff` (create/payment), and `Technician` (view/update own assigned orders once auth/RBAC is re-enabled). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- `/service-orders`: Dispatch Board Kanban (`Pending`, `Assigned`, `InProgress`, `Completed`) + List View toggle, filters (status, type, technician, date range, search), **Service Rates** editor (`ServiceTypesSheet`), and **New Service Order** sheet.
- `/service-orders/[id]`: Order detail with `ServiceCharges`/`Paid`/`Due` StatCards, Customer & Unit cards, Assignments workflow controls (`Assign Team`, `Start Job`, `Complete Job`, `Reassign`), Payments timeline (`Collect Payment`), `Edit Order`, and `Cancel`.
- `/customers/[id]`: Wired **Service History** tab directly to `GET /api/v1/service-orders?customerId=...`.
- **Known limitation:** The existing `HVAC_Management` SQL schema has no `ServiceOrderPart` / parts-used table, so spare parts consumed during a service job are not auto-deducted here; if needed later, spare parts consumption would be recorded via `StockMovement` (`CauseType = 'ServiceOrder'`) after schema/scope approval.

### 4. Dependencies
- **Module dependencies:** M1 (`Employee` with `Role = Technician`), M3 (`Customer`), M5 (`ProductUnit`), M6 (`sp_RecordPayment`).
- **External services / APIs:** None.
- **Libraries & packages:** `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `lucide-react`, `sonner`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/services/{services.schema,services.repository,services.service,services.controller,services.routes}.ts`, `backend/sql/{01_views,02_stored_procedures,03_indexes}.sql`.
- **Frontend:** `frontend/src/types/services.ts`, `frontend/src/lib/validations/services.ts`, `frontend/src/hooks/use-services.ts`, `frontend/src/components/services/{service-order-form-sheet,service-action-dialogs}.tsx`, `frontend/src/app/(dashboard)/service-orders/{page,[id]/page}.tsx`, and updated `frontend/src/app/(dashboard)/customers/[id]/page.tsx`.

### 6. Working Flow
- **Booking:** `POST /api/v1/service-orders` -> `Status = 'Pending'`, `ScheduleDate >= OrderDate`, defaults `ServiceCharges` to `ServiceType.DefaultCharges`.
- **Assignment:** `POST /api/v1/service-orders/:id/assignments` -> `sp_AssignTechnician` verifies active `Technician` role, inserts `ServiceAssignment` (`Assigned`), sets `Pending` -> `Assigned`.
- **Execution & Completion:** `PATCH /api/v1/assignments/:id/status` transitions `Assigned -> InProgress` (syncing `ServiceOrder.Status = 'InProgress'`) and `InProgress -> Completed`; when zero active assignments remain open, `completionNotes` & `finalServiceCharges` finalize `ServiceOrder.Status = 'Completed'` with optional `WarrantyExpiryDate`.

### 7. Frontend Implementation
- Dispatch Board renders responsive 4-column status cards alongside a full `DataTable` List View toggle.

### 8. Backend Implementation
- Mounted `/api/v1/service-types`, `/api/v1/service-orders`, `/api/v1/assignments` in `backend/src/app.ts`.

### 9. Database Implementation
- **Tables used:** `dbo.ServiceType`, `dbo.ServiceOrder`, `dbo.ServiceAssignment`, `dbo.ServiceOrderPayment`, `dbo.Payment`, `dbo.ProductUnit`, `dbo.Customer`, `dbo.Employee`, `dbo.Role`.
- **SQL objects staged (`01_views.sql`, `02_stored_procedures.sql`, `03_indexes.sql`):** `dbo.vw_ServiceOrderOverview`, `dbo.vw_TechnicianWorkload`, `dbo.sp_AssignTechnician`, `IX_ServiceOrder_Status_ScheduleDate`, `IX_ServiceAssignment_EmployeeId_Status`.

### 10. Validation
- Validates active Customer & ServiceType, `ScheduleDate >= OrderDate`, active `Technician` role for assignments, strict `Assigned -> InProgress -> Completed` transitions, non-empty `CompletionNotes` on final completion, and non-overpaying `ServiceOrderPayment`.

### 11. Security
- Parameterized SQL & stored-procedure bindings only; explicit sort-column whitelists. *(Auth/RBAC gates temporarily removed per user request; Technician own-job enforcement is documented for RBAC re-enable.)*

### 12. Integrations
- **M3 (`/customers/[id]`):** Displays live customer Service History.
- **M9 Finance:** Feeds `ServiceOrderPayment` (`Incoming`) into unified ledger and profit summary.

### 13. Libraries and Tools
- `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `vitest`, `supertest`.

### 14. Configuration
- Seeded `ServiceType` rates can be adjusted live from **Service Rates** (`PATCH /api/v1/service-types/:id`).

### 15. Error Handling
- `409 CONFLICT`: invalid assignment workflow transition, missing `completionNotes` on final completion, editing/cancelling `Completed` or `Cancelled` orders, or duplicate active assignment.
- `422 BUSINESS_RULE_VIOLATION`: non-`Technician` assignment (`50020`), cancelling an order with recorded payments, or overpayment (`50012`).

### 16. Testing and Results
- **Backend (`tests/services.test.ts` — 4 tests, mocked `db/pool`):** Verified `ServiceType` list & rate update (`200`), bad `ScheduleDate` rejection (`400`) & `Pending` booking (`201`), `sp_AssignTechnician` (`200`) + invalid transition/missing notes `409` guards, and `ServiceOrderPayment` (`201`) + Completed cancel block (`409`). **All 38 backend tests across 9 files passed.**
- **Frontend (`tests/m8-services.test.tsx` — 2 tests):** Verified `serviceOrderFormSchema`, `completeAssignmentFormSchema`, and workflow `StatusBadge` values. **All 27 frontend tests across 10 files passed.**
- **Production Build Verification:** Isolated `next build` compiled all 21 routes including `/service-orders`, `/service-orders/[id]`, and `/customers/[id]` with exit code `0`.

### 17. Usage Guide
1. Open **Service Orders** (`/service-orders`) to switch between **Dispatch Board** and **List View**, adjust **Service Rates**, or click **New Service Order**.
2. Open any order (`/service-orders/[id]`) to **Assign Team**, **Start Job**, **Complete Job** (with completion notes & final charges), or **Collect Payment**.

### 18. Maintenance and Troubleshooting
- Apply updated `01_views.sql`, `02_stored_procedures.sql`, and `03_indexes.sql` via `npm run db:apply` (after user `OK`) so `sp_AssignTechnician`, `vw_ServiceOrderOverview`, `vw_TechnicianWorkload`, and seasonal workload indexes exist in SQL Server.

---

## Module M9: Finance

### 1. Module Overview
- **What is this module?** Shop-wide financial ledger and analytics workbench unifying incoming/outgoing `Payment` records, standalone `Other` cash adjustments, operating `Expense` CRUD, Cash Flow tracking, and Estimated Profit reporting.
- **What does it do?** Exposes a searchable unified `Payment` ledger (linked back to `Sale`, `Purchase`, `ServiceOrder`), standalone `Other` payment capture (`sp_RecordPayment`), 6-category `Expense` management, a Recharts Cash Flow bar chart (`day`/`month` toggle), and Estimated Gross/Net Profit KPIs.
- **What problem does it solve?** Consolidates cash movement and profitability across sales, procurement, service operations, and shop overhead while documenting the exact COGS estimation rule (`latest PurchaseDetail.UnitCost`).

### 2. Purpose and Requirements
- **Why is this module necessary?** Connects M6 (`PurchasePayment`), M7 (`SalePayment`), M8 (`ServiceOrderPayment`), and shop overhead (`Expense`) into an executive cash-flow and margin view before M10 dashboards.
- **PRD / Requirements fulfilled:** PRD M9 (`Finance`), Cash In vs Cash Out definitions, Gross/Net profit formulas with explicit estimation notice.
- **Target users & roles:** Intended for `Administrator` and `Manager` (`R W` on all `Payment`s and `Expense`s; `Sales Staff` limited to creating `SalePayment`/`ServiceOrderPayment` on order screens). *(Currently open while authentication is disabled per user request.)*

### 3. Features and Responsibilities
- `/finance`: Top Profit KPI cards, Recharts **Cash Flow** chart (Monthly/Daily toggle), **Payments Ledger** tab (links to `/sales/[id]`, `/purchases/[id]`, `/service-orders/[id]` + `Other Payment` modal), and **Operating Expenses** tab (category summary chips + `New Expense` / Edit / Delete modals).
- `backend/sql/01_views.sql`: `dbo.vw_MoneyFlow` (`UNION ALL`) & `dbo.vw_MonthlyProfit`.
- `backend/sql/04_reports.sql`: CTE-based sales gross profit report query (`LatestProductCost`).

### 4. Dependencies
- **Module dependencies:** M1 (`Employee`), M6 (`PurchaseDetail`, `PurchasePayment`, `sp_RecordPayment`), M7 (`Sale`, `SalePayment`), M8 (`ServiceOrder`, `ServiceOrderPayment`).
- **External services / APIs:** None.
- **Libraries & packages:** `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `recharts`, `lucide-react`, `sonner`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/finance/{finance.schema,finance.repository,finance.service,finance.controller,finance.routes}.ts`, `backend/sql/{01_views,03_indexes,04_reports}.sql`.
- **Frontend:** `frontend/src/types/finance.ts`, `frontend/src/lib/validations/finance.ts`, `frontend/src/hooks/use-finance.ts`, `frontend/src/components/finance/finance-dialogs.tsx`, `frontend/src/app/(dashboard)/finance/page.tsx`.

### 6. Working Flow
- **Standalone Payment:** `POST /api/v1/payments/other` -> `sp_RecordPayment` (`EntityType = 'Other'`, explicit `Incoming` or `Outgoing`).
- **Profit Estimation:** `GET /api/v1/finance/profit-summary` executes a CTE assigning `ROW_NUMBER()` over non-cancelled `PurchaseDetail` rows per `ProductId` to price sold units at latest `UnitCost`, computing `EstimatedGrossProfit = ConfirmedSalesSubtotal - EstimatedCogs` and `EstimatedNetProfit = EstimatedGrossProfit + CompletedServiceIncome - TotalExpenses`.

### 7. Frontend Implementation
- Uses `StatCard`, `DataTable`, `FormDialog`, `ConfirmDialog`, `Recharts` `BarChart`, and `formatCurrency()` (`Rs.`).

### 8. Backend Implementation
- Mounted routers in `backend/src/app.ts`: `/api/v1/payments`, `/api/v1/expenses`, `/api/v1/finance`.

### 9. Database Implementation
- **Tables used:** `dbo.Payment`, `dbo.Expense`, `dbo.Sale`, `dbo.SaleDetail`, `dbo.Purchase`, `dbo.PurchaseDetail`, `dbo.ServiceOrder`, `dbo.SalePayment`, `dbo.PurchasePayment`, `dbo.ServiceOrderPayment`.
- **SQL objects staged:** `dbo.vw_MoneyFlow`, `dbo.vw_MonthlyProfit`, `04_reports.sql` CTE query, `IX_Payment_Date_Type_Direction`, `IX_Expense_Date_Category`.

### 10. Validation
- Fixed `ExpenseCategory` (`Rent`, `Utilities`, `Transport`, `Salaries`, `Maintenance`, `Other`), `Amount >= 0` for `Expense`, `Amount > 0` for `Payment`, explicit `Incoming`/`Outgoing` on `Other` payments.

### 11. Security
- Parameterized SQL only; linked `SalePayment`/`PurchasePayment`/`ServiceOrderPayment` remain read-only on `/payments` (created exclusively by M6/M7/M8 workflows). *(Auth/RBAC gates temporarily removed per user request.)*

### 12. Integrations
- Aggregates financial activity across **M6**, **M7**, and **M8** and prepares KPI & chart primitives for **M10 Dashboard & Reports**.

### 13. Libraries and Tools
- `mssql`, `zod`, `react-hook-form`, `@tanstack/react-query`, `recharts`, `vitest`, `supertest`.

### 14. Configuration
- No new environment variables added.

### 15. Error Handling
- `404 NOT_FOUND` on missing expense ID; `400 VALIDATION_ERROR` on invalid category/amount/date range; `422 BUSINESS_RULE_VIOLATION` on missing active employee fallback.

### 16. Testing and Results
- **Backend (`tests/finance.test.ts` — 3 tests, mocked `db/pool`):** Verified unified `GET /payments`, `POST /payments/other` via `sp_RecordPayment` (`201`), `Expense` validation (`400`) & CRUD (`201`/`200`), Cash Flow totals, and Profit Summary with `isEstimated: true`. **All 41 backend tests across 10 files passed.**
- **Frontend (`tests/m9-finance.test.tsx` — 2 tests):** Verified `expenseFormSchema` and `otherPaymentFormSchema`. **All 29 frontend tests across 11 files passed.**
- **Production Build Verification:** Isolated `next build` compiled all 22 routes including `/finance` with exit code `0`.

### 17. Usage Guide
1. Open **Payments & Expenses** (`/finance`) to inspect revenue, estimated gross/net profit cards, and cash flow bars.
2. Switch between **Payments Ledger** (`Other Payment` modal + source invoice links) and **Operating Expenses** (category filter chips + add/edit/delete).

### 18. Maintenance and Troubleshooting
- Apply updated `01_views.sql`, `03_indexes.sql`, and new `04_reports.sql` via `npm run db:apply` (after user `OK`) so `vw_MoneyFlow`, `vw_MonthlyProfit`, and Finance indexes exist in SQL Server.

---

## Module M10: Dashboard & Reports

### 1. Module Overview
- **What is this module?** Operations command dashboard and SQL-backed analytical reporting center across all 9 shop modules.
- **What does it do?** Computes real-time role-aware KPI cards, 4 Recharts visualizations (monthly revenue vs expenses, top 10 selling products, service orders by status, technician workload), recent activity timeline, and 9 filterable reports with safe CSV export (`=`, `+`, `-`, `@` injection neutralization).
- **What problem does it solve?** Replaces the Phase 5 placeholder dashboard with live operational metrics while providing every relational & analytical SQL query (`JOIN`, `LEFT JOIN`, `GROUP BY + HAVING`, `NOT EXISTS`, `CTEs`, `RANK() OVER`, `SUM() OVER`, `ROW_NUMBER() OVER`) in `backend/sql/04_reports.sql` and documented in `docs/DB_CONCEPTS_MAP.md`.

### 2. Purpose and Requirements
- **Why is this module necessary?** Unifies M1–M9 transactional records into management KPIs and exportable university database-course analytical reports.
- **PRD / Requirements fulfilled:** PRD M10 (`Dashboard & Reports`), Role-aware dashboard widget filtering, CSV export, `04_reports.sql`, `SQL_REFERENCE.md`, and `DB_CONCEPTS_MAP.md`.
- **Target users & roles:** `Administrator`/`Manager` (all widgets + all reports), `Sales Staff` (sales widgets), `InventoryStaff` (stock widgets), `Technician` (service jobs / My Jobs). *(Currently open with a role-perspective selector in UI while auth is disabled.)*

### 3. Features and Responsibilities
- `/`: Operations Dashboard with role perspective selector (`All`, `Manager`, `Sales Staff`, `InventoryStaff`, `Technician`), 7 KPI `StatCard`s, 4 Recharts visualizations, and Recent Shop Activity feed linking to `/sales/[id]`, `/purchases/[id]`, `/service-orders/[id]`, `/inventory`.
- `/reports`: Interactive Reports Center across 9 reports (`Sales by Period`, `Top Selling Products`, `Customer Receivables`, `Stock Valuation`, `Low-Stock Replenishment`, `Supplier Payables`, `Service Performance by Technician`, `Sales Profit Summary`, `Slow-Moving Stock`), date/warehouse/lookback filters, SQL concepts badges, and **Export CSV**.
- `docs/DB_CONCEPTS_MAP.md`: Structured viva reference covering supertype/subtype inheritance, constraints, ACID SPs, views, indexes, and report SQL techniques.

### 4. Dependencies
- **Module dependencies:** Read-only across M1–M9 tables and views.
- **External services / APIs:** None.
- **Libraries & packages:** `mssql`, `zod`, `@tanstack/react-query`, `recharts`, `lucide-react`.

### 5. Architecture and Internal Structure
- **Backend:** `backend/src/modules/reports/{reports.schema,reports.repository,reports.service,reports.controller,reports.routes}.ts`, `backend/sql/04_reports.sql`.
- **Frontend:** `frontend/src/types/reports.ts`, `frontend/src/lib/csv-export.ts`, `frontend/src/hooks/use-reports.ts`, `frontend/src/app/(dashboard)/page.tsx`, `frontend/src/app/(dashboard)/reports/page.tsx`.

### 6. Working Flow
- **Dashboard:** `GET /api/v1/dashboard` runs 6 parameterized SQL queries in parallel (`Promise.all`), applies `resolveVisibleWidgets(effectiveRoleView)`, and returns KPIs, charts, and activity.
- **Reports:** `GET /api/v1/reports/:key` runs the matching parameterized analytical query and responds with `{ key, title, description, conceptsUsed, columns, rows, generatedAt }` (or `text/csv` attachment when `format=csv`).

### 7. Frontend Implementation
- Recharts `BarChart` (vertical, grouped, stacked) and `PieChart` rendered responsively inside `Card`s; CSV download runs cleanly client-side via `downloadReportCsv`.

### 8. Backend Implementation
- Mounted in `backend/src/app.ts` at `/api/v1/dashboard` and `/api/v1/reports`. Uses `req.user?.role` when auth is enabled or `?roleView=` in open mode.

### 9. Database Implementation
- **SQL file (`backend/sql/04_reports.sql`):** Contains R1–R9 read-only analytical queries covering `INNER JOIN`, `LEFT JOIN`, `OUTER APPLY`, `GROUP BY + HAVING`, `NOT EXISTS`, `CTE`s, and `RANK()`/`SUM() OVER`/`ROW_NUMBER()` window functions.

### 10. Validation
- Strict `z.enum(REPORT_KEYS)` whitelist rejects unknown report keys with `400 VALIDATION_ERROR`; validates ISO dates, `topN` (`1..100`), `slowMovingDays` (`1..365`), and `roleView` enum.

### 11. Security
- Read-only parameterized queries only; no dynamic SQL table/column interpolation; CSV exporter escapes quotes/commas and neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`).

### 12. Integrations
- Aggregates data produced by **M1–M9** and links recent activity entries directly into **M5**, **M6**, **M7**, and **M8** detail screens.

### 13. Libraries and Tools
- `mssql`, `zod`, `@tanstack/react-query`, `recharts`, `vitest`, `supertest`.

### 14. Configuration
- Uses PKR formatting (`formatCurrency`) across all KPIs, chart tooltips, report tables, and CSV columns.

### 15. Error Handling
- Unknown report keys return `400 VALIDATION_ERROR`; SQL connectivity errors return `503 DATABASE_UNAVAILABLE` via centralized `errorHandler`.

### 16. Testing and Results
- **Backend (`tests/reports.test.ts` — 3 tests, mocked `db/pool`):** Verified role-aware KPI/widget filtering (`All` vs `InventoryStaff`), 9-report catalog & JSON execution (`sales-by-period`), `format=csv` export with formula-prefix escaping (`'=CMD()`), and unknown report key rejection (`400`). **All 44 backend tests across 11 files passed.**
- **Frontend (`tests/m10-reports.test.tsx` — 1 test):** Verified `buildCsvContent` quoting and formula injection neutralization. **All 30 frontend tests across 12 files passed.**
- **Production Build Verification:** Isolated `next build` compiled all 23 routes including `/` and `/reports` with exit code `0`.

### 17. Usage Guide
1. Open `/` to view the **Operations Dashboard**, switch role perspectives via the top selector, and inspect charts/recent activity.
2. Open **Reports** (`/reports`) to choose any of the 9 analytical reports, apply date/warehouse filters, inspect SQL concept tags, and click **Export CSV**.

### 18. Maintenance and Troubleshooting
- Apply updated `backend/sql/04_reports.sql` via `npm run db:apply` (after user `OK`) so SQL Server validates all 9 analytical report queries directly against `HVAC_Management`.
