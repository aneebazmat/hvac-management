# HVAC Management — Antigravity Prompt Pack (v2, final)

Use the prompts **one at a time, in order**. Paste a prompt, let the agent finish, review, reply `APPROVED`, then paste the next one.
Everything inside a `~~~` block is the prompt to paste. The text outside the blocks is only for you.

## 0. One-time setup (you do this, not the AI)

Create the project folder and put these files in it, then open the folder as the Antigravity workspace:

```
hvac-management/
  docs/source/
    MASTER_BLUEPRINT.md
    Requirements.md
    SCHEMA_SUMMARY.md
    REFERENCE_DATA.md
    00_seed_reference_data.sql
    HVAC_Management_script_utf8.sql
    Database_EERD_drawio.png
    Database_Logical_Relation_drawio.png
```

AC type images: you do not need to prepare any images. The agent creates 8 original illustrations itself in Module M2 (`frontend/public/ac-types/`). If you later prefer your own photos, just replace the files with the same names (and update the extension constant if you switch from svg to webp).

Values you must have ready (the agent will ask for them, never paste real secrets into chat or git):

| Value | Example |
|---|---|
| DB_SERVER | `localhost` (or `localhost\SQLEXPRESS05` if it is a named instance) |
| DB_PORT | `1433` (if a named instance does not connect, enable TCP/IP in SQL Server Configuration Manager and use a fixed port) |
| DB_NAME | `HVAC_Management` |
| DB_USER / DB_PASSWORD | a SQL login (SQL authentication must be enabled) |
| GitHub repo URL | optional, agent asks |
| Shop profile (for the map/invoice) | your OWN shop name, address, phone, email and Google Maps embed URL (Share -> Embed a map -> copy the `src`) |

Tips: use Planning mode if Antigravity offers it. Keep one prompt per conversation/thread where possible. The prompts are model-independent and self-contained, so they work with whichever Gemini model you select; if the model has a very large context you may paste Prompt 1 and 2 together, otherwise keep them separate. For a new session use Prompt 6.

---

## PROMPT 1 — Discovery, decisions and documentation (Blueprint phases 1–3). NO CODE.

~~~
You are working on the "HVAC Management System", a university database-course project for a small HVAC / home-appliance repair and trading shop (AC repair & installation, refrigerators, washing machines, microwaves, spare parts, gas, refurbished ACs).

READ FIRST, in this order, from docs/source/:
1. MASTER_BLUEPRINT.md  (your operating rules; follow it)
2. Requirements.md
3. SCHEMA_SUMMARY.md and HVAC_Management_script_utf8.sql  (the database already exists; the SQL is the source of truth)
4. REFERENCE_DATA.md and 00_seed_reference_data.sql  (AC types, brands, tonnage, refrigerants, shop-profile rules)
5. Database_EERD_drawio.png and Database_Logical_Relation_drawio.png

TASK FOR THIS PROMPT: Blueprint phases 1, 2 and 3 only. Do NOT write application code and do NOT touch the database.

FIXED DECISIONS (do not re-ask these):
- Frontend: Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + next-themes + TanStack Query + react-hook-form + zod + Recharts + Motion (framer-motion). Dashboard-style UI.
- Backend: Node.js + Express + TypeScript. Database access with the `mssql` package ONLY (parameterized raw SQL and stored-procedure calls via request.execute). NO ORM.
- Database: existing Microsoft SQL Server database `HVAC_Management`. It is the source of truth. Never ALTER or DROP existing tables.
- Auth: JWT, stored in an httpOnly cookie (also accept a Bearer header for API testing). Passwords hashed with bcryptjs. Roles come from the Role table: Administrator, Manager, Sales Staff, InventoryStaff, Technician. Only Employee.Type = 'Login' employees (with a LoginEmployee row) can sign in.
- Development is PHASE-WISE and then MODULE-BY-MODULE exactly as in Blueprint section 17. Never start the next module without my approval.
- Repo layout: /frontend, /backend, /docs. SQL files live in /backend/sql.

PROJECT-SPECIFIC OVERRIDES OF THE BLUEPRINT (this is a private internal dashboard for one shop, not a public site):
- NOT needed: Redis, Cloudinary, email service, payment gateway, AI APIs, SEO work (just add noindex/robots disallow), staging environment, CI/CD pipeline. Do not add them. No caching unless a measured need appears.
- STILL mandatory: all documentation files, Light/Dark/System theme, validation (zod on client and server), centralized error handling, structured logging, security basics, honest testing, module-by-module workflow, completion reports, accuracy of MEMORY.md/MODULES.md/PHASES.md.
- DEPLOYMENT.md only documents how to run locally (install, env vars, db connection, start commands); no cloud deployment.
- Ask for the GitHub repo URL; never commit/push without my explicit approval.

