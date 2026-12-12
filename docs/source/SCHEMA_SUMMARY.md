# HVAC_Management — Schema Summary (SQL Server)

> Source of truth = `HVAC_Management_script_utf8.sql`. This file is a readable digest of it.
> The EERD / logical diagrams are for visual reference only; if they disagree with the SQL, the SQL wins.
> Database already exists. Do NOT alter existing tables. No ON DELETE CASCADE is defined anywhere.

## 1. Employee & Access
| Table | Columns (PK underlined by `*`) | Notes |
|---|---|---|
| Role | *RoleId, RoleName (UQ), IsActive | RoleName CHECK: `Administrator`, `Manager`, `Sales Staff`, `InventoryStaff`, `Technician` |
| Employee | *EmployeeId, RoleId FK, FirstName, LastName, Email?, HireDate (date), Salary (>=0), IsActive, CreatedAt (default now), Type | Type CHECK: `Login` / `NonLogin` |
| LoginEmployee | *EmployeeId (PK+FK), Username (UQ), PasswordHash | 1:1 with Employee, only for Type=`Login` |
| EmployeeAddress | *AddressId, EmployeeId FK, Address | multi-valued attribute |
| EmployeePhoneNumber | *PhoneId, EmployeeId FK, PhoneNumber | multi-valued attribute |

## 2. Customer (supertype/subtype)
| Table | Columns | Notes |
|---|---|---|
| Customer | *CustomerId, FirstName, LastName, Email?, Phone?, Address?, Type, IsActive? | Type CHECK: `Retail` / `Wholesale`. IsActive is nullable (default 1). |
| WholeSaleCustomer | *CustomerId (PK+FK), BusinessName, TaxOrRegistrationNumber? | exists only when Customer.Type = `Wholesale` |

## 3. Product Catalog (supertype/subtype + lookups)
| Table | Columns | Notes |
|---|---|---|
| Brand | *BrandId, BrandName (UQ), IsActive | lookup |
| Category | *CategoryId, CategoryName (UQ), Description?, IsActive | lookup |
| Product | *ProductId, CategoryId FK, BrandId FK, ProductName, Model, UnitOfMeasure (default 'Unit'), RetailPrice (>=0), WholeSalePrice (>=0), IsSerialTracked (default 1), IsActive | UQ(BrandId, Model). **No Type column** — subtype is detected by which subtype table has a row. |
| AC | *ProductId (PK+FK), ACType, CoolingCapacity dec(5,2) >=0, RefrigerantType? (nvarchar 10), IsInverter (default 1) | subtype |
| Refrigerator | *ProductId, StorageCapacity int >0, IsInverter | subtype |
| WashingMachine | *ProductId, LoadCapacity dec(5,2) >0, IsInverter | subtype |
| Microwave | *ProductId, VolumeCapacity int >0, PowerOutputWatts int >0 | subtype |
| ProductUnit | *ProductUnitId, ProductId FK, SerialNumber (UQ, nvarchar 30), UnitStatus, WarrantyStartDate?, WarrantyEndDate?, IsPurchasedUnit (def 0), IsSoldUnit (def 0) | UnitStatus CHECK: `InStock`, `Sold`, `Returned`, `UnderRepair`, `Retired`. CHECK WarrantyEnd >= WarrantyStart. One row = one physical unit. |
| PurchasedUnit | *ProductUnitId (PK+FK), PurchaseDetailId FK | links a unit to the purchase line that brought it in |
| SoldUnit | *ProductUnitId (PK+FK), SaleDetailId FK | links a unit to the sale line that sold it |

"Other Home Appliance / spare parts / consumables / gas" = a Product with no subtype row (and usually IsSerialTracked = 0).

## 4. Inventory
| Table | Columns | Notes |
|---|---|---|
| Warehouse | *WarehouseId, WarehouseName (UQ), WarehouseLocation?, IsActive | a shop can have several locations |
| Inventory | *InventoryId, ProductId FK, WarehouseId FK, Quantity (>=0, def 0), MinStockQuantity (>=0, def 0), LastUpdatedAt (NOT NULL, **no default**) | UQ(ProductId, WarehouseId). Low stock = Quantity <= MinStockQuantity. |
| StockMovement | *MovementId, WarehouseId FK, ProductId FK, EmployeeResponsibleId FK, MovementType, Quantity (>0), MovementDate (NOT NULL, **no default**), CauseType?, CauseId?, Remarks? | MovementType CHECK: `PurchaseIn`, `SaleOut`, `TransferIn`, `TransferOut`, `AdjustmentIn`, `AdjustmentOut`, `ReturnIn`. CauseType/CauseId are a **polymorphic reference with no FK** (e.g. CauseType='Sale', CauseId=SaleId). |

