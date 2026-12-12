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

describe('M7 Sales, Stock Deduction & Payments API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sampleDraftHeader = {
    SaleId: 40,
    CustomerId: 12,
    CustomerName: 'Hamza Tariq',
    CustomerType: 'Retail',
    CustomerPhone: '0300-5551234',
    CustomerAddress: 'Lahore',
    BusinessName: null,
    WarehouseId: 1,
    WarehouseName: 'Main Shop',
    EmployeeId: 3,
    EmployeeName: 'Ali Khan',
    SaleDate: new Date('2026-04-06T10:00:00.000Z'),
    SaleType: 'Retail',
    Subtotal: 185000,
    DiscountAmount: 5000,
    TaxAmount: 0,
    TotalAmount: 180000,
    PaidAmount: 0,
    DueAmount: 180000,
    PaymentStatus: 'Unpaid',
    Status: 'Draft',
    Remarks: 'Walk-in retail customer',
  };

  it('blocks Wholesale sales for Retail customers (422) and negative TotalAmount after discount (400)', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 12, Type: 'Retail', IsActive: true }]))
      .mockResolvedValueOnce(sqlResult([{ WarehouseId: 1, IsActive: true }]));

    const wholesaleRes = await request(app).post('/api/v1/sales').send({
      customerId: 12,
      warehouseId: 1,
      saleType: 'Wholesale',
      lines: [{ productId: 5, quantity: 1 }],
    });
    expect(wholesaleRes.status).toBe(422);
    expect(wholesaleRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 12, Type: 'Retail', IsActive: true }]))
      .mockResolvedValueOnce(sqlResult([{ WarehouseId: 1, IsActive: true }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ProductId: 5,
            ProductName: 'Gree 1.5T',
            RetailPrice: 1000,
            WholeSalePrice: 900,
            IsSerialTracked: false,
            IsActive: true,
          },
        ]),
      );

    const negativeRes = await request(app).post('/api/v1/sales').send({
      customerId: 12,
      warehouseId: 1,
      saleType: 'Retail',
      discountAmount: 5000,
      lines: [{ productId: 5, quantity: 1 }],
    });
    expect(negativeRes.status).toBe(400);
    expect(negativeRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a Draft sale using default RetailPrice (201) and blocks editing Confirmed sales (422)', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 12, Type: 'Retail', IsActive: true }]))
      .mockResolvedValueOnce(sqlResult([{ WarehouseId: 1, IsActive: true }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ProductId: 5,
            ProductName: 'Gree 1.5T Inverter',
            RetailPrice: 185000,
            WholeSalePrice: 175000,
            IsSerialTracked: true,
            IsActive: true,
          },
        ]),
      )
      // getSaleById: header, lines, soldUnits, payments
      .mockResolvedValueOnce(sqlResult([sampleDraftHeader]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            SaleDetailId: 90,
            SaleId: 40,
            ProductId: 5,
            ProductName: 'Gree 1.5T Inverter',
            Model: 'GF-18',
            BrandName: 'Gree',
            CategoryName: 'Air Conditioner',
            UnitOfMeasure: 'Piece',
            IsSerialTracked: true,
            Quantity: 1,
            UnitPrice: 185000,
            Subtotal: 185000,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.withTransaction).mockImplementationOnce(async (fn) => {
      const tx = {
        query: vi
          .fn()
          .mockResolvedValueOnce(sqlResult([{ SaleId: 40 }]))
          .mockResolvedValueOnce(sqlResult([])),
        executeProc: vi.fn(),
      };
      return fn(tx as never);
    });

    const createRes = await request(app).post('/api/v1/sales').send({
      customerId: 12,
      warehouseId: 1,
      saleType: 'Retail',
      discountAmount: 5000,
      lines: [{ productId: 5, quantity: 1 }],
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('Draft');
    expect(createRes.body.data.totalAmount).toBe(180000);

    // Block editing Confirmed sale
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([{ ...sampleDraftHeader, Status: 'Confirmed' }]),
    );
    const editConfirmedRes = await request(app).put('/api/v1/sales/40').send({
      customerId: 12,
      warehouseId: 1,
      saleType: 'Retail',
      lines: [{ productId: 5, quantity: 1 }],
    });
    expect(editConfirmedRes.status).toBe(422);
    expect(editConfirmedRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('confirms a Draft sale via sp_ConfirmSale with serial selections (200) and maps 50005 insufficient stock to 422', async () => {
    const confirmedHeader = { ...sampleDraftHeader, Status: 'Confirmed' as const };
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([confirmedHeader]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            SaleDetailId: 90,
            SaleId: 40,
            ProductId: 5,
            ProductName: 'Gree 1.5T Inverter',
            Model: 'GF-18',
            BrandName: 'Gree',
            CategoryName: 'Air Conditioner',
            UnitOfMeasure: 'Piece',
            IsSerialTracked: true,
            Quantity: 1,
            UnitPrice: 185000,
            Subtotal: 185000,
          },
        ]),
      )
      .mockResolvedValueOnce(
        sqlResult([
          {
            SaleDetailId: 90,
            ProductUnitId: 201,
            SerialNumber: 'SN-A1',
            UnitStatus: 'Sold',
            WarrantyStartDate: new Date('2026-04-06'),
            WarrantyEndDate: new Date('2027-04-06'),
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]));

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          SaleId: 40,
          Status: 'Confirmed',
          ConfirmedAt: new Date('2026-04-06T11:00:00.000Z'),
        },
      ]),
    );

    const confirmRes = await request(app)
      .post('/api/v1/sales/40/confirm')
      .send({
        serialSelections: [
          {
            saleDetailId: 90,
            productUnitIds: [201],
            warrantyStartDate: '2026-04-06',
            warrantyEndDate: '2027-04-06',
          },
        ],
      });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('Confirmed');
    expect(confirmRes.body.data.lines[0].soldUnits[0].serialNumber).toBe('SN-A1');
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_ConfirmSale',
      expect.objectContaining({
        SaleId: 40,
        EmployeeResponsibleId: 5,
      }),
    );

    const stockErr = Object.assign(
      new Error('Insufficient stock in warehouse to confirm sale.'),
      { number: 50005 },
    );
    vi.mocked(dbPool.executeProc).mockRejectedValueOnce(stockErr);

    const failConfirm = await request(app).post('/api/v1/sales/40/confirm').send({});
    expect(failConfirm.status).toBe(422);
    expect(failConfirm.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('collects incoming SalePayment via sp_RecordPayment and enforces payment-cancel guard', async () => {
    const paidHeader = {
      ...sampleDraftHeader,
      Status: 'Confirmed' as const,
      PaidAmount: 100000,
      DueAmount: 80000,
      PaymentStatus: 'Partially Paid' as const,
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([paidHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            PaymentId: 301,
            SaleId: 40,
            Amount: 100000,
            PaymentMethod: 'Cash',
            PaymentDirection: 'Incoming',
            PaymentDate: new Date('2026-04-06T12:00:00.000Z'),
            EmployeeResponsibleId: 3,
            EmployeeName: 'Ali Khan',
            ReferenceNumber: 'POS-11',
          },
        ]),
      );

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          PaymentId: 301,
          Amount: 100000,
          PaidAmount: 100000,
          DueAmount: 80000,
          ComputedStatus: 'Partially Paid',
          PaymentDate: new Date('2026-04-06T12:00:00.000Z'),
        },
      ]),
    );

    const payRes = await request(app).post('/api/v1/sales/40/payments').send({
      amount: 100000,
      paymentMethod: 'Cash',
      referenceNumber: 'POS-11',
    });
    expect(payRes.status).toBe(201);
    expect(payRes.body.data.payment.paymentStatus).toBe('Partially Paid');
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_RecordPayment',
      expect.objectContaining({
        EntityType: 'SalePayment',
        EntityId: 40,
        PaymentDirection: 'Incoming',
      }),
    );

    // Block cancel when sale already has payments
    const paidCancelErr = Object.assign(
      new Error('Cannot cancel a confirmed sale that already has recorded payments.'),
      { number: 50013 },
    );
    vi.mocked(dbPool.executeProc).mockRejectedValueOnce(paidCancelErr);

    const cancelRes = await request(app).post('/api/v1/sales/40/cancel').send({ reason: 'Test' });
    expect(cancelRes.status).toBe(422);
    expect(cancelRes.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('deletes an unpaid Draft sale and blocks deleting Confirmed sales (409)', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([sampleDraftHeader]));
    vi.mocked(dbPool.withTransaction).mockResolvedValueOnce(undefined as never);

    const delDraft = await request(app).delete('/api/v1/sales/40');
    expect(delDraft.status).toBe(200);
    expect(delDraft.body.data).toEqual({ saleId: 40, deleted: true });

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([{ ...sampleDraftHeader, Status: 'Confirmed' as const }]),
    );

    const delConfirmed = await request(app).delete('/api/v1/sales/40');
    expect(delConfirmed.status).toBe(409);
    expect(delConfirmed.body.error.code).toBe('CONFLICT');
  });
});
