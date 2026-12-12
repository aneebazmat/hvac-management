# HVAC Management System

Internal operations dashboard for an HVAC & home-appliance repair and trading shop, built over the existing Microsoft SQL Server `HVAC_Management` database.

## Tech Stack

- **Frontend (`/frontend`):** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, `next-themes`, TanStack Query, `react-hook-form`, `zod`, Recharts, Framer Motion.
- **Backend (`/backend`):** Node.js, Express, TypeScript, `mssql` (parameterized raw SQL & T-SQL stored procedures — no ORM), `zod`, `jsonwebtoken`, `bcryptjs`, `pino`.
- **Database:** Microsoft SQL Server (`HVAC_Management`, schema defined in `docs/source/HVAC_Management_script_utf8.sql`).

## Local Setup & Running

### 1. Database Prerequisites
Ensure Microsoft SQL Server is running locally and the `HVAC_Management` database has been created using `docs/source/HVAC_Management_script_utf8.sql`.

### 2. Backend
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit backend/.env with your SQL Server credentials and a strong JWT_SECRET
npm run dev
```
Backend runs on `http://localhost:4000` (health check: `GET http://localhost:4000/api/v1/health`).

### 3. Frontend
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
# Edit frontend/.env.local if needed
npm run dev
```
Frontend runs on `http://localhost:3000`.

### 4. Useful Scripts (Run inside `backend/` or `frontend/`)
- `npm run dev` — Start development server
- `npm run build` — Compile production build
- `npm run typecheck` — Run TypeScript compiler check
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest test suite
- `npm run db:apply -- sql/<file>.sql` (backend only) — Safely apply idempotent additive SQL scripts

## Documentation

See `/docs` for `PRD.md`, `Architecture.md`, `Design.md`, `Rules.md`, `PHASES.md`, `MODULES.md`, `MODULE_DOCUMENTATION.md`, `API_DOCUMENTATION.md`, `DEPLOYMENT.md`, `SQL_REFERENCE.md`, and `MEMORY.md`.
