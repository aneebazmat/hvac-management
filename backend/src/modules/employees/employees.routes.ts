import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createEmployeeHandler,
  deactivateEmployeeHandler,
  getEmployeeByIdHandler,
  listEmployeesHandler,
  listRolesHandler,
  resetEmployeePasswordHandler,
  updateEmployeeHandler,
} from './employees.controller';
import {
  createEmployeeSchema,
  employeeIdParamSchema,
  employeeListQuerySchema,
  resetPasswordSchema,
  updateEmployeeSchema,
} from './employees.schema';

export const rolesRouter = Router();
rolesRouter.get('/', authenticate, authorizeRoles('Administrator', 'Manager'), listRolesHandler);

export const employeesRouter = Router();
employeesRouter.use(authenticate);

employeesRouter.get(
  '/',
  authorizeRoles('Administrator', 'Manager'),
  validate({ query: employeeListQuerySchema }),
  listEmployeesHandler,
);
employeesRouter.get(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'Technician'),
  validate({ params: employeeIdParamSchema }),
  getEmployeeByIdHandler,
);
employeesRouter.post(
  '/',
  authorizeRoles('Administrator'),
  validate({ body: createEmployeeSchema }),
  createEmployeeHandler,
);
employeesRouter.patch(
  '/:id',
  authorizeRoles('Administrator'),
  validate({ params: employeeIdParamSchema, body: updateEmployeeSchema }),
  updateEmployeeHandler,
);
employeesRouter.patch(
  '/:id/reset-password',
  authorizeRoles('Administrator'),
  validate({ params: employeeIdParamSchema, body: resetPasswordSchema }),
  resetEmployeePasswordHandler,
);
employeesRouter.delete(
  '/:id',
  authorizeRoles('Administrator'),
  validate({ params: employeeIdParamSchema }),
  deactivateEmployeeHandler,
);
