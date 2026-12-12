import { executeProc, query, SqlParams } from '../../db/pool';
import { resolveOrderBy } from '../../utils/pagination';
import type { PaymentMethod, PurchaseListQuery, PurchaseStatus } from './purchases.schema';

export interface PurchaseHeaderRow {
  PurchaseId: number;
  SupplierId: number;
  SupplierName: string;
  WarehouseId: number;
  WarehouseName: string;
  EmployeeId: number;
  EmployeeName: string;
  PurchaseDate: Date;
  SupplierInvoiceNumber: string | null;
  TotalAmount: number;
  PaidAmount: number;
  DueAmount: number;
  Status: PurchaseStatus;
  Remarks: string | null;
  CreatedAt: Date;
}

export interface PurchaseLineRow {
  PurchaseDetailId: number;
  PurchaseId: number;
  ProductId: number;
  ProductName: string;
  Model: string | null;
  BrandName: string;
  CategoryName: string;
  UnitOfMeasure: string;
  IsSerialTracked: boolean;
  Quantity: number;
  UnitCost: number;
  Subtotal: number;
}

export interface PurchasedUnitRow {
  PurchaseDetailId: number;
  ProductUnitId: number;
  SerialNumber: string;
  UnitStatus: string;
}

export interface PurchasePaymentRow {
  PaymentId: number;
  PurchaseId: number;
  Amount: number;
  PaymentMethod: PaymentMethod;
  PaymentDirection: string;
  PaymentDate: Date;
  EmployeeResponsibleId: number;
  EmployeeName: string;
  ReferenceNumber: string | null;
}

export interface SupplierPayableRow {
  SupplierId: number;
  SupplierName: string;
  Phone: string;
  IsActive: boolean;
  PurchaseCount: number;
  TotalPurchased: number;
  TotalPaid: number;
  TotalDue: number;
}

interface TotalRow {
  Total: number;
}

const PURCHASE_SORT_COLUMNS: Record<string, string> = {
  purchaseDate: 'p.PurchaseDate',
  purchaseId: 'p.PurchaseId',
  supplierName: 's.SupplierName',
  warehouseName: 'w.WarehouseName',
  totalAmount: 'p.TotalAmount',
  status: 'p.Status',
  createdAt: 'p.CreatedAt',
};

const PURCHASE_SELECT = `
  SELECT
    p.PurchaseId,
    p.SupplierId,
    s.SupplierName,
    p.WarehouseId,
    w.WarehouseName,
    p.EmployeeId,
    (e.FirstName + N' ' + e.LastName) AS EmployeeName,
    p.PurchaseDate,
    p.SupplierInvoiceNumber,
    p.TotalAmount,
    ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))) AS PaidAmount,
    CASE
      WHEN p.Status = N'Cancelled' THEN CAST(0.00 AS DECIMAL(12, 2))
      ELSE (p.TotalAmount - ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))))
    END AS DueAmount,
    p.Status,
    p.Remarks,
    p.CreatedAt
  FROM dbo.Purchase p
  INNER JOIN dbo.Supplier s ON s.SupplierId = p.SupplierId
  INNER JOIN dbo.Warehouse w ON w.WarehouseId = p.WarehouseId
  INNER JOIN dbo.Employee e ON e.EmployeeId = p.EmployeeId
  OUTER APPLY (
    SELECT SUM(pm.Amount) AS PaidAmount
    FROM dbo.PurchasePayment pp
    INNER JOIN dbo.Payment pm ON pm.PaymentId = pp.PaymentId
    WHERE pp.PurchaseId = p.PurchaseId
  ) pay
`;

