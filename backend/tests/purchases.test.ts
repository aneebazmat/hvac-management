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

describe('M6 Procurement & Purchase Payments API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sampleHeader = {
    PurchaseId: 21,
    SupplierId: 2,
    SupplierName: 'Gree Official Distributor',
    WarehouseId: 1,
    WarehouseName: 'Main Shop',
    EmployeeId: 3,
    EmployeeName: 'Ali Khan',
    PurchaseDate: new Date('2026-04-05T09:00:00.000Z'),
    SupplierInvoiceNumber: 'INV-9001',
    TotalAmount: 240000,
    PaidAmount: 0,
    DueAmount: 240000,
    Status: 'Unpaid',
    Remarks: 'Initial AC stock',
    CreatedAt: new Date('2026-04-05T09:00:00.000Z'),
  };

  it('rejects serial count mismatch (422) and creates a serial-tracked purchase via sp_CreatePurchase (201)', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        { ProductId: 5, ProductName: 'Gree 1.5T Inverter', IsSerialTracked: true, IsActive: true },
      ]),
    );

    const mismatchRes = await request(app).post('/api/v1/purchases').send({
      supplierId: 2,
      warehouseId: 1,
      lines: [
        {
          productId: 5,
          quantity: 2,
          unitCost: 120000,
          serialNumbers: ['SN-ONLY-ONE'],
        },
      ],
    });
    expect(mismatchRes.status).toBe(422);
    expect(mismatchRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');

    // Valid purchase flow
    vi.mocked(dbPool.query)
      // getProductsTrackingMeta
      .mockResolvedValueOnce(
        sqlResult([
          { ProductId: 5, ProductName: 'Gree 1.5T Inverter', IsSerialTracked: true, IsActive: true },
        ]),
      )
      // getPurchaseById: header, lines, units, payments
      .mockResolvedValueOnce(sqlResult([sampleHeader]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            PurchaseDetailId: 51,
            PurchaseId: 21,
            ProductId: 5,
            ProductName: 'Gree 1.5T Inverter',
            Model: 'GF-18',
            BrandName: 'Gree',
            CategoryName: 'Air Conditioner',
            UnitOfMeasure: 'Piece',
            IsSerialTracked: true,
            Quantity: 2,
            UnitCost: 120000,
            Subtotal: 240000,
          },
        ]),
      )
      .mockResolvedValueOnce(
        sqlResult([
          { PurchaseDetailId: 51, ProductUnitId: 201, SerialNumber: 'SN-A1', UnitStatus: 'InStock' },
          { PurchaseDetailId: 51, ProductUnitId: 202, SerialNumber: 'SN-A2', UnitStatus: 'InStock' },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          PurchaseId: 21,
          TotalAmount: 240000,
          Status: 'Unpaid',
          PurchaseDate: sampleHeader.PurchaseDate,
        },
      ]),
    );

    const createRes = await request(app).post('/api/v1/purchases').send({
      supplierId: 2,
      warehouseId: 1,
      supplierInvoiceNumber: 'INV-9001',
      lines: [
        {
          productId: 5,
          quantity: 2,
          unitCost: 120000,
          serialNumbers: ['SN-A1', 'SN-A2'],
        },
      ],
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.purchaseId).toBe(21);
    expect(createRes.body.data.totalAmount).toBe(240000);
    expect(createRes.body.data.lines[0].serialUnits).toHaveLength(2);
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_CreatePurchase',
      expect.objectContaining({
        SupplierId: 2,
        WarehouseId: 1,
        EmployeeId: 5,
      }),
    );
  });

  it('records a PurchasePayment via sp_RecordPayment and maps overpayment 50012 to 422', async () => {
    const partialHeader = {
      ...sampleHeader,
      PaidAmount: 100000,
      DueAmount: 140000,
      Status: 'Partially Paid',
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([partialHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            PaymentId: 88,
            PurchaseId: 21,
            Amount: 100000,
            PaymentMethod: 'BankTransfer',
            PaymentDirection: 'Outgoing',
            PaymentDate: new Date('2026-04-06T10:00:00.000Z'),
            EmployeeResponsibleId: 3,
            EmployeeName: 'Ali Khan',
            ReferenceNumber: 'IBFT-771',
          },
        ]),
      );

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          PaymentId: 88,
          Amount: 100000,
          PaidAmount: 100000,
          DueAmount: 140000,
          ComputedStatus: 'Partially Paid',
          PaymentDate: new Date('2026-04-06T10:00:00.000Z'),
        },
      ]),
    );

    const payRes = await request(app).post('/api/v1/purchases/21/payments').send({
      amount: 100000,
      paymentMethod: 'BankTransfer',
      referenceNumber: 'IBFT-771',
    });

    expect(payRes.status).toBe(201);
    expect(payRes.body.data.payment.status).toBe('Partially Paid');
    expect(payRes.body.data.purchase.dueAmount).toBe(140000);
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_RecordPayment',
      expect.objectContaining({
        EntityType: 'PurchasePayment',
        EntityId: 21,
        PaymentDirection: 'Outgoing',
        Amount: 100000,
      }),
    );

    const overpayErr = Object.assign(
      new Error('Payment amount exceeds remaining purchase balance due.'),
      { number: 50012 },
    );
    vi.mocked(dbPool.executeProc).mockRejectedValueOnce(overpayErr);

    const overRes = await request(app).post('/api/v1/purchases/21/payments').send({
      amount: 500000,
      paymentMethod: 'Cash',
    });
    expect(overRes.status).toBe(422);
    expect(overRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('cancels an unpaid purchase via sp_CancelPurchase and blocks cancelling a paid purchase (422)', async () => {
    const blockedErr = Object.assign(
      new Error('Cannot cancel purchase that already has recorded payments.'),
      { number: 50013 },
    );
    vi.mocked(dbPool.executeProc).mockRejectedValueOnce(blockedErr);

    const blockedRes = await request(app)
      .post('/api/v1/purchases/21/cancel')
      .send({ reason: 'Test' });
    expect(blockedRes.status).toBe(422);
    expect(blockedRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');

    const cancelledHeader = { ...sampleHeader, Status: 'Cancelled', DueAmount: 0 };
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([cancelledHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          PurchaseId: 21,
          Status: 'Cancelled',
          CancelledAt: new Date('2026-04-06T12:00:00.000Z'),
        },
      ]),
    );

    const cancelRes = await request(app)
      .post('/api/v1/purchases/21/cancel')
      .send({ reason: 'Wrong vendor selected' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('Cancelled');
  });

  it('lists purchases filtered by supplierId and returns supplier payables', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ Total: 1 }]))
      .mockResolvedValueOnce(sqlResult([sampleHeader]));

    const listRes = await request(app).get('/api/v1/purchases?supplierId=2');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].supplierId).toBe(2);

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          SupplierId: 2,
          SupplierName: 'Gree Official Distributor',
          Phone: '0300-1112223',
          IsActive: true,
          PurchaseCount: 1,
          TotalPurchased: 240000,
          TotalPaid: 100000,
          TotalDue: 140000,
        },
      ]),
    );

    const payablesRes = await request(app).get('/api/v1/purchases/payables');
    expect(payablesRes.status).toBe(200);
    expect(payablesRes.body.data[0].totalDue).toBe(140000);
  });

  it('updates non-cancelled purchase metadata via PATCH /api/v1/purchases/:id and blocks cancelled', async () => {
    const updatedHeader = {
      ...sampleHeader,
      SupplierInvoiceNumber: 'INV-9001-REV2',
      Remarks: 'Updated invoice reference',
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([sampleHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([updatedHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    const patchRes = await request(app).patch('/api/v1/purchases/21').send({
      supplierInvoiceNumber: 'INV-9001-REV2',
      remarks: 'Updated invoice reference',
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.supplierInvoiceNumber).toBe('INV-9001-REV2');

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([{ ...sampleHeader, Status: 'Cancelled' }]),
    );
    const blockedRes = await request(app).patch('/api/v1/purchases/21').send({
      remarks: 'Should fail',
    });
    expect(blockedRes.status).toBe(409);
  });
});
