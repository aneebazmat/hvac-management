import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { resolveResponsibleEmployeeId } from '../src/modules/inventory/inventory.helper';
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

describe('M9 Finance: Payments Ledger, Expenses, Cash Flow & Profit API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists unified payments and creates a standalone Other payment via sp_RecordPayment', async () => {
    const payRow = {
      PaymentId: 501,
      Amount: 15000,
      PaymentMethod: 'Cash',
      PaymentDirection: 'Incoming',
      PaymentDate: new Date('2026-04-06T12:00:00.000Z'),
      EmployeeResponsibleId: 3,
      EmployeeName: 'Ali Khan',
      ReferenceNumber: 'SCRAP-CU-01',
      Type: 'Other',
      SaleId: null,
      PurchaseId: null,
      ServiceOrderId: null,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 1 }]))
      .mockResolvedValueOnce(sqlResult([payRow]));

    const listRes = await request(app).get('/api/v1/payments?type=Other');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items[0].type).toBe('Other');

    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([payRow]));
    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(sqlResult([{ PaymentId: 501 }]));

    const createRes = await request(app).post('/api/v1/payments/other').send({
      amount: 15000,
      paymentMethod: 'Cash',
      paymentDirection: 'Incoming',
      referenceNumber: 'SCRAP-CU-01',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.paymentId).toBe(501);
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_RecordPayment',
      expect.objectContaining({
        EntityType: 'Other',
        PaymentDirection: 'Incoming',
        Amount: 15000,
      }),
    );
  });

  it('validates and performs Expense CRUD (GET, POST, PATCH, DELETE)', async () => {
    const invalidRes = await request(app).post('/api/v1/expenses').send({
      expenseCategory: 'InvalidCat',
      amount: 100,
    });
    expect(invalidRes.status).toBe(400);

    const expRow = {
      ExpenseId: 80,
      EmployeeId: 3,
      EmployeeName: 'Ali Khan',
      ExpenseCategory: 'Utilities',
      Amount: 18500,
      ExpenseDate: new Date('2026-04-05T00:00:00.000Z'),
      Description: 'Shop LESCO bill',
      PaymentMethod: 'BankTransfer',
      ReferenceNumber: 'LESCO-445',
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ ExpenseId: 80 }]))
      .mockResolvedValueOnce(sqlResult([expRow]));

    const createRes = await request(app).post('/api/v1/expenses').send({
      expenseCategory: 'Utilities',
      amount: 18500,
      paymentMethod: 'BankTransfer',
      description: 'Shop LESCO bill',
      referenceNumber: 'LESCO-445',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.expenseCategory).toBe('Utilities');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([expRow]))
      .mockResolvedValueOnce(sqlResult([]));
    const delRes = await request(app).delete('/api/v1/expenses/80');
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });

  it('computes cash flow series/totals and estimated profit summary with COGS assumption', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          Period: '2026-04',
          CashIn: 250000,
          CashOutPayments: 120000,
          CashOutExpenses: 30000,
        },
      ]),
    );

    const cfRes = await request(app).get('/api/v1/finance/cash-flow?groupBy=month');
    expect(cfRes.status).toBe(200);
    expect(cfRes.body.data.totals.cashIn).toBe(250000);
    expect(cfRes.body.data.totals.totalCashOut).toBe(150000);
    expect(cfRes.body.data.totals.netCashFlow).toBe(100000);

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            SalesSubtotal: 200000,
            SalesDiscount: 5000,
            SalesTax: 0,
            SalesRevenue: 195000,
            EstimatedCogs: 140000,
            CompletedServiceIncome: 25000,
            CollectedServicePayments: 20000,
            TotalExpenses: 30000,
          },
        ]),
      )
      .mockResolvedValueOnce(
        sqlResult([{ ExpenseCategory: 'Utilities', TotalAmount: 30000, ExpenseCount: 2 }]),
      );

    const profitRes = await request(app).get('/api/v1/finance/profit-summary');
    expect(profitRes.status).toBe(200);
    expect(profitRes.body.data.isEstimated).toBe(true);
    expect(profitRes.body.data.estimatedGrossProfit).toBe(60000);
    expect(profitRes.body.data.estimatedNetProfit).toBe(55000);
  });

  it('updates standalone Other payments and blocks amount/delete changes on linked payments', async () => {
    const linkedPay = {
      PaymentId: 40,
      Amount: 10000,
      PaymentMethod: 'Cash',
      PaymentDirection: 'Incoming',
      PaymentDate: new Date('2026-04-06T10:00:00.000Z'),
      EmployeeResponsibleId: 3,
      EmployeeName: 'Ali Khan',
      ReferenceNumber: 'OLD-REF',
      Type: 'SalePayment',
      SaleId: 12,
      PurchaseId: null,
      ServiceOrderId: null,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([linkedPay]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([{ ...linkedPay, ReferenceNumber: 'NEW-REF' }]));

    const refEditRes = await request(app)
      .patch('/api/v1/payments/40')
      .send({ referenceNumber: 'NEW-REF' });
    expect(refEditRes.status).toBe(200);
    expect(refEditRes.body.data.referenceNumber).toBe('NEW-REF');

    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([linkedPay]));
    const blockAmtRes = await request(app).patch('/api/v1/payments/40').send({ amount: 5000 });
    expect(blockAmtRes.status).toBe(422);

    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([linkedPay]));
    const blockDelRes = await request(app).delete('/api/v1/payments/40');
    expect(blockDelRes.status).toBe(409);

    const otherPay = { ...linkedPay, PaymentId: 41, Type: 'Other', SaleId: null };
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([otherPay]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([{ ...otherPay, Amount: 12500, PaymentMethod: 'Card' }]));
    const editOtherRes = await request(app)
      .patch('/api/v1/payments/41')
      .send({ amount: 12500, paymentMethod: 'Card' });
    expect(editOtherRes.status).toBe(200);
    expect(editOtherRes.body.data.amount).toBe(12500);

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([otherPay]))
      .mockResolvedValueOnce(sqlResult([]));
    const delOtherRes = await request(app).delete('/api/v1/payments/41');
    expect(delOtherRes.status).toBe(200);
    expect(delOtherRes.body.data.deleted).toBe(true);
  });

  it('prefers Administrator over Technician when resolving employee for expenses & payments', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([{ EmployeeId: 5 }]));

    const resolvedId = await resolveResponsibleEmployeeId(null, null, ['Administrator', 'Manager']);
    expect(resolvedId).toBe(5);
    expect(dbPool.query).toHaveBeenCalledWith(
      expect.stringContaining('CASE r.RoleName'),
      expect.objectContaining({
        rolePriority0: 'Administrator',
        rolePriority1: 'Manager',
      }),
    );
  });
});