DATABASE RULES (important):
- Business rules that are not enforced by the DB must be enforced in the backend.
- Multi-table writes (confirm sale, receive purchase, record payment, stock transfer, assign technician) must run inside a transaction. Prefer T-SQL stored procedures called from Node.
- Any new SQL (seed data, views, stored procedures, indexes, report queries) goes into these files, all idempotent (CREATE OR ALTER, IF NOT EXISTS) and each object commented:
    backend/sql/00_seed_reference_data.sql   (start from docs/source/00_seed_reference_data.sql: 5 Roles, 4 ServiceTypes, 12 Brands, 7 Categories, default Warehouse; review it, keep it idempotent)
    backend/sql/01_views.sql
    backend/sql/02_stored_procedures.sql
    backend/sql/03_indexes.sql
    backend/sql/04_reports.sql               (JOIN / GROUP BY / HAVING / subquery / CTE / window-function report queries)
- Allowed only after you show me the file and I say OK: applying those additive files via `npm run db:apply -- <file>`.
- FORBIDDEN without my explicit written approval: DROP/ALTER/TRUNCATE on tables, DELETE or UPDATE without WHERE, changing existing columns or constraints.
- If you believe the schema must change, STOP and explain; do not work around it.
- Keep docs/SQL_REFERENCE.md updated: for every view / procedure / report query, one line on what it does and which feature uses it.

DELIVERABLES OF THIS PROMPT (documents only, under /docs unless noted):
PRD.md, Architecture.md, Rules.md, PHASES.md, Design.md (placeholder, finished in Prompt 2), MEMORY.md, MODULES.md, MODULE_DOCUMENTATION.md (with the reusable 18-section template from Blueprint 4.1), API_DOCUMENTATION.md (skeleton), DEPLOYMENT.md (local run only), SQL_REFERENCE.md (skeleton).

CONTENT REQUIREMENTS:
- PRD.md: derive features from Requirements.md AND the schema. Include the RBAC matrix below, the status workflows, and the list of "known gaps" from the end of SCHEMA_SUMMARY.md with your proposed handling of each.
- Architecture.md: folder structure, backend layering (routes -> controller -> service -> repository, zod schemas per module, error and auth middleware), API conventions (/api/v1, JSON envelope { success, data } / { success:false, error:{ code, message, details } }, pagination ?page&pageSize&search&sort), data flow, and the T-SQL-procedure-vs-Node decision per operation.
- PHASES.md: Blueprint phases 1-8, plus this module list in this order (propose changes only if you find a dependency problem):
    M1 Auth, Roles & Employees
    M2 Product Catalog (Brand, Category, Product + AC/Refrigerator/WashingMachine/Microwave subtypes)
    M3 Customers (Retail + Wholesale)
    M4 Warehouses & Suppliers
    M5 Inventory, Stock Movements & Product Units
    M6 Procurement (Purchases, purchase payments)
    M7 Sales (Sales, sale payments)
    M8 Service Orders & Technician Assignment (service payments, dispatch board)
    M9 Finance (Payments list, Expenses, cash flow)
    M10 Dashboard & Reports

RBAC MATRIX (proposed; R = read, W = create/update, - = no access). Enforced in backend middleware; the frontend only hides things.
| Area | Administrator | Manager | Sales Staff | InventoryStaff | Technician |
| Employees, roles, login accounts | R W | R | - | - | own profile |
| Customers | R W | R W | R W | - | R (only customers of own jobs) |
| Brands/Categories/Products | R W | R W | R | R W | R |
| Warehouses, Inventory, Stock movements, Units | R W | R W | R | R W | R |
| Suppliers & Purchases | R W | R W | - | R W (create/receive) | - |
| Sales | R W | R W | R W | R | - |
| Service orders | R W | R W | R W (create) | - | R, and W only on own assigned orders (status, completion notes) |
| Payments | R W | R W | W (sale + service payments only) | - | - |
| Expenses | R W | R W | - | - | - |
| Dashboard/Reports | all | all | sales widgets | stock widgets | my jobs |

REFERENCE DATA RULES:
- Follow docs/source/REFERENCE_DATA.md exactly: AC types are a fixed zod enum stored in AC.ACType (NOT rows in Category); CoolingCapacity unit is TON; RefrigerantType dropdown R32 / R410A / R22.
- The shop's own name/address/phone/email/map are environment configuration (NEXT_PUBLIC_SHOP_*), never database rows and never the contact details of the website the lists came from.

