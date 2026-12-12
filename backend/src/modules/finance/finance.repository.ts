import { executeProc, query, SqlParams } from '../../db/pool';
import { resolveOrderBy } from '../../utils/pagination';
import type {
  ExpenseCategory,
  ExpenseListQuery,
  PaymentDirection,
  PaymentListQuery,
  PaymentMethod,
  PaymentType,
  UpdateExpenseInput,
  UpdatePaymentInput,
} from './finance.schema';

export interface PaymentRow {
  PaymentId: number;
  Amount: number;
  PaymentMethod: PaymentMethod;
  PaymentDirection: PaymentDirection;
  PaymentDate: Date;
  EmployeeResponsibleId: number;
  EmployeeName: string;
  ReferenceNumber: string | null;
  Type: PaymentType;
  SaleId: number | null;
  PurchaseId: number | null;
  ServiceOrderId: number | null;
}

export interface ExpenseRow {
  ExpenseId: number;
  EmployeeId: number;
  EmployeeName: string;
  ExpenseCategory: ExpenseCategory;
  Amount: number;
  ExpenseDate: Date | null;
  Description: string | null;
  PaymentMethod: PaymentMethod | null;
  ReferenceNumber: string | null;
}

export interface CashFlowBucketRow {
  Period: string;
  CashIn: number;
  CashOutPayments: number;
  CashOutExpenses: number;
}

export interface ProfitSummaryRaw {
  SalesSubtotal: number;
  SalesDiscount: number;
  SalesTax: number;
  SalesRevenue: number;
  EstimatedCogs: number;
  CompletedServiceIncome: number;
  CollectedServicePayments: number;
  TotalExpenses: number;
}

export interface ExpenseCategoryTotalRow {
  ExpenseCategory: ExpenseCategory;
  TotalAmount: number;
  ExpenseCount: number;
}

interface TotalRow {
  Total: number;
}

const PAYMENT_SORT_COLUMNS: Record<string, string> = {
  paymentDate: 'p.PaymentDate',
  paymentId: 'p.PaymentId',
  amount: 'p.Amount',
  type: 'p.Type',
  paymentMethod: 'p.PaymentMethod',
  paymentDirection: 'p.PaymentDirection',
};

const EXPENSE_SORT_COLUMNS: Record<string, string> = {
  expenseDate: 'ex.ExpenseDate',
  expenseId: 'ex.ExpenseId',
  amount: 'ex.Amount',
  expenseCategory: 'ex.ExpenseCategory',
  paymentMethod: 'ex.PaymentMethod',
};

