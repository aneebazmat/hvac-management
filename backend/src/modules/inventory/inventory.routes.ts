import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  adjustStockHandler,
  createProductUnitHandler,
  getProductUnitHandler,
  listInventoryHandler,
  listProductUnitsHandler,
  listStockMovementsHandler,
  transferStockHandler,
  updateMinStockHandler,
  updateProductUnitHandler,
} from './inventory.controller';
import {
  adjustStockSchema,
  createProductUnitSchema,
  inventoryIdParamSchema,
  inventoryListQuerySchema,
  productUnitListQuerySchema,
  stockMovementListQuerySchema,
  transferStockSchema,
  unitIdParamSchema,
  updateMinStockSchema,
  updateProductUnitSchema,
} from './inventory.schema';

const allStaffReaders = authorizeRoles(
  'Administrator',
  'Manager',
  'Sales Staff',
  'InventoryStaff',
  'Technician',
);
const inventoryWriters = authorizeRoles('Administrator', 'Manager', 'InventoryStaff');

export const inventoryRouter = Router();
export const stockMovementsRouter = Router();
export const productUnitsRouter = Router();

inventoryRouter.use(authenticate);
stockMovementsRouter.use(authenticate);
productUnitsRouter.use(authenticate);

inventoryRouter.get(
  '/',
  allStaffReaders,
  validate({ query: inventoryListQuerySchema }),
  listInventoryHandler,
);
inventoryRouter.put(
  '/:id/min-stock',
  inventoryWriters,
  validate({ params: inventoryIdParamSchema, body: updateMinStockSchema }),
  updateMinStockHandler,
);
inventoryRouter.post(
  '/adjustments',
  inventoryWriters,
  validate({ body: adjustStockSchema }),
  adjustStockHandler,
);
inventoryRouter.post(
  '/transfers',
  inventoryWriters,
  validate({ body: transferStockSchema }),
  transferStockHandler,
);

stockMovementsRouter.get(
  '/',
  allStaffReaders,
  validate({ query: stockMovementListQuerySchema }),
  listStockMovementsHandler,
);

productUnitsRouter.get(
  '/',
  allStaffReaders,
  validate({ query: productUnitListQuerySchema }),
  listProductUnitsHandler,
);
productUnitsRouter.get(
  '/:id',
  allStaffReaders,
  validate({ params: unitIdParamSchema }),
  getProductUnitHandler,
);
productUnitsRouter.post(
  '/',
  inventoryWriters,
  validate({ body: createProductUnitSchema }),
  createProductUnitHandler,
);
productUnitsRouter.patch(
  '/:id',
  inventoryWriters,
  validate({ params: unitIdParamSchema, body: updateProductUnitSchema }),
  updateProductUnitHandler,
);
