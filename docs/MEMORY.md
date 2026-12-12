# Project Memory & Session Context — HVAC Management System

> **Last Updated:** 2026-12-10  
> **Current Phase:** Blueprint Phase 8 — Final Project Verification Complete (Modules M1–M10 Completed & Approved; Open Mode Active)

---

## 1. Project Overview

- **Project:** HVAC Management System (university database-course project for a local HVAC & home-appliance repair and trading shop).
- **Database:** Existing Microsoft SQL Server database `HVAC_Management` (`docs/source/HVAC_Management_script_utf8.sql` is the source of truth).
- **Stack:** Next.js (App Router, TS, Tailwind, shadcn/ui, `next-themes`, TanStack Query, `react-hook-form`, `zod`, Recharts, Framer Motion) + Node.js/Express/TS + `mssql` (raw parameterized SQL & stored procedures; NO ORM).
- **Repo Layout:** `/frontend`, `/backend` (`/backend/sql`), `/docs` (only `/docs` created so far in Prompt 1).

---

## 2. Progress Summary

- **Completed Phases:** Phases 1–5 and Phase 7 (`M1`–`M10`) completed & approved; Phase 8 final verification completed (`docs/FINAL_REPORT.md`). Phase 6 (`authenticate` & `authorizeRoles`) implemented on disk in `backend/src/middleware/` and **unmounted/disabled from business routes & UI** per explicit user request ("Remove the authentication for now").
- **Completed Modules:** `M1`–`M10` (all Approved; live SQL scripts `00`–`04` applied and verified against `HVAC_Management`).
- **Current Phase:** Blueprint Phase 8 (Final Verification).
- **Git Status:** Keeping local-only (`git` repository not yet initialized); never commit/push without explicit approval.

---

## 3. Modules & Repository Structure Implemented

- **Root:** `.gitignore`, `.prettierrc`, `.prettierignore`, `README.md`
- `/docs`: `PRD.md`, `Architecture.md`, `Rules.md`, `PHASES.md`, `Design.md`, `MEMORY.md`, `MODULES.md`, `MODULE_DOCUMENTATION.md`, `API_DOCUMENTATION.md`, `DEPLOYMENT.md`, `SQL_REFERENCE.md`, `DB_CONCEPTS_MAP.md`, `FINAL_REPORT.md`
- `/backend`: Express + TypeScript + `mssql` across `health`, `auth`, `employees`, `catalog`, `customers`, `warehouses`, `suppliers`, `inventory`, `purchases`, `sales`, `services`, `finance`, `reports` (`11` test files, `44` passing tests) + `backend/sql/00..04.sql`
- `/frontend`: Next.js 15 App Router (`23` compiled routes) across `/`, `/reports`, `/sales`, `/service-orders`, `/customers`, `/catalog`, `/inventory`, `/purchases`, `/suppliers`, `/warehouses`, `/employees`, `/finance`, `/settings`, `/login` -> `/` (`12` test files, `30` passing tests)

---

## 4. Key Technical Decisions Made

1. **No ORM (`mssql` only):** Parameterized `request.input()` queries and `request.execute('dbo.usp_...')` stored procedures.
2. **Transactions via T-SQL Stored Procedures:** Multi-table state changes (`usp_AdjustStock`, `usp_TransferStock`, `usp_CreatePurchase`, `usp_CancelPurchase`, `usp_RecordPurchasePayment`, `usp_ConfirmSale`, `usp_CancelSale`, `usp_RecordSalePayment`, `usp_AssignServiceOrder`, `usp_UpdateServiceOrderProgress`, `usp_ConsumeServiceParts`, `usp_RecordServicePayment`) will live in `backend/sql/02_stored_procedures.sql`. Creating a Purchase receives stock immediately in the same transaction.
3. **Auth & RBAC:** JWT in `httpOnly` cookie + `Authorization: Bearer` header fallback; `bcryptjs`; restricted to `Employee.Type = 'Login'` + `IsActive = 1` with `LoginEmployee`. `InventoryStaff` can see `Purchase.Status` on lists without payment access; `Sales Staff` can view paid/due balances on `Sale`/`ServiceOrder` screens and create sale/service payments without accessing Finance ledger or `PurchasePayment`.
4. **Currency, Tax & Shop Profile:** Currency is `PKR` (`Rs.`) formatted by one shared helper on frontend and backend; `Sale.TaxAmount` defaults to `0` (editable per sale) with optional `DEFAULT_TAX_RATE` config (default `0`). Shop Profile uses `NEXT_PUBLIC_SHOP_*` env vars (temporary demo values locally until real values are set).
5. **Blueprint Overrides:** Excluded Redis, Cloudinary, email, payment gateway, AI APIs, public SEO (only `noindex` + `robots.ts` disallow), staging, and CI/CD.
6. **Reference Data Rules:** `AC.ACType` is a fixed Zod enum (not `Category` rows); `CoolingCapacity` unit is **TON**; `RefrigerantType` dropdown is `R32`/`R410A`/`R22`.

