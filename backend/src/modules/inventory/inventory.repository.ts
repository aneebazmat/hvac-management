import { executeProc, query, SqlParams, TransactionContext } from '../../db/pool';
import { resolveOrderBy } from '../../utils/pagination';
import type {
  AdjustStockInput,
  CreateProductUnitInput,
  InventoryListQuery,
  MovementType,
  ProductUnitListQuery,
  StockMovementListQuery,
  TransferStockInput,
  UnitStatus,
  UpdateProductUnitInput,
} from './inventory.schema';

export interface InventoryRow {
  InventoryId: number;
  WarehouseId: number;
  WarehouseName: string;
  WarehouseLocation: string | null;
  WarehouseIsActive: boolean;
  ProductId: number;
  ProductName: string;
  Model: string | null;
  UnitOfMeasure: string;
  RetailPrice: number;
  WholeSalePrice: number;
  IsSerialTracked: boolean;
  ProductIsActive: boolean;
  BrandId: number;
  BrandName: string;
  CategoryId: number;
  CategoryName: string;
  Quantity: number;
  MinStockQuantity: number;
  IsLowStock: boolean;
  LastUpdatedAt: Date;
}

export interface StockMovementRow {
  MovementId: number;
  WarehouseId: number;
  WarehouseName: string;
  ProductId: number;
  ProductName: string;
  Model: string | null;
  EmployeeResponsibleId: number;
  EmployeeName: string;
  MovementType: MovementType;
  Quantity: number;
  MovementDate: Date;
  CauseType: string | null;
  CauseId: number | null;
  Remarks: string | null;
}

export interface ProductUnitRow {
  ProductUnitId: number;
  ProductId: number;
  ProductName: string;
  Model: string | null;
  BrandName: string;
  CategoryName: string;
  IsSerialTracked: boolean;
  SerialNumber: string;
  UnitStatus: UnitStatus;
  WarrantyStartDate: Date | null;
  WarrantyEndDate: Date | null;
  IsPurchasedUnit: boolean;
  IsSoldUnit: boolean;
}

export interface AdjustStockSpResult {
  InventoryId: number;
  MovementId: number;
  WarehouseId: number;
  ProductId: number;
  MovementType: MovementType;
  AdjustedQuantity: number;
  NewQuantity: number;
  MovementDate: Date;
}

export interface TransferStockSpResult {
  OutMovementId: number;
  InMovementId: number;
  FromWarehouseId: number;
  ToWarehouseId: number;
  ProductId: number;
  Quantity: number;
  FromNewQuantity: number;
  ToNewQuantity: number;
  MovementDate: Date;
}

interface TotalRow {
  Total: number;
}

const INVENTORY_SORT_COLUMNS: Record<string, string> = {
  productName: 'p.ProductName',
  warehouseName: 'w.WarehouseName',
  quantity: 'i.Quantity',
  minStockQuantity: 'i.MinStockQuantity',
  lastUpdatedAt: 'i.LastUpdatedAt',
  brandName: 'b.BrandName',
  categoryName: 'c.CategoryName',
};

const MOVEMENT_SORT_COLUMNS: Record<string, string> = {
  movementDate: 'sm.MovementDate',
  movementId: 'sm.MovementId',
  quantity: 'sm.Quantity',
  movementType: 'sm.MovementType',
  productName: 'p.ProductName',
  warehouseName: 'w.WarehouseName',
};

const UNIT_SORT_COLUMNS: Record<string, string> = {
  serialNumber: 'pu.SerialNumber',
  productName: 'p.ProductName',
  unitStatus: 'pu.UnitStatus',
  warrantyEndDate: 'pu.WarrantyEndDate',
  productUnitId: 'pu.ProductUnitId',
};

const INVENTORY_SELECT = `
  SELECT
    i.InventoryId,
    i.WarehouseId,
    w.WarehouseName,
    w.WarehouseLocation,
    w.IsActive AS WarehouseIsActive,
    i.ProductId,
    p.ProductName,
    p.Model,
    p.UnitOfMeasure,
    p.RetailPrice,
    p.WholeSalePrice,
    p.IsSerialTracked,
    p.IsActive AS ProductIsActive,
    p.BrandId,
    b.BrandName,
    p.CategoryId,
    c.CategoryName,
    i.Quantity,
    i.MinStockQuantity,
    CASE WHEN i.Quantity <= i.MinStockQuantity THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END AS IsLowStock,
    i.LastUpdatedAt
  FROM dbo.Inventory i
  INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
  INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
  INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
  INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
`;

