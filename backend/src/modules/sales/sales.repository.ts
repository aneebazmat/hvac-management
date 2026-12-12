import { executeProc, query, SqlParams, withTransaction } from '../../db/pool';
import { resolveOrderBy } from '../../utils/pagination';
import type {
  SaleListQuery,
  SalePaymentMethod,
  SaleStatus,
  SaleType,
} from './sales.schema';

export type ComputedPaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Cancelled';

export interface SaleHeaderRow {
  SaleId: number;
  CustomerId: number;
  CustomerName: string;
  CustomerType: string;
  CustomerPhone: string | null;
  CustomerAddress: string | null;
  BusinessName: string | null;
  WarehouseId: number;
  WarehouseName: string;
  EmployeeId: number;
  EmployeeName: string;
  SaleDate: Date;
  SaleType: SaleType;
  Subtotal: number;
  DiscountAmount: number;
  TaxAmount: number;
  TotalAmount: number;
  PaidAmount: number;
  DueAmount: number;
  PaymentStatus: ComputedPaymentStatus;
  Status: SaleStatus;
  Remarks: string | null;
}

export interface SaleLineRow {
  SaleDetailId: number;
  SaleId: number;
  ProductId: number;
  ProductName: string;
  Model: string | null;
  BrandName: string;
  CategoryName: string;
  UnitOfMeasure: string;
  IsSerialTracked: boolean;
  Quantity: number;
  UnitPrice: number;
  Subtotal: number;
}

export interface SoldUnitRow {
  SaleDetailId: number;
  ProductUnitId: number;
  SerialNumber: string;
  UnitStatus: string;
  WarrantyStartDate: Date | null;
  WarrantyEndDate: Date | null;
}

export interface SalePaymentRow {
  PaymentId: number;
  SaleId: number;
  Amount: number;
  PaymentMethod: SalePaymentMethod;
  PaymentDirection: string;
  PaymentDate: Date;
  EmployeeResponsibleId: number;
  EmployeeName: string;
  ReferenceNumber: string | null;
}

interface TotalRow {
  Total: number;
}

const SALE_SORT_COLUMNS: Record<string, string> = {
  saleDate: 's.SaleDate',
  saleId: 's.SaleId',
  customerName: 'c.FirstName',
  warehouseName: 'w.WarehouseName',
  totalAmount: 's.TotalAmount',
  status: 's.Status',
  saleType: 's.SaleType',
};

const SALE_SELECT = `
  SELECT
    s.SaleId,
    s.CustomerId,
    (c.FirstName + N' ' + c.LastName) AS CustomerName,
    c.Type AS CustomerType,
    c.Phone AS CustomerPhone,
    c.Address AS CustomerAddress,
    wsc.BusinessName,
    s.WarehouseId,
    w.WarehouseName,
    s.EmployeeId,
    (e.FirstName + N' ' + e.LastName) AS EmployeeName,
    s.SaleDate,
    s.SaleType,
    s.Subtotal,
    s.DiscountAmount,
    s.TaxAmount,
    s.TotalAmount,
    ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))) AS PaidAmount,
    CASE
      WHEN s.Status = N'Cancelled' THEN CAST(0.00 AS DECIMAL(12, 2))
      ELSE (s.TotalAmount - ISNULL(pay.PaidAmount, CAST(0.00 AS DECIMAL(12, 2))))
    END AS DueAmount,
    CASE
      WHEN s.Status = N'Cancelled' THEN N'Cancelled'
      WHEN ISNULL(pay.PaidAmount, 0) >= s.TotalAmount AND s.TotalAmount > 0 THEN N'Paid'
      WHEN ISNULL(pay.PaidAmount, 0) > 0 THEN N'Partially Paid'
      WHEN s.TotalAmount = 0 AND s.Status = N'Confirmed' THEN N'Paid'
      ELSE N'Unpaid'
    END AS PaymentStatus,
    s.Status,
    s.Remarks
  FROM dbo.Sale s
  INNER JOIN dbo.Customer c ON c.CustomerId = s.CustomerId
  LEFT JOIN dbo.WholeSaleCustomer wsc ON wsc.CustomerId = c.CustomerId
  INNER JOIN dbo.Warehouse w ON w.WarehouseId = s.WarehouseId
  INNER JOIN dbo.Employee e ON e.EmployeeId = s.EmployeeId
  OUTER APPLY (
    SELECT SUM(pm.Amount) AS PaidAmount
    FROM dbo.SalePayment sp
    INNER JOIN dbo.Payment pm ON pm.PaymentId = sp.PaymentId
    WHERE sp.SaleId = s.SaleId
  ) pay
`;

