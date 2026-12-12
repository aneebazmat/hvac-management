# Project Rules & Engineering Standards — HVAC Management System

> **Precedence:** Follows `docs/source/MASTER_BLUEPRINT.md` with project-specific overrides defined for this private single-shop internal dashboard.

---

## 1. Non-Negotiable Workflow Rules

1. **Phase & Module Gate:** Work strictly phase-by-phase and then module-by-module (`M1` through `M10` in order). **Never** start the next module until the current module is implemented, UI-completed, tested, documented, and explicitly approved by the user.
2. **UI Built Alongside Backend:** Every module must ship its backend API, database logic, frontend UI, responsive layout, Light/Dark/System theme support, and animations together. Never defer UI to the end.
3. **Documentation Sync:** Keep `MEMORY.md`, `MODULES.md`, `PHASES.md`, `MODULE_DOCUMENTATION.md`, `API_DOCUMENTATION.md`, and `SQL_REFERENCE.md` accurate with actual implementation—never document planned features as completed.
4. **Version Control Discipline:** Never initialize/commit/push to GitHub without explicit user approval. Never commit `.env` files, secrets, `node_modules`, build artifacts, or temporary logs.

---

## 2. Database & SQL Rules

1. **Source of Truth:** `docs/source/HVAC_Management_script_utf8.sql` defines the existing `HVAC_Management` database.
2. **Forbidden Without Explicit Written Approval:**
   - `DROP`, `ALTER`, or `TRUNCATE` on any existing table.
   - Changing existing columns, types, primary keys, foreign keys, or constraints.
   - `DELETE` or `UPDATE` statements without a `WHERE` clause.
3. **Schema Gap Policy:** If a schema limitation is encountered, **stop and explain**—do not silently alter tables or invent undocumented workarounds.
4. **No ORM:** Use the `mssql` Node package exclusively with parameterized queries (`request.input(...)`) and stored procedure execution (`request.execute(...)`). Never interpolate user input into SQL strings.
5. **Transactions:** All multi-table writes (confirming/cancelling sales, receiving purchases, stock transfers/adjustments, recording payments, assigning/updating service orders) must execute inside a SQL transaction (`BEGIN TRAN ... COMMIT/ROLLBACK` in T-SQL stored procedures preferred).
6. **Soft Deletes:** Use `IsActive = 0` for master tables (`Role`, `Employee`, `Customer`, `Brand`, `Category`, `Product`, `Supplier`, `Warehouse`, `ServiceType`). Never hard-delete transactional records (`Sale`, `Purchase`, `Payment`, `ServiceOrder`, `StockMovement`); use `Status = 'Cancelled'`.
7. **Idempotent SQL Files:** All SQL additions belong in `backend/sql/00_seed_reference_data.sql` through `04_reports.sql`, using `CREATE OR ALTER` / `IF NOT EXISTS` and comments. Never execute `npm run db:apply` until the user reviews the file and says OK.
8. **Missing DB Defaults:** Always supply `LastUpdatedAt`, `MovementDate`, `PurchaseDate`, `OrderDate`, `Status`, `AssignedDate`, `AssignmentStatus`, `Customer.Type`, `Employee.Type`, and `Payment` required columns explicitly.

---

## 3. Reference Data & Domain Rules

1. **AC Types (`AC.ACType`):** Fixed Zod enum (`Split`, `Window`, `Central`, `Cassette (Ceiling-Mounted)`, `Ducted Split`, `Portable`, `VRF / VRV`, `Floor Standing`). Never insert these as `Category` rows.
2. **Cooling Capacity (`AC.CoolingCapacity`):** Unit is **TON**. UI shows type-based presets plus custom numeric input; backend enforces `>= 0`.
3. **Refrigerant Type (`AC.RefrigerantType`):** Optional dropdown restricted to `R32`, `R410A`, `R22` (or null).
4. **Service Types (`ServiceType`):** Only the 4 DB-constrained names (`Installation`, `Repairing`, `Maintenance`, `Inspection`).
5. **Shop Profile:** Store own shop name, address, phone, email, and map embed URL in `NEXT_PUBLIC_SHOP_*` environment variables only. Never store them in the DB and never copy third-party contact details from reference sites.

---

## 4. Coding, Security & Validation Standards

1. **TypeScript Strictness:** Enable `strict: true` in both `/frontend` and `/backend`. Avoid `any`; define explicit interfaces and Zod-inferred types.
2. **Dual Validation:** Validate every form with `react-hook-form` + `zod` on the frontend AND re-validate every `body`, `params`, and `query` with `zod` on the backend. Never trust client validation alone.
3. **Authentication & Authorization:**
   - Passwords hashed with `bcryptjs` (cost factor >= 10).
   - JWT stored in an `httpOnly` cookie (with `Authorization: Bearer` header accepted for API testing).
   - Only `Employee.Type = 'Login'` + `IsActive = 1` employees with a `LoginEmployee` row may authenticate.
   - Enforce RBAC and row ownership in backend middleware/services; UI hiding is UX only.
4. **Error Handling & Logging:**
   - Use centralized `error.middleware.ts` returning `{ success: false, error: { code, message, details } }`.
   - Never leak stack traces, SQL queries, or credentials in API responses.
   - Log structured JSON with request IDs; redact `password`, `token`, `cookie`, and `authorization` headers.
5. **Code Quality:** Keep functions small and single-purpose, avoid duplicated business logic, whitelist all dynamic `ORDER BY` sort columns, and preserve existing comments/documentation.

---

## 5. UI, Theme & Scope Discipline

1. **Mandatory Themes:** Every page and component must support **Light**, **Dark**, and **System** modes via `next-themes` and centralized CSS/Tailwind tokens (no hardcoded light-only colors).
2. **Motion & Accessibility:** Use Framer Motion (`motion`) purposefully, respect `prefers-reduced-motion`, maintain keyboard navigation and WCAG contrast, and test mobile + desktop viewports.
3. **No Unapproved Dependencies or Scope Creep:** Do not add Redis, Cloudinary, email, payment gateways, AI SDKs, or SEO indexing (`noindex`/`Disallow: /` only).
4. **Honest Testing:** Never claim a test, build, or check passed without actually running it after the final edit and observing the output. Record exact scope, passes, failures, and pending items honestly.