WHEN YOU FINISH: give me (1) a short list of the clarifying questions you still need answered (max 8, only truly blocking ones), (2) any inconsistency you found between the requirements, schema and diagrams, (3) the files you created. Then STOP and wait for my "APPROVED".
~~~

---

## PROMPT 2 — Design system, scaffold and shared infrastructure (Blueprint phases 4–5). Minimal features.

~~~
Phase 1-3 documents are approved. Before doing anything, read: docs/Rules.md, docs/Architecture.md, docs/PHASES.md, docs/MEMORY.md, docs/MODULES.md and docs/source/SCHEMA_SUMMARY.md.

TASK: Blueprint phases 4 and 5. Create the design system and the empty-but-working project skeleton. No business modules yet.

A) DESIGN SYSTEM (write docs/Design.md, then implement it)
Style: clean modern admin dashboard (think shadcn/ui "dashboard" example, Linear/Vercel density). HVAC feel: cool, calm, trustworthy.
- Layout: collapsible left sidebar (grouped: Overview; Sales & Service; Inventory & Purchasing; People; Finance; Settings), sticky topbar (breadcrumbs, theme switcher, user menu), page header with title + primary action. Mobile: sidebar becomes a drawer, tables scroll horizontally or collapse to cards.
- Colors as CSS variable tokens (no hardcoded colors in components). Light: slate-50 background, white surfaces, primary cyan/teal (~cyan-600). Dark: slate-950 background, slate-900 surfaces, primary cyan-400. Semantic colors: success green, warning amber, destructive red, info blue.
- Status badge color map (one reusable StatusBadge): Pending=amber, Assigned=blue, InProgress=violet, Completed=green, Cancelled=gray; Draft=gray, Confirmed=green; Unpaid=red, Partially Paid=amber, Paid=green; InStock=green, Sold=blue, Returned=amber, UnderRepair=violet, Retired=gray.
- Typography: Inter via next/font; monospace for serial numbers and IDs.
- Reusable components: AppShell, Sidebar, Topbar, ThemeSwitcher (Light/Dark/System, persisted, no flash on load), PageHeader, DataTable (server-side pagination, search, sort, filters, row actions, loading skeleton, empty state), FormDialog/Sheet, ConfirmDialog, StatCard, StatusBadge, EmptyState, ErrorState, toasts (sonner).
- Motion: subtle and purposeful (150-250ms): page fade/slide, card stagger, dialog/drawer transitions. Respect prefers-reduced-motion.
- Accessibility: visible focus rings, labels, keyboard-navigable dialogs, sufficient contrast in both themes.
Adapt to any reference screenshots I have added under docs/design-reference/ (if the folder exists): learn their principles, do not copy them pixel for pixel.

B) SCAFFOLD
- frontend/ : Next.js App Router + TypeScript + Tailwind + shadcn/ui; route groups (auth) and (dashboard); providers for TanStack Query and theme; an API client that sends cookies (credentials: 'include') and normalizes the error envelope; placeholder dashboard page; login page UI shell (not wired yet).
- backend/ : Express + TypeScript with folders: config, db, middleware, modules, utils, app.ts, server.ts, plus backend/sql/ and backend/scripts/.
  - config: zod-validated environment loading; .env.example with placeholders only (PORT, NODE_ENV, DB_SERVER, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_ENCRYPT, DB_TRUST_SERVER_CERT, JWT_SECRET, JWT_EXPIRES_IN, COOKIE_NAME, CORS_ORIGIN).
  - db: single shared mssql connection pool, helper to run parameterized queries, run stored procedures, and run a function inside a transaction (commit/rollback). GET /api/v1/health that checks the DB with SELECT 1.
  - middleware: request id, pino-http logging (never log passwords/tokens), helmet, CORS from env with credentials, rate limiting, centralized error handler with an AppError class and mapping of common SQL Server errors (2627/2601 unique violation, 547 FK/CHECK violation, 515 NOT NULL) to clean 409/400 responses with no stack traces.
  - validation helper that takes a zod schema for body/query/params.
  - backend/scripts/apply-sql.ts + npm script `db:apply -- <file>`: reads a .sql file, splits on GO lines, runs batches in order, prints results. It must refuse files containing DROP TABLE, ALTER TABLE, TRUNCATE or DELETE/UPDATE without WHERE.
