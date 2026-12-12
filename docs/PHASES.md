# Development Phases — HVAC Management System

> **Workflow Reference:** `docs/source/MASTER_BLUEPRINT.md` (Section 17 & Section 23)  
> **Rule:** Never advance to the next phase or module without completing tests, documentation, and receiving explicit user approval.

---

## 1. Blueprint Phases (Phases 1–8)

| Phase | Name | Objectives | Dependencies | Completion Status | Approval Status |
|---|---|---|---|---|---|
| **Phase 1** | Project Discovery | Analyze domain requirements, target users, RBAC, constraints, existing `HVAC_Management` SQL schema, reference data, and schema-vs-diagram discrepancies. | Source files in `docs/source/` | Completed | Approved |
| **Phase 2** | Technical Planning | Finalize stack (Next.js + Express + `mssql` + SQL Server), layering, API conventions, security model, and T-SQL SP vs Node split. | Phase 1 | Completed | Approved |
| **Phase 3** | Documentation Setup | Create all core docs (`PRD.md`, `Architecture.md`, `Rules.md`, `PHASES.md`, `Design.md` placeholder, `MEMORY.md`, `MODULES.md`, `MODULE_DOCUMENTATION.md`, `API_DOCUMENTATION.md` skeleton, `DEPLOYMENT.md`, `SQL_REFERENCE.md` skeleton). | Phases 1–2 | Completed | Approved |
| **Phase 4** | Design Planning | Complete `Design.md` with visual system, color tokens (Light/Dark/System), typography, dashboard layout shell, component standards, Recharts palette, and motion guidelines. | Phase 3 approval | Completed | Approved |
| **Phase 5** | Project Configuration | Initialize `/backend` and `/frontend` repos, TypeScript configs, `.env.example` files, `mssql` pool, `db:apply` script, Zod/logging/error middleware, shadcn/ui + `next-themes` + TanStack Query shell, and `00_seed_reference_data.sql` staged. | Phase 4 approval | Completed | Approved |
| **Phase 6** | Security & Infrastructure | Helmet/CORS/rate-limiter, `noindex`/`robots.ts`, health check, `seed-admin.ts`; JWT cookie + RBAC middleware implemented and **temporarily unmounted/disabled per user request**. | Phase 5 approval | Temporarily Disabled (Open Mode) | Deferred |
| **Phase 7** | Module Implementation | Implement modules `M1` through `M10` strictly one-by-one (Backend + SQL + Frontend UI + Themes + Tests + Docs + User Approval per module). | Phase 6 approval | Completed (`M1`–`M10`) | Approved (`M1`–`M10`) |
| **Phase 8** | Final Project Verification | Full regression tests, cross-module integration checks, security & performance verification, responsive & 3-theme audit, full SQL report verification, documentation audit, and local deployment verification. | All M1–M10 approved | Completed (`docs/FINAL_REPORT.md`) | Pending User Review |

---

## 2. Phase 7 Module Roadmap (Strict Sequential Order)

| Order | Module ID & Name | Key Tables / Objects | Dependencies | Status |
|---|---|---|---|---|
| 1 | **M1: Auth, Roles & Employees** | `Role`, `Employee`, `LoginEmployee`, `EmployeeAddress`, `EmployeePhoneNumber`, Shop Profile env (`NEXT_PUBLIC_SHOP_*`) | Phases 5–6 (`00_seed_reference_data.sql` applied) | Completed (Auth/RBAC bypassed in Open Mode) & Approved |
| 2 | **M2: Product Catalog** | `Brand`, `Category`, `Product`, `AC`, `Refrigerator`, `WashingMachine`, `Microwave` | M1 | Completed & Approved |
| 3 | **M3: Customers** | `Customer`, `WholeSaleCustomer` | M1 | Completed & Approved |
| 4 | **M4: Warehouses & Suppliers** | `Warehouse`, `Supplier` | M1 | Completed & Approved |
| 5 | **M5: Inventory, Stock Movements & Product Units** | `Inventory`, `StockMovement`, `ProductUnit` | M2, M4 | Completed & Approved |
| 6 | **M6: Procurement** | `Purchase`, `PurchaseDetail`, `PurchasedUnit`, `Payment`, `PurchasePayment` | M2, M4, M5 | Completed & Approved |
| 7 | **M7: Sales** | `Sale`, `SaleDetail`, `SoldUnit`, `Payment`, `SalePayment` | M2, M3, M4, M5 | Completed & Approved |
| 8 | **M8: Service Orders & Technician Assignment** | `ServiceType`, `ServiceOrder`, `ServiceAssignment`, `StockMovement` (parts), `Payment`, `ServiceOrderPayment` | M1, M3, M5, M7 (optional unit link) | Completed & Approved |
| 9 | **M9: Finance** | `Payment` (all subtypes + `Other`), `Expense`, cash-flow & profit views | M6, M7, M8 | Completed & Approved |
| 10 | **M10: Dashboard & Reports** | `01_views.sql`, `04_reports.sql`, Dashboard & Reports pages | M1–M9 | Completed & Approved |

> **Dependency Check Note:** The M1–M10 ordering has zero circular dependencies and cleanly satisfies all foreign-key and workflow prerequisites (`M1` -> `M2`/`M3`/`M4` -> `M5` -> `M6`/`M7` -> `M8` -> `M9` -> `M10`).