export async function listSales(
  filters: SaleListQuery,
): Promise<{ items: SaleHeaderRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.customerId !== undefined) {
    conditions.push('s.CustomerId = @CustomerId');
    params.CustomerId = filters.customerId;
  }
  if (filters.warehouseId !== undefined) {
    conditions.push('s.WarehouseId = @WarehouseId');
    params.WarehouseId = filters.warehouseId;
  }
  if (filters.status) {
    conditions.push('s.Status = @Status');
    params.Status = filters.status;
  }
  if (filters.saleType) {
    conditions.push('s.SaleType = @SaleType');
    params.SaleType = filters.saleType;
  }
  if (filters.dateFrom) {
    conditions.push('s.SaleDate >= @DateFrom');
    params.DateFrom = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    conditions.push('s.SaleDate <= @DateTo');
    params.DateTo = new Date(filters.dateTo);
  }
  if (filters.search) {
    conditions.push(
      '((c.FirstName + N\' \' + c.LastName) LIKE @Search OR ISNULL(wsc.BusinessName, N\'\') LIKE @Search OR w.WarehouseName LIKE @Search OR ISNULL(s.Remarks, N\'\') LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(filters.sort, SALE_SORT_COLUMNS, 's.SaleDate DESC, s.SaleId DESC');
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.Sale s
       INNER JOIN dbo.Customer c ON c.CustomerId = s.CustomerId
       LEFT JOIN dbo.WholeSaleCustomer wsc ON wsc.CustomerId = c.CustomerId
       INNER JOIN dbo.Warehouse w ON w.WarehouseId = s.WarehouseId
       ${whereClause}`,
      params,
    ),
    query<SaleHeaderRow>(
      `${SALE_SELECT}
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

export async function findSaleHeaderById(id: number): Promise<SaleHeaderRow | null> {
  const res = await query<SaleHeaderRow>(`${SALE_SELECT} WHERE s.SaleId = @Id`, { Id: id });
  return res.recordset[0] ?? null;
}

export async function listSaleLines(saleId: number): Promise<SaleLineRow[]> {
  const res = await query<SaleLineRow>(
    `SELECT
       sd.SaleDetailId,
       sd.SaleId,
       sd.ProductId,
       p.ProductName,
       p.Model,
       b.BrandName,
       c.CategoryName,
       p.UnitOfMeasure,
       p.IsSerialTracked,
       sd.Quantity,
       sd.UnitPrice,
       sd.Subtotal
     FROM dbo.SaleDetail sd
     INNER JOIN dbo.Product p ON p.ProductId = sd.ProductId
     INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
     INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
     WHERE sd.SaleId = @SaleId
     ORDER BY sd.SaleDetailId ASC`,
    { SaleId: saleId },
  );
  return res.recordset;
}

export async function listSoldUnits(saleId: number): Promise<SoldUnitRow[]> {
  const res = await query<SoldUnitRow>(
    `SELECT
       su.SaleDetailId,
       pu.ProductUnitId,
       pu.SerialNumber,
       pu.UnitStatus,
       pu.WarrantyStartDate,
       pu.WarrantyEndDate
     FROM dbo.SoldUnit su
     INNER JOIN dbo.SaleDetail sd ON sd.SaleDetailId = su.SaleDetailId
     INNER JOIN dbo.ProductUnit pu ON pu.ProductUnitId = su.ProductUnitId
     WHERE sd.SaleId = @SaleId
     ORDER BY pu.ProductUnitId ASC`,
    { SaleId: saleId },
  );
  return res.recordset;
}

export async function listSalePayments(saleId: number): Promise<SalePaymentRow[]> {
  const res = await query<SalePaymentRow>(
    `SELECT
       pm.PaymentId,
       sp.SaleId,
       pm.Amount,
       pm.PaymentMethod,
       pm.PaymentDirection,
       pm.PaymentDate,
       pm.EmployeeResponsibleId,
       (e.FirstName + N' ' + e.LastName) AS EmployeeName,
       pm.ReferenceNumber
     FROM dbo.SalePayment sp
     INNER JOIN dbo.Payment pm ON pm.PaymentId = sp.PaymentId
     INNER JOIN dbo.Employee e ON e.EmployeeId = pm.EmployeeResponsibleId
     WHERE sp.SaleId = @SaleId
     ORDER BY pm.PaymentDate DESC, pm.PaymentId DESC`,
    { SaleId: saleId },
  );
  return res.recordset;
}

export async function getCustomerMeta(
  customerId: number,
): Promise<{ CustomerId: number; Type: string; IsActive: boolean } | null> {
  const res = await query<{ CustomerId: number; Type: string; IsActive: boolean }>(
    `SELECT CustomerId, Type, ISNULL(IsActive, 1) AS IsActive
     FROM dbo.Customer
     WHERE CustomerId = @CustomerId`,
    { CustomerId: customerId },
  );
  return res.recordset[0] ?? null;
}

export async function getWarehouseMeta(
  warehouseId: number,
): Promise<{ WarehouseId: number; IsActive: boolean } | null> {
  const res = await query<{ WarehouseId: number; IsActive: boolean }>(
    `SELECT WarehouseId, IsActive FROM dbo.Warehouse WHERE WarehouseId = @WarehouseId`,
    { WarehouseId: warehouseId },
  );
  return res.recordset[0] ?? null;
}

export async function getProductsPricingMeta(productIds: number[]): Promise<
  Array<{
    ProductId: number;
    ProductName: string;
    RetailPrice: number;
    WholeSalePrice: number;
    IsSerialTracked: boolean;
    IsActive: boolean;
  }>
> {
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
    RetailPrice: number;
    WholeSalePrice: number;
    IsSerialTracked: boolean;
    IsActive: boolean;
  }>(
    `SELECT ProductId, ProductName, RetailPrice, WholeSalePrice, IsSerialTracked, IsActive
     FROM dbo.Product
     WHERE ProductId IN (${placeholders.join(', ')})`,
    params,
  );
  return res.recordset;
}

export interface PreparedSalePayload {
  customerId: number;
  warehouseId: number;
  employeeId: number;
  saleDate: Date;
  saleType: SaleType;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  remarks: string | null;
  lines: Array<{
    productId: number;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
}

export async function createDraftSaleTx(payload: PreparedSalePayload): Promise<number> {
  return withTransaction(async (tx) => {
    const headerRes = await tx.query<{ SaleId: number }>(
      `INSERT INTO dbo.Sale (
         CustomerId, WarehouseId, EmployeeId, SaleDate, SaleType,
         Subtotal, DiscountAmount, TaxAmount, TotalAmount, Status, Remarks
       )
       OUTPUT INSERTED.SaleId
       VALUES (
         @CustomerId, @WarehouseId, @EmployeeId, @SaleDate, @SaleType,
         @Subtotal, @DiscountAmount, @TaxAmount, @TotalAmount, N'Draft', @Remarks
       )`,
      {
        CustomerId: payload.customerId,
        WarehouseId: payload.warehouseId,
        EmployeeId: payload.employeeId,
        SaleDate: payload.saleDate,
        SaleType: payload.saleType,
        Subtotal: payload.subtotal,
        DiscountAmount: payload.discountAmount,
        TaxAmount: payload.taxAmount,
        TotalAmount: payload.totalAmount,
        Remarks: payload.remarks,
      },
    );

    const saleId = headerRes.recordset[0]?.SaleId;
    if (!saleId) {
      throw new Error('Failed to create Draft sale header');
    }

    for (const line of payload.lines) {
      await tx.query(
        `INSERT INTO dbo.SaleDetail (SaleId, ProductId, Quantity, UnitPrice, Subtotal)
         VALUES (@SaleId, @ProductId, @Quantity, @UnitPrice, @Subtotal)`,
        {
          SaleId: saleId,
          ProductId: line.productId,
          Quantity: line.quantity,
          UnitPrice: line.unitPrice,
          Subtotal: line.subtotal,
        },
      );
    }

    return saleId;
  });
}

export async function replaceDraftSaleTx(saleId: number, payload: PreparedSalePayload): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.query(
      `UPDATE dbo.Sale
       SET CustomerId = @CustomerId,
           WarehouseId = @WarehouseId,
           EmployeeId = @EmployeeId,
           SaleDate = @SaleDate,
           SaleType = @SaleType,
           Subtotal = @Subtotal,
           DiscountAmount = @DiscountAmount,
           TaxAmount = @TaxAmount,
           TotalAmount = @TotalAmount,
           Remarks = @Remarks
       WHERE SaleId = @SaleId AND Status = N'Draft'`,
      {
        SaleId: saleId,
        CustomerId: payload.customerId,
        WarehouseId: payload.warehouseId,
        EmployeeId: payload.employeeId,
        SaleDate: payload.saleDate,
        SaleType: payload.saleType,
        Subtotal: payload.subtotal,
        DiscountAmount: payload.discountAmount,
        TaxAmount: payload.taxAmount,
        TotalAmount: payload.totalAmount,
        Remarks: payload.remarks,
      },
    );

    await tx.query(`DELETE FROM dbo.SaleDetail WHERE SaleId = @SaleId`, { SaleId: saleId });

    for (const line of payload.lines) {
      await tx.query(
        `INSERT INTO dbo.SaleDetail (SaleId, ProductId, Quantity, UnitPrice, Subtotal)
         VALUES (@SaleId, @ProductId, @Quantity, @UnitPrice, @Subtotal)`,
        {
          SaleId: saleId,
          ProductId: line.productId,
          Quantity: line.quantity,
          UnitPrice: line.unitPrice,
          Subtotal: line.subtotal,
        },
      );
    }
  });
}

