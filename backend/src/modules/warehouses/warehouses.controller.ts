import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as warehousesService from './warehouses.service';
import type {
  CreateWarehouseInput,
  UpdateWarehouseInput,
  WarehouseListQuery,
} from './warehouses.schema';

export async function listWarehousesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await warehousesService.listWarehouses(
      req.query as unknown as WarehouseListQuery,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getWarehouseByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const warehouse = await warehousesService.getWarehouseById(Number(req.params.id));
    sendSuccess(res, warehouse);
  } catch (err) {
    next(err);
  }
}

export async function createWarehouseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await warehousesService.createWarehouse(req.body as CreateWarehouseInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateWarehouseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await warehousesService.updateWarehouse(
      Number(req.params.id),
      req.body as UpdateWarehouseInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function deactivateWarehouseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await warehousesService.deleteWarehousePermanent(id);
      sendSuccess(res, { deleted: true, warehouseId: id });
      return;
    }
    const updated = await warehousesService.deactivateWarehouse(id);
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}
