# Reference Data (collected from public web page + requirements)

Source of the AC lists: the public "Premium AC Services" section of supercoolpoint.com (a UAE AC service company). We reuse only generic names (AC types, brand names, tonnage steps), not their content, prices or contact details.

## 1. AC types  -> stored in `AC.ACType` (free text, nvarchar(50), NO CHECK constraint)
Use these as a fixed dropdown in the UI (backend zod enum, so the DB never gets typos):
1. Split
2. Window
3. Central
4. Cassette (Ceiling-Mounted)
5. Ducted Split
6. Portable
7. VRF / VRV
8. Floor Standing

Do NOT create these as rows in `Category`. `Category` only holds broad groups (Air Conditioner, Refrigerator, ...), see 00_seed_reference_data.sql.

## 2. AC brands -> `Brand` table (12 rows, already in 00_seed_reference_data.sql)
Super General, O General, Midea, Gree, Carrier, Westpoint, Aftron, Nikai, Hisense, Samsung, LG, Mitsubishi.
Brands stay editable in the Brands UI (M2); the shop can add local brands later.

## 3. Cooling capacity suggestions -> `AC.CoolingCapacity` decimal(5,2)
Unit = TON (document this in Design/PRD). Suggested picker values by AC type (the source page only offers these for types with a brand/tonnage select):
- Split: 1, 1.5, 2, 2.5
- Floor Standing: 1, 1.5, 2, 2.5
- Window: 1, 1.5, 2
- Portable: 1, 1.5, 2
- Central, Cassette (Ceiling-Mounted), Ducted Split, VRF / VRV: free numeric input (no preset list)
The UI offers presets plus an "other" numeric input; the backend only enforces CoolingCapacity >= 0 (as the DB does).

## 4. Refrigerant types -> `AC.RefrigerantType` (nvarchar(10), nullable)
Dropdown: R32, R410A, R22 (from Requirements.md: gas charging R32, R410A, R22). Optional field.

## 5. Services
The source page offers "Maintenance / Repair / New Installation" (+ Inspection exists in our DB). They map to ServiceType rows: Maintenance, Repairing, Installation, Inspection (seeded). Do not add new ServiceName values; the DB CHECK allows only these four.

## 6. Shop profile (NO database table exists for this — do not alter the DB)
The shop's own name, address, phone, email and Google Maps embed URL are configuration, not data:
- Frontend env (public): NEXT_PUBLIC_SHOP_NAME, NEXT_PUBLIC_SHOP_ADDRESS, NEXT_PUBLIC_SHOP_PHONE, NEXT_PUBLIC_SHOP_EMAIL, NEXT_PUBLIC_SHOP_MAP_EMBED_URL
- Used on: Settings -> Shop Profile page (with the map iframe), printable invoice header (M7), login page footer.
- Placeholders in .env.example only. The real values are provided by the project owner.
- IMPORTANT: the address/phone/email/map seen on supercoolpoint.com belong to another company. They must NOT be used as this shop's details.
