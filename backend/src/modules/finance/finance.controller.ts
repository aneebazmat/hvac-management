import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as service from './finance.service';
import type {
  CashFlowQuery,
  CreateExpenseInput,
  CreateOtherPaymentInput,
  ExpenseListQuery,
  PaymentListQuery,
  ProfitSummaryQuery,
  UpdateExpenseInput,
  UpdatePaymentInput,
} from './finance.schema';

export async function listPaymentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listPayments(req.query as unknown as PaymentListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function createOtherPaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await service.createOtherPayment(
      req.body as CreateOtherPaymentInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updatePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.updatePayment(
      Number(req.params.id),
      req.body as UpdatePaymentInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function deletePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.deletePayment(Number(req.params.id));
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function listExpensesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listExpenses(req.query as unknown as ExpenseListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function createExpenseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await service.createExpense(
      req.body as CreateExpenseInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateExpenseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.updateExpense(
      Number(req.params.id),
      req.body as UpdateExpenseInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function deleteExpenseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.deleteExpense(Number(req.params.id));
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getCashFlowHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.getCashFlow(req.query as unknown as CashFlowQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getProfitSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.getProfitSummary(req.query as unknown as ProfitSummaryQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