export async function listPurchases(
  filters: PurchaseListQuery,
): Promise<{ items: PurchaseHeaderRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.supplierId !== undefined) {
    conditions.push('p.SupplierId = @SupplierId');
    params.SupplierId = filters.supplierId;
  }
  if (filters.warehouseId !== undefined) {
    conditions.push('p.WarehouseId = @WarehouseId');
    params.WarehouseId = filters.warehouseId;
  }
  if (filters.status) {
    conditions.push('p.Status = @Status');
    params.Status = filters.status;
  }
  if (filters.dateFrom) {
    conditions.push('p.PurchaseDate >= @DateFrom');
    params.DateFrom = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    conditions.push('p.PurchaseDate <= @DateTo');
    params.DateTo = new Date(filters.dateTo);
  }
  if (filters.search) {
    conditions.push(
      '(s.SupplierName LIKE @Search OR w.WarehouseName LIKE @Search OR ISNULL(p.SupplierInvoiceNumber, N\'\') LIKE @Search OR ISNULL(p.Remarks, N\'\') LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    PURCHASE_SORT_COLUMNS,
    'p.PurchaseDate DESC, p.PurchaseId DESC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.Purchase p
       INNER JOIN dbo.Supplier s ON s.SupplierId = p.SupplierId
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = p.WarehouseId
       ${whereClause}`,
      params,
    ),
    query<PurchaseHeaderRow>(
      `${PURCHASE_SELECT}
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

export async function findPurchaseHeaderById(id: number): Promise<PurchaseHeaderRow | null> {
  const res = await query<PurchaseHeaderRow>(`${PURCHASE_SELECT} WHERE p.PurchaseId = @Id`, {
    Id: id,
  });
  return res.recordset[0] ?? null;
}

export async function listPurchaseLines(purchaseId: number): Promise<PurchaseLineRow[]> {
  const res = await query<PurchaseLineRow>(
    `SELECT
       pd.PurchaseDetailId,
       pd.PurchaseId,
       pd.ProductId,
       pr.ProductName,
       pr.Model,
       b.BrandName,
       c.CategoryName,
       pr.UnitOfMeasure,
       pr.IsSerialTracked,
       pd.Quantity,
       pd.UnitCost,
       pd.Subtotal
     FROM dbo.PurchaseDetail pd
     INNER JOIN dbo.Product pr ON pr.ProductId = pd.ProductId
     INNER JOIN dbo.Brand b ON b.BrandId = pr.BrandId
     INNER JOIN dbo.Category c ON c.CategoryId = pr.CategoryId
     WHERE pd.PurchaseId = @PurchaseId
     ORDER BY pd.PurchaseDetailId ASC`,
    { PurchaseId: purchaseId },
  );
  return res.recordset;
}

export async function listPurchasedUnits(purchaseId: number): Promise<PurchasedUnitRow[]> {
  const res = await query<PurchasedUnitRow>(
    `SELECT
       pu.PurchaseDetailId,
       pru.ProductUnitId,
       pru.SerialNumber,
       pru.UnitStatus
     FROM dbo.PurchasedUnit pu
     INNER JOIN dbo.PurchaseDetail pd ON pd.PurchaseDetailId = pu.PurchaseDetailId
     INNER JOIN dbo.ProductUnit pru ON pru.ProductUnitId = pu.ProductUnitId
     WHERE pd.PurchaseId = @PurchaseId
     ORDER BY pru.ProductUnitId ASC`,
    { PurchaseId: purchaseId },
  );
  return res.recordset;
}

export async function listPurchasePayments(purchaseId: number): Promise<PurchasePaymentRow[]> {
  const res = await query<PurchasePaymentRow>(
    `SELECT
       pm.PaymentId,
       pp.PurchaseId,
       pm.Amount,
       pm.PaymentMethod,
       pm.PaymentDirection,
       pm.PaymentDate,
       pm.EmployeeResponsibleId,
       (e.FirstName + N' ' + e.LastName) AS EmployeeName,
       pm.ReferenceNumber
     FROM dbo.PurchasePayment pp
     INNER JOIN dbo.Payment pm ON pm.PaymentId = pp.PaymentId
     INNER JOIN dbo.Employee e ON e.EmployeeId = pm.EmployeeResponsibleId
     WHERE pp.PurchaseId = @PurchaseId
     ORDER BY pm.PaymentDate DESC, pm.PaymentId DESC`,
    { PurchaseId: purchaseId },
  );
  return res.recordset;
}

export async function getProductsTrackingMeta(
  productIds: number[],
): Promise<Array<{ ProductId: number; ProductName: string; IsSerialTracked: boolean; IsActive: boolean }>> {
  if (productIds.length === 0) return [];
  const params: SqlParams = {};
  const placeholders = productIds.map((id, idx) => {
    const key = `P${idx}`;
    params[key] = id;
    return `@${key}`;
  });
  const res = await query<{
    ProductId: number;
    ProductName: string;
    IsSerialTracked: boolean;
    IsActive: boolean;
  }>(
    `SELECT ProductId, ProductName, IsSerialTracked, IsActive
     FROM dbo.Product
     WHERE ProductId IN (${placeholders.join(', ')})`,
    params,
  );
  return res.recordset;
}

export async function listSupplierPayables(): Promise<SupplierPayableRow[]> {
  const res = await query<SupplierPayableRow>(
    `SELECT
       s.SupplierId,
       s.SupplierName,
       s.Phone,
       ISNULL(s.IsActive, 1) AS IsActive,
       COUNT(CASE WHEN p.Status <> N'Cancelled' THEN 1 END) AS PurchaseCount,
       ISNULL(SUM(CASE WHEN p.Status <> N'Cancelled' THEN p.TotalAmount ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS TotalPurchased,
       ISNULL(SUM(CASE WHEN p.Status <> N'Cancelled' THEN ISNULL(pay.PaidAmount, 0) ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS TotalPaid,
       ISNULL(SUM(CASE WHEN p.Status <> N'Cancelled' THEN (p.TotalAmount - ISNULL(pay.PaidAmount, 0)) ELSE 0 END), CAST(0.00 AS DECIMAL(12, 2))) AS TotalDue
     FROM dbo.Supplier s
     LEFT JOIN dbo.Purchase p ON p.SupplierId = s.SupplierId
     OUTER APPLY (
       SELECT SUM(pm.Amount) AS PaidAmount
       FROM dbo.PurchasePayment pp
       INNER JOIN dbo.Payment pm ON pm.PaymentId = pp.PaymentId
       WHERE pp.PurchaseId = p.PurchaseId
     ) pay
     GROUP BY s.SupplierId, s.SupplierName, s.Phone, s.IsActive
     ORDER BY TotalDue DESC, s.SupplierName ASC`,
  );
  return res.recordset;
}

export async function callSpCreatePurchase(params: {
  supplierId: number;
  warehouseId: number;
  employeeId: number;
  purchaseDate: Date | null;
  supplierInvoiceNumber: string | null;
  remarks: string | null;
  linesJson: string;
}): Promise<{ PurchaseId: number; TotalAmount: number; Status: PurchaseStatus; PurchaseDate: Date }> {
  const res = await executeProc<{
    PurchaseId: number;
    TotalAmount: number;
    Status: PurchaseStatus;
    PurchaseDate: Date;
  }>('dbo.sp_CreatePurchase', {
    SupplierId: params.supplierId,
    WarehouseId: params.warehouseId,
    EmployeeId: params.employeeId,
    PurchaseDate: params.purchaseDate,
    SupplierInvoiceNumber: params.supplierInvoiceNumber,
    Remarks: params.remarks,
    LinesJson: params.linesJson,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_CreatePurchase returned no result row');
  }
  return row;
}

export async function callSpRecordPurchasePayment(params: {
  purchaseId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  employeeResponsibleId: number;
  paymentDate: Date | null;
  referenceNumber: string | null;
}): Promise<{
  PaymentId: number;
  Amount: number;
  PaidAmount: number;
  DueAmount: number;
  ComputedStatus: PurchaseStatus;
  PaymentDate: Date;
}> {
  const res = await executeProc<{
    PaymentId: number;
    Amount: number;
    PaidAmount: number;
    DueAmount: number;
    ComputedStatus: PurchaseStatus;
    PaymentDate: Date;
  }>('dbo.sp_RecordPayment', {
    EntityType: 'PurchasePayment',
    EntityId: params.purchaseId,
    Amount: params.amount,
    PaymentMethod: params.paymentMethod,
    PaymentDirection: 'Outgoing',
    EmployeeResponsibleId: params.employeeResponsibleId,
    PaymentDate: params.paymentDate,
    ReferenceNumber: params.referenceNumber,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_RecordPayment returned no result row');
  }
  return row;
}

export async function callSpCancelPurchase(params: {
  purchaseId: number;
  employeeResponsibleId: number;
  reason: string | null;
}): Promise<{ PurchaseId: number; Status: PurchaseStatus; CancelledAt: Date }> {
  const res = await executeProc<{
    PurchaseId: number;
    Status: PurchaseStatus;
    CancelledAt: Date;
  }>('dbo.sp_CancelPurchase', {
    PurchaseId: params.purchaseId,
    EmployeeResponsibleId: params.employeeResponsibleId,
    Reason: params.reason,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_CancelPurchase returned no result row');
  }
  return row;
}

export async function updatePurchaseMetadata(
  purchaseId: number,
  updates: {
    purchaseDate?: Date | null;
    supplierInvoiceNumber?: string | null;
    remarks?: string | null;
  },
): Promise<void> {
  const sets: string[] = [];
  const params: SqlParams = { Id: purchaseId };

  if (updates.purchaseDate !== undefined) {
    sets.push('PurchaseDate = @PurchaseDate');
    params.PurchaseDate = updates.purchaseDate ?? new Date();
  }
  if (updates.supplierInvoiceNumber !== undefined) {
    sets.push('SupplierInvoiceNumber = @SupplierInvoiceNumber');
    params.SupplierInvoiceNumber = updates.supplierInvoiceNumber;
  }
  if (updates.remarks !== undefined) {
    sets.push('Remarks = @Remarks');
    params.Remarks = updates.remarks;
  }

  if (sets.length > 0) {
    await query(`UPDATE dbo.Purchase SET ${sets.join(', ')} WHERE PurchaseId = @Id`, params);
  }
}
