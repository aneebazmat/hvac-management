import { BusinessRuleError, ConflictError, NotFoundError } from '../../utils/appError';
import { buildPaginationMeta, type PaginationMeta } from '../../utils/pagination';
import { resolveResponsibleEmployeeId } from '../inventory/inventory.helper';
import * as repo from './finance.repository';
import type {
  CashFlowQuery,
  CreateExpenseInput,
  CreateOtherPaymentInput,
  ExpenseCategory,
  ExpenseListQuery,
  PaymentDirection,
  PaymentListQuery,
  PaymentMethod,
  PaymentType,
  ProfitSummaryQuery,
  UpdateExpenseInput,
  UpdatePaymentInput,
} from './finance.schema';

export interface PaymentDto {
  paymentId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDirection: PaymentDirection;
  paymentDate: Date;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
  type: PaymentType;
  linkedEntity: {
    kind: 'Sale' | 'Purchase' | 'ServiceOrder' | null;
    id: number | null;
  };
}

export interface ExpenseDto {
  expenseId: number;
  employeeId: number;
  employeeName: string;
  expenseCategory: ExpenseCategory;
  amount: number;
  expenseDate: Date | null;
  description: string | null;
  paymentMethod: PaymentMethod | null;
  referenceNumber: string | null;
}

function roundMoney(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function mapPayment(row: repo.PaymentRow): PaymentDto {
  let kind: PaymentDto['linkedEntity']['kind'] = null;
  let id: number | null = null;
  if (row.SaleId) {
    kind = 'Sale';
    id = row.SaleId;
  } else if (row.PurchaseId) {
    kind = 'Purchase';
    id = row.PurchaseId;
  } else if (row.ServiceOrderId) {
    kind = 'ServiceOrder';
    id = row.ServiceOrderId;
  }

  return {
    paymentId: row.PaymentId,
    amount: Number(row.Amount),
    paymentMethod: row.PaymentMethod,
    paymentDirection: row.PaymentDirection,
    paymentDate: row.PaymentDate,
    employeeResponsibleId: row.EmployeeResponsibleId,
    employeeName: row.EmployeeName,
    referenceNumber: row.ReferenceNumber,
    type: row.Type,
    linkedEntity: { kind, id },
  };
}

function mapExpense(row: repo.ExpenseRow): ExpenseDto {
  return {
    expenseId: row.ExpenseId,
    employeeId: row.EmployeeId,
    employeeName: row.EmployeeName,
    expenseCategory: row.ExpenseCategory,
    amount: Number(row.Amount),
    expenseDate: row.ExpenseDate,
    description: row.Description,
    paymentMethod: row.PaymentMethod,
    referenceNumber: row.ReferenceNumber,
  };
}

export async function listPayments(
  filters: PaymentListQuery,
): Promise<{ items: PaymentDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listPayments(filters);
  return {
    items: items.map(mapPayment),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function createOtherPayment(
  input: CreateOtherPaymentInput,
  authenticatedEmployeeId?: number | null,
): Promise<PaymentDto> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Administrator', 'Manager'],
  );

  const created = await repo.callSpRecordOtherPayment({
    amount: input.amount,
    paymentMethod: input.paymentMethod,
    paymentDirection: input.paymentDirection,
    employeeResponsibleId,
    paymentDate: input.paymentDate ? new Date(input.paymentDate) : null,
    referenceNumber: input.referenceNumber?.trim() ? input.referenceNumber.trim() : null,
  });

  const fetched = await repo.findPaymentById(created.PaymentId);
  if (!fetched) {
    throw new NotFoundError(`Payment ${created.PaymentId} not found`);
  }
  return mapPayment(fetched);
}

export async function updatePayment(id: number, input: UpdatePaymentInput): Promise<PaymentDto> {
  const existing = await repo.findPaymentById(id);
  if (!existing) {
    throw new NotFoundError(`Payment ${id} not found`);
  }

  if (existing.Type !== 'Other' && (input.amount !== undefined || input.paymentDirection !== undefined)) {
    throw new BusinessRuleError(
      'Amount and direction of linked Purchase, Sale, or Service payments cannot be modified here.',
    );
  }

  const updated = await repo.updatePayment(id, {
    ...input,
    referenceNumber:
      input.referenceNumber !== undefined
        ? input.referenceNumber?.trim()
          ? input.referenceNumber.trim()
          : null
        : undefined,
  });
  if (!updated) {
    throw new NotFoundError(`Payment ${id} not found`);
  }
  return mapPayment(updated);
}

export async function deletePayment(id: number): Promise<{ deleted: true; paymentId: number }> {
  const existing = await repo.findPaymentById(id);
  if (!existing) {
    throw new NotFoundError(`Payment ${id} not found`);
  }
  if (existing.Type !== 'Other') {
    throw new ConflictError(
      'Linked Sale, Purchase, or ServiceOrder payments cannot be deleted from Finance.',
    );
  }
  await repo.deletePayment(id);
  return { deleted: true, paymentId: id };
}

export async function listExpenses(
  filters: ExpenseListQuery,
): Promise<{ items: ExpenseDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listExpenses(filters);
  return {
    items: items.map(mapExpense),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function createExpense(
  input: CreateExpenseInput,
  authenticatedEmployeeId?: number | null,
): Promise<ExpenseDto> {
  const employeeId = await resolveResponsibleEmployeeId(
    input.employeeId,
    authenticatedEmployeeId,
    ['Administrator', 'Manager'],
  );
  const created = await repo.createExpense({
    employeeId,
    expenseCategory: input.expenseCategory,
    amount: input.amount,
    expenseDate: input.expenseDate ? new Date(input.expenseDate) : new Date(),
    description: input.description?.trim() ? input.description.trim() : null,
    paymentMethod: input.paymentMethod,
    referenceNumber: input.referenceNumber?.trim() ? input.referenceNumber.trim() : null,
  });
  return mapExpense(created);
}

export async function updateExpense(id: number, input: UpdateExpenseInput): Promise<ExpenseDto> {
  const existing = await repo.findExpenseById(id);
  if (!existing) {
    throw new NotFoundError(`Expense ${id} not found`);
  }
  const updated = await repo.updateExpense(id, {
    ...input,
    description:
      input.description !== undefined
        ? input.description?.trim()
          ? input.description.trim()
          : null
        : undefined,
    referenceNumber:
      input.referenceNumber !== undefined
        ? input.referenceNumber?.trim()
          ? input.referenceNumber.trim()
          : null
        : undefined,
  });
  if (!updated) {
    throw new NotFoundError(`Expense ${id} not found`);
  }
  return mapExpense(updated);
}

export async function deleteExpense(id: number): Promise<{ deleted: true; expenseId: number }> {
  const existing = await repo.findExpenseById(id);
  if (!existing) {
    throw new NotFoundError(`Expense ${id} not found`);
  }
  await repo.deleteExpense(id);
  return { deleted: true, expenseId: id };
}

export async function getCashFlow(queryParams: CashFlowQuery) {
  const rawSeries = await repo.getCashFlowSeries({
    from: queryParams.from ? new Date(queryParams.from) : null,
    to: queryParams.to ? new Date(queryParams.to) : null,
    groupBy: queryParams.groupBy,
  });

  let totalCashIn = 0;
  let totalOutPayments = 0;
  let totalOutExpenses = 0;

  const series = rawSeries.map((b) => {
    const cashIn = roundMoney(Number(b.CashIn));
    const cashOutPayments = roundMoney(Number(b.CashOutPayments));
    const cashOutExpenses = roundMoney(Number(b.CashOutExpenses));
    const totalCashOut = roundMoney(cashOutPayments + cashOutExpenses);
    const netCashFlow = roundMoney(cashIn - totalCashOut);

    totalCashIn = roundMoney(totalCashIn + cashIn);
    totalOutPayments = roundMoney(totalOutPayments + cashOutPayments);
    totalOutExpenses = roundMoney(totalOutExpenses + cashOutExpenses);

    return {
      period: b.Period,
      cashIn,
      cashOutPayments,
      cashOutExpenses,
      totalCashOut,
      netCashFlow,
    };
  });

  const grandTotalOut = roundMoney(totalOutPayments + totalOutExpenses);

  return {
    groupBy: queryParams.groupBy,
    series,
    totals: {
      cashIn: totalCashIn,
      cashOutPayments: totalOutPayments,
      cashOutExpenses: totalOutExpenses,
      totalCashOut: grandTotalOut,
      netCashFlow: roundMoney(totalCashIn - grandTotalOut),
    },
  };
}

export async function getProfitSummary(queryParams: ProfitSummaryQuery) {
  const { summary, categories } = await repo.getProfitSummary({
    from: queryParams.from ? new Date(queryParams.from) : null,
    to: queryParams.to ? new Date(queryParams.to) : null,
  });

  const salesSubtotal = roundMoney(Number(summary.SalesSubtotal));
  const salesDiscount = roundMoney(Number(summary.SalesDiscount));
  const salesTax = roundMoney(Number(summary.SalesTax));
  const salesRevenue = roundMoney(Number(summary.SalesRevenue));
  const estimatedCogs = roundMoney(Number(summary.EstimatedCogs));
  const estimatedGrossProfit = roundMoney(salesSubtotal - estimatedCogs);
  const completedServiceIncome = roundMoney(Number(summary.CompletedServiceIncome));
  const collectedServicePayments = roundMoney(Number(summary.CollectedServicePayments));
  const totalExpenses = roundMoney(Number(summary.TotalExpenses));
  const estimatedNetProfit = roundMoney(
    estimatedGrossProfit + completedServiceIncome - totalExpenses,
  );

  return {
    isEstimated: true,
    cogsAssumption:
      'Estimated COGS uses the latest non-cancelled PurchaseDetail.UnitCost per ProductId.',
    salesSubtotal,
    salesDiscount,
    salesTax,
    salesRevenue,
    estimatedCogs,
    estimatedGrossProfit,
    completedServiceIncome,
    collectedServicePayments,
    totalExpenses,
    estimatedNetProfit,
    expenseByCategory: categories.map((c) => ({
      expenseCategory: c.ExpenseCategory,
      totalAmount: roundMoney(Number(c.TotalAmount)),
      expenseCount: c.ExpenseCount,
    })),
  };
}