export async function listPayments(
  filters: PaymentListQuery,
): Promise<{ items: PaymentRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.type) {
    conditions.push('p.Type = @Type');
    params.Type = filters.type;
  }
  if (filters.direction) {
    conditions.push('p.PaymentDirection = @Direction');
    params.Direction = filters.direction;
  }
  if (filters.method) {
    conditions.push('p.PaymentMethod = @Method');
    params.Method = filters.method;
  }
  if (filters.employeeId !== undefined) {
    conditions.push('p.EmployeeResponsibleId = @EmployeeId');
    params.EmployeeId = filters.employeeId;
  }
  if (filters.dateFrom) {
    conditions.push('p.PaymentDate >= @DateFrom');
    params.DateFrom = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    conditions.push('p.PaymentDate <= @DateTo');
    params.DateTo = new Date(filters.dateTo);
  }
  if (filters.search) {
    conditions.push(
      '(ISNULL(p.ReferenceNumber, N\'\') LIKE @Search OR (e.FirstName + N\' \' + e.LastName) LIKE @Search OR p.Type LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    PAYMENT_SORT_COLUMNS,
    'p.PaymentDate DESC, p.PaymentId DESC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.Payment p
       INNER JOIN dbo.Employee e ON e.EmployeeId = p.EmployeeResponsibleId
       ${whereClause}`,
      params,
    ),
    query<PaymentRow>(
      `SELECT
         p.PaymentId,
         p.Amount,
         p.PaymentMethod,
         p.PaymentDirection,
         p.PaymentDate,
         p.EmployeeResponsibleId,
         (e.FirstName + N' ' + e.LastName) AS EmployeeName,
         p.ReferenceNumber,
         p.Type,
         sp.SaleId,
         pp.PurchaseId,
         sop.ServiceOrderId
       FROM dbo.Payment p
       INNER JOIN dbo.Employee e ON e.EmployeeId = p.EmployeeResponsibleId
       LEFT JOIN dbo.SalePayment sp ON sp.PaymentId = p.PaymentId
       LEFT JOIN dbo.PurchasePayment pp ON pp.PaymentId = p.PaymentId
       LEFT JOIN dbo.ServiceOrderPayment sop ON sop.PaymentId = p.PaymentId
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

export async function callSpRecordOtherPayment(params: {
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDirection: PaymentDirection;
  employeeResponsibleId: number;
  paymentDate: Date | null;
  referenceNumber: string | null;
}): Promise<{ PaymentId: number }> {
  const res = await executeProc<{ PaymentId: number }>('dbo.sp_RecordPayment', {
    EntityType: 'Other',
    EntityId: null,
    Amount: params.amount,
    PaymentMethod: params.paymentMethod,
    PaymentDirection: params.paymentDirection,
    EmployeeResponsibleId: params.employeeResponsibleId,
    PaymentDate: params.paymentDate,
    ReferenceNumber: params.referenceNumber,
  });
  const row = res.recordset[0];
  if (!row) throw new Error('sp_RecordPayment returned no row');
  return row;
}

export async function findPaymentById(id: number): Promise<PaymentRow | null> {
  const res = await query<PaymentRow>(
    `SELECT
       p.PaymentId,
       p.Amount,
       p.PaymentMethod,
       p.PaymentDirection,
       p.PaymentDate,
       p.EmployeeResponsibleId,
       (e.FirstName + N' ' + e.LastName) AS EmployeeName,
       p.ReferenceNumber,
       p.Type,
       sp.SaleId,
       pp.PurchaseId,
       sop.ServiceOrderId
     FROM dbo.Payment p
     INNER JOIN dbo.Employee e ON e.EmployeeId = p.EmployeeResponsibleId
     LEFT JOIN dbo.SalePayment sp ON sp.PaymentId = p.PaymentId
     LEFT JOIN dbo.PurchasePayment pp ON pp.PaymentId = p.PaymentId
     LEFT JOIN dbo.ServiceOrderPayment sop ON sop.PaymentId = p.PaymentId
     WHERE p.PaymentId = @Id`,
    { Id: id },
  );
  return res.recordset[0] ?? null;
}

export async function updatePayment(
  id: number,
  input: UpdatePaymentInput,
): Promise<PaymentRow | null> {
  const sets: string[] = [];
  const params: SqlParams = { Id: id };

  if (input.amount !== undefined) {
    sets.push('Amount = @Amount');
    params.Amount = input.amount;
  }
  if (input.paymentMethod !== undefined) {
    sets.push('PaymentMethod = @PaymentMethod');
    params.PaymentMethod = input.paymentMethod;
  }
  if (input.paymentDirection !== undefined) {
    sets.push('PaymentDirection = @PaymentDirection');
    params.PaymentDirection = input.paymentDirection;
  }
  if (input.paymentDate !== undefined) {
    sets.push('PaymentDate = @PaymentDate');
    params.PaymentDate = input.paymentDate ? new Date(input.paymentDate) : new Date();
  }
  if (input.referenceNumber !== undefined) {
    sets.push('ReferenceNumber = @ReferenceNumber');
    params.ReferenceNumber = input.referenceNumber;
  }

  if (sets.length > 0) {
    await query(`UPDATE dbo.Payment SET ${sets.join(', ')} WHERE PaymentId = @Id`, params);
  }
  return findPaymentById(id);
}

export async function deletePayment(id: number): Promise<void> {
  await query(`DELETE FROM dbo.Payment WHERE PaymentId = @Id`, { Id: id });
}

export async function listExpenses(
  filters: ExpenseListQuery,
): Promise<{ items: ExpenseRow[]; total: number }> {
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.category) {
    conditions.push('ex.ExpenseCategory = @Category');
    params.Category = filters.category;
  }
  if (filters.paymentMethod) {
    conditions.push('ex.PaymentMethod = @PaymentMethod');
    params.PaymentMethod = filters.paymentMethod;
  }
  if (filters.employeeId !== undefined) {
    conditions.push('ex.EmployeeId = @EmployeeId');
    params.EmployeeId = filters.employeeId;
  }
  if (filters.dateFrom) {
    conditions.push('ex.ExpenseDate >= @DateFrom');
    params.DateFrom = new Date(filters.dateFrom);
  }
  if (filters.dateTo) {
    conditions.push('ex.ExpenseDate <= @DateTo');
    params.DateTo = new Date(filters.dateTo);
  }
  if (filters.search) {
    conditions.push(
      '(ISNULL(ex.Description, N\'\') LIKE @Search OR ISNULL(ex.ReferenceNumber, N\'\') LIKE @Search OR ex.ExpenseCategory LIKE @Search)',
    );
    params.Search = `%${filters.search}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(
    filters.sort,
    EXPENSE_SORT_COLUMNS,
    'ex.ExpenseDate DESC, ex.ExpenseId DESC',
  );
  const offset = (filters.page - 1) * filters.pageSize;

  const [countRes, rowsRes] = await Promise.all([
    query<TotalRow>(
      `SELECT COUNT(*) AS Total
       FROM dbo.Expense ex
       INNER JOIN dbo.Employee e ON e.EmployeeId = ex.EmployeeId
       ${whereClause}`,
      params,
    ),
    query<ExpenseRow>(
      `SELECT
         ex.ExpenseId,
         ex.EmployeeId,
         (e.FirstName + N' ' + e.LastName) AS EmployeeName,
         ex.ExpenseCategory,
         ex.Amount,
         ex.ExpenseDate,
         ex.Description,
         ex.PaymentMethod,
         ex.ReferenceNumber
       FROM dbo.Expense ex
       INNER JOIN dbo.Employee e ON e.EmployeeId = ex.EmployeeId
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

export async function findExpenseById(id: number): Promise<ExpenseRow | null> {
  const res = await query<ExpenseRow>(
    `SELECT
       ex.ExpenseId,
       ex.EmployeeId,
       (e.FirstName + N' ' + e.LastName) AS EmployeeName,
       ex.ExpenseCategory,
       ex.Amount,
       ex.ExpenseDate,
       ex.Description,
       ex.PaymentMethod,
       ex.ReferenceNumber
     FROM dbo.Expense ex
     INNER JOIN dbo.Employee e ON e.EmployeeId = ex.EmployeeId
     WHERE ex.ExpenseId = @Id`,
    { Id: id },
  );
  return res.recordset[0] ?? null;
}

export async function createExpense(params: {
  employeeId: number;
  expenseCategory: ExpenseCategory;
  amount: number;
  expenseDate: Date;
  description: string | null;
  paymentMethod: PaymentMethod;
  referenceNumber: string | null;
}): Promise<ExpenseRow> {
  const res = await query<{ ExpenseId: number }>(
    `INSERT INTO dbo.Expense (
       EmployeeId, ExpenseCategory, Amount, ExpenseDate,
       Description, PaymentMethod, ReferenceNumber
     )
     OUTPUT INSERTED.ExpenseId
     VALUES (
       @EmployeeId, @ExpenseCategory, @Amount, @ExpenseDate,
       @Description, @PaymentMethod, @ReferenceNumber
     )`,
    {
      EmployeeId: params.employeeId,
      ExpenseCategory: params.expenseCategory,
      Amount: params.amount,
      ExpenseDate: params.expenseDate,
      Description: params.description,
      PaymentMethod: params.paymentMethod,
      ReferenceNumber: params.referenceNumber,
    },
  );
  const id = res.recordset[0]?.ExpenseId;
  if (!id) throw new Error('Failed to create Expense');
  const created = await findExpenseById(id);
  if (!created) throw new Error('Created expense not found');
  return created;
}

export async function updateExpense(id: number, input: UpdateExpenseInput): Promise<ExpenseRow | null> {
  const sets: string[] = [];
  const params: SqlParams = { Id: id };

  if (input.expenseCategory !== undefined) {
    sets.push('ExpenseCategory = @ExpenseCategory');
    params.ExpenseCategory = input.expenseCategory;
  }
  if (input.amount !== undefined) {
    sets.push('Amount = @Amount');
    params.Amount = input.amount;
  }
  if (input.expenseDate !== undefined) {
    sets.push('ExpenseDate = @ExpenseDate');
    params.ExpenseDate = input.expenseDate ? new Date(input.expenseDate) : null;
  }
  if (input.description !== undefined) {
    sets.push('Description = @Description');
    params.Description = input.description;
  }
  if (input.paymentMethod !== undefined) {
    sets.push('PaymentMethod = @PaymentMethod');
    params.PaymentMethod = input.paymentMethod;
  }
  if (input.referenceNumber !== undefined) {
    sets.push('ReferenceNumber = @ReferenceNumber');
    params.ReferenceNumber = input.referenceNumber;
  }

  if (sets.length > 0) {
    await query(`UPDATE dbo.Expense SET ${sets.join(', ')} WHERE ExpenseId = @Id`, params);
  }
  return findExpenseById(id);
}

export async function deleteExpense(id: number): Promise<void> {
  await query(`DELETE FROM dbo.Expense WHERE ExpenseId = @Id`, { Id: id });
}

export async function getCashFlowSeries(params: {
  from?: Date | null;
  to?: Date | null;
  groupBy: 'day' | 'month';
}): Promise<CashFlowBucketRow[]> {
  const formatPattern = params.groupBy === 'day' ? 'yyyy-MM-dd' : 'yyyy-MM';
  const payConds: string[] = [];
  const expConds: string[] = [];
  const sqlParams: SqlParams = {};

  if (params.from) {
    payConds.push('PaymentDate >= @DateFrom');
    expConds.push('ISNULL(ExpenseDate, SYSUTCDATETIME()) >= @DateFrom');
    sqlParams.DateFrom = params.from;
  }
  if (params.to) {
    payConds.push('PaymentDate <= @DateTo');
    expConds.push('ISNULL(ExpenseDate, SYSUTCDATETIME()) <= @DateTo');
    sqlParams.DateTo = params.to;
  }

  const payWhere = payConds.length > 0 ? `WHERE ${payConds.join(' AND ')}` : '';
  const expWhere = expConds.length > 0 ? `WHERE ${expConds.join(' AND ')}` : '';

  const res = await query<CashFlowBucketRow>(
    `WITH PayBuckets AS (
       SELECT
         FORMAT(PaymentDate, '${formatPattern}') AS Period,
         SUM(CASE WHEN PaymentDirection = N'Incoming' THEN Amount ELSE 0 END) AS CashIn,
         SUM(CASE WHEN PaymentDirection = N'Outgoing' THEN Amount ELSE 0 END) AS CashOutPayments
       FROM dbo.Payment
       ${payWhere}
       GROUP BY FORMAT(PaymentDate, '${formatPattern}')
     ),
     ExpBuckets AS (
       SELECT
         FORMAT(ISNULL(ExpenseDate, SYSUTCDATETIME()), '${formatPattern}') AS Period,
         SUM(Amount) AS CashOutExpenses
       FROM dbo.Expense
       ${expWhere}
       GROUP BY FORMAT(ISNULL(ExpenseDate, SYSUTCDATETIME()), '${formatPattern}')
     ),
     Periods AS (
       SELECT Period FROM PayBuckets
       UNION
       SELECT Period FROM ExpBuckets
     )
     SELECT
       pr.Period,
       ISNULL(pb.CashIn, CAST(0.00 AS DECIMAL(12, 2))) AS CashIn,
       ISNULL(pb.CashOutPayments, CAST(0.00 AS DECIMAL(12, 2))) AS CashOutPayments,
       ISNULL(eb.CashOutExpenses, CAST(0.00 AS DECIMAL(12, 2))) AS CashOutExpenses
     FROM Periods pr
     LEFT JOIN PayBuckets pb ON pb.Period = pr.Period
     LEFT JOIN ExpBuckets eb ON eb.Period = pr.Period
     ORDER BY pr.Period ASC`,
    sqlParams,
  );
  return res.recordset;
}

export async function getProfitSummary(params: {
  from?: Date | null;
  to?: Date | null;
}): Promise<{ summary: ProfitSummaryRaw; categories: ExpenseCategoryTotalRow[] }> {
  const saleConds = [`s.Status = N'Confirmed'`];
  const srvConds = [`so.Status = N'Completed'`];
  const srvPayConds = [`p.Type = N'ServiceOrderPayment'`];
  const expConds: string[] = [];
  const sqlParams: SqlParams = {};

  if (params.from) {
    saleConds.push('s.SaleDate >= @DateFrom');
    srvConds.push('so.OrderDate >= @DateFrom');
    srvPayConds.push('p.PaymentDate >= @DateFrom');
    expConds.push('ISNULL(ex.ExpenseDate, SYSUTCDATETIME()) >= @DateFrom');
    sqlParams.DateFrom = params.from;
  }
  if (params.to) {
    saleConds.push('s.SaleDate <= @DateTo');
    srvConds.push('so.OrderDate <= @DateTo');
    srvPayConds.push('p.PaymentDate <= @DateTo');
    expConds.push('ISNULL(ex.ExpenseDate, SYSUTCDATETIME()) <= @DateTo');
    sqlParams.DateTo = params.to;
  }

  const saleWhere = `WHERE ${saleConds.join(' AND ')}`;
  const srvWhere = `WHERE ${srvConds.join(' AND ')}`;
  const srvPayWhere = `WHERE ${srvPayConds.join(' AND ')}`;
  const expWhere = expConds.length > 0 ? `WHERE ${expConds.join(' AND ')}` : '';

  const [summaryRes, catRes] = await Promise.all([
    query<ProfitSummaryRaw>(
      `WITH LatestProductCost AS (
         SELECT
           pd.ProductId,
           pd.UnitCost,
           ROW_NUMBER() OVER (
             PARTITION BY pd.ProductId
             ORDER BY p.PurchaseDate DESC, pd.PurchaseDetailId DESC
           ) AS rn
         FROM dbo.PurchaseDetail pd
         INNER JOIN dbo.Purchase p ON p.PurchaseId = pd.PurchaseId
         WHERE p.Status <> N'Cancelled'
       ),
       SaleTotals AS (
         SELECT
           ISNULL(SUM(s.Subtotal), CAST(0.00 AS DECIMAL(12, 2))) AS SalesSubtotal,
           ISNULL(SUM(s.DiscountAmount), CAST(0.00 AS DECIMAL(12, 2))) AS SalesDiscount,
           ISNULL(SUM(s.TaxAmount), CAST(0.00 AS DECIMAL(12, 2))) AS SalesTax,
           ISNULL(SUM(s.TotalAmount), CAST(0.00 AS DECIMAL(12, 2))) AS SalesRevenue
         FROM dbo.Sale s
         ${saleWhere}
       ),
       SaleCogs AS (
         SELECT
           ISNULL(SUM(CAST(sd.Quantity AS DECIMAL(12, 2)) * ISNULL(lpc.UnitCost, CAST(0.00 AS DECIMAL(12, 2)))), CAST(0.00 AS DECIMAL(12, 2))) AS EstimatedCogs
         FROM dbo.Sale s
         INNER JOIN dbo.SaleDetail sd ON sd.SaleId = s.SaleId
         LEFT JOIN LatestProductCost lpc ON lpc.ProductId = sd.ProductId AND lpc.rn = 1
         ${saleWhere}
       ),
       ServiceTotals AS (
         SELECT
           ISNULL(SUM(so.ServiceCharges), CAST(0.00 AS DECIMAL(12, 2))) AS CompletedServiceIncome
         FROM dbo.ServiceOrder so
         ${srvWhere}
       ),
       ServicePayments AS (
         SELECT
           ISNULL(SUM(p.Amount), CAST(0.00 AS DECIMAL(12, 2))) AS CollectedServicePayments
         FROM dbo.Payment p
         ${srvPayWhere}
       ),
       ExpenseTotals AS (
         SELECT
           ISNULL(SUM(ex.Amount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalExpenses
         FROM dbo.Expense ex
         ${expWhere}
       )
       SELECT
         st.SalesSubtotal,
         st.SalesDiscount,
         st.SalesTax,
         st.SalesRevenue,
         sc.EstimatedCogs,
         sv.CompletedServiceIncome,
         sp.CollectedServicePayments,
         et.TotalExpenses
       FROM SaleTotals st
       CROSS JOIN SaleCogs sc
       CROSS JOIN ServiceTotals sv
       CROSS JOIN ServicePayments sp
       CROSS JOIN ExpenseTotals et`,
      sqlParams,
    ),
    query<ExpenseCategoryTotalRow>(
      `SELECT
         ex.ExpenseCategory,
         ISNULL(SUM(ex.Amount), CAST(0.00 AS DECIMAL(12, 2))) AS TotalAmount,
         COUNT(*) AS ExpenseCount
       FROM dbo.Expense ex
       ${expWhere}
       GROUP BY ex.ExpenseCategory
       ORDER BY TotalAmount DESC`,
      sqlParams,
    ),
  ]);

  return {
    summary: summaryRes.recordset[0] ?? {
      SalesSubtotal: 0,
      SalesDiscount: 0,
      SalesTax: 0,
      SalesRevenue: 0,
      EstimatedCogs: 0,
      CompletedServiceIncome: 0,
      CollectedServicePayments: 0,
      TotalExpenses: 0,
    },
    categories: catRes.recordset,
  };
}
