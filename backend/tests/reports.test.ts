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

describe('M10 Dashboard & Reports API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function mockDashboardQueries(includeSales = true) {
    const chain = vi
      .mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            TodaySalesAmount: 185000,
            TodaySalesCount: 1,
            MonthRevenue: 540000,
            OpenServiceOrders: 4,
            LowStockItems: 2,
            SupplierPayables: 120000,
            CustomerReceivables: 80000,
            MonthExpenses: 35000,
            MyOpenJobs: 2,
            IncomingDraftSalesCount: 1,
          },
        ]),
      )
      .mockResolvedValueOnce(
        sqlResult([
          {
            Period: '2026-04',
            SalesRevenue: 540000,
            ServiceIncome: 15000,
            ExpensesAndPurchases: 310000,
          },
        ]),
      )
      .mockResolvedValueOnce(
        sqlResult([
          {
            SalesRank: 1,
            ProductId: 5,
            ProductName: 'Gree Fairy 1.5T',
            Model: 'GF-18',
            BrandName: 'Gree',
            UnitsSold: 3,
            TotalSalesAmount: 540000,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([{ Status: 'Assigned', OrderCount: 2 }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            EmployeeId: 8,
            TechnicianName: 'Ustad Bilal',
            AssignedCount: 2,
            InProgressCount: 1,
            CompletedCount: 5,
          },
        ]),
      )
      .mockResolvedValueOnce(
        sqlResult([
          {
            EntityType: 'Sale',
            EntityId: 40,
            Title: 'Sale #40 (Confirmed)',
            Subtitle: 'Hamza Tariq',
            AmountOrQty: '185000',
            ActivityDate: new Date('2026-04-06T11:00:00.000Z'),
          },
        ]),
      );

    if (includeSales) {
      chain.mockResolvedValueOnce(
        sqlResult([
          {
            SaleId: 45,
            CustomerId: 12,
            CustomerName: 'Ayesha Khan',
            CustomerPhone: '+971-50-2233445',
            WarehouseName: 'Main Shop',
            SaleType: 'Retail',
            SaleDate: new Date('2026-04-07T09:00:00.000Z'),
            TotalAmount: 185000,
            Remarks: '[Web Product Booking] Deliver afternoon',
            ItemCount: 1,
            ItemsSummary: 'Gree T3 Inverter 2.0 Ton ×1',
          },
        ]),
      );
    }
  }

  it('returns role-aware KPIs, incoming sales orders, charts, and recent activity for All and InventoryStaff views', async () => {
    mockDashboardQueries(true);
    const allRes = await request(app).get('/api/v1/dashboard?roleView=All');
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.visibleWidgets).toEqual(['sales', 'stock', 'services', 'finance']);
    expect(allRes.body.data.kpis.monthRevenue).toBe(540000);
    expect(allRes.body.data.kpis.incomingDraftSalesCount).toBe(1);
    expect(allRes.body.data.incomingSalesOrders).toHaveLength(1);
    expect(allRes.body.data.incomingSalesOrders[0].isWebBooking).toBe(true);
    expect(allRes.body.data.charts.topSellingProducts[0].salesRank).toBe(1);

    mockDashboardQueries(false);
    const invRes = await request(app).get('/api/v1/dashboard?roleView=InventoryStaff');
    expect(invRes.status).toBe(200);
    expect(invRes.body.data.visibleWidgets).toEqual(['stock']);
    expect(invRes.body.data.incomingSalesOrders).toEqual([]);
  });

  it('lists all 9 analytical report definitions and executes JSON and CSV export safely', async () => {
    const catRes = await request(app).get('/api/v1/reports');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data).toHaveLength(9);

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          Period: '2026-04',
          OrderCount: 3,
          SubtotalAmount: 550000,
          DiscountAmount: 10000,
          TaxAmount: 0,
          TotalRevenue: 540000,
          CumulativeRevenue: 540000,
        },
      ]),
    );

    const jsonRes = await request(app).get('/api/v1/reports/sales-by-period');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.data.key).toBe('sales-by-period');
    expect(jsonRes.body.data.rows[0].CumulativeRevenue).toBe(540000);

    // CSV export check including formula-escape protection
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          WarehouseName: 'Main Shop',
          CategoryName: 'Air Conditioner',
          BrandName: 'Gree',
          ProductName: '=CMD()',
          Quantity: 1,
          MinStockQuantity: 5,
          Deficit: 4,
        },
      ]),
    );

    const csvRes = await request(app).get('/api/v1/reports/low-stock?format=csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain("'=CMD()");
  });

  it('rejects unknown report keys with 400 VALIDATION_ERROR', async () => {
    const badRes = await request(app).get('/api/v1/reports/non-existent-report');
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});
