import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as service from './sales.service';
import type {
  CancelSaleInput,
  ConfirmSaleInput,
  CreateSaleInput,
  RecordSalePaymentInput,
  SaleListQuery,
  UpdateSaleInput,
} from './sales.schema';

export async function listSalesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listSales(req.query as unknown as SaleListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getSaleByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const detail = await service.getSaleById(Number(req.params.id), req.user);
    sendSuccess(res, detail);
  } catch (err) {
    next(err);
  }
}

export async function createSaleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await service.createDraftSale(
      req.body as CreateSaleInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateSaleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.updateDraftSale(
      Number(req.params.id),
      req.body as UpdateSaleInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function confirmSaleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const confirmed = await service.confirmSale(
      Number(req.params.id),
      req.body as ConfirmSaleInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, confirmed);
  } catch (err) {
    next(err);
  }
}

export async function cancelSaleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const cancelled = await service.cancelSale(
      Number(req.params.id),
      req.body as CancelSaleInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, cancelled);
  } catch (err) {
    next(err);
  }
}

export async function recordSalePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.recordSalePayment(
      Number(req.params.id),
      req.body as RecordSalePaymentInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function deleteSaleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    await service.deleteDraftSale(id);
    sendSuccess(res, { deleted: true, saleId: id });
  } catch (err) {
    next(err);
  }
}
