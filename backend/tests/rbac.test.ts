import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import * as dbPool from '../src/db/pool';
import type { RoleName } from '../src/types/api.types';
import { signAuthToken } from '../src/utils/jwt';

vi.mock('../src/db/pool', async () => {
  const actual = await vi.importActual<typeof import('../src/db/pool')>('../src/db/pool');
  return {
    ...actual,
    query: vi.fn(),
    executeProc: vi.fn(),
    withTransaction: vi.fn(),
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

function mockAuthUser(employeeId: number, role: RoleName, username: string) {
  vi.mocked(dbPool.query).mockResolvedValueOnce(
    sqlResult([
      {
        EmployeeId: employeeId,
        FirstName: 'Test',
        LastName: role,
        Type: 'Login',
        EmployeeIsActive: true,
        RoleName: role,
        RoleIsActive: true,
        Username: username,
      },
    ]),
  );
}

function bearer(employeeId: number, role: RoleName, username: string) {
  return `Bearer ${signAuthToken({ sub: employeeId, username, role })}`;
}

describe('RBAC & Route Authentication Enforcement', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests on dashboard/operational routes (401) while allowing public reads', async () => {
    const protectedEndpoints = [
      '/api/v1/employees',
      '/api/v1/customers',
      '/api/v1/suppliers',
      '/api/v1/warehouses',
      '/api/v1/inventory',
      '/api/v1/purchases',
      '/api/v1/sales',
      '/api/v1/service-orders',
      '/api/v1/payments',
      '/api/v1/expenses',
      '/api/v1/dashboard',
      '/api/v1/reports',
      '/api/v1/inquiries',
    ];

    for (const url of protectedEndpoints) {
      const res = await request(app).get(url);
      expect(res.status, `Expected 401 for unauthenticated GET ${url}`).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 0 }]))
      .mockResolvedValueOnce(sqlResult([]));
    const publicProducts = await request(app).get('/api/v1/products');
    expect(publicProducts.status).toBe(200);
  });

  it('enforces Manager vs Administrator restrictions on Employees', async () => {
    mockAuthUser(3, 'Manager', 'asifmalik');
    const mgrCreate = await request(app)
      .post('/api/v1/employees')
      .set('Authorization', bearer(3, 'Manager', 'asifmalik'))
      .send({});
    expect(mgrCreate.status).toBe(403);
    expect(mgrCreate.body.error.code).toBe('FORBIDDEN');

    mockAuthUser(3, 'Manager', 'asifmalik');
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 0 }]))
      .mockResolvedValueOnce(sqlResult([]));
    const mgrList = await request(app)
      .get('/api/v1/employees')
      .set('Authorization', bearer(3, 'Manager', 'asifmalik'));
    expect(mgrList.status).toBe(200);

    mockAuthUser(3, 'Manager', 'asifmalik');
    const mgrShopPatch = await request(app)
      .patch('/api/v1/shop-profile')
      .set('Authorization', bearer(3, 'Manager', 'asifmalik'))
      .send({ name: 'Hijacked' });
    expect(mgrShopPatch.status).toBe(403);
  });

  it('enforces Sales Staff permissions (blocks Finance, Purchases, Catalog writes, Profit report)', async () => {
    const token = bearer(4, 'Sales Staff', 'gulzaman');

    mockAuthUser(4, 'Sales Staff', 'gulzaman');
    expect((await request(app).get('/api/v1/payments').set('Authorization', token)).status).toBe(403);

    mockAuthUser(4, 'Sales Staff', 'gulzaman');
    expect((await request(app).get('/api/v1/expenses').set('Authorization', token)).status).toBe(403);

    mockAuthUser(4, 'Sales Staff', 'gulzaman');
    expect((await request(app).get('/api/v1/purchases').set('Authorization', token)).status).toBe(403);

    mockAuthUser(4, 'Sales Staff', 'gulzaman');
    expect(
      (await request(app).post('/api/v1/brands').set('Authorization', token).send({ brandName: 'X' })).status,
    ).toBe(403);

    mockAuthUser(4, 'Sales Staff', 'gulzaman');
    expect(
      (await request(app).get('/api/v1/reports/profit-summary').set('Authorization', token)).status,
    ).toBe(403);

    mockAuthUser(4, 'Sales Staff', 'gulzaman');
    const allowedCatalog = await request(app).get('/api/v1/reports').set('Authorization', token);
    expect(allowedCatalog.status).toBe(200);
    expect(allowedCatalog.body.data.map((r: { key: string }) => r.key)).toEqual([
      'sales-by-period',
      'sales-by-product',
      'customer-receivables',
    ]);
  });

  it('enforces InventoryStaff permissions (no payments on Purchases, no Customers, no Sales writes)', async () => {
    const token = bearer(6, 'InventoryStaff', 'sarimazeez');

    mockAuthUser(6, 'InventoryStaff', 'sarimazeez');
    expect((await request(app).get('/api/v1/purchases/payables').set('Authorization', token)).status).toBe(403);

    mockAuthUser(6, 'InventoryStaff', 'sarimazeez');
    expect(
      (
        await request(app)
          .post('/api/v1/purchases/1/payments')
          .set('Authorization', token)
          .send({ amount: 1000, paymentMethod: 'Cash' })
      ).status,
    ).toBe(403);

    mockAuthUser(6, 'InventoryStaff', 'sarimazeez');
    expect((await request(app).get('/api/v1/customers').set('Authorization', token)).status).toBe(403);

    mockAuthUser(6, 'InventoryStaff', 'sarimazeez');
    expect((await request(app).post('/api/v1/sales').set('Authorization', token).send({})).status).toBe(403);

    // Purchase detail strips payment timeline for InventoryStaff
    mockAuthUser(6, 'InventoryStaff', 'sarimazeez');
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            PurchaseId: 1,
            SupplierId: 1,
            SupplierName: 'Gree Dist',
            WarehouseId: 1,
            WarehouseName: 'Main Shop',
            EmployeeId: 5,
            EmployeeName: 'Aneeb Azmat',
            PurchaseDate: new Date('2026-12-10'),
            SupplierInvoiceNumber: null,
            TotalAmount: 100000,
            PaidAmount: 50000,
            DueAmount: 50000,
            Status: 'Partially Paid',
            Remarks: null,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            PaymentId: 2,
            PurchaseId: 1,
            Amount: 50000,
            PaymentMethod: 'Cash',
            PaymentDirection: 'Outgoing',
            PaymentDate: new Date('2026-12-10'),
            EmployeeResponsibleId: 5,
            EmployeeName: 'Aneeb Azmat',
            ReferenceNumber: null,
          },
        ]),
      );

    const poDetail = await request(app).get('/api/v1/purchases/1').set('Authorization', token);
    expect(poDetail.status).toBe(200);
    expect(poDetail.body.data.payments).toEqual([]);
  });

  it('enforces Technician scoping on employees, customers, and assigned jobs', async () => {
    const token = bearer(1, 'Technician', 'saadali');

    mockAuthUser(1, 'Technician', 'saadali');
    expect((await request(app).get('/api/v1/employees').set('Authorization', token)).status).toBe(403);

    mockAuthUser(1, 'Technician', 'saadali');
    expect((await request(app).get('/api/v1/employees/2').set('Authorization', token)).status).toBe(403);

    mockAuthUser(1, 'Technician', 'saadali');
    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([])); // not assigned to customer 99
    expect((await request(app).get('/api/v1/customers/99').set('Authorization', token)).status).toBe(403);

    mockAuthUser(1, 'Technician', 'saadali');
    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(new Error('FORBIDDEN_ASSIGNMENT'));
    expect(
      (
        await request(app)
          .patch('/api/v1/assignments/99/status')
          .set('Authorization', token)
          .send({ status: 'InProgress' })
      ).status,
    ).toBe(403);
  });
});