- Shop profile: frontend config file reading NEXT_PUBLIC_SHOP_NAME / _ADDRESS / _PHONE / _EMAIL / _MAP_EMBED_URL (placeholders in .env.example). Build Settings -> Shop Profile page (read-only) showing these values with a responsive Google Maps iframe from the embed URL (sandboxed, loading="lazy", graceful fallback text if the URL is empty). Reuse the same config in the login footer. No DB table, no backend endpoint.
- Testing setup: Vitest + Supertest for the backend (one health-check test), Vitest for the frontend (one component test). Integration tests must never leave data behind (roll back or clean up only what they created) and never delete existing rows.
- Root: .gitignore (env files, node_modules, build output), README with run instructions, ESLint + Prettier, `npm run dev` for both apps.

C) ASK ME for the real values of the environment variables only when you need to test the DB connection. Never write real secrets into any tracked file.

D) Verify for real: both apps start, /api/v1/health returns DB OK, theme switcher works in Light/Dark/System with persistence and no flash, tests pass, type-check and lint pass. Report only what you actually ran.

E) Update Design.md, Architecture.md, MODULES.md, PHASES.md, MEMORY.md, DEPLOYMENT.md. Give a completion report (Blueprint 17 step 8) and STOP for my "APPROVED".
~~~

---

## PROMPT 3 — Security architecture + Module M1 (Auth, Roles & Employees) (Blueprint phase 6 + first module)

~~~
Read docs/Rules.md, Architecture.md, PHASES.md, MODULES.md, MEMORY.md, Design.md, and docs/source/SCHEMA_SUMMARY.md first. Phase 4-5 are approved.

TASK: Blueprint phase 6 (security architecture) and module M1 "Auth, Roles & Employees", following Blueprint section 17 steps 1-9 exactly. Show a short plan first (files, endpoints, risks, acceptance criteria), then implement.

TABLES: Role, Employee, LoginEmployee, EmployeeAddress, EmployeePhoneNumber.

BACKEND
- POST /api/v1/auth/login {username,password}: look up LoginEmployee, verify bcryptjs hash, require Employee.IsActive = 1 and Role.IsActive = 1, sign a JWT (employeeId, roleName), set it as httpOnly, SameSite=Lax, Secure-in-production cookie. Same generic error for wrong username or password. Rate-limit this route strictly.
- POST /auth/logout, GET /auth/me, POST /auth/change-password (current + new).
- Middleware: authenticate (cookie or Bearer), authorize(...roles) and a permission map implementing the RBAC matrix from docs/PRD.md in ONE central file, so later modules just declare what they need. Authorization is always enforced on the server.
- Roles: GET /roles (read-only; roles are seeded, not user-created).
- Employees: list (pagination/search/filter by role/active/type), get by id, create, update, deactivate/reactivate (soft delete via IsActive), phones and addresses CRUD (sub-resources). Creating an employee of Type 'Login' also creates the LoginEmployee row (username + password) in ONE transaction; Type 'NonLogin' must not have one. Admin can reset a login password.
- Rules: never return PasswordHash; username unique; salary >= 0; an administrator cannot deactivate themselves or the last active Administrator; zod validation on every input.
- Script backend/scripts/seed-admin.ts + `npm run seed:admin`: interactive (asks username/password, never hardcoded), creates the first Administrator Employee + LoginEmployee if none exists. Never store a password or hash in git.
- Put the 5 Roles into backend/sql/00_seed_reference_data.sql (idempotent). Show it to me and ask before applying.

FRONTEND
- Login page (wired), session handling via /auth/me, route protection with Next middleware or layout guard (UX only), logout, 403/401 handling.
- Employees pages: list (DataTable), create/edit form (react-hook-form + zod, with dynamic phone/address rows and a "can log in" section), detail page, deactivate/reactivate confirm dialog, "My profile" + change password.
- Sidebar items are shown/hidden according to the signed-in user's role.

TESTS (actually run them): login success/failure, inactive user blocked, token required, role forbidden (403), employee create transaction (login row created / not created), last-admin protection, password never returned, validation errors, theme modes and responsive check of the new pages.

DOCS: update MODULE_DOCUMENTATION.md (all 18 sections for M1), API_DOCUMENTATION.md, MODULES.md, PHASES.md, MEMORY.md, SQL_REFERENCE.md. Then the completion report and STOP for my "APPROVED".
~~~

---

## PROMPT 4 — Reusable module prompt (use for M2 ... M10)

Copy this template, replace `{{MODULE}}` with the module line, and paste the matching **Module Card** (section 5 below) at the end.

~~~
Read docs/Rules.md, Architecture.md, PHASES.md, MODULES.md, MEMORY.md, Design.md, docs/SQL_REFERENCE.md and docs/source/SCHEMA_SUMMARY.md. Verify in the code that the previous module is really finished and approved before starting.

