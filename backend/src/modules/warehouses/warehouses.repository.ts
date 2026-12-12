import { query, withTransaction } from '../../db/pool';
import { ConflictError } from '../../utils/appError';
import { buildPaginationMeta, resolveOrderBy } from '../../utils/pagination';
import { hasAnyLinkedRow } from '../../utils/sqlChecks';
import type {
  CreateWarehouseInput,
  UpdateWarehouseInput,
  WarehouseListQuery,
} from './warehouses.schema';

export interface WarehouseRecord {
  warehouseId: number;
  warehouseName: string;
  warehouseLocation: string | null;
  isActive: boolean;
}

interface RawWarehouseRow {
  WarehouseId: number;
  WarehouseName: string;
  WarehouseLocation: string | null;
  IsActive: boolean;
}

function mapWarehouse(row: RawWarehouseRow): WarehouseRecord {
  return {
    warehouseId: row.WarehouseId,
    warehouseName: row.WarehouseName,
    warehouseLocation: row.WarehouseLocation,
    isActive: Boolean(row.IsActive),
  };
}

const WAREHOUSE_SORT: Record<string, string> = {
  warehouseId: 'WarehouseId',
  warehouseName: 'WarehouseName',
  isActive: 'IsActive',
};

export async function listWarehouses(params: WarehouseListQuery) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (params.search) {
    conditions.push('(WarehouseName LIKE @search OR WarehouseLocation LIKE @search)');
    sqlParams.search = `%${params.search}%`;
  }
  if (params.isActive !== undefined) {
    conditions.push('IsActive = @isActive');
    sqlParams.isActive = params.isActive ? 1 : 0;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, WAREHOUSE_SORT, 'WarehouseName ASC');

  const countRes = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total FROM dbo.Warehouse ${where}`,
    sqlParams,
  );
  const total = countRes.recordset[0]?.Total ?? 0;

  const listRes = await query<RawWarehouseRow>(
    `SELECT WarehouseId, WarehouseName, WarehouseLocation, IsActive
     FROM dbo.Warehouse
     ${where}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listRes.recordset.map(mapWarehouse),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function findWarehouseById(warehouseId: number): Promise<WarehouseRecord | null> {
  const res = await query<RawWarehouseRow>(
    `SELECT WarehouseId, WarehouseName, WarehouseLocation, IsActive
     FROM dbo.Warehouse
     WHERE WarehouseId = @warehouseId`,
    { warehouseId },
  );
  const row = res.recordset[0];
  return row ? mapWarehouse(row) : null;
}

export async function getWarehouseTotalStock(warehouseId: number): Promise<number> {
  const res = await query<{ TotalQuantity: number | null }>(
    `SELECT SUM(Quantity) AS TotalQuantity
     FROM dbo.Inventory
     WHERE WarehouseId = @warehouseId AND Quantity > 0`,
    { warehouseId },
  );
  return Number(res.recordset[0]?.TotalQuantity ?? 0);
}

export async function createWarehouse(input: CreateWarehouseInput): Promise<WarehouseRecord> {
  const res = await query<RawWarehouseRow>(
    `INSERT INTO dbo.Warehouse (WarehouseName, WarehouseLocation, IsActive)
     OUTPUT INSERTED.WarehouseId, INSERTED.WarehouseName, INSERTED.WarehouseLocation, INSERTED.IsActive
     VALUES (@warehouseName, @warehouseLocation, @isActive)`,
    {
      warehouseName: input.warehouseName,
      warehouseLocation: input.warehouseLocation ?? null,
      isActive: input.isActive ? 1 : 0,
    },
  );
  return mapWarehouse(res.recordset[0]!);
}

export async function updateWarehouse(
  warehouseId: number,
  input: UpdateWarehouseInput,
  existing: WarehouseRecord,
): Promise<WarehouseRecord> {
  const res = await query<RawWarehouseRow>(
    `UPDATE dbo.Warehouse
     SET WarehouseName = @warehouseName,
         WarehouseLocation = @warehouseLocation,
         IsActive = @isActive
     OUTPUT INSERTED.WarehouseId, INSERTED.WarehouseName, INSERTED.WarehouseLocation, INSERTED.IsActive
     WHERE WarehouseId = @warehouseId`,
    {
      warehouseId,
      warehouseName: input.warehouseName ?? existing.warehouseName,
      warehouseLocation:
        input.warehouseLocation !== undefined
          ? input.warehouseLocation
          : existing.warehouseLocation,
      isActive: (input.isActive ?? existing.isActive) ? 1 : 0,
    },
  );
  return mapWarehouse(res.recordset[0]!);
}

export async function deleteWarehousePermanent(warehouseId: number): Promise<void> {
  await withTransaction(async (tx) => {
    const linked = await hasAnyLinkedRow(
      [
        { table: 'dbo.Inventory', where: 'WarehouseId = @warehouseId AND Quantity > 0' },
        { table: 'dbo.StockMovement', where: 'WarehouseId = @warehouseId' },
        { table: 'dbo.Purchase', where: 'WarehouseId = @warehouseId' },
        { table: 'dbo.Sale', where: 'WarehouseId = @warehouseId' },
      ],
      { warehouseId },
      tx,
    );
    if (linked) {
      throw new ConflictError(
        'Cannot delete warehouse with stock, movements, purchases, or sales. Deactivate instead.',
      );
    }
    await tx.query(`DELETE FROM dbo.Inventory WHERE WarehouseId = @warehouseId AND Quantity = 0`, {
      warehouseId,
    });
    await tx.query(`DELETE FROM dbo.Warehouse WHERE WarehouseId = @warehouseId`, { warehouseId });
  });
}
