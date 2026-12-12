import { executeProc, query, SqlParams, withTransaction } from '../../db/pool';
import { resolveOrderBy } from '../../utils/pagination';
import type {
  AssignmentStatus,
  ServiceOrderListQuery,
  ServiceOrderStatus,
  ServicePaymentMethod,
  ServiceTypeListQuery,
  UpdateServiceTypeInput,
} from './services.schema';

export type ComputedPaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Cancelled';

export interface ServiceTypeRow {
  ServiceTypeId: number;
  ServiceName: string;
  Description: string | null;
  DefaultCharges: number;
  IsActive: boolean;
}

export interface ServiceOrderHeaderRow {
  ServiceOrderId: number;
  CustomerId: number;
  CustomerName: string;
  CustomerPhone: string | null;
  ServiceTypeId: number;
  ServiceName: string;
  ProductUnitId: number | null;
  UnitSerialNumber: string | null;
  UnitProductName: string | null;
  CreatedByEmployeeId: number | null;
  CreatedByName: string | null;
  OrderDate: Date;
  ScheduleDate: Date | null;
  ServiceAddress: string;
  Status: ServiceOrderStatus;
  ServiceCharges: number;
  PaidAmount: number;
  DueAmount: number;
  PaymentStatus: ComputedPaymentStatus;
  AssignedTeam: string | null;
  ActiveAssignmentCount: number;
  ProblemDescription: string | null;
  CompletionNotes: string | null;
  WarrantyExpiryDate: Date | null;
}

export interface ServiceAssignmentRow {
  ServiceAssignmentId: number;
  ServiceOrderId: number;
  EmployeeId: number;
  TechnicianName: string;
  AssignedDate: Date;
  CompletionDate: Date | null;
  AssignmentStatus: AssignmentStatus;
  Remarks: string | null;
}

export interface ServicePaymentRow {
  PaymentId: number;
  ServiceOrderId: number;
  Amount: number;
  PaymentMethod: ServicePaymentMethod;
  PaymentDirection: string;
  PaymentDate: Date;
  EmployeeResponsibleId: number;
  EmployeeName: string;
  ReferenceNumber: string | null;
}

export interface TechnicianWorkloadRow {
  EmployeeId: number;
  TechnicianName: string;
  IsActive: boolean;
  AssignedCount: number;
  InProgressCount: number;
  CompletedCount: number;
}

interface TotalRow {
  Total: number;
}

const ORDER_SORT_COLUMNS: Record<string, string> = {
  orderDate: 'so.OrderDate',
  scheduleDate: 'so.ScheduleDate',
  serviceOrderId: 'so.ServiceOrderId',
  customerName: 'c.FirstName',
  serviceName: 'st.ServiceName',
  serviceCharges: 'so.ServiceCharges',
  status: 'so.Status',
};

const ORDER_SELECT = `
  SELECT
    so.ServiceOrderId,
    so.CustomerId,
    (c.FirstName + N' ' + c.LastName) AS CustomerName,
    c.Phone AS CustomerPhone,
    so.ServiceTypeId,
    st.ServiceName,
    so.ProductUnitId,
    pu.SerialNumber AS UnitSerialNumber,
    pr.ProductName AS UnitProductName,
    so.CreatedByEmployeeId,
    (ce.FirstName + N' ' + ce.LastName) AS CreatedByName,
    so.OrderDate,
    so.ScheduleDate,
    so.ServiceAddress,
    so.Status,
    so.ServiceCharges,
    ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))) AS PaidAmount,
    CASE
      WHEN so.Status = N'Cancelled' THEN CAST(0.00 AS DECIMAL(12, 2))
      ELSE (so.ServiceCharges - ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))))
    END AS DueAmount,
    CASE
      WHEN so.Status = N'Cancelled' THEN N'Cancelled'
      WHEN ISNULL(pay.PaidAmount, 0) >= so.ServiceCharges AND so.ServiceCharges > 0 THEN N'Paid'
      WHEN ISNULL(pay.PaidAmount, 0) > 0 THEN N'Partially Paid'
      WHEN so.ServiceCharges = 0 AND so.Status = N'Completed' THEN N'Paid'
      ELSE N'Unpaid'
    END AS PaymentStatus,
    team.AssignedTeam,
    ISNULL(team.ActiveAssignmentCount, 0) AS ActiveAssignmentCount,
    so.ProblemDescription,
    so.CompletionNotes,
    so.WarrantyExpiryDate
  FROM dbo.ServiceOrder so
  INNER JOIN dbo.Customer c ON c.CustomerId = so.CustomerId
  INNER JOIN dbo.ServiceType st ON st.ServiceTypeId = so.ServiceTypeId
  LEFT JOIN dbo.ProductUnit pu ON pu.ProductUnitId = so.ProductUnitId
  LEFT JOIN dbo.Product pr ON pr.ProductId = pu.ProductId
  LEFT JOIN dbo.Employee ce ON ce.EmployeeId = so.CreatedByEmployeeId
  OUTER APPLY (
    SELECT SUM(pm.Amount) AS PaidAmount
    FROM dbo.ServiceOrderPayment sop
    INNER JOIN dbo.Payment pm ON pm.PaymentId = sop.PaymentId
    WHERE sop.ServiceOrderId = so.ServiceOrderId
  ) pay
  OUTER APPLY (
    SELECT
      STRING_AGG(e.FirstName + N' ' + e.LastName, N', ') AS AssignedTeam,
      COUNT(*) AS ActiveAssignmentCount
    FROM dbo.ServiceAssignment sa
    INNER JOIN dbo.Employee e ON e.EmployeeId = sa.EmployeeId
    WHERE sa.ServiceOrderId = so.ServiceOrderId
      AND sa.AssignmentStatus IN (N'Assigned', N'InProgress')
  ) team
`;

