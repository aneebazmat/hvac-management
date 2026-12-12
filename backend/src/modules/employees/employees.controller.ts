import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as employeesService from './employees.service';
import type {
  CreateEmployeeInput,
  EmployeeListQuery,
  ResetPasswordInput,
  UpdateEmployeeInput,
} from './employees.schema';

export async function listRolesHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roles = await employeesService.listRoles();
    sendSuccess(res, roles);
  } catch (err) {
    next(err);
  }
}

export async function listEmployeesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await employeesService.listEmployees(
      req.query as unknown as EmployeeListQuery,
    );
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getEmployeeByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = Number(req.params.id);
    const employee = await employeesService.getEmployeeById(id, req.user);
    sendSuccess(res, employee);
  } catch (err) {
    next(err);
  }
}

export async function createEmployeeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await employeesService.createEmployee(req.body as CreateEmployeeInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateEmployeeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = Number(req.params.id);
    const updated = await employeesService.updateEmployee(
      id,
      req.body as UpdateEmployeeInput,
      req.user,
    );
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
}

export async function resetEmployeePasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = Number(req.params.id);
    await employeesService.resetEmployeePassword(id, req.body as ResetPasswordInput);
    sendSuccess(res, { passwordReset: true });
  } catch (err) {
    next(err);
  }
}

export async function deactivateEmployeeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await employeesService.deleteEmployeePermanent(id, req.user);
      sendSuccess(res, { deleted: true, employeeId: id });
      return;
    }
    await employeesService.deactivateEmployee(id, req.user);
    sendSuccess(res, { deactivated: true });
  } catch (err) {
    next(err);
  }
}
