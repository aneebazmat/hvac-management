# Design System — HVAC Management System

> **Status:** Completed (Blueprint Phase 4 — Design Planning)  
> **Visual Direction:** Clean, modern operations dashboard (Linear / Vercel density + shadcn/ui dashboard clarity) with a cool, calm, trustworthy HVAC teal/cyan accent.

---

## 1. Visual Identity & Core Principles

1. **Clarity Under Pressure:** Shop staff use this tool during peak summer rushes and quick counter checkouts. Numbers use `tabular-nums`, statuses have unmistakable semantic badges, and primary actions sit predictably in the top-right of every `PageHeader`.
2. **Cool & Trustworthy Palette:** Slate neutrals paired with a crisp **cyan/teal** primary accent (`cyan-600` in Light Mode, `cyan-400` in Dark Mode) that reflects cooling/HVAC domain identity without visual noise.
3. **Zero Hardcoded Component Colors:** All colors, borders, surfaces, and status pills reference centralized CSS custom properties (`hsl(...)` / Tailwind tokens in `globals.css`) so Light, Dark, and System themes stay consistent.
4. **Desktop-First, Mobile-Capable:** Collapsible sidebar on desktop (`240px` expanded / `68px` collapsed), slide-over drawer on mobile (`< md`), horizontal scroll or card fallback for data tables.

---

## 2. Color System & Theme Tokens (`next-themes`)

Implemented via `next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange` or smooth token transitions without hydration FOUC).

### Core Surface & Accent Tokens (`frontend/src/app/globals.css`)

| Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Usage |
|---|---|---|---|
| `--background` | `210 40% 98%` (`slate-50`) | `222.2 84% 4.9%` (`slate-950`) | App canvas behind cards |
| `--foreground` | `222.2 47.4% 11.2%` (`slate-900`) | `210 40% 98%` (`slate-50`) | Primary body text |
| `--card` / `--popover` | `0 0% 100%` (`white`) | `222.2 47.4% 11.2%` (`slate-900`) | Elevated panels, dialogs, tables |
| `--muted` | `210 40% 96.1%` (`slate-100`) | `217.2 32.6% 17.5%` (`slate-800`) | Muted backgrounds, skeletons |
| `--muted-foreground` | `215.4 16.3% 46.9%` (`slate-500`) | `215 20.2% 65.1%` (`slate-400`) | Secondary labels, helper text |
| `--border` / `--input` | `214.3 31.8% 91.4%` (`slate-200`) | `217.2 32.6% 17.5%` (`slate-800`) | Hairlines, form borders |
| `--primary` | `191.6 91.4% 36.5%` (`cyan-600`) | `187.9 85.7% 53.3%` (`cyan-400`) | Primary buttons, active nav, focus accents |
| `--primary-foreground` | `0 0% 100%` (`white`) | `222.2 84% 4.9%` (`slate-950`) | Text on primary fill |
| `--destructive` | `0 84.2% 60.2%` (`red-500`) | `0 72.2% 50.6%` (`red-600`) | Destructive actions & alerts |

### Semantic Status Tokens
- **Success (Green):** `--status-success` (`emerald-600` light / `emerald-400` dark)
- **Warning (Amber):** `--status-warning` (`amber-600` light / `amber-400` dark)
- **Info (Blue):** `--status-info` (`blue-600` light / `blue-400` dark)
- **Violet (Active Work / Repair):** `--status-violet` (`violet-600` light / `violet-400` dark)
- **Neutral (Draft / Retired / Cancelled):** `--status-neutral` (`slate-600` light / `slate-400` dark)

### Reusable `StatusBadge` Color Map

| Domain | Status Value | Color Family |
|---|---|---|
| ServiceOrder / Assignment | `Pending` | **Amber** |
| ServiceOrder / Assignment | `Assigned` | **Blue** |
| ServiceOrder / Assignment | `InProgress` | **Violet** |
| ServiceOrder / Assignment | `Completed` | **Green** |
| ServiceOrder / Sale / Purchase | `Cancelled` | **Gray (Neutral)** |
| ServiceAssignment | `Reassigned` | **Amber** |
| Sale | `Draft` | **Gray (Neutral)** |
| Sale | `Confirmed` | **Green** |
| Purchase / Computed Sale Payment | `Unpaid` | **Red (Destructive)** |
| Purchase / Computed Sale Payment | `Partially Paid` | **Amber** |
| Purchase / Computed Sale Payment | `Paid` | **Green** |
| ProductUnit | `InStock` | **Green** |
| ProductUnit | `Sold` | **Blue** |
| ProductUnit | `Returned` | **Amber** |
| ProductUnit | `UnderRepair` | **Violet** |
| ProductUnit | `Retired` | **Gray (Neutral)** |

---

## 3. Typography & Formatting

- **Primary UI Font:** `Inter` loaded via `next/font/google` (`--font-sans`), with `tabular-nums` applied to KPI totals, prices, quantities, and invoice columns.
- **Monospace Font:** `JetBrains Mono` (or `Geist Mono` / `ui-monospace` fallback via `next/font/google`, `--font-mono`) for `SerialNumber`, `Model`, IDs (`#SO-1024`), and reference numbers.
- **Type Scale:**
  - Page Title (`PageHeader`): `text-2xl font-semibold tracking-tight` (`24px`)
  - Section / Card Title: `text-base font-semibold` (`16px`)
  - Body / Table Cell: `text-sm` (`14px`)
  - Table Header / Micro Label: `text-xs font-medium uppercase tracking-wider text-muted-foreground` (`12px`)
  - KPI Metric Value: `text-2xl sm:text-3xl font-bold tracking-tight tabular-nums`
