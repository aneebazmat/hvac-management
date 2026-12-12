import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createWarehouseHandler,
  deactivateWarehouseHandler,
  getWarehouseByIdHandler,
  listWarehousesHandler,
  updateWarehouseHandler,
} from './warehouses.controller';
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  warehouseIdParamSchema,
  warehouseListQuerySchema,
} from './warehouses.schema';

export const warehousesRouter = Router();
warehousesRouter.use(authenticate);

warehousesRouter.get(
  '/',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'),
  validate({ query: warehouseListQuerySchema }),
  listWarehousesHandler,
);
warehousesRouter.get(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'Sales Staff', 'InventoryStaff', 'Technician'),
  validate({ params: warehouseIdParamSchema }),
  getWarehouseByIdHandler,
);
warehousesRouter.post(
  '/',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ body: createWarehouseSchema }),
  createWarehouseHandler,
);
warehousesRouter.patch(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ params: warehouseIdParamSchema, body: updateWarehouseSchema }),
  updateWarehouseHandler,
);
warehousesRouter.delete(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ params: warehouseIdParamSchema }),
  deactivateWarehouseHandler,
);
