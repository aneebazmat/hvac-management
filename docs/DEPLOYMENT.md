# Local Deployment & Run Guide — HVAC Management System

> **Scope:** Local development and single-shop local execution only (per project override: no cloud deployment, no staging environment, no CI/CD, no Redis/Cloudinary).  
> **Database Note:** Assumes Microsoft SQL Server is installed locally with the existing `HVAC_Management` database created from `docs/source/HVAC_Management_script_utf8.sql`.

---

## 1. Prerequisites

- **Node.js:** v20 LTS or newer (`node -v`) + `npm`
- **Microsoft SQL Server:** SQL Server 2022 / 2025 (Express or Developer) with TCP/IP enabled (default port `1433` or named instance)
- **Database Schema:** `HVAC_Management` created using `docs/source/HVAC_Management_script_utf8.sql`

---

## 2. Environment Variables (`.env.example` Reference)

Never commit real `.env` files. Copy `.env.example` to `.env` (backend) and `.env.local` (frontend).

### Backend (`backend/.env`)
| Variable | Purpose | Example Placeholder |
|---|---|---|
| `NODE_ENV` | Runtime mode (`development` / `production`) | `development` |
| `PORT` | Express API port | `4000` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:3000` |
| `DB_SERVER` | SQL Server / Azure SQL host (`<name>.database.windows.net` or `localhost`) | `your-server.database.windows.net` |
| `DB_PORT` | SQL Server TCP port (`1433` for Azure SQL) | `1433` |
| `DB_INSTANCE` | Optional local SQL Server named instance (keep empty for Azure SQL) | `` |
| `DB_NAME` | Target database name (must be `HVAC_Management`) | `HVAC_Management` |
| `DB_USER` | SQL Server / Azure SQL login username | `sql_admin` |
| `DB_PASSWORD` | SQL Server login password | `REPLACE_WITH_SQL_PASSWORD` |
| `DB_ENCRYPT` | TLS encryption flag (`true` required for Azure SQL) | `true` |
| `DB_TRUST_SERVER_CERT` | Trust local self-signed cert (`false` recommended for Azure SQL) | `false` |
| `DB_CONNECT_TIMEOUT_MS` | Connection timeout in ms (`30000` handles Azure Serverless wakeup) | `30000` |
| `DB_REQUEST_TIMEOUT_MS` | Query execution timeout in ms | `30000` |
| `JWT_SECRET` | Strong random secret (min 32 chars) for signing JWTs | `REPLACE_WITH_RANDOM_64_CHAR_HEX` |
| `JWT_EXPIRES_IN` | Token & cookie session lifetime | `30m` |
| `SESSION_IDLE_MINUTES` | Frontend inactivity auto-logout limit (minutes) | `15` |
| `COOKIE_NAME` | Auth cookie name | `hvac_token` |
| `DEFAULT_TAX_RATE` | Optional default sales tax rate (decimal, e.g. `0` or `0.18`) | `0` |
| `LOG_LEVEL` | Pino log level (`debug`, `info`, `warn`, `error`) | `info` |

### Frontend (`frontend/.env.local`)
| Variable | Purpose | Example Placeholder |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Backend API base URL | `http://localhost:4000/api/v1` |
| `NEXT_PUBLIC_DEFAULT_TAX_RATE` | Optional default tax rate matching backend (default `0`) | `0` |
| `NEXT_PUBLIC_SHOP_NAME` | Shop display name (Settings, Login, Invoice header — temporary demo value until real shop details provided) | `CoolAir HVAC Services (Demo)` |
| `NEXT_PUBLIC_SHOP_ADDRESS` | Shop street address | `Shop #12, Main Market, Lahore` |
| `NEXT_PUBLIC_SHOP_PHONE` | Shop contact phone | `+92-300-0000000` |
| `NEXT_PUBLIC_SHOP_EMAIL` | Shop contact email | `info@coolair-demo.local` |
| `NEXT_PUBLIC_SHOP_MAP_EMBED_URL` | Google Maps iframe `src` URL for Shop Profile page | `https://www.google.com/maps/embed?pb=demo` |

---

## 3. Installation & Database Setup

1. **Install Backend Dependencies:**
   ```powershell
   cd backend
   npm install
   ```
2. **Install Frontend Dependencies:**
   ```powershell
   cd frontend
   npm install
   ```
3. **Apply Additive SQL Scripts (ONLY after user review & approval):**
   ```powershell
   cd backend
   npm run db:apply -- sql/00_seed_reference_data.sql
   npm run db:apply -- sql/01_views.sql
   npm run db:apply -- sql/02_stored_procedures.sql
   npm run db:apply -- sql/03_indexes.sql
   npm run db:apply -- sql/04_reports.sql
   ```
4. **Seed Initial Administrator Account (Phase 6 / M1):**
   ```powershell
   cd backend
   npm run db:seed-admin
   ```

---

## 4. Running Locally

1. **Start Backend (Development):**
   ```powershell
   cd backend
   npm run dev
   ```
2. **Start Frontend (Development):**
   ```powershell
   cd frontend
   npm run dev
   ```
3. **Production Build Verification (Local):**
   ```powershell
   cd backend; npm run build; npm start
   cd frontend; npm run build; npm start
   ```
4. **Verify Health:**
   Open `http://localhost:4000/api/v1/health` (verifies Express + SQL Server connectivity) and `http://localhost:3000`.

---

## 5. Logging & Local Troubleshooting

- **Structured Logs:** Backend logs JSON via `pino` to stdout with `requestId`, method, path, status code, and duration. Passwords, cookies, and tokens are redacted.
- **SQL Connection Issues:** Verify SQL Server Browser service is running (if using a named instance like `SQLEXPRESS05`), TCP/IP is enabled in SQL Server Configuration Manager, and `DB_TRUST_SERVER_CERT=true` is set for local connections.
- **Verification History:**
  - `2026-12-10` (Phases 4–5 Scaffold):
    - Backend (`cd backend`): `npm run typecheck`, `npm run build` (`dist/server.js`), `npm run lint`, `npm test` (5/5 Vitest + Supertest tests) passed.
    - Live Backend DB Check: `GET /api/v1/health` (tested on `PORT=4010` against live SQL Server `HVAC_Management`) returned `200 OK` (`{"success":true,"data":{"status":"ok","database":"connected"}}`).
    - Frontend (`cd frontend`): `npm run typecheck`, `npm run lint`, `npm test` (4/4 Vitest + RTL tests including `ThemeSwitcher` & `SettingsShopProfilePage`), `npm run build` passed; Next.js server probed on `/`, `/login`, `/settings` (`200 OK`, `noindex` metadata present) and `/robots.txt` (`Disallow: /`), and dev server verified responding on `:3000` (`200 OK`).
    - Browser Automation Note: Chrome DevTools remote debugging (`DevToolsActivePort`) was not enabled on the host, so visual browser inspection should be confirmed manually by the user at `http://localhost:3000`.