export async function listInventory(
  filters: InventoryListQuery,
): Promise<{ items: InventoryRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.warehouseId !== undefined) {
    conditions.push('i.WarehouseId = @WarehouseId');
    params.WarehouseId = filters.warehouseId;
  }
  if (filters.categoryId !== undefined) {
    conditions.push('p.CategoryId = @CategoryId');
    params.CategoryId = filters.categoryId;
  }
  if (filters.brandId !== undefined) {
    conditions.push('p.BrandId = @BrandId');
    params.BrandId = filters.brandId;
  }
  if (filters.lowStockOnly === true) {
    conditions.push('i.Quantity <= i.MinStockQuantity');
  }
  if (filters.search) {
    conditions.push(
      '(p.ProductName LIKE @Search OR ISNULL(p.Model, N\'\') LIKE @Search OR b.BrandName LIKE @Search OR w.WarehouseName LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    INVENTORY_SORT_COLUMNS,
    'i.LastUpdatedAt DESC, p.ProductName ASC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.Inventory i
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = i.WarehouseId
       INNER JOIN dbo.Product p ON p.ProductId = i.ProductId
       INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
       INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
       ${whereClause}`,
      params,
    ),
    query<InventoryRow>(
      `${INVENTORY_SELECT}
       ${whereClause}
       ORDER BY ${orderBy}
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY`,
      { ...params, Offset: offset, PageSize: filters.pageSize },
    ),
  ]);

  return {
    items: rowsRes.recordset,
    total: countRes.recordset[0]?.Total ?? 0,
  };
}

export async function findInventoryById(id: number): Promise<InventoryRow | null> {
  const res = await query<InventoryRow>(`${INVENTORY_SELECT} WHERE i.InventoryId = @Id`, { Id: id });
  return res.recordset[0] ?? null;
}

export async function updateInventoryMinStock(
  id: number,
  minStockQuantity: number,
): Promise<InventoryRow | null> {
  await query(
    `UPDATE dbo.Inventory
     SET MinStockQuantity = @MinStockQuantity,
         LastUpdatedAt = SYSUTCDATETIME()
     WHERE InventoryId = @Id`,
    { Id: id, MinStockQuantity: minStockQuantity },
  );
  return findInventoryById(id);
}

export async function callSpAdjustStock(
  input: AdjustStockInput & { employeeResponsibleId: number },
): Promise<AdjustStockSpResult> {
  const res = await executeProc<AdjustStockSpResult>('dbo.sp_AdjustStock', {
    WarehouseId: input.warehouseId,
    ProductId: input.productId,
    Direction: input.direction,
    Quantity: input.quantity,
    EmployeeResponsibleId: input.employeeResponsibleId,
    CauseType: 'ManualAdjustment',
    CauseId: null,
    Remarks: input.remarks ?? null,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_AdjustStock returned no result row');
  }
  return row;
}

export async function callSpTransferStock(
  input: TransferStockInput & { employeeResponsibleId: number },
): Promise<TransferStockSpResult> {
  const res = await executeProc<TransferStockSpResult>('dbo.sp_TransferStock', {
    FromWarehouseId: input.fromWarehouseId,
    ToWarehouseId: input.toWarehouseId,
    ProductId: input.productId,
    Quantity: input.quantity,
    EmployeeResponsibleId: input.employeeResponsibleId,
    Remarks: input.remarks ?? null,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_TransferStock returned no result row');
  }
  return row;
}

/**
 * Shared transactional helper for M6/M7/M8 modules executing multi-line inventory updates
 * inside a parent Node mssql transaction alongside business document writes.
 */
export async function applyStockDeltaInTx(
  tx: TransactionContext,
  input: {
    warehouseId: number;
    productId: number;
    direction: 'In' | 'Out';
    movementType: MovementType;
    quantity: number;
    employeeResponsibleId: number;
    causeType: string;
    causeId: number | null;
    remarks?: string | null;
  },
): Promise<{ inventoryId: number; movementId: number; newQuantity: number }> {
  const existing = await tx.query<{ InventoryId: number; Quantity: number }>(
    `SELECT InventoryId, Quantity
     FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
     WHERE WarehouseId = @WarehouseId AND ProductId = @ProductId`,
    { WarehouseId: input.warehouseId, ProductId: input.productId },
  );

  const row = existing.recordset[0];
  let inventoryId: number;
  let newQuantity: number;

  if (input.direction === 'Out') {
    if (!row || row.Quantity < input.quantity) {
      throw new Error(
        `Insufficient stock for ProductId=${input.productId} in WarehouseId=${input.warehouseId}.`,
      );
    }
    inventoryId = row.InventoryId;
    newQuantity = row.Quantity - input.quantity;
    await tx.query(
      `UPDATE dbo.Inventory
       SET Quantity = @Quantity, LastUpdatedAt = SYSUTCDATETIME()
       WHERE InventoryId = @InventoryId`,
      { InventoryId: inventoryId, Quantity: newQuantity },
    );
  } else if (!row) {
    newQuantity = input.quantity;
    const inserted = await tx.query<{ InventoryId: number }>(
      `INSERT INTO dbo.Inventory (ProductId, WarehouseId, Quantity, MinStockQuantity, LastUpdatedAt)
       OUTPUT INSERTED.InventoryId
       VALUES (@ProductId, @WarehouseId, @Quantity, 0, SYSUTCDATETIME())`,
      {
        ProductId: input.productId,
        WarehouseId: input.warehouseId,
        Quantity: newQuantity,
      },
    );
    const insertedId = inserted.recordset[0]?.InventoryId;
    if (!insertedId) {
      throw new Error('Inserted inventory record returned no InventoryId');
    }
    inventoryId = insertedId;
  } else {
    inventoryId = row.InventoryId;
    newQuantity = row.Quantity + input.quantity;
    await tx.query(
      `UPDATE dbo.Inventory
       SET Quantity = @Quantity, LastUpdatedAt = SYSUTCDATETIME()
       WHERE InventoryId = @InventoryId`,
      { InventoryId: inventoryId, Quantity: newQuantity },
    );
  }

  const movement = await tx.query<{ MovementId: number }>(
    `INSERT INTO dbo.StockMovement (
       WarehouseId, ProductId, EmployeeResponsibleId, MovementType,
       Quantity, MovementDate, CauseType, CauseId, Remarks
     )
     OUTPUT INSERTED.MovementId
     VALUES (
       @WarehouseId, @ProductId, @EmployeeResponsibleId, @MovementType,
       @Quantity, SYSUTCDATETIME(), @CauseType, @CauseId, @Remarks
     )`,
    {
      WarehouseId: input.warehouseId,
      ProductId: input.productId,
      EmployeeResponsibleId: input.employeeResponsibleId,
      MovementType: input.movementType,
      Quantity: input.quantity,
      CauseType: input.causeType,
      CauseId: input.causeId,
      Remarks: input.remarks ?? null,
    },
  );

  const movementId = movement.recordset[0]?.MovementId;
  if (!movementId) {
    throw new Error('Inserted StockMovement record returned no MovementId');
  }

  return {
    inventoryId,
    movementId,
    newQuantity,
  };
}

export async function listStockMovements(
  filters: StockMovementListQuery,
): Promise<{ items: StockMovementRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.productId !== undefined) {
    conditions.push('sm.ProductId = @ProductId');
    params.ProductId = filters.productId;
  }
  if (filters.warehouseId !== undefined) {
    conditions.push('sm.WarehouseId = @WarehouseId');
    params.WarehouseId = filters.warehouseId;
  }
  if (filters.movementType) {
    conditions.push('sm.MovementType = @MovementType');
    params.MovementType = filters.movementType;
  }
  if (filters.causeType) {
    conditions.push('sm.CauseType = @CauseType');
    params.CauseType = filters.causeType;
  }
  if (filters.dateFrom) {
    conditions.push('sm.MovementDate >= @DateFrom');
    params.DateFrom = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    conditions.push('sm.MovementDate <= @DateTo');
    params.DateTo = new Date(filters.dateTo);
  }
  if (filters.search) {
    conditions.push(
      '(p.ProductName LIKE @Search OR ISNULL(p.Model, N\'\') LIKE @Search OR w.WarehouseName LIKE @Search OR ISNULL(sm.Remarks, N\'\') LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    MOVEMENT_SORT_COLUMNS,
    'sm.MovementDate DESC, sm.MovementId DESC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.StockMovement sm
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = sm.WarehouseId
       INNER JOIN dbo.Product p ON p.ProductId = sm.ProductId
       INNER JOIN dbo.Employee e ON e.EmployeeId = sm.EmployeeResponsibleId
       ${whereClause}`,
      params,
    ),
    query<StockMovementRow>(
      `SELECT
         sm.MovementId,
         sm.WarehouseId,
         w.WarehouseName,
         sm.ProductId,
         p.ProductName,
         p.Model,
         sm.EmployeeResponsibleId,
         (e.FirstName + N' ' + e.LastName) AS EmployeeName,
         sm.MovementType,
         sm.Quantity,
         sm.MovementDate,
         sm.CauseType,
         sm.CauseId,
         sm.Remarks
       FROM dbo.StockMovement sm
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = sm.WarehouseId
       INNER JOIN dbo.Product p ON p.ProductId = sm.ProductId
       INNER JOIN dbo.Employee e ON e.EmployeeId = sm.EmployeeResponsibleId
       ${whereClause}
       ORDER BY ${orderBy}
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY`,
      { ...params, Offset: offset, PageSize: filters.pageSize },
    ),
  ]);

  return {
    items: rowsRes.recordset,
    total: countRes.recordset[0]?.Total ?? 0,
  };
}