## 5. Procurement
| Table | Columns | Notes |
|---|---|---|
| Supplier | *SupplierId, SupplierName (UQ), ContactPersonName?, Phone (NOT NULL), Email?, Address?, TaxOrRegistrationNumber?, IsActive | |
| Purchase | *PurchaseId, SupplierId FK, WarehouseId FK, EmployeeId FK, PurchaseDate (no default), SupplierInvoiceNumber?, TotalAmount (>=0), Status, Remarks?, CreatedAt (default now) | Status CHECK: `Unpaid`, `Partially Paid`, `Paid`, `Cancelled` (payment-based, there is no "Received" status) |
| PurchaseDetail | *PurchaseDetailId, PurchaseId FK, ProductId FK, Quantity (>0), UnitCost (>=0), Subtotal (>=0) | |

## 6. Sales
| Table | Columns | Notes |
|---|---|---|
| Sale | *SaleId, CustomerId FK, WarehouseId FK, EmployeeId FK, SaleDate (def now), SaleType, Subtotal, DiscountAmount (def 0), TaxAmount (def 0), TotalAmount, Status (def 'Draft'), Remarks? | SaleType CHECK: `Retail`/`Wholesale`. Status CHECK: `Draft`, `Confirmed`, `Cancelled`. All money columns >= 0. |
| SaleDetail | *SaleDetailId, SaleId FK, ProductId FK, Quantity (>0), UnitPrice (>=0), Subtotal (>=0) | |

## 7. Service
| Table | Columns | Notes |
|---|---|---|
| ServiceType | *ServiceTypeId, ServiceName (UQ), Description?, DefaultCharges (>=0, def 0), IsActive | ServiceName CHECK: `Installation`, `Repairing`, `Maintenance`, `Inspection` |
| ServiceOrder | *ServiceOrderId, CustomerId FK, ProductUnitId FK?, ServiceTypeId FK, CreatedByEmployeeId FK?, OrderDate (no default), ScheduleDate?, ServiceAddress (NOT NULL), Status (no default), ServiceCharges (>=0, def 0), ProblemDescription?, CompletionNotes?, WarrantyExpiryDate? | Status CHECK: `Pending`, `Assigned`, `InProgress`, `Completed`, `Cancelled`. CHECK ScheduleDate >= OrderDate. **One ServiceTypeId per order.** |
| ServiceAssignment | *ServiceAssignmentId, ServiceOrderId FK, EmployeeId FK, AssignedDate (no default), CompletionDate?, AssignmentStatus (no default), Remarks? | AssignmentStatus CHECK: `Assigned`, `InProgress`, `Completed`, `Reassigned`. CHECK CompletionDate >= AssignedDate. Many assignments per order (2-person teams: ustad + shagird). |

## 8. Financial (Payment supertype/subtype)
| Table | Columns | Notes |
|---|---|---|
| Payment | *PaymentId, Amount (>0), PaymentMethod, PaymentDirection, PaymentDate (def now), EmployeeResponsibleId FK, ReferenceNumber?, Type | PaymentMethod CHECK: `Cash`,`Card`,`BankTransfer`,`Other`. PaymentDirection: `Incoming`/`Outgoing`. Type: `SalePayment`,`PurchasePayment`,`ServiceOrderPayment`,`Other` |
| SalePayment | *PaymentId (PK+FK), SaleId FK | Incoming |
| PurchasePayment | *PaymentId (PK+FK), PurchaseId FK | Outgoing |
| ServiceOrderPayment | *PaymentId (PK+FK), ServiceOrderId FK | Incoming |
| Expense | *ExpenseId, EmployeeId FK (who recorded it), ExpenseCategory, Amount (>=0, def 0), ExpenseDate (def now), Description?, PaymentMethod?, ReferenceNumber? | ExpenseCategory CHECK: `Rent`,`Utilities`,`Transport`,`Salaries`,`Maintenance`,`Other` |

There is **no Profit or MoneyFlow table**: profit and cash-flow are computed by queries/views from Sale, Payment (direction) and Expense.

## 9. Columns the application MUST supply (no DB default)
Inventory.LastUpdatedAt, StockMovement.MovementDate, Purchase.PurchaseDate, ServiceOrder.OrderDate, ServiceOrder.Status, ServiceAssignment.AssignedDate, ServiceAssignment.AssignmentStatus, Customer.Type, Employee.Type, Payment.Type/Method/Direction/EmployeeResponsibleId.

## 10. Tables with soft-delete (IsActive)
Role, Employee, Customer, Brand, Category, Product, Supplier, Warehouse, ServiceType. Transactional tables (Sale, Purchase, Payment, ServiceOrder, StockMovement...) are never hard-deleted by the app; use Status = `Cancelled`.

## 11. Known gaps between requirements and schema (do not "fix" silently — report them)
1. Requirements mention several services in one order; schema allows one ServiceTypeId per ServiceOrder (multiple technicians via ServiceAssignment).
2. No table for spare parts consumed in a service order. If needed, record it as StockMovement (`SaleOut`/`AdjustmentOut`, CauseType='ServiceOrder', CauseId=ServiceOrderId).
3. No Profit / MoneyFlow tables (computed instead).
4. No seed data exists: Role (5 rows), ServiceType (4 rows) and the first Administrator must be created by seed files / a seed script.
5. Sale has no payment-status column; paid/due is computed from SalePayment + Payment.