TASK: implement ONLY module {{MODULE}} following Blueprint section 17 steps 1-9: short plan first, then backend + frontend + SQL objects + validation + security + tests + documentation, then a completion report, then STOP and wait for my "APPROVED". Do not touch other modules except for the minimal integration points the card lists.

NON-NEGOTIABLE FOR EVERY MODULE
- RBAC per the central permission map (docs/PRD.md matrix). Server-side zod validation on body, query and params. Parameterized queries only.
- Soft delete (IsActive) where the table has it; transactional tables are cancelled, never hard-deleted.
- Every multi-table write runs in one transaction (prefer a stored procedure in backend/sql/02_stored_procedures.sql called with request.execute). New views / indexes / report queries go to their numbered files in backend/sql/ (idempotent). Show me new SQL and ask before applying it with `npm run db:apply`.
- Business rules not enforced by the DB are enforced in the service layer and covered by tests.
- UI: DataTable with server-side pagination/search/sort, create/edit in dialog or sheet, confirm dialogs, loading/empty/error states, StatusBadge, Light/Dark/System, responsive, subtle motion with reduced-motion support.
- Tests you actually run: happy path, validation errors, RBAC (allowed and forbidden roles), constraint/business-rule failures, transaction rollback, regression of earlier modules (run the whole existing suite).
- Never invent data or test results. Report exactly what ran and what failed. Record anything unfinished as a known issue in MEMORY.md.
- Update MODULE_DOCUMENTATION.md (18 sections), API_DOCUMENTATION.md, MODULES.md, PHASES.md, MEMORY.md, SQL_REFERENCE.md.

MODULE CARD:
(paste the card here)
~~~

---

## 5. Module Cards (paste one at the end of Prompt 4)

### M2 — Product Catalog
~~~
Tables: Brand, Category, Product, AC, Refrigerator, WashingMachine, Microwave.
API: /brands, /categories (simple CRUD + activate/deactivate), /products (list with filters category/brand/active/kind/search; get; create; update; deactivate). Product create/update takes a discriminated union `kind`: AC | Refrigerator | WashingMachine | Microwave | None. Insert Product + the matching subtype row in ONE transaction; changing kind is not allowed after creation. Reads LEFT JOIN the subtype tables and return a derived `kind` plus the subtype fields.
Rules: UNIQUE(BrandId, Model) -> friendly 409; prices >= 0 (warn in UI if wholesale > retail); IsSerialTracked defaults true for appliances and false for parts/consumables/gas; subtype CHECKs (capacity > 0 etc.) validated before hitting the DB; inactive brand/category cannot be chosen for a new product.
UI: Brands and Categories as one page with two tabs; Products table with kind badges and filters; product form whose fields change with `kind`.
AC specifics (see docs/source/REFERENCE_DATA.md): ACType is a fixed dropdown of 8 values (Split, Window, Central, Cassette (Ceiling-Mounted), Ducted Split, Portable, VRF / VRV, Floor Standing) validated by a zod enum; CoolingCapacity in TON with preset buttons by AC type plus a free numeric input; RefrigerantType optional dropdown (R32, R410A, R22); IsInverter toggle. Brands and Categories are pre-seeded and still editable.
AC type images: create ONE original illustration per AC type and save it as frontend/public/ac-types/<slug>.svg (slugs: split, window, central, cassette, ducted-split, portable, vrf-vrv, floor-standing). Create them yourself: simple, clean flat/line-art style, identical visual style, 4:3 viewBox, readable in both Light and Dark themes (use currentColor / CSS variables, no hardcoded white backgrounds), small file size, accurate enough that the 8 types are visually distinguishable (wall-mounted split indoor unit + outdoor unit, window box unit, ducted/central, ceiling cassette, ducted split, portable floor unit with hose, VRF outdoor unit, tall floor-standing tower). If your environment has an image-generation tool you may use it instead and save webp files with the same slugs, but keep one style for all 8. Strictly forbidden: downloading, scraping, tracing or hotlinking images from ANY website (including supercoolpoint.com), using copyrighted or branded artwork, or showing brand logos. Show the image in the product form (preview when ACType is chosen) and in the product list/cards via next/image with fixed width/height, lazy loading and meaningful alt text; keep the ACType -> slug -> file extension mapping in ONE constants file next to the ACType enum. If a file is missing, fall back to a generic AC icon. Do NOT change the database. Show me the 8 images for approval before finishing the module.
SQL objects: view vw_ProductCatalog (Product + Brand + Category + subtype fields).
~~~

