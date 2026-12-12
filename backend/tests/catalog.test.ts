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
    withTransaction: vi.fn(),
  };
});

vi.mock('../src/modules/media/media.service', async () => {
  const actual = await vi.importActual<typeof import('../src/modules/media/media.service')>(
    '../src/modules/media/media.service',
  );
  return {
    ...actual,
    getProductImageMap: vi.fn().mockResolvedValue({}),
    getProductImageUrl: vi.fn().mockResolvedValue(null),
    setProductImage: vi.fn().mockResolvedValue(undefined),
  };
});

import { ConflictError } from '../src/utils/appError';

function sqlResult<T>(rows: T[]) {
  return {
    recordset: rows,
    recordsets: [rows],
    output: {},
    rowsAffected: [rows.length],
  } as never;
}

describe('M2 Product Catalog API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists products with pagination envelope', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 0 }]))
      .mockResolvedValueOnce(sqlResult([]));

    const listRes = await request(app).get('/api/v1/products');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toEqual([]);
    expect(listRes.body.data.pagination.page).toBe(1);
  });

  it('creates an AC product + AC subtype in one transaction', async () => {
    vi.mocked(dbPool.query)
      // findBrandById
      .mockResolvedValueOnce(sqlResult([{ BrandId: 4, BrandName: 'Gree', IsActive: true }]))
      // findCategoryById
      .mockResolvedValueOnce(
        sqlResult([
          { CategoryId: 1, CategoryName: 'Air Conditioner', Description: null, IsActive: true },
        ]),
      )
      // findProductById after insert
      .mockResolvedValueOnce(
        sqlResult([
          {
            ProductId: 10,
            CategoryId: 1,
            CategoryName: 'Air Conditioner',
            BrandId: 4,
            BrandName: 'Gree',
            ProductName: 'Gree Fairy 1.5 Ton',
            Model: 'GS-18PITH',
            UnitOfMeasure: 'Unit',
            RetailPrice: 185000,
            WholeSalePrice: 175000,
            IsSerialTracked: true,
            IsActive: true,
            ProductKind: 'AC',
            ACType: 'Split',
            CoolingCapacity: 1.5,
            RefrigerantType: 'R32',
            ACIsInverter: true,
            StorageCapacity: null,
            RefrigeratorIsInverter: null,
            LoadCapacity: null,
            WashingMachineIsInverter: null,
            VolumeCapacity: null,
            PowerOutputWatts: null,
          },
        ]),
      );

    const txQueryMock = vi
      .fn()
      .mockResolvedValueOnce(sqlResult([{ ProductId: 10 }]))
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.withTransaction).mockImplementationOnce(async (fn) =>
      fn({ query: txQueryMock, executeProc: vi.fn() }),
    );

    const res = await request(app).post('/api/v1/products').send({
      kind: 'AC',
      categoryId: 1,
      brandId: 4,
      productName: 'Gree Fairy 1.5 Ton',
      model: 'GS-18PITH',
      retailPrice: 185000,
      wholeSalePrice: 175000,
      acType: 'Split',
      coolingCapacity: 1.5,
      refrigerantType: 'R32',
      isInverter: true,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.kind).toBe('AC');
    expect(res.body.data.ac.coolingCapacity).toBe(1.5);
    expect(txQueryMock).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid AC type and inactive brand', async () => {
    const badAc = await request(app).post('/api/v1/products').send({
      kind: 'AC',
      categoryId: 1,
      brandId: 4,
      productName: 'Bad AC',
      model: 'BAD-1',
      retailPrice: 100000,
      wholeSalePrice: 90000,
      acType: 'InvalidType',
      coolingCapacity: 1.5,
    });
    expect(badAc.status).toBe(400);
    expect(badAc.body.error.code).toBe('VALIDATION_ERROR');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ BrandId: 4, BrandName: 'OldBrand', IsActive: false }]))
      .mockResolvedValueOnce(
        sqlResult([
          { CategoryId: 1, CategoryName: 'Air Conditioner', Description: null, IsActive: true },
        ]),
      );

    const inactiveBrandRes = await request(app).post('/api/v1/products').send({
      kind: 'AC',
      categoryId: 1,
      brandId: 4,
      productName: 'Split AC',
      model: 'AC-1',
      retailPrice: 100000,
      wholeSalePrice: 90000,
      acType: 'Split',
      coolingCapacity: 1.5,
    });
    expect(inactiveBrandRes.status).toBe(400);
    expect(inactiveBrandRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('forbids changing product kind on update (422) and maps duplicate model to 409', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          ProductId: 10,
          CategoryId: 1,
          CategoryName: 'Air Conditioner',
          BrandId: 4,
          BrandName: 'Gree',
          ProductName: 'Gree Fairy 1.5 Ton',
          Model: 'GS-18PITH',
          UnitOfMeasure: 'Unit',
          RetailPrice: 185000,
          WholeSalePrice: 175000,
          IsSerialTracked: true,
          IsActive: true,
          ProductKind: 'AC',
          ACType: 'Split',
          CoolingCapacity: 1.5,
          RefrigerantType: 'R32',
          ACIsInverter: true,
          StorageCapacity: null,
          RefrigeratorIsInverter: null,
          LoadCapacity: null,
          WashingMachineIsInverter: null,
          VolumeCapacity: null,
          PowerOutputWatts: null,
        },
      ]),
    );

    const kindRes = await request(app).patch('/api/v1/products/10').send({
      kind: 'None',
      categoryId: 1,
      brandId: 4,
      productName: 'Gree Fairy 1.5 Ton',
      model: 'GS-18PITH',
      unitOfMeasure: 'Unit',
      retailPrice: 185000,
      wholeSalePrice: 175000,
    });
    expect(kindRes.status).toBe(422);
    expect(kindRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ BrandId: 4, BrandName: 'Gree', IsActive: true }]))
      .mockResolvedValueOnce(
        sqlResult([
          { CategoryId: 5, CategoryName: 'Spare Parts', Description: null, IsActive: true },
        ]),
      );

    const dupErr = Object.assign(new Error('Violation of UNIQUE KEY constraint'), { number: 2627 });
    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(dupErr);

    const dupRes = await request(app).post('/api/v1/products').send({
      kind: 'None',
      categoryId: 5,
      brandId: 4,
      productName: 'Duplicate Part',
      model: 'GS-18PITH',
      retailPrice: 1000,
      wholeSalePrice: 800,
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_RECORD');
  });

  it('reactivates a deactivated product via PATCH /api/v1/products/:id/activate', async () => {
    const inactiveProductRow = {
      ProductId: 10,
      CategoryId: 1,
      CategoryName: 'Air Conditioner',
      BrandId: 4,
      BrandName: 'Gree',
      ProductName: 'Gree Fairy 1.5 Ton',
      Model: 'GS-18PITH',
      UnitOfMeasure: 'Unit',
      RetailPrice: 185000,
      WholeSalePrice: 175000,
      IsSerialTracked: true,
      IsActive: false,
      ProductKind: 'AC',
      ACType: 'Split',
      CoolingCapacity: 1.5,
      RefrigerantType: 'R32',
      ACIsInverter: true,
      StorageCapacity: null,
      RefrigeratorIsInverter: null,
      LoadCapacity: null,
      WashingMachineIsInverter: null,
      VolumeCapacity: null,
      PowerOutputWatts: null,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([inactiveProductRow]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([{ ...inactiveProductRow, IsActive: true }]));

    const res = await request(app).patch('/api/v1/products/10/activate');
    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(true);
  });

  it('permanently deletes unlinked brands and products, or returns 409 when linked', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ BrandId: 9, BrandName: 'TempBrand', IsActive: true }]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    const brandDel = await request(app).delete('/api/v1/brands/9?permanent=true');
    expect(brandDel.status).toBe(200);
    expect(brandDel.body.data).toEqual({ deleted: true, brandId: 9 });

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ BrandId: 4, BrandName: 'Gree', IsActive: true }]))
      .mockResolvedValueOnce(sqlResult([{ Matched: 1 }]));

    const brandConflict = await request(app).delete('/api/v1/brands/4?permanent=true');
    expect(brandConflict.status).toBe(409);
    expect(brandConflict.body.error.code).toBe('CONFLICT');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            ProductId: 10,
            CategoryId: 1,
            CategoryName: 'Split AC',
            BrandId: 4,
            BrandName: 'Gree',
            ProductName: 'Gree Pular',
            Model: 'GS-18',
            UnitPrice: 120000,
            CostPrice: 100000,
            WarrantyMonths: 12,
            IsSerialTracked: true,
            IsActive: true,
            ProductKind: 'AC',
            ACType: 'Split',
            CoolingCapacity: 1.5,
            RefrigerantType: 'R32',
            ACIsInverter: true,
            StorageCapacity: null,
            RefrigeratorIsInverter: null,
            LoadCapacity: null,
            WashingMachineIsInverter: null,
            VolumeCapacity: null,
            PowerOutputWatts: null,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(
      new ConflictError('Cannot delete product with existing stock units, purchases, or sales.'),
    );

    const productConflict = await request(app).delete('/api/v1/products/10?permanent=true');
    expect(productConflict.status).toBe(409);
    expect(productConflict.body.error.code).toBe('CONFLICT');
  });
});
