import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as service from './purchases.service';
import type {
  CancelPurchaseInput,
  CreatePurchaseInput,
  PurchaseListQuery,
  RecordPurchasePaymentInput,
  UpdatePurchaseInput,
} from './purchases.schema';

export async function listPurchasesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listPurchases(req.query as unknown as PurchaseListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function listSupplierPayablesHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listSupplierPayables();
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getPurchaseByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const detail = await service.getPurchaseById(Number(req.params.id), req.user);
    sendSuccess(res, detail);
  } catch (err) {
    next(err);
  }
}

export async function createPurchaseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await service.createPurchase(
      req.body as CreatePurchaseInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updatePurchaseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.updatePurchase(
      Number(req.params.id),
      req.body as UpdatePurchaseInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function recordPurchasePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.recordPurchasePayment(
      Number(req.params.id),
      req.body as RecordPurchasePaymentInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function cancelPurchaseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const cancelled = await service.cancelPurchase(
      Number(req.params.id),
      req.body as CancelPurchaseInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, cancelled);
  } catch (err) {
    next(err);
  }
}
