import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createCustomerHandler,
  deactivateCustomerHandler,
  getCustomerByIdHandler,
  listCustomersHandler,
  updateCustomerHandler,
} from './customers.controller';
import {
  createCustomerSchema,
  customerIdParamSchema,
  customerListQuerySchema,
  updateCustomerSchema,
} from './customers.schema';

export const customersRouter = Router();
customersRouter.use(authenticate);

customersRouter.get(
  '/',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff', 'Technician'),
  validate({ query: customerListQuerySchema }),
  listCustomersHandler,
);
customersRouter.get(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff', 'Technician'),
  validate({ params: customerIdParamSchema }),
  getCustomerByIdHandler,
);
customersRouter.post(
  '/',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff'),
  validate({ body: createCustomerSchema }),
  createCustomerHandler,
);
customersRouter.patch(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff'),
  validate({ params: customerIdParamSchema, body: updateCustomerSchema }),
  updateCustomerHandler,
);
customersRouter.delete(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff'),
  validate({ params: customerIdParamSchema }),
  deactivateCustomerHandler,
);
