import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as customersService from './customers.service';
import type {
  CreateCustomerInput,
  CustomerListQuery,
  UpdateCustomerInput,
} from './customers.schema';

export async function listCustomersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await customersService.listCustomers(
      req.query as unknown as CustomerListQuery,
      req.user,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getCustomerByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const customer = await customersService.getCustomerById(Number(req.params.id), req.user);
    sendSuccess(res, customer);
  } catch (err) {
    next(err);
  }
}

export async function createCustomerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await customersService.createCustomer(req.body as CreateCustomerInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateCustomerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await customersService.updateCustomer(
      Number(req.params.id),
      req.body as UpdateCustomerInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function deactivateCustomerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await customersService.deleteCustomerPermanent(id);
      sendSuccess(res, { deleted: true, customerId: id });
      return;
    }
    await customersService.deactivateCustomer(id);
    sendSuccess(res, { deactivated: true });
  } catch (err) {
    next(err);
  }
}