- **Currency Display:** Always formatted via shared `formatCurrency(amount)` helper (`PKR`, symbol `Rs.`, e.g., `Rs. 125,000`).

---

## 4. Layout & Navigation Architecture

### AppShell Structure
- **Desktop (`>= md`):** Fixed collapsible `Sidebar` on the left (`w-60` expanded, `w-[68px]` collapsed with tooltip labels) + main content area containing sticky `Topbar` (`h-14`, `backdrop-blur`) and padded workspace (`max-w-[1440px] mx-auto px-4 sm:px-6 py-6`).
- **Mobile (`< md`):** Sidebar collapses into an accessible slide-over `Sheet` drawer triggered from the Topbar menu button.

### Grouped Sidebar Navigation
Navigation items are organized into 6 logical groups (role-filtered in the UI for UX; enforced on the backend):

1. **Overview:** Dashboard (`/`), Reports (`/reports`)
2. **Sales & Service:** Sales (`/sales`), Service Orders (`/service-orders`), Customers (`/customers`)
3. **Inventory & Purchasing:** Catalog (`/catalog`), Inventory & Units (`/inventory`), Purchases (`/purchases`), Suppliers (`/suppliers`), Warehouses (`/warehouses`)
4. **Finance:** Finance & Expenses (`/finance`)
5. **People:** Employees (`/employees`)
6. **Settings:** Shop Profile & Account (`/settings`)

### Topbar Contents
- Mobile drawer trigger (`< md`) + Desktop sidebar collapse toggle (`>= md`)
- Dynamic `Breadcrumbs` derived from current route
- `ThemeSwitcher` (dropdown / segmented trigger for **Light**, **Dark**, **System**)
- User profile menu (name, role badge, Settings link, Sign out)

---

## 5. Reusable UI Components (`frontend/src/components/`)

| Component | Location | Responsibility |
|---|---|---|
| `AppShell` | `components/layout/app-shell.tsx` | Responsive shell combining `Sidebar`, `Topbar`, and animated main content outlet. |
| `Sidebar` | `components/layout/sidebar.tsx` | Grouped navigation with active-route indicator, collapse toggle, and mobile drawer mode. |
| `Topbar` | `components/layout/topbar.tsx` | Sticky header with breadcrumbs, `ThemeSwitcher`, and user menu. |
| `ThemeSwitcher` | `components/layout/theme-switcher.tsx` | Light / Dark / System selector via `next-themes` with mounted guard to avoid hydration mismatch or flash. |
| `PageHeader` | `components/common/page-header.tsx` | Page title, subtitle/description, optional metadata badge, and primary/secondary action slot. |
| `StatCard` | `components/common/stat-card.tsx` | KPI summary card with icon, `tabular-nums` value, delta/helper text, and loading skeleton. |
| `StatusBadge` | `components/common/status-badge.tsx` | Single source of truth for all status badges (`ServiceOrder`, `Sale`, `Purchase`, `ProductUnit`, `IsActive`). |
| `DataTable` | `components/common/data-table.tsx` | Server-side pagination (`page`/`pageSize`), debounced search, column sort toggles, filter bar slot, row actions menu, loading skeleton rows, mobile horizontal scroll/card support, and `EmptyState`. |
| `FormDialog` / `FormSheet` | `components/common/form-dialog.tsx` | Accessible dialog or slide-over sheet wrapping `react-hook-form` forms with consistent header/footer/submit spinner. |
| `ConfirmDialog` | `components/common/confirm-dialog.tsx` | Reusable confirmation modal for destructive/irreversible state actions (e.g., Cancel Sale, Deactivate Record). |
| `EmptyState` | `components/common/empty-state.tsx` | Centered icon, message, and optional CTA when queries return 0 items. |
| `ErrorState` | `components/common/error-state.tsx` | Theme-aware error banner/card with retry callback when API requests fail. |
| Toasts (`Sonner`) | `components/ui/sonner.tsx` | Theme-synced toast notifications for mutations and validation feedback. |

---

## 6. Motion & Micro-Interactions (`framer-motion`)

- **Duration & Easing:** Snappy `150ms–250ms` transitions using `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Patterns:**
  - **Page Entrance:** Subtle fade + `6px` vertical slide (`180ms`) on route mount.
  - **Card Stagger:** `40ms` stagger across `StatCard` KPI grids.
  - **Dialogs / Sheets / Drawers:** Smooth opacity + scale (`0.97 -> 1`) or slide transitions via Radix/shadcn + Motion.
- **Accessibility:** Wrap root layout in `<MotionConfig reducedMotion="user">` so OS `prefers-reduced-motion: reduce` automatically disables positional/transform animations.

---

## 7. Accessibility & Responsive Standards

- **Focus Rings:** Clear `2px` cyan focus ring (`focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`) across all buttons, links, inputs, and table controls.
- **Keyboard Navigation:** Full `Tab` / `Escape` / `Enter` support on dialogs, dropdowns, and `ThemeSwitcher`.
- **Contrast:** Light (`slate-900` on `white`/`slate-50`) and Dark (`slate-50` on `slate-900`/`slate-950`) exceed WCAG AA contrast ratios; status badges pair tinted backgrounds with dark/light high-contrast text.
- **Responsive Breakpoints:** Tailwind defaults (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`). KPI grids stack `1 -> 2 -> 4` columns; data tables scroll cleanly horizontally on narrow viewports with sticky first/action columns where helpful.
- **Search Exclusion:** Root metadata sets `robots: { index: false, follow: false }` and `app/robots.ts` outputs `Disallow: /`.
