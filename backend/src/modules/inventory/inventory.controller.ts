import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as service from './inventory.service';
import type {
  AdjustStockInput,
  CreateProductUnitInput,
  InventoryListQuery,
  ProductUnitListQuery,
  StockMovementListQuery,
  TransferStockInput,
  UpdateMinStockInput,
  UpdateProductUnitInput,
} from './inventory.schema';

export async function listInventoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listInventory(req.query as unknown as InventoryListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function updateMinStockHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const updated = await service.updateMinStock(id, req.body as UpdateMinStockInput);
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function adjustStockHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.adjustStock(
      req.body as AdjustStockInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function transferStockHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.transferStock(
      req.body as TransferStockInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function listStockMovementsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listStockMovements(req.query as unknown as StockMovementListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function listProductUnitsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listProductUnits(req.query as unknown as ProductUnitListQuery);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getProductUnitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const unit = await service.getProductUnitDetail(id);
    sendSuccess(res, unit);
  } catch (err) {
    next(err);
  }
}

export async function createProductUnitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await service.createProductUnit(req.body as CreateProductUnitInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateProductUnitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const updated = await service.updateProductUnit(id, req.body as UpdateProductUnitInput);
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}
