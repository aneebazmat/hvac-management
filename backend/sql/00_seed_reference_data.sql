/* =====================================================================
   00_seed_reference_data.sql  (idempotent: safe to run more than once)
   Only INSERTs rows that do not exist yet. No DROP / ALTER / DELETE.
   Sources: schema CHECK constraints (Role, ServiceType), Requirements.md,
   and public lists from supercoolpoint.com (AC brands).
   ===================================================================== */
USE [HVAC_Management];
GO

/* 1. Roles (must match CHECK constraint DOMAIN_RoleName exactly) */
INSERT INTO dbo.Role (RoleName)
SELECT v.n
FROM (VALUES (N'Administrator'), (N'Manager'), (N'Sales Staff'), (N'InventoryStaff'), (N'Technician')) AS v(n)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Role r WHERE r.RoleName = v.n);
GO

/* 2. Service types (must match CHECK constraint DOMAIN_ServiceType_ServiceName). DefaultCharges stay 0 until the shop sets prices. */
INSERT INTO dbo.ServiceType (ServiceName, Description)
SELECT v.n, v.d
FROM (VALUES
  (N'Installation', N'New unit installation and shifting'),
  (N'Repairing',    N'Fault diagnosis and repair, including emergency no-cooling calls'),
  (N'Maintenance',  N'Seasonal master wash, preventive maintenance, gas charging'),
  (N'Inspection',   N'Inspection and performance check')
) AS v(n, d)
WHERE NOT EXISTS (SELECT 1 FROM dbo.ServiceType s WHERE s.ServiceName = v.n);
GO

/* 3. AC brands (the 12 brands in the brand select list of supercoolpoint.com) */
INSERT INTO dbo.Brand (BrandName)
SELECT v.n
FROM (VALUES
  (N'Super General'), (N'O General'), (N'Midea'), (N'Gree'), (N'Carrier'), (N'Westpoint'),
  (N'Aftron'), (N'Nikai'), (N'Hisense'), (N'Samsung'), (N'LG'), (N'Mitsubishi')
) AS v(n)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Brand b WHERE b.BrandName = v.n);
GO

/* 4. Product categories (broad groups; AC types are NOT categories, they go into AC.ACType) */
INSERT INTO dbo.Category (CategoryName, Description)
SELECT v.n, v.d
FROM (VALUES
  (N'Air Conditioner',          N'Split, window, portable, floor standing and other AC units'),
  (N'Refrigerator',             N'Refrigerators and freezers'),
  (N'Washing Machine',          N'Automatic and semi-automatic washing machines'),
  (N'Microwave Oven',           N'Microwave ovens'),
  (N'Spare Parts',              N'Capacitors, sensors, fan motors, compressors, PCBs, remotes'),
  (N'Installation Consumables', N'Copper pipe, insulation, drain pipe, brackets, wires, tape'),
  (N'Gas & Brazing',            N'Refrigerant cylinders (R32, R410A, R22), welding rods, flushing chemicals')
) AS v(n, d)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Category c WHERE c.CategoryName = v.n);
GO

/* 5. Default warehouse */
INSERT INTO dbo.Warehouse (WarehouseName, WarehouseLocation)
SELECT N'Main Shop', N'Shop'
WHERE NOT EXISTS (SELECT 1 FROM dbo.Warehouse w WHERE w.WarehouseName = N'Main Shop');
GO
