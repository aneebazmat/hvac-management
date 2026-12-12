import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as service from './services.service';
import type {
  AssignTechniciansInput,
  CancelServiceOrderInput,
  CreateServiceOrderInput,
  ReassignAssignmentInput,
  RecordServicePaymentInput,
  ServiceOrderListQuery,
  ServiceTypeListQuery,
  UpdateAssignmentStatusInput,
  UpdateServiceOrderInput,
  UpdateServiceTypeInput,
} from './services.schema';

export async function listServiceTypesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await service.listServiceTypes(req.query as unknown as ServiceTypeListQuery);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
}

export async function updateServiceTypeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.updateServiceType(
      Number(req.params.id),
      req.body as UpdateServiceTypeInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function listServiceOrdersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.listServiceOrders(
      req.query as unknown as ServiceOrderListQuery,
      req.user,
    );
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function listTechnicianWorkloadsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await service.listTechnicianWorkloads();
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getServiceOrderByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const detail = await service.getServiceOrderById(Number(req.params.id), req.user);
    sendSuccess(res, detail);
  } catch (err) {
    next(err);
  }
}

export async function createServiceOrderHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const created = await service.createServiceOrder(
      req.body as CreateServiceOrderInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateServiceOrderHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.updateServiceOrder(
      Number(req.params.id),
      req.body as UpdateServiceOrderInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function assignTechniciansHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.assignTechnicians(
      Number(req.params.id),
      req.body as AssignTechniciansInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function cancelServiceOrderHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const cancelled = await service.cancelServiceOrder(
      Number(req.params.id),
      req.body as CancelServiceOrderInput,
    );
    sendSuccess(res, cancelled);
  } catch (err) {
    next(err);
  }
}

export async function recordServicePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.recordServicePayment(
      Number(req.params.id),
      req.body as RecordServicePaymentInput,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function reassignAssignmentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const updated = await service.reassignAssignment(
      Number(req.params.id),
      req.body as ReassignAssignmentInput,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function updateAssignmentStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const updated = await service.updateAssignmentStatus(
      Number(req.params.id),
      req.body as UpdateAssignmentStatusInput,
      req.user,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function deleteServiceOrderHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    await service.deleteServiceOrder(id);
    sendSuccess(res, { deleted: true, serviceOrderId: id });
  } catch (err) {
    next(err);
  }
}