### M3 — Customers
~~~
Tables: Customer, WholeSaleCustomer.
API: /customers list (search by name/phone/email, filter Retail/Wholesale/active), get, create, update, deactivate. Type 'Wholesale' requires BusinessName (+ optional TaxOrRegistrationNumber) and creates/updates the WholeSaleCustomer row in ONE transaction; changing Wholesale -> Retail removes nothing silently: reject if the customer has a WholeSaleCustomer row and ask to confirm via explicit flag.
Rules: at least a phone or email recommended (warn, not block); Pakistani phone format hint only as a soft validation.
UI: customers table, create/edit form with conditional business fields, detail page with profile only (Sales and Service history tabs will be added later in M7 and M8 - leave a clear TODO in MEMORY.md, do not fake them).
SQL objects: view vw_CustomerDirectory.
~~~

### M4 — Warehouses & Suppliers
~~~
Tables: Warehouse, Supplier.
API: /warehouses and /suppliers CRUD with search and soft delete.
Rules: unique names -> friendly 409; supplier Phone is required; a warehouse that has Inventory quantity > 0 cannot be deactivated.
UI: two simple CRUD pages. Supplier detail page shows profile only for now (purchase history comes in M6).
SQL objects: none required (optional index on Supplier.SupplierName).
~~~

### M5 — Inventory, Stock Movements & Product Units
~~~
Tables: Inventory, StockMovement, ProductUnit.
API:
- GET /inventory (filters: warehouse, category, brand, low-stock only, search), PUT /inventory/:id/min-stock.
- POST /inventory/adjustments {warehouseId, productId, direction In|Out, quantity, remarks} -> procedure sp_AdjustStock: upsert Inventory, set LastUpdatedAt, insert StockMovement (AdjustmentIn/AdjustmentOut), fail cleanly if stock would go negative.
- POST /inventory/transfers {fromWarehouseId, toWarehouseId, productId, quantity} -> procedure sp_TransferStock: one transaction, two StockMovement rows (TransferOut + TransferIn), stock check.
- GET /stock-movements (read-only history; filters product/warehouse/type/date range/cause).
- /product-units: list/search by serial, create (manual add, e.g. a refurbished AC bought as faulty), update status/warranty dates, view history of a unit. Serial must be unique; only products with IsSerialTracked = 1 can have units.
Rules: Inventory.Quantity never negative; EVERY quantity change in the whole system must also write a StockMovement in the same transaction (this module defines the shared helper/procedure that M6 and M7 will reuse); LastUpdatedAt must be set by the app; low stock = Quantity <= MinStockQuantity; StockMovement rows are immutable.
UI: inventory table with low-stock highlight, adjustment and transfer dialogs, movement history page, product-unit list with status badges and a unit detail drawer.
SQL objects: sp_AdjustStock, sp_TransferStock, view vw_LowStock, view vw_StockByWarehouse, indexes on StockMovement(ProductId, MovementDate) and Inventory(WarehouseId).
~~~

### M6 — Procurement
~~~
Tables: Purchase, PurchaseDetail, PurchasedUnit, PurchasePayment (and Payment as the supertype), plus the stock helper from M5.
API:
- POST /purchases -> procedure sp_CreatePurchase: header + lines (+ serial numbers for serial-tracked lines) in ONE transaction: compute Subtotal per line and TotalAmount, status 'Unpaid', upsert Inventory (+quantity), StockMovement 'PurchaseIn' (CauseType='Purchase', CauseId=PurchaseId), create ProductUnit rows (InStock, IsPurchasedUnit=1) and PurchasedUnit links. Creating a purchase receives the stock immediately (the schema has no 'Received' status) - document this decision.
- GET /purchases (filters supplier/status/date range), GET /purchases/:id (lines, units, payments, paid/due).
- POST /purchases/:id/payments -> procedure sp_RecordPayment: inserts Payment (Type 'PurchasePayment', Direction 'Outgoing', EmployeeResponsibleId = current user) + PurchasePayment, recalculates Purchase.Status (Unpaid / Partially Paid / Paid), rejects overpayment.
- POST /purchases/:id/cancel: only if there are no payments and none of its units are sold; reverses stock with 'AdjustmentOut' (CauseType='PurchaseCancel'), sets Status 'Cancelled'.
Rules: serial count must equal quantity for serial-tracked lines; inactive supplier/warehouse/product cannot be used; PurchaseDate must be supplied by the app.
UI: purchase list, multi-line purchase form (supplier, warehouse, product picker, qty, unit cost, serial entry dialog), purchase detail with payments timeline and "Record payment" dialog, cancel dialog.
SQL objects: sp_CreatePurchase, sp_RecordPayment (shared with M7/M8), sp_CancelPurchase, view vw_PurchaseBalance (total, paid, due per purchase), view vw_SupplierPayables.
Integration: add a purchase-history tab to the Supplier detail page (M4).
~~~