---

## 5. Known Schema Gaps & Discrepancies Found (Prompt 1)

### A. Requirements vs SQL Schema Gaps
1. Multi-service orders (`Requirements.md`) vs single `ServiceTypeId` on `ServiceOrder`.
2. Spare parts used in service orders (`Requirements.md`) vs no `ServiceOrderProduct` table (handled via `StockMovement` with `CauseType = 'ServiceOrder'`).
3. No `Profit` or `MoneyFlow` tables (computed via SQL views & report queries).
4. No initial seed data in base SQL script (5 Roles, 4 ServiceTypes, initial Admin user, Brands, Categories, Main Shop Warehouse).
5. `Sale` lacks a payment-status column (computed dynamically via `SalePayment` + `Payment`).
6. Technician commission splits (50/50, 60/40) & outsourced PCB repair costs tracked via `Expense` (`Salaries`/`Maintenance`).
7. Winter appliances (geysers) stored as subtype-less `Product` rows; AC refurbishment tracked via `ProductUnit.UnitStatus`.

### B. Discrepancies Between `HVAC_Management_script_utf8.sql`, `SCHEMA_SUMMARY.md`, and Diagrams
1. `SCHEMA_SUMMARY.md` claims *"No ON DELETE CASCADE is defined anywhere"*, whereas `HVAC_Management_script_utf8.sql` defines `ON DELETE CASCADE` on 15 FK constraints (subtype->supertype, `EmployeeAddress`/`EmployeePhoneNumber`, `PurchaseDetail`, `SaleDetail`), while `ServiceAssignment` has no cascade rules.
2. `Database_EERD_drawio.png` places `SerialNumber` on `Product` and omits `IsPurchasedUnit`/`IsSoldUnit` on `ProductUnit`, omits `Employee.Type`, `Customer.Type`, and `Payment.Type`, uses `(D)` disjoint specialization for `PurchasedUnit`/`SoldUnit` (though in SQL a unit can be both), marks `StockMovement.CauseId` as `FK` (no FK in SQL), and has typos (`RefrigeratorType`, `Qunatity`, `Remaks`, `RefrenceNumber`).
3. `Database_Logical_Relation_drawio.png` includes an extra `Type` column on `Product` that does NOT exist in `HVAC_Management_script_utf8.sql`.

---

## 6. Known Bugs, Deferred Work & Open Issues

- **Open Mode (Deferred Auth/RBAC Gates):** Per explicit user request (`"Remove the authentication for now"`), `authenticate` and `authorizeRoles` are unmounted from business endpoints and `/login` redirects to `/`. See `docs/FINAL_REPORT.md` for full RBAC and Security audit details.
- **DevTools Visual Probe Not Run:** Host Chrome remote debugging (`DevToolsActivePort`) was unavailable during verification, so visual pixel/screenshot inspection of rendered pages in Chrome was not executed automatically.
- **No Known Blocking Application Bugs:** All backend (`44/44`) and frontend (`30/30`) automated tests, builds, `00`–`04` SQL applies, and live SQL Server E2E walkthrough steps passed cleanly.

---

## 7. Completed Milestones Through Phase 8

1. **`00_seed_reference_data.sql` through `04_reports.sql` Applied:** All 5 SQL scripts applied cleanly to live `HVAC_Management` (`5` Roles, `4` ServiceTypes, `12` Brands, `7` Categories, `1` Warehouse, `12` Views, `8` Stored Procedures, `11` Indexes, `9` Analytical Report queries `R1`–`R9`).
2. **M1–M10 Completed & Approved:** All 10 feature modules approved and cross-linked (`/suppliers/[id]` Purchase History, `/customers/[id]` Sales & Service History, printable invoice `/sales/[id]/invoice`, Dashboard `?roleView=` perspective selector, CSV report exports).
3. **Phase 8 Final Verification Complete:** Recorded in `docs/FINAL_REPORT.md`. Pending explicit user permission before initializing/pushing to GitHub.
