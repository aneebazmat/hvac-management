import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as suppliersService from './suppliers.service';
import type {
  CreateSupplierInput,
  SupplierListQuery,
  UpdateSupplierInput,
} from './suppliers.schema';

export async function listSuppliersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await suppliersService.listSuppliers(req.query as unknown as SupplierListQuery);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getSupplierByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const supplier = await suppliersService.getSupplierById(Number(req.params.id));
    sendSuccess(res, supplier);
  } catch (err) {
    next(err);
  }
}

export async function createSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await suppliersService.createSupplier(req.body as CreateSupplierInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await suppliersService.updateSupplier(
      Number(req.params.id),
      req.body as UpdateSupplierInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function deactivateSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await suppliersService.deleteSupplierPermanent(id);
      sendSuccess(res, { deleted: true, supplierId: id });
      return;
    }
    const updated = await suppliersService.deactivateSupplier(id);
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}
