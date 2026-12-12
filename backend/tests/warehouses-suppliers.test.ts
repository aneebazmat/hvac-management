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

import { ConflictError } from '../src/utils/appError';

function sqlResult<T>(rows: T[]) {
  return {
    recordset: rows,
    recordsets: [rows],
    output: {},
    rowsAffected: [rows.length],
  } as never;
}

describe('M4 Warehouses & Suppliers API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prevents deactivating a warehouse that still has Inventory quantity > 0 (422)', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            WarehouseId: 1,
            WarehouseName: 'Main Shop',
            WarehouseLocation: 'Shop',
            IsActive: true,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([{ TotalQuantity: 12 }]));

    const res = await request(app).delete('/api/v1/warehouses/1');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('allows deactivating an empty warehouse (200) and maps duplicate names to 409', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            WarehouseId: 2,
            WarehouseName: 'Godown B',
            WarehouseLocation: null,
            IsActive: true,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([{ TotalQuantity: 0 }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            WarehouseId: 2,
            WarehouseName: 'Godown B',
            WarehouseLocation: null,
            IsActive: false,
          },
        ]),
      );

    const deactivateRes = await request(app).delete('/api/v1/warehouses/2');
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.isActive).toBe(false);

    const dupErr = Object.assign(new Error('Unique violation'), { number: 2627 });
    vi.mocked(dbPool.query).mockRejectedValueOnce(dupErr);

    const dupRes = await request(app).post('/api/v1/warehouses').send({
      warehouseName: 'Main Shop',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_RECORD');
  });

  it('requires Phone when creating a Supplier (400) and creates valid Supplier (201)', async () => {
    const missingPhoneRes = await request(app).post('/api/v1/suppliers').send({
      supplierName: 'Hall Road Parts',
      phone: '',
    });
    expect(missingPhoneRes.status).toBe(400);
    expect(missingPhoneRes.body.error.code).toBe('VALIDATION_ERROR');

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          SupplierId: 3,
          SupplierName: 'Hall Road Parts',
          ContactPersonName: 'Aslam',
          Phone: '0300-5551234',
          Email: null,
          Address: 'Hall Road, Lahore',
          TaxOrRegistrationNumber: null,
          IsActive: true,
        },
      ]),
    );

    const okRes = await request(app).post('/api/v1/suppliers').send({
      supplierName: 'Hall Road Parts',
      contactPersonName: 'Aslam',
      phone: '0300-5551234',
      address: 'Hall Road, Lahore',
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.supplierName).toBe('Hall Road Parts');
  });

  it('permanently deletes unlinked suppliers/warehouses and returns 409 when linked', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            SupplierId: 3,
            SupplierName: 'Hall Road Parts',
            ContactPersonName: null,
            Phone: '0300-5551234',
            Email: null,
            Address: null,
            TaxOrRegistrationNumber: null,
            IsActive: true,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    const delSupplier = await request(app).delete('/api/v1/suppliers/3?permanent=true');
    expect(delSupplier.status).toBe(200);
    expect(delSupplier.body.data).toEqual({ deleted: true, supplierId: 3 });

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            WarehouseId: 2,
            WarehouseName: 'Godown B',
            WarehouseLocation: null,
            IsActive: true,
          },
        ]),
      );
    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(
      new ConflictError('Cannot delete warehouse with stock or history'),
    );

    const whConflict = await request(app).delete('/api/v1/warehouses/2?permanent=true');
    expect(whConflict.status).toBe(409);
    expect(whConflict.body.error.code).toBe('CONFLICT');
  });
});
