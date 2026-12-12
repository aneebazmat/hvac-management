import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  assignTechniciansHandler,
  cancelServiceOrderHandler,
  createServiceOrderHandler,
  deleteServiceOrderHandler,
  getServiceOrderByIdHandler,
  listServiceOrdersHandler,
  listServiceTypesHandler,
  listTechnicianWorkloadsHandler,
  reassignAssignmentHandler,
  recordServicePaymentHandler,
  updateAssignmentStatusHandler,
  updateServiceOrderHandler,
  updateServiceTypeHandler,
} from './services.controller';
import {
  assignTechniciansSchema,
  cancelServiceOrderSchema,
  createServiceOrderSchema,
  idParamSchema,
  reassignAssignmentSchema,
  recordServicePaymentSchema,
  serviceOrderListQuerySchema,
  serviceTypeListQuerySchema,
  updateAssignmentStatusSchema,
  updateServiceOrderSchema,
  updateServiceTypeSchema,
} from './services.schema';

const serviceReaders = authorizeRoles('Administrator', 'Manager', 'Sales Staff', 'Technician');
const serviceDispatchers = authorizeRoles('Administrator', 'Manager', 'Sales Staff');

export const serviceTypesRouter = Router();
export const serviceOrdersRouter = Router();
export const assignmentsRouter = Router();

serviceTypesRouter.get(
  '/',
  validate({ query: serviceTypeListQuerySchema }),
  listServiceTypesHandler,
);
serviceTypesRouter.patch(
  '/:id',
  authenticate,
  authorizeRoles('Administrator', 'Manager'),
  validate({ params: idParamSchema, body: updateServiceTypeSchema }),
  updateServiceTypeHandler,
);

serviceOrdersRouter.use(authenticate);
assignmentsRouter.use(authenticate);

serviceOrdersRouter.get(
  '/',
  serviceReaders,
  validate({ query: serviceOrderListQuerySchema }),
  listServiceOrdersHandler,
);
serviceOrdersRouter.get('/workloads', serviceDispatchers, listTechnicianWorkloadsHandler);
serviceOrdersRouter.get(
  '/:id',
  serviceReaders,
  validate({ params: idParamSchema }),
  getServiceOrderByIdHandler,
);
serviceOrdersRouter.post(
  '/',
  serviceDispatchers,
  validate({ body: createServiceOrderSchema }),
  createServiceOrderHandler,
);
serviceOrdersRouter.put(
  '/:id',
  serviceDispatchers,
  validate({ params: idParamSchema, body: updateServiceOrderSchema }),
  updateServiceOrderHandler,
);
serviceOrdersRouter.post(
  '/:id/assignments',
  serviceDispatchers,
  validate({ params: idParamSchema, body: assignTechniciansSchema }),
  assignTechniciansHandler,
);
serviceOrdersRouter.post(
  '/:id/cancel',
  serviceDispatchers,
  validate({ params: idParamSchema, body: cancelServiceOrderSchema }),
  cancelServiceOrderHandler,
);
serviceOrdersRouter.post(
  '/:id/payments',
  serviceDispatchers,
  validate({ params: idParamSchema, body: recordServicePaymentSchema }),
  recordServicePaymentHandler,
);
serviceOrdersRouter.delete(
  '/:id',
  serviceDispatchers,
  validate({ params: idParamSchema }),
  deleteServiceOrderHandler,
);

assignmentsRouter.post(
  '/:id/reassign',
  serviceDispatchers,
  validate({ params: idParamSchema, body: reassignAssignmentSchema }),
  reassignAssignmentHandler,
);
assignmentsRouter.patch(
  '/:id/status',
  serviceReaders,
  validate({ params: idParamSchema, body: updateAssignmentStatusSchema }),
  updateAssignmentStatusHandler,
);