export async function callSpConfirmSale(params: {
  saleId: number;
  employeeResponsibleId: number;
  serialSelectionsJson: string | null;
}): Promise<{ SaleId: number; Status: SaleStatus; ConfirmedAt: Date }> {
  const res = await executeProc<{
    SaleId: number;
    Status: SaleStatus;
    ConfirmedAt: Date;
  }>('dbo.sp_ConfirmSale', {
    SaleId: params.saleId,
    EmployeeResponsibleId: params.employeeResponsibleId,
    SerialSelectionsJson: params.serialSelectionsJson,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_ConfirmSale returned no result row');
  }
  return row;
}

export async function callSpCancelSale(params: {
  saleId: number;
  employeeResponsibleId: number;
  reason: string | null;
}): Promise<{ SaleId: number; Status: SaleStatus; CancelledAt: Date }> {
  const res = await executeProc<{
    SaleId: number;
    Status: SaleStatus;
    CancelledAt: Date;
  }>('dbo.sp_CancelSale', {
    SaleId: params.saleId,
    EmployeeResponsibleId: params.employeeResponsibleId,
    Reason: params.reason,
  });
  const row = res.recordset[0];
  if (!row) {
    throw new Error('sp_CancelSale returned no result row');
  }
  return row;
}

export async function callSpRecordSalePayment(params: {
  saleId: number;
  amount: number;
  paymentMethod: SalePaymentMethod;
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
    EntityType: 'SalePayment',
    EntityId: params.saleId,
    Amount: params.amount,
    PaymentMethod: params.paymentMethod,
    PaymentDirection: 'Incoming',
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

export async function deleteDraftSaleTx(saleId: number): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.query(`DELETE FROM dbo.SaleDetail WHERE SaleId = @saleId`, { saleId });
    await tx.query(`DELETE FROM dbo.Sale WHERE SaleId = @saleId`, { saleId });
  });
}