### M7 — Sales
~~~
Tables: Sale, SaleDetail, SoldUnit, SalePayment (+ Payment), ProductUnit, Inventory, StockMovement.
API:
- POST /sales (creates a Draft with lines), PUT /sales/:id (only while Draft), GET list/detail.
- POST /sales/:id/confirm -> procedure sp_ConfirmSale: verify Draft, verify stock in the sale's warehouse, deduct Inventory, StockMovement 'SaleOut' (CauseType='Sale', CauseId=SaleId); for serial-tracked lines require chosen ProductUnit IDs (InStock) -> SoldUnit rows, ProductUnit.UnitStatus='Sold', IsSoldUnit=1, optional warranty start/end dates; set Status 'Confirmed'. All in one transaction.
- POST /sales/:id/cancel: Draft -> Cancelled. Confirmed -> only if no payments exist; restore stock ('ReturnIn', CauseType='SaleCancel'), units back to InStock, remove SoldUnit rows, Status 'Cancelled'.
- POST /sales/:id/payments -> sp_RecordPayment (Type 'SalePayment', Direction 'Incoming'), reject overpayment.
Pricing rules: SaleType 'Retail' uses Product.RetailPrice, 'Wholesale' uses Product.WholeSalePrice as the default UnitPrice (editable by Manager/Admin only); a Wholesale sale requires Customer.Type 'Wholesale'; SaleDetail.Subtotal = Quantity x UnitPrice; Sale.Subtotal = sum of lines; Sale.TotalAmount = Subtotal - DiscountAmount + TaxAmount and must be >= 0.
UI: sales list with status + paid/due, point-of-sale style form (customer picker, product search, serial picker for tracked items, discount/tax), confirm dialog, sale detail with payments, printable invoice page (print stylesheet).
SQL objects: sp_ConfirmSale, sp_CancelSale, view vw_SaleBalance (total, paid, due), view vw_SalesSummary.
Integration: add a Sales history tab to the Customer detail page (M3).
~~~

### M8 — Service Orders & Technician Assignment
~~~
Tables: ServiceType, ServiceOrder, ServiceAssignment, ServiceOrderPayment (+ Payment), ProductUnit (optional link).
API:
- /service-types: list/update DefaultCharges and IsActive (names are fixed by CHECK: Installation, Repairing, Maintenance, Inspection). Seed these 4 rows in 00_seed_reference_data.sql (ask before applying).
- POST /service-orders (Status 'Pending', OrderDate from server, ServiceCharges defaults to ServiceType.DefaultCharges, ServiceAddress required, optional ScheduleDate >= OrderDate, optional ProductUnitId), GET list (filters status/type/customer/technician/date), detail, PUT while not Completed/Cancelled.
- POST /service-orders/:id/assignments -> procedure sp_AssignTechnician: assign 1..n employees whose role is Technician (typical team of two: ustad + shagird); sets order Status 'Assigned'. POST /assignments/:id/reassign marks the old one 'Reassigned' and creates a new row.
- PATCH /assignments/:id/status (Assigned -> InProgress -> Completed): a Technician may call it ONLY for their own assignments. When all active assignments are Completed the order becomes 'Completed' only after CompletionNotes and final ServiceCharges are provided. Cancel allowed until Completed.
- POST /service-orders/:id/payments -> sp_RecordPayment (Type 'ServiceOrderPayment', Direction 'Incoming'), reject overpayment. Optional WarrantyExpiryDate on completion.
Rules: status transitions only along the allowed workflow, otherwise 409; the seasonal workload is high, so the list must be fast (add indexes in 03_indexes.sql).
UI: Dispatch board (Kanban columns by status with drag-to-assign or an Assign dialog), list view toggle, order detail with timeline, assignments, payments; Technician sees "My jobs" only.
SQL objects: sp_AssignTechnician, view vw_ServiceOrderOverview (customer, type, status, assigned team, charges, paid, due), view vw_TechnicianWorkload.
Integration: add a Service history tab to the Customer detail page (M3).
Known limitation to document: no table for spare parts used in a job; if the user wants it, propose recording parts through StockMovement (CauseType='ServiceOrder') and ask before building.
~~~

