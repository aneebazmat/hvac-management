import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import * as dbPool from '../src/db/pool';

vi.mock('../src/middleware/auth.middleware', () => ({
  authenticate: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = {
      employeeId: 5,
      username: 'aneebazmat',
      role: 'Administrator',
      firstName: 'Aneeb',
      lastName: 'Azmat',
    };
    next();
  },
}));

vi.mock('../src/db/pool', async () => {
  const actual = await vi.importActual<typeof import('../src/db/pool')>('../src/db/pool');
  return {
    ...actual,
    query: vi.fn(),
    executeProc: vi.fn(),
  };
});

function sqlResult<T>(rows: T[]) {
  return {
    recordset: rows,
    recordsets: [rows],
    output: {},
    rowsAffected: [rows.length],
  } as never;
}

describe('M5 Inventory, Stock Movements & Product Units API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists inventory with low-stock highlight flag and updates minStockQuantity', async () => {
    const now = new Date('2026-04-01T10:00:00.000Z');
    const row = {
      InventoryId: 10,
      WarehouseId: 1,
      WarehouseName: 'Main Shop',
      WarehouseLocation: 'Hall Road',
      WarehouseIsActive: true,
      ProductId: 5,
      ProductName: 'Gree Fairy 1.5T Inverter',
      Model: 'GF-18',
      UnitOfMeasure: 'Piece',
      RetailPrice: 185000,
      WholeSalePrice: 175000,
      IsSerialTracked: true,
      ProductIsActive: true,
      BrandId: 1,
      BrandName: 'Gree',
      CategoryId: 1,
      CategoryName: 'Air Conditioner',
      Quantity: 2,
      MinStockQuantity: 5,
      IsLowStock: true,
      LastUpdatedAt: now,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 1 }]))
      .mockResolvedValueOnce(sqlResult([row]));

    const listRes = await request(app).get('/api/v1/inventory?lowStockOnly=true');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].isLowStock).toBe(true);

    const updatedRow = { ...row, MinStockQuantity: 1, IsLowStock: false };
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([row]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([updatedRow]));

    const minRes = await request(app)
      .put('/api/v1/inventory/10/min-stock')
      .send({ minStockQuantity: 1 });
    expect(minRes.status).toBe(200);
    expect(minRes.body.data.minStockQuantity).toBe(1);
    expect(minRes.body.data.isLowStock).toBe(false);
  });

  it('executes sp_AdjustStock with authenticated employee and maps 50005 negative stock to 422', async () => {
    const now = new Date('2026-04-02T12:00:00.000Z');
    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          InventoryId: 10,
          MovementId: 91,
          WarehouseId: 1,
          ProductId: 5,
          MovementType: 'AdjustmentIn',
          AdjustedQuantity: 4,
          NewQuantity: 6,
          MovementDate: now,
        },
      ]),
    );

    const adjRes = await request(app).post('/api/v1/inventory/adjustments').send({
      warehouseId: 1,
      productId: 5,
      direction: 'In',
      quantity: 4,
      remarks: 'Physical stock count',
    });

    expect(adjRes.status).toBe(201);
    expect(adjRes.body.data.movementType).toBe('AdjustmentIn');
    expect(adjRes.body.data.newQuantity).toBe(6);
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_AdjustStock',
      expect.objectContaining({
        WarehouseId: 1,
        ProductId: 5,
        Direction: 'In',
        Quantity: 4,
        EmployeeResponsibleId: 5,
      }),
    );

    const insufficientErr = Object.assign(
      new Error('Insufficient stock in warehouse for this adjustment.'),
      { number: 50005 },
    );
    vi.mocked(dbPool.executeProc).mockRejectedValueOnce(insufficientErr);

    const failRes = await request(app).post('/api/v1/inventory/adjustments').send({
      warehouseId: 1,
      productId: 5,
      direction: 'Out',
      quantity: 999,
      employeeResponsibleId: 3,
    });
    expect(failRes.status).toBe(422);
    expect(failRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('rejects same-warehouse transfer (400) and calls sp_TransferStock for distinct warehouses (201)', async () => {
    const sameRes = await request(app).post('/api/v1/inventory/transfers').send({
      fromWarehouseId: 1,
      toWarehouseId: 1,
      productId: 5,
      quantity: 2,
    });
    expect(sameRes.status).toBe(400);
    expect(sameRes.body.error.code).toBe('VALIDATION_ERROR');

    const now = new Date('2026-04-02T14:00:00.000Z');
    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          OutMovementId: 101,
          InMovementId: 102,
          FromWarehouseId: 1,
          ToWarehouseId: 2,
          ProductId: 5,
          Quantity: 2,
          FromNewQuantity: 4,
          ToNewQuantity: 2,
          MovementDate: now,
        },
      ]),
    );

    const okRes = await request(app).post('/api/v1/inventory/transfers').send({
      fromWarehouseId: 1,
      toWarehouseId: 2,
      productId: 5,
      quantity: 2,
      employeeResponsibleId: 3,
      remarks: 'Move to workshop',
    });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.outMovementId).toBe(101);
    expect(okRes.body.data.inMovementId).toBe(102);
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_TransferStock',
      expect.objectContaining({
        FromWarehouseId: 1,
        ToWarehouseId: 2,
        ProductId: 5,
        Quantity: 2,
      }),
    );
  });

  it('enforces IsSerialTracked and unique SerialNumber for ProductUnit creation and warranty validation', async () => {
    // Product with IsSerialTracked = false -> 422
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([{ ProductId: 8, IsSerialTracked: false, IsActive: true }]),
    );

    const nonTrackedRes = await request(app).post('/api/v1/product-units').send({
      productId: 8,
      serialNumber: 'PIPE-001',
      unitStatus: 'InStock',
    });
    expect(nonTrackedRes.status).toBe(422);
    expect(nonTrackedRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');

    // Duplicate serial -> 409
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ ProductId: 5, IsSerialTracked: true, IsActive: true }]))
      .mockResolvedValueOnce(sqlResult([{ ProductUnitId: 55 }]));

    const dupRes = await request(app).post('/api/v1/product-units').send({
      productId: 5,
      serialNumber: 'SN-DUP-01',
      unitStatus: 'InStock',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');

    // Warranty end < warranty start -> 400
    const badWarrantyRes = await request(app).post('/api/v1/product-units').send({
      productId: 5,
      serialNumber: 'SN-BAD-DATE',
      unitStatus: 'InStock',
      warrantyStartDate: '2027-05-01',
      warrantyEndDate: '2026-05-01',
    });
    expect(badWarrantyRes.status).toBe(400);
    expect(badWarrantyRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns ProductUnit detail with purchase/sale links and blocks Sold -> InStock direct jump', async () => {
    const unitRow = {
      ProductUnitId: 55,
      ProductId: 5,
      ProductName: 'Gree Fairy 1.5T Inverter',
      Model: 'GF-18',
      BrandName: 'Gree',
      CategoryName: 'Air Conditioner',
      IsSerialTracked: true,
      SerialNumber: 'SN-GREE-055',
      UnitStatus: 'Sold',
      WarrantyStartDate: new Date('2026-01-01'),
      WarrantyEndDate: new Date('2027-01-01'),
      IsPurchasedUnit: true,
      IsSoldUnit: true,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([unitRow]))
      .mockResolvedValueOnce(sqlResult([{ PurchaseDetailId: 14 }]))
      .mockResolvedValueOnce(sqlResult([{ SaleDetailId: 28 }]))
      .mockResolvedValueOnce(sqlResult([]));

    const detailRes = await request(app).get('/api/v1/product-units/55');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.history.purchaseDetailId).toBe(14);
    expect(detailRes.body.data.history.saleDetailId).toBe(28);

    // Direct jump Sold -> InStock blocked (must transition via Returned/UnderRepair)
    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([unitRow]));
    const invalidTransitionRes = await request(app)
      .patch('/api/v1/product-units/55')
      .send({ unitStatus: 'InStock' });
    expect(invalidTransitionRes.status).toBe(422);
    expect(invalidTransitionRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });
});
