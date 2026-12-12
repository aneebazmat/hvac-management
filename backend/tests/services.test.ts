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

describe('M8 Service Orders, Dispatch & Technician Assignment API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sampleOrderHeader = {
    ServiceOrderId: 30,
    CustomerId: 12,
    CustomerName: 'Hamza Tariq',
    CustomerPhone: '0300-5551234',
    ServiceTypeId: 2,
    ServiceName: 'Repairing',
    ProductUnitId: null,
    UnitSerialNumber: null,
    UnitProductName: null,
    CreatedByEmployeeId: 3,
    CreatedByName: 'Ali Khan',
    OrderDate: new Date('2026-04-06T09:00:00.000Z'),
    ScheduleDate: new Date('2026-04-07T09:00:00.000Z'),
    ServiceAddress: 'House 14, Block B, Lahore',
    Status: 'Pending',
    ServiceCharges: 2500,
    PaidAmount: 0,
    DueAmount: 2500,
    PaymentStatus: 'Unpaid',
    AssignedTeam: null,
    ActiveAssignmentCount: 0,
    ProblemDescription: 'Indoor blower not starting',
    CompletionNotes: null,
    WarrantyExpiryDate: null,
  };

  it('lists and updates ServiceType rates while keeping fixed ServiceName untouched', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          ServiceTypeId: 2,
          ServiceName: 'Repairing',
          Description: 'AC repair visit',
          DefaultCharges: 2000,
          IsActive: true,
        },
      ]),
    );
    const listRes = await request(app).get('/api/v1/service-types');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].serviceName).toBe('Repairing');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(
        sqlResult([
          {
            ServiceTypeId: 2,
            ServiceName: 'Repairing',
            Description: 'AC repair visit',
            DefaultCharges: 2000,
            IsActive: true,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ServiceTypeId: 2,
            ServiceName: 'Repairing',
            Description: 'AC repair visit',
            DefaultCharges: 2500,
            IsActive: true,
          },
        ]),
      );

    const patchRes = await request(app)
      .patch('/api/v1/service-types/2')
      .send({ defaultCharges: 2500 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.defaultCharges).toBe(2500);
  });

  it('books a Pending ServiceOrder using ServiceType DefaultCharges and rejects ScheduleDate < OrderDate', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 12, IsActive: true }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ServiceTypeId: 2,
            ServiceName: 'Repairing',
            Description: 'AC repair',
            DefaultCharges: 2500,
            IsActive: true,
          },
        ]),
      );

    const badDateRes = await request(app).post('/api/v1/service-orders').send({
      customerId: 12,
      serviceTypeId: 2,
      serviceAddress: 'Lahore Gulberg III',
      scheduleDate: '2020-01-01',
    });
    expect(badDateRes.status).toBe(400);
    expect(badDateRes.body.error.code).toBe('VALIDATION_ERROR');

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ CustomerId: 12, IsActive: true }]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ServiceTypeId: 2,
            ServiceName: 'Repairing',
            Description: 'AC repair',
            DefaultCharges: 2500,
            IsActive: true,
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([{ ServiceOrderId: 30 }]))
      // getServiceOrderById: header, assignments, payments
      .mockResolvedValueOnce(sqlResult([sampleOrderHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    const createRes = await request(app).post('/api/v1/service-orders').send({
      customerId: 12,
      serviceTypeId: 2,
      serviceAddress: 'House 14, Block B, Lahore',
      problemDescription: 'Indoor blower not starting',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('Pending');
    expect(createRes.body.data.serviceCharges).toBe(2500);
  });

  it('assigns technician team via sp_AssignTechnician and enforces workflow transitions (409 on invalid skip)', async () => {
    const assignedHeader = {
      ...sampleOrderHeader,
      Status: 'Assigned' as const,
      AssignedTeam: 'Ustad Bilal, Shagird Ahmed',
      ActiveAssignmentCount: 2,
    };

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([{ ServiceOrderId: 30, AssignedCount: 2, OrderStatus: 'Assigned' }]),
    );
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([assignedHeader]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            ServiceAssignmentId: 71,
            ServiceOrderId: 30,
            EmployeeId: 8,
            TechnicianName: 'Ustad Bilal',
            AssignedDate: new Date('2026-04-06T10:00:00.000Z'),
            CompletionDate: null,
            AssignmentStatus: 'Assigned',
            Remarks: 'Bring R32',
          },
        ]),
      )
      .mockResolvedValueOnce(sqlResult([]));

    const assignRes = await request(app)
      .post('/api/v1/service-orders/30/assignments')
      .send({ technicianIds: [8, 9], remarks: 'Bring R32' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('Assigned');
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_AssignTechnician',
      expect.objectContaining({ ServiceOrderId: 30 }),
    );

    // Invalid direct skip Assigned -> Completed blocked with 409
    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(
      new Error('INVALID_WORKFLOW_TRANSITION'),
    );
    const skipRes = await request(app)
      .patch('/api/v1/assignments/71/status')
      .send({ status: 'Completed', completionNotes: 'Done' });
    expect(skipRes.status).toBe(409);
    expect(skipRes.body.error.code).toBe('CONFLICT');

    // Final completion without CompletionNotes -> 409
    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(new Error('COMPLETION_NOTES_REQUIRED'));
    const noNotesRes = await request(app)
      .patch('/api/v1/assignments/71/status')
      .send({ status: 'Completed' });
    expect(noNotesRes.status).toBe(409);
    expect(noNotesRes.body.error.code).toBe('CONFLICT');
  });

  it('collects ServiceOrderPayment via sp_RecordPayment and blocks cancelling Completed orders (409)', async () => {
    const completedHeader = {
      ...sampleOrderHeader,
      Status: 'Completed' as const,
      PaidAmount: 2500,
      DueAmount: 0,
      PaymentStatus: 'Paid' as const,
      CompletionNotes: 'Fixed blower motor',
    };

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([completedHeader]))
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(
        sqlResult([
          {
            PaymentId: 401,
            ServiceOrderId: 30,
            Amount: 2500,
            PaymentMethod: 'Cash',
            PaymentDirection: 'Incoming',
            PaymentDate: new Date('2026-04-06T16:00:00.000Z'),
            EmployeeResponsibleId: 3,
            EmployeeName: 'Ali Khan',
            ReferenceNumber: null,
          },
        ]),
      );

    vi.mocked(dbPool.executeProc).mockResolvedValueOnce(
      sqlResult([
        {
          PaymentId: 401,
          Amount: 2500,
          PaidAmount: 2500,
          DueAmount: 0,
          ComputedStatus: 'Paid',
          PaymentDate: new Date('2026-04-06T16:00:00.000Z'),
        },
      ]),
    );

    const payRes = await request(app).post('/api/v1/service-orders/30/payments').send({
      amount: 2500,
      paymentMethod: 'Cash',
    });
    expect(payRes.status).toBe(201);
    expect(payRes.body.data.payment.paymentStatus).toBe('Paid');
    expect(dbPool.executeProc).toHaveBeenCalledWith(
      'dbo.sp_RecordPayment',
      expect.objectContaining({
        EntityType: 'ServiceOrderPayment',
        EntityId: 30,
        PaymentDirection: 'Incoming',
      }),
    );

    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(new Error('INVALID_STATE'));
    const cancelCompleted = await request(app)
      .post('/api/v1/service-orders/30/cancel')
      .send({ reason: 'Test' });
    expect(cancelCompleted.status).toBe(409);
    expect(cancelCompleted.body.error.code).toBe('CONFLICT');
  });

  it('deletes Pending/Cancelled service orders and blocks deleting InProgress orders (409)', async () => {
    vi.mocked(dbPool.withTransaction).mockResolvedValueOnce(undefined as never);

    const delOrder = await request(app).delete('/api/v1/service-orders/30');
    expect(delOrder.status).toBe(200);
    expect(delOrder.body.data).toEqual({ serviceOrderId: 30, deleted: true });

    vi.mocked(dbPool.withTransaction).mockRejectedValueOnce(new Error('INVALID_STATE'));

    const delInProgress = await request(app).delete('/api/v1/service-orders/30');
    expect(delInProgress.status).toBe(409);
    expect(delInProgress.body.error.code).toBe('CONFLICT');
  });
});