### M9 — Finance
~~~
Tables: Payment (+ SalePayment/PurchasePayment/ServiceOrderPayment), Expense.
API: GET /payments (filters type, direction, method, date range, employee; read-only for the three linked types because they are created only through M6/M7/M8), POST /payments/other for Type 'Other' (Admin/Manager), /expenses CRUD (Expense.EmployeeId = current user; categories fixed by CHECK; Amount >= 0), GET /finance/cash-flow?from&to (incoming vs outgoing by day/month), GET /finance/profit-summary?from&to.
Definitions (document them in PRD/SQL_REFERENCE): Revenue = confirmed sales; Cash in = Incoming payments; Cash out = Outgoing payments + Expenses; Gross profit (sales) = sale subtotal - cost of units sold, where the cost is the latest UnitCost of that product from PurchaseDetail (state this assumption clearly); Net profit = gross profit + service income - expenses. Show them as estimates.
UI: payments ledger, expenses page with category chips and monthly totals, cash-flow chart, profit summary cards.
SQL objects: view vw_MoneyFlow (UNION of incoming/outgoing payments and expenses), view vw_MonthlyProfit, a CTE-based profit query in 04_reports.sql.
~~~

### M10 — Dashboard & Reports
~~~
Tables: read-only over everything.
Dashboard (role-aware): KPI cards (today's sales, this month's revenue, open service orders, low-stock items, supplier payables, customer receivables, month expenses); charts (monthly revenue vs expenses, top 10 selling products, service orders by status, technician workload); recent activity. Technician sees only "My jobs"; Sales sees sales widgets; InventoryStaff sees stock widgets.
Reports page with date-range filters, table + CSV export, for: sales by period/product/customer; stock valuation; low stock; supplier payables; customer receivables; service performance by technician; profit summary; slow-moving stock (HAVING / NOT EXISTS).
All report queries live in backend/sql/04_reports.sql as named, commented queries or views and must demonstrate: multi-table JOINs, LEFT JOIN, GROUP BY + HAVING, subqueries, CTEs and a window function (RANK or SUM OVER). Update docs/SQL_REFERENCE.md as a table: query/view/procedure name, purpose, concepts used, where it appears in the UI. Also create docs/DB_CONCEPTS_MAP.md summarizing where each database concept (constraints, supertype/subtype, transactions, procedures, views, indexes) is demonstrated, for my viva.
~~~

---

## PROMPT 5 — Final verification (Blueprint phase 8)

~~~
All modules M1-M10 are approved. Read all docs, then run Blueprint phase 8 for real:
1. Full test suite (backend + frontend), type-check, lint, production builds of both apps.
2. RBAC audit: for every backend route, test with each of the 5 roles and compare with the PRD matrix; list mismatches.
3. Security review against the Blueprint 14 checklist for the parts that apply (injection, XSS, CSRF/cookie settings, rate limiting, headers, secrets in git history, error leakage). State verified protections and remaining risks; never claim "fully secure".
4. Business-rule walkthrough end to end with real data created and cleaned up by the script: purchase -> stock in -> sale -> stock out -> payments -> service order -> assignment -> completion -> reports.
5. Responsive + Light/Dark/System check of every page; basic accessibility pass.
6. Documentation audit: every module in MODULE_DOCUMENTATION.md matches the code; SQL_REFERENCE.md matches backend/sql/*.sql; DEPLOYMENT.md steps work from a clean clone.
7. Write docs/FINAL_REPORT.md: what is implemented, what is not, known issues, test evidence actually obtained.
Do not push to GitHub; ask me first.
~~~

---

## PROMPT 6 — Resume in a new session (Blueprint section 20)

~~~
New session. Do not assume previous context. Read in this order: docs/PRD.md, Rules.md, Architecture.md, PHASES.md, MODULES.md, MEMORY.md, Design.md, the relevant part of MODULE_DOCUMENTATION.md, API_DOCUMENTATION.md, SQL_REFERENCE.md and docs/source/SCHEMA_SUMMARY.md. Then inspect git status and recent commits, identify the last approved module and the current one, verify its code and test status yourself (do not trust the docs blindly), list open issues, and tell me the next permitted task. Do not write code until I confirm.
~~~

---

## Quick checklist for you

- [ ] Prompt 1 -> read the questions the agent asks -> answer -> `APPROVED`
- [ ] Prompt 2 -> verify `/api/v1/health` works with your DB
- [ ] Prompt 3 -> create the first admin with `npm run seed:admin`
- [ ] Prompt 4 + card, repeated for M2 ... M10, approving each
- [ ] Prompt 5 at the end