export async function listServiceTypes(filters: ServiceTypeListQuery): Promise<ServiceTypeRow[]> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.isActive !== undefined) {
    conditions.push('IsActive = @IsActive');
    params.IsActive = filters.isActive;
  }
  if (filters.search) {
    conditions.push('(ServiceName LIKE @Search OR ISNULL(Description, N\'\') LIKE @Search)');
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query<ServiceTypeRow>(
    `SELECT ServiceTypeId, ServiceName, Description, DefaultCharges, IsActive
     FROM dbo.ServiceType
     ${whereClause}
     ORDER BY ServiceName ASC`,
    params,
  );
  return res.recordset;
}

export async function findServiceTypeById(id: number): Promise<ServiceTypeRow | null> {
  const res = await query<ServiceTypeRow>(
    `SELECT ServiceTypeId, ServiceName, Description, DefaultCharges, IsActive
     FROM dbo.ServiceType
     WHERE ServiceTypeId = @Id`,
    { Id: id },
  );
  return res.recordset[0] ?? null;
}

export async function updateServiceType(
  id: number,
  input: UpdateServiceTypeInput,
): Promise<ServiceTypeRow | null> {
  const sets: string[] = [];
  const params: SqlParams = { Id: id };

  if (input.description !== undefined) {
    sets.push('Description = @Description');
    params.Description = input.description;
  }
  if (input.defaultCharges !== undefined) {
    sets.push('DefaultCharges = @DefaultCharges');
    params.DefaultCharges = input.defaultCharges;
  }
  if (input.isActive !== undefined) {
    sets.push('IsActive = @IsActive');
    params.IsActive = input.isActive;
  }

  if (sets.length > 0) {
    await query(`UPDATE dbo.ServiceType SET ${sets.join(', ')} WHERE ServiceTypeId = @Id`, params);
  }
  return findServiceTypeById(id);
}

