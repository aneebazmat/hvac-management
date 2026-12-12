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

function sqlResult<T>(rows: T[]) {
  return {
    recordset: rows,
    recordsets: [rows],
    output: {},
    rowsAffected: [rows.length],
  } as never;
}

describe('M3 Customers API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists customers with Wholesale business fields', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 1 }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            CustomerId: 12,
            FirstName: 'Tariq',
            LastName: 'Mahmood',
            Email: 'tariq@alnoor.pk',
            Phone: '0300-1234567',
            Address: 'Gulberg III, Lahore',
            Type: 'Wholesale',
            IsActive: true,
            BusinessName: 'Al-Noor Clinic',
            TaxOrRegistrationNumber: 'NTN-998877',
          },
        ]),
      );

    const res = await request(app).get('/api/v1/customers?type=Wholesale');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].businessName).toBe('Al-Noor Clinic');
  });

  it('creates a Wholesale customer + WholeSaleCustomer row in one transaction', async () => {
    const txQueryMock = vi
      .fn()
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 15 }]))
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.withTransaction).mockImplementationOnce(async (fn) =>
      fn({ query: txQueryMock, executeProc: vi.fn() }),
    );

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          CustomerId: 15,
          FirstName: 'Faisal',
          LastName: 'Malik',
          Email: null,
          Phone: '0321-7654321',
          Address: 'Johar Town',
          Type: 'Wholesale',
          IsActive: true,
          BusinessName: 'Malik Builders',
          TaxOrRegistrationNumber: null,
        },
      ]),
    );

    const res = await request(app).post('/api/v1/customers').send({
      firstName: 'Faisal',
      lastName: 'Malik',
      phone: '0321-7654321',
      address: 'Johar Town',
      type: 'Wholesale',
      businessName: 'Malik Builders',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.type).toBe('Wholesale');
    expect(res.body.data.businessName).toBe('Malik Builders');
    expect(txQueryMock).toHaveBeenCalledTimes(2);
  });

  it('requires BusinessName for Wholesale customers (400)', async () => {
    const res = await request(app).post('/api/v1/customers').send({
      firstName: 'Zain',
      lastName: 'Ahmed',
      type: 'Wholesale',
      businessName: '',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires explicit confirmation before downgrading Wholesale -> Retail (409 -> 200)', async () => {
    const existingRow = {
      CustomerId: 15,
      FirstName: 'Faisal',
      LastName: 'Malik',
      Email: null,
      Phone: '0321-7654321',
      Address: 'Johar Town',
      Type: 'Wholesale',
      IsActive: true,
      BusinessName: 'Malik Builders',
      TaxOrRegistrationNumber: null,
    };

    // 1. Without confirmation -> 409 WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([existingRow]))
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 15 }]));

    const rejectRes = await request(app).patch('/api/v1/customers/15').send({
      firstName: 'Faisal',
      lastName: 'Malik',
      type: 'Retail',
    });
    expect(rejectRes.status).toBe(409);
    expect(rejectRes.body.error.code).toBe('WHOLESALE_DOWNGRADE_CONFIRM_REQUIRED');

    // 2. With confirmRemoveWholesaleDetails: true -> 200
    const txQueryMock = vi
      .fn()
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));
    vi.mocked(dbPool.withTransaction).mockImplementationOnce(async (fn) =>
      fn({ query: txQueryMock, executeProc: vi.fn() }),
    );
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([existingRow]))
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 15 }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ...existingRow,
            Type: 'Retail',
            BusinessName: null,
          },
        ]),
      );

    const confirmRes = await request(app).patch('/api/v1/customers/15').send({
      firstName: 'Faisal',
      lastName: 'Malik',
      type: 'Retail',
      confirmRemoveWholesaleDetails: true,
    });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.type).toBe('Retail');
    expect(txQueryMock).toHaveBeenCalledTimes(2);
  });

  it('soft-deactivates a customer (200)', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            CustomerId: 15,
            FirstName: 'Faisal',
            LastName: 'Malik',
            Email: null,
            Phone: null,
            Address: null,
            Type: 'Retail',
            IsActive: true,
            BusinessName: null,
            TaxOrRegistrationNumber: null,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]));

    const res = await request(app).delete('/api/v1/customers/15');
    expect(res.status).toBe(200);
    expect(res.body.data.deactivated).toBe(true);
  });
});
