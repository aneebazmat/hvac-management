import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createSupplierHandler,
  deactivateSupplierHandler,
  getSupplierByIdHandler,
  listSuppliersHandler,
  updateSupplierHandler,
} from './suppliers.controller';
import {
  createSupplierSchema,
  supplierIdParamSchema,
  supplierListQuerySchema,
  updateSupplierSchema,
} from './suppliers.schema';

export const suppliersRouter = Router();
suppliersRouter.use(authenticate, authorizeRoles('Administrator', 'Manager', 'InventoryStaff'));

suppliersRouter.get('/', validate({ query: supplierListQuerySchema }), listSuppliersHandler);
suppliersRouter.get('/:id', validate({ params: supplierIdParamSchema }), getSupplierByIdHandler);
suppliersRouter.post('/', validate({ body: createSupplierSchema }), createSupplierHandler);
suppliersRouter.patch(
  '/:id',
  validate({ params: supplierIdParamSchema, body: updateSupplierSchema }),
  updateSupplierHandler,
);
suppliersRouter.delete(
  '/:id',
  validate({ params: supplierIdParamSchema }),
  deactivateSupplierHandler,
);