const PRODUCT_UNIT_SELECT = `
  SELECT
    pu.ProductUnitId,
    pu.ProductId,
    p.ProductName,
    p.Model,
    b.BrandName,
    c.CategoryName,
    p.IsSerialTracked,
    pu.SerialNumber,
    pu.UnitStatus,
    pu.WarrantyStartDate,
    pu.WarrantyEndDate,
    pu.IsPurchasedUnit,
    pu.IsSoldUnit
  FROM dbo.ProductUnit pu
  INNER JOIN dbo.Product p ON p.ProductId = pu.ProductId
  INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
  INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
`;

export async function listProductUnits(
  filters: ProductUnitListQuery,
): Promise<{ items: ProductUnitRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.productId !== undefined) {
    conditions.push('pu.ProductId = @ProductId');
    params.ProductId = filters.productId;
  }
  if (filters.unitStatus) {
    conditions.push('pu.UnitStatus = @UnitStatus');
    params.UnitStatus = filters.unitStatus;
  }
  if (filters.search) {
    conditions.push(
      '(pu.SerialNumber LIKE @Search OR p.ProductName LIKE @Search OR ISNULL(p.Model, N\'\') LIKE @Search OR b.BrandName LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    UNIT_SORT_COLUMNS,
    'pu.ProductUnitId DESC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.ProductUnit pu
       INNER JOIN dbo.Product p ON p.ProductId = pu.ProductId
       INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
       ${whereClause}`,
      params,
    ),
    query<ProductUnitRow>(
      `${PRODUCT_UNIT_SELECT}
       ${whereClause}
       ORDER BY ${orderBy}
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY`,
      { ...params, Offset: offset, PageSize: filters.pageSize },
    ),
  ]);

  return {
    items: rowsRes.recordset,
    total: countRes.recordset[0]?.Total ?? 0,
  };
}

export async function findProductUnitById(id: number): Promise<ProductUnitRow | null> {
  const res = await query<ProductUnitRow>(`${PRODUCT_UNIT_SELECT} WHERE pu.ProductUnitId = @Id`, {
    Id: id,
  });
  return res.recordset[0] ?? null;
}

export async function findProductTrackingInfo(
  productId: number,
): Promise<{ ProductId: number; IsSerialTracked: boolean; IsActive: boolean } | null> {
  const res = await query<{ ProductId: number; IsSerialTracked: boolean; IsActive: boolean }>(
    `SELECT ProductId, IsSerialTracked, IsActive FROM dbo.Product WHERE ProductId = @ProductId`,
    { ProductId: productId },
  );
  return res.recordset[0] ?? null;
}

export async function findProductUnitBySerial(
  serialNumber: string,
): Promise<{ ProductUnitId: number } | null> {
  const res = await query<{ ProductUnitId: number }>(
    `SELECT ProductUnitId FROM dbo.ProductUnit WHERE SerialNumber = @SerialNumber`,
    { SerialNumber: serialNumber },
  );
  return res.recordset[0] ?? null;
}

export async function createProductUnit(input: CreateProductUnitInput): Promise<ProductUnitRow> {
  const res = await query<{ ProductUnitId: number }>(
    `INSERT INTO dbo.ProductUnit (
       ProductId, SerialNumber, UnitStatus,
       WarrantyStartDate, WarrantyEndDate, IsPurchasedUnit, IsSoldUnit
     )
     OUTPUT INSERTED.ProductUnitId
     VALUES (
       @ProductId, @SerialNumber, @UnitStatus,
       @WarrantyStartDate, @WarrantyEndDate, @IsPurchasedUnit, @IsSoldUnit
     )`,
    {
      ProductId: input.productId,
      SerialNumber: input.serialNumber,
      UnitStatus: input.unitStatus,
      WarrantyStartDate: input.warrantyStartDate ? new Date(input.warrantyStartDate) : null,
      WarrantyEndDate: input.warrantyEndDate ? new Date(input.warrantyEndDate) : null,
      IsPurchasedUnit: input.isPurchasedUnit,
      IsSoldUnit: input.isSoldUnit,
    },
  );
  const insertedUnitId = res.recordset[0]?.ProductUnitId;
  if (!insertedUnitId) {
    throw new Error('Inserted product unit returned no ProductUnitId');
  }
  const created = await findProductUnitById(insertedUnitId);
  if (!created) {
    throw new Error('Created product unit could not be retrieved');
  }
  return created;
}

export async function updateProductUnit(
  id: number,
  updates: UpdateProductUnitInput,
): Promise<ProductUnitRow | null> {
  const sets: string[] = [];
  const params: SqlParams = { Id: id };

  if (updates.unitStatus !== undefined) {
    sets.push('UnitStatus = @UnitStatus');
    params.UnitStatus = updates.unitStatus;
  }
  if (updates.warrantyStartDate !== undefined) {
    sets.push('WarrantyStartDate = @WarrantyStartDate');
    params.WarrantyStartDate = updates.warrantyStartDate ? new Date(updates.warrantyStartDate) : null;
  }
  if (updates.warrantyEndDate !== undefined) {
    sets.push('WarrantyEndDate = @WarrantyEndDate');
    params.WarrantyEndDate = updates.warrantyEndDate ? new Date(updates.warrantyEndDate) : null;
  }

  if (sets.length > 0) {
    await query(`UPDATE dbo.ProductUnit SET ${sets.join(', ')} WHERE ProductUnitId = @Id`, params);
  }
  return findProductUnitById(id);
}

export async function getProductUnitHistory(unit: ProductUnitRow): Promise<{
  purchaseDetailId: number | null;
  saleDetailId: number | null;
  movements: StockMovementRow[];
}> {
  const [purchaseRes, saleRes, movementsRes] = await Promise.all([
    query<{ PurchaseDetailId: number }>(
      `SELECT TOP 1 PurchaseDetailId FROM dbo.PurchasedUnit WHERE ProductUnitId = @Id`,
      { Id: unit.ProductUnitId },
    ),
    query<{ SaleDetailId: number }>(
      `SELECT TOP 1 SaleDetailId FROM dbo.SoldUnit WHERE ProductUnitId = @Id`,
      { Id: unit.ProductUnitId },
    ),
    query<StockMovementRow>(
      `SELECT TOP 20
         sm.MovementId,
         sm.WarehouseId,
         w.WarehouseName,
         sm.ProductId,
         p.ProductName,
         p.Model,
         sm.EmployeeResponsibleId,
         (e.FirstName + N' ' + e.LastName) AS EmployeeName,
         sm.MovementType,
         sm.Quantity,
         sm.MovementDate,
         sm.CauseType,
         sm.CauseId,
         sm.Remarks
       FROM dbo.StockMovement sm
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = sm.WarehouseId
       INNER JOIN dbo.Product p ON p.ProductId = sm.ProductId
       INNER JOIN dbo.Employee e ON e.EmployeeId = sm.EmployeeResponsibleId
       WHERE sm.ProductId = @ProductId
       ORDER BY sm.MovementDate DESC, sm.MovementId DESC`,
      { ProductId: unit.ProductId },
    ),
  ]);

  return {
    purchaseDetailId: purchaseRes.recordset[0]?.PurchaseDetailId ?? null,
    saleDetailId: saleRes.recordset[0]?.SaleDetailId ?? null,
    movements: movementsRes.recordset,
  };
}