export async function listServiceOrders(
  filters: ServiceOrderListQuery,
): Promise<{ items: ServiceOrderHeaderRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.status) {
    conditions.push('so.Status = @Status');
    params.Status = filters.status;
  }
  if (filters.serviceTypeId !== undefined) {
    conditions.push('so.ServiceTypeId = @ServiceTypeId');
    params.ServiceTypeId = filters.serviceTypeId;
  }
  if (filters.customerId !== undefined) {
    conditions.push('so.CustomerId = @CustomerId');
    params.CustomerId = filters.customerId;
  }
  if (filters.technicianId !== undefined) {
    conditions.push(
      `EXISTS (
         SELECT 1
         FROM dbo.ServiceAssignment saFilter
         WHERE saFilter.ServiceOrderId = so.ServiceOrderId
           AND saFilter.EmployeeId = @TechnicianId
           AND saFilter.AssignmentStatus IN (N'Assigned', N'InProgress', N'Completed')
       )`,
    );
    params.TechnicianId = filters.technicianId;
  }
  if (filters.dateFrom) {
    conditions.push('so.OrderDate >= @DateFrom');
    params.DateFrom = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    conditions.push('so.OrderDate <= @DateTo');
    params.DateTo = new Date(filters.dateTo);
  }
  if (filters.search) {
    conditions.push(
      '((c.FirstName + N\' \' + c.LastName) LIKE @Search OR so.ServiceAddress LIKE @Search OR ISNULL(pu.SerialNumber, N\'\') LIKE @Search OR ISNULL(so.ProblemDescription, N\'\') LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    ORDER_SORT_COLUMNS,
    'so.OrderDate DESC, so.ServiceOrderId DESC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.ServiceOrder so
       INNER JOIN dbo.Customer c ON c.CustomerId = so.CustomerId
       INNER JOIN dbo.ServiceType st ON st.ServiceTypeId = so.ServiceTypeId
       LEFT JOIN dbo.ProductUnit pu ON pu.ProductUnitId = so.ProductUnitId
       ${whereClause}`,
      params,
    ),
    query<ServiceOrderHeaderRow>(
      `${ORDER_SELECT}
       ${whereClause}
       ORDER BY ${orderBy}
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY`,
      { ...params, Offset: offset, PageSize: filters.pageSize },
    ),
  ]);

  return {
    items: rowsRes.recordset,
    total: countRes.recordset[0]?.Total ?? 0,
  };
}

export async function findServiceOrderById(id: number): Promise<ServiceOrderHeaderRow | null> {
  const res = await query<ServiceOrderHeaderRow>(`${ORDER_SELECT} WHERE so.ServiceOrderId = @Id`, {
    Id: id,
  });
  return res.recordset[0] ?? null;
}

export async function listAssignmentsForOrder(
  serviceOrderId: number,
): Promise<ServiceAssignmentRow[]> {
  const res = await query<ServiceAssignmentRow>(
    `SELECT
       sa.ServiceAssignmentId,
       sa.ServiceOrderId,
       sa.EmployeeId,
       (e.FirstName + N' ' + e.LastName) AS TechnicianName,
       sa.AssignedDate,
       sa.CompletionDate,
       sa.AssignmentStatus,
       sa.Remarks
     FROM dbo.ServiceAssignment sa
     INNER JOIN dbo.Employee e ON e.EmployeeId = sa.EmployeeId
     WHERE sa.ServiceOrderId = @ServiceOrderId
     ORDER BY sa.AssignedDate DESC, sa.ServiceAssignmentId DESC`,
    { ServiceOrderId: serviceOrderId },
  );
  return res.recordset;
}

export async function listPaymentsForOrder(serviceOrderId: number): Promise<ServicePaymentRow[]> {
  const res = await query<ServicePaymentRow>(
    `SELECT
       pm.PaymentId,
       sop.ServiceOrderId,
       pm.Amount,
       pm.PaymentMethod,
       pm.PaymentDirection,
       pm.PaymentDate,
       pm.EmployeeResponsibleId,
       (e.FirstName + N' ' + e.LastName) AS EmployeeName,
       pm.ReferenceNumber
     FROM dbo.ServiceOrderPayment sop
     INNER JOIN dbo.Payment pm ON pm.PaymentId = sop.PaymentId
     INNER JOIN dbo.Employee e ON e.EmployeeId = pm.EmployeeResponsibleId
     WHERE sop.ServiceOrderId = @ServiceOrderId
     ORDER BY pm.PaymentDate DESC, pm.PaymentId DESC`,
    { ServiceOrderId: serviceOrderId },
  );
  return res.recordset;
}

export async function listTechnicianWorkloads(): Promise<TechnicianWorkloadRow[]> {
  const res = await query<TechnicianWorkloadRow>(
    `SELECT
       e.EmployeeId,
       (e.FirstName + N' ' + e.LastName) AS TechnicianName,
       ISNULL(e.IsActive, 1) AS IsActive,
       COUNT(CASE WHEN sa.AssignmentStatus = N'Assigned' THEN 1 END) AS AssignedCount,
       COUNT(CASE WHEN sa.AssignmentStatus = N'InProgress' THEN 1 END) AS InProgressCount,
       COUNT(CASE WHEN sa.AssignmentStatus = N'Completed' THEN 1 END) AS CompletedCount
     FROM dbo.Employee e
     INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
     LEFT JOIN dbo.ServiceAssignment sa ON sa.EmployeeId = e.EmployeeId
     WHERE r.RoleName = N'Technician'
     GROUP BY e.EmployeeId, e.FirstName, e.LastName, e.IsActive
     ORDER BY e.FirstName ASC, e.LastName ASC`,
  );
  return res.recordset;
}

export async function checkCustomerExists(
  customerId: number,
): Promise<{ CustomerId: number; IsActive: boolean } | null> {
  const res = await query<{ CustomerId: number; IsActive: boolean }>(
    `SELECT CustomerId, ISNULL(IsActive, 1) AS IsActive FROM dbo.Customer WHERE CustomerId = @Id`,
    { Id: customerId },
  );
  return res.recordset[0] ?? null;
}

export async function checkProductUnitExists(
  productUnitId: number,
): Promise<{ ProductUnitId: number } | null> {
  const res = await query<{ ProductUnitId: number }>(
    `SELECT ProductUnitId FROM dbo.ProductUnit WHERE ProductUnitId = @Id`,
    { Id: productUnitId },
  );
  return res.recordset[0] ?? null;
}

export async function createServiceOrder(params: {
  customerId: number;
  serviceTypeId: number;
  productUnitId: number | null;
  createdByEmployeeId: number | null;
  orderDate: Date;
  scheduleDate: Date | null;
  serviceAddress: string;
  serviceCharges: number;
  problemDescription: string | null;
}): Promise<number> {
  const res = await query<{ ServiceOrderId: number }>(
    `INSERT INTO dbo.ServiceOrder (
       CustomerId, ProductUnitId, ServiceTypeId, CreatedByEmployeeId,
       OrderDate, ScheduleDate, ServiceAddress, Status, ServiceCharges, ProblemDescription
     )
     OUTPUT INSERTED.ServiceOrderId
     VALUES (
       @CustomerId, @ProductUnitId, @ServiceTypeId, @CreatedByEmployeeId,
       @OrderDate, @ScheduleDate, @ServiceAddress, N'Pending', @ServiceCharges, @ProblemDescription
     )`,
    {
      CustomerId: params.customerId,
      ProductUnitId: params.productUnitId,
      ServiceTypeId: params.serviceTypeId,
      CreatedByEmployeeId: params.createdByEmployeeId,
      OrderDate: params.orderDate,
      ScheduleDate: params.scheduleDate,
      ServiceAddress: params.serviceAddress,
      ServiceCharges: params.serviceCharges,
      ProblemDescription: params.problemDescription,
    },
  );
  const id = res.recordset[0]?.ServiceOrderId;
  if (!id) throw new Error('Failed to insert ServiceOrder');
  return id;
}

export async function updateServiceOrder(
  id: number,
  params: {
    serviceTypeId: number;
    productUnitId: number | null;
    scheduleDate: Date | null;
    serviceAddress: string;
    serviceCharges: number;
    problemDescription: string | null;
  },
): Promise<void> {
  await query(
    `UPDATE dbo.ServiceOrder
     SET ServiceTypeId = @ServiceTypeId,
         ProductUnitId = @ProductUnitId,
         ScheduleDate = @ScheduleDate,
         ServiceAddress = @ServiceAddress,
         ServiceCharges = @ServiceCharges,
         ProblemDescription = @ProblemDescription
     WHERE ServiceOrderId = @Id`,
    {
      Id: id,
      ServiceTypeId: params.serviceTypeId,
      ProductUnitId: params.productUnitId,
      ScheduleDate: params.scheduleDate,
      ServiceAddress: params.serviceAddress,
      ServiceCharges: params.serviceCharges,
      ProblemDescription: params.problemDescription,
    },
  );
}

export async function callSpAssignTechnician(params: {
  serviceOrderId: number;
  technicianIdsJson: string;
  remarks: string | null;
}): Promise<{ ServiceOrderId: number; AssignedCount: number; OrderStatus: ServiceOrderStatus }> {
  const res = await executeProc<{
    ServiceOrderId: number;
    AssignedCount: number;
    OrderStatus: ServiceOrderStatus;
  }>('dbo.sp_AssignTechnician', {
    ServiceOrderId: params.serviceOrderId,
    TechnicianIdsJson: params.technicianIdsJson,
    Remarks: params.remarks,
  });
  const row = res.recordset[0];
  if (!row) throw new Error('sp_AssignTechnician returned no row');
  return row;
}

export async function cancelServiceOrderTx(id: number, reason: string | null): Promise<void> {
  await withTransaction(async (tx) => {
    const orderRes = await tx.query<{ Status: ServiceOrderStatus }>(
      `SELECT Status FROM dbo.ServiceOrder WITH (UPDLOCK, HOLDLOCK) WHERE ServiceOrderId = @Id`,
      { Id: id },
    );
    const currentStatus = orderRes.recordset[0]?.Status;
    if (!currentStatus) {
      throw new Error('NOT_FOUND');
    }
    if (currentStatus === 'Completed' || currentStatus === 'Cancelled') {
      throw new Error('INVALID_STATE');
    }

    const payCountRes = await tx.query<{ Cnt: number }>(
      `SELECT COUNT(*) AS Cnt FROM dbo.ServiceOrderPayment WHERE ServiceOrderId = @Id`,
      { Id: id },
    );
    if ((payCountRes.recordset[0]?.Cnt ?? 0) > 0) {
      throw new Error('HAS_PAYMENTS');
    }

    await tx.query(
      `UPDATE dbo.ServiceAssignment
       SET AssignmentStatus = N'Reassigned',
           CompletionDate = SYSUTCDATETIME(),
           Remarks = COALESCE(@Reason, Remarks, N'Order cancelled')
       WHERE ServiceOrderId = @Id
         AND AssignmentStatus IN (N'Assigned', N'InProgress')`,
      { Id: id, Reason: reason },
    );

    await tx.query(
      `UPDATE dbo.ServiceOrder
       SET Status = N'Cancelled',
           CompletionNotes = COALESCE(@Reason, CompletionNotes)
       WHERE ServiceOrderId = @Id`,
      { Id: id, Reason: reason },
    );
  });
}

export async function deleteServiceOrderTx(id: number): Promise<void> {
  await withTransaction(async (tx) => {
    const orderRes = await tx.query<{ Status: ServiceOrderStatus }>(
      `SELECT Status FROM dbo.ServiceOrder WITH (UPDLOCK, HOLDLOCK) WHERE ServiceOrderId = @Id`,
      { Id: id },
    );
    const currentStatus = orderRes.recordset[0]?.Status;
    if (!currentStatus) {
      throw new Error('NOT_FOUND');
    }
    if (currentStatus !== 'Pending' && currentStatus !== 'Cancelled') {
      throw new Error('INVALID_STATE');
    }

    const payCountRes = await tx.query<{ Cnt: number }>(
      `SELECT COUNT(*) AS Cnt FROM dbo.ServiceOrderPayment WHERE ServiceOrderId = @Id`,
      { Id: id },
    );
    if ((payCountRes.recordset[0]?.Cnt ?? 0) > 0) {
      throw new Error('HAS_PAYMENTS');
    }

    await tx.query(`DELETE FROM dbo.ServiceAssignment WHERE ServiceOrderId = @Id`, { Id: id });
    await tx.query(`DELETE FROM dbo.ServiceOrder WHERE ServiceOrderId = @Id`, { Id: id });
  });
}

export async function reassignAssignmentTx(params: {
  assignmentId: number;
  newTechnicianId: number;
  remarks: string | null;
}): Promise<{ serviceOrderId: number; newAssignmentId: number }> {
  return withTransaction(async (tx) => {
    const existingRes = await tx.query<{
      ServiceAssignmentId: number;
      ServiceOrderId: number;
      EmployeeId: number;
      AssignmentStatus: AssignmentStatus;
      OrderStatus: ServiceOrderStatus;
    }>(
      `SELECT
         sa.ServiceAssignmentId,
         sa.ServiceOrderId,
         sa.EmployeeId,
         sa.AssignmentStatus,
         so.Status AS OrderStatus
       FROM dbo.ServiceAssignment sa WITH (UPDLOCK, HOLDLOCK)
       INNER JOIN dbo.ServiceOrder so WITH (UPDLOCK, HOLDLOCK) ON so.ServiceOrderId = sa.ServiceOrderId
       WHERE sa.ServiceAssignmentId = @Id`,
      { Id: params.assignmentId },
    );

    const existing = existingRes.recordset[0];
    if (!existing) {
      throw new Error('ASSIGNMENT_NOT_FOUND');
    }
    if (existing.OrderStatus === 'Completed' || existing.OrderStatus === 'Cancelled') {
      throw new Error('ORDER_CLOSED');
    }
    if (existing.AssignmentStatus !== 'Assigned' && existing.AssignmentStatus !== 'InProgress') {
      throw new Error('INVALID_ASSIGNMENT_STATUS');
    }

    const techRes = await tx.query<{ EmployeeId: number; IsActive: boolean; RoleName: string }>(
      `SELECT e.EmployeeId, ISNULL(e.IsActive, 1) AS IsActive, r.RoleName
       FROM dbo.Employee e
       INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
       WHERE e.EmployeeId = @TechId`,
      { TechId: params.newTechnicianId },
    );
    const tech = techRes.recordset[0];
    if (!tech || !tech.IsActive || tech.RoleName !== 'Technician') {
      throw new Error('INVALID_TECHNICIAN');
    }

    const dupRes = await tx.query<{ Cnt: number }>(
      `SELECT COUNT(*) AS Cnt
       FROM dbo.ServiceAssignment
       WHERE ServiceOrderId = @OrderId
         AND EmployeeId = @TechId
         AND AssignmentStatus IN (N'Assigned', N'InProgress')`,
      { OrderId: existing.ServiceOrderId, TechId: params.newTechnicianId },
    );
    if ((dupRes.recordset[0]?.Cnt ?? 0) > 0) {
      throw new Error('ALREADY_ASSIGNED');
    }

    await tx.query(
      `UPDATE dbo.ServiceAssignment
       SET AssignmentStatus = N'Reassigned',
           CompletionDate = SYSUTCDATETIME(),
           Remarks = COALESCE(@Remarks, Remarks)
       WHERE ServiceAssignmentId = @Id`,
      { Id: params.assignmentId, Remarks: params.remarks },
    );

    const insertRes = await tx.query<{ ServiceAssignmentId: number }>(
      `INSERT INTO dbo.ServiceAssignment (
         ServiceOrderId, EmployeeId, AssignedDate, CompletionDate, AssignmentStatus, Remarks
       )
       OUTPUT INSERTED.ServiceAssignmentId
       VALUES (@OrderId, @TechId, SYSUTCDATETIME(), NULL, N'Assigned', @Remarks)`,
      {
        OrderId: existing.ServiceOrderId,
        TechId: params.newTechnicianId,
        Remarks: params.remarks,
      },
    );

    return {
      serviceOrderId: existing.ServiceOrderId,
      newAssignmentId: insertRes.recordset[0]!.ServiceAssignmentId,
    };
  });
}

export async function updateAssignmentStatusTx(params: {
  assignmentId: number;
  targetStatus: 'InProgress' | 'Completed';
  completionNotes?: string | null;
  finalServiceCharges?: number;
  warrantyExpiryDate?: Date | null;
  remarks?: string | null;
  requiredEmployeeId?: number;
}): Promise<{ serviceOrderId: number }> {
  return withTransaction(async (tx) => {
    const existingRes = await tx.query<{
      ServiceAssignmentId: number;
      ServiceOrderId: number;
      EmployeeId: number;
      AssignmentStatus: AssignmentStatus;
      OrderStatus: ServiceOrderStatus;
      ServiceCharges: number;
      CompletionNotes: string | null;
    }>(
      `SELECT
         sa.ServiceAssignmentId,
         sa.ServiceOrderId,
         sa.EmployeeId,
         sa.AssignmentStatus,
         so.Status AS OrderStatus,
         so.ServiceCharges,
         so.CompletionNotes
       FROM dbo.ServiceAssignment sa WITH (UPDLOCK, HOLDLOCK)
       INNER JOIN dbo.ServiceOrder so WITH (UPDLOCK, HOLDLOCK) ON so.ServiceOrderId = sa.ServiceOrderId
       WHERE sa.ServiceAssignmentId = @Id`,
      { Id: params.assignmentId },
    );

    const row = existingRes.recordset[0];
    if (!row) {
      throw new Error('ASSIGNMENT_NOT_FOUND');
    }
    if (params.requiredEmployeeId !== undefined && row.EmployeeId !== params.requiredEmployeeId) {
      throw new Error('FORBIDDEN_ASSIGNMENT');
    }
    if (row.OrderStatus === 'Completed' || row.OrderStatus === 'Cancelled') {
      throw new Error('ORDER_CLOSED');
    }

    if (params.targetStatus === 'InProgress') {
      if (row.AssignmentStatus !== 'Assigned') {
        throw new Error('INVALID_WORKFLOW_TRANSITION');
      }

      await tx.query(
        `UPDATE dbo.ServiceAssignment
         SET AssignmentStatus = N'InProgress',
             Remarks = COALESCE(@Remarks, Remarks)
         WHERE ServiceAssignmentId = @Id`,
        { Id: params.assignmentId, Remarks: params.remarks ?? null },
      );

      if (row.OrderStatus === 'Pending' || row.OrderStatus === 'Assigned') {
        await tx.query(
          `UPDATE dbo.ServiceOrder SET Status = N'InProgress' WHERE ServiceOrderId = @OrderId`,
          { OrderId: row.ServiceOrderId },
        );
      }

      return { serviceOrderId: row.ServiceOrderId };
    }

    // Target: Completed
    if (row.AssignmentStatus !== 'InProgress') {
      throw new Error('INVALID_WORKFLOW_TRANSITION');
    }

    const otherOpenRes = await tx.query<{ OpenCount: number }>(
      `SELECT COUNT(*) AS OpenCount
       FROM dbo.ServiceAssignment
       WHERE ServiceOrderId = @OrderId
         AND ServiceAssignmentId <> @Id
         AND AssignmentStatus IN (N'Assigned', N'InProgress')`,
      { OrderId: row.ServiceOrderId, Id: params.assignmentId },
    );

    const otherOpenCount = otherOpenRes.recordset[0]?.OpenCount ?? 0;
    const isFinalAssignment = otherOpenCount === 0;

    if (isFinalAssignment) {
      const effectiveNotes =
        params.completionNotes !== undefined ? params.completionNotes : row.CompletionNotes;
      if (!effectiveNotes || effectiveNotes.trim().length === 0) {
        throw new Error('COMPLETION_NOTES_REQUIRED');
      }

      const effectiveCharges =
        params.finalServiceCharges !== undefined ? params.finalServiceCharges : row.ServiceCharges;

      await tx.query(
        `UPDATE dbo.ServiceAssignment
         SET AssignmentStatus = N'Completed',
             CompletionDate = SYSUTCDATETIME(),
             Remarks = COALESCE(@Remarks, Remarks)
         WHERE ServiceAssignmentId = @Id`,
        { Id: params.assignmentId, Remarks: params.remarks ?? null },
      );

      await tx.query(
        `UPDATE dbo.ServiceOrder
         SET Status = N'Completed',
             CompletionNotes = @Notes,
             ServiceCharges = @Charges,
             WarrantyExpiryDate = COALESCE(@WarrantyExpiryDate, WarrantyExpiryDate)
         WHERE ServiceOrderId = @OrderId`,
        {
          OrderId: row.ServiceOrderId,
          Notes: effectiveNotes.trim(),
          Charges: effectiveCharges,
          WarrantyExpiryDate: params.warrantyExpiryDate ?? null,
        },
      );
    } else {
      await tx.query(
        `UPDATE dbo.ServiceAssignment
         SET AssignmentStatus = N'Completed',
             CompletionDate = SYSUTCDATETIME(),
             Remarks = COALESCE(@Remarks, Remarks)
         WHERE ServiceAssignmentId = @Id`,
        { Id: params.assignmentId, Remarks: params.remarks ?? null },
      );
    }

    return { serviceOrderId: row.ServiceOrderId };
  });
}

export async function callSpRecordServicePayment(params: {
  serviceOrderId: number;
  amount: number;
  paymentMethod: ServicePaymentMethod;
  employeeResponsibleId: number;
  paymentDate: Date | null;
  referenceNumber: string | null;
}): Promise<{
  PaymentId: number;
  Amount: number;
  PaidAmount: number;
  DueAmount: number;
  ComputedStatus: ComputedPaymentStatus;
  PaymentDate: Date;
}> {
  const res = await executeProc<{
    PaymentId: number;
    Amount: number;
    PaidAmount: number;
    DueAmount: number;
    ComputedStatus: ComputedPaymentStatus;
    PaymentDate: Date;
  }>('dbo.sp_RecordPayment', {
    EntityType: 'ServiceOrderPayment',
    EntityId: params.serviceOrderId,
    Amount: params.amount,
    PaymentMethod: params.paymentMethod,
    PaymentDirection: 'Incoming',
    EmployeeResponsibleId: params.employeeResponsibleId,
    PaymentDate: params.paymentDate,
    ReferenceNumber: params.referenceNumber,
  });
  const row = res.recordset[0];
  if (!row) throw new Error('sp_RecordPayment returned no row');
  return row;
}
