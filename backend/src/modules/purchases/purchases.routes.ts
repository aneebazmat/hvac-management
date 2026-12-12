import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  cancelPurchaseHandler,
  createPurchaseHandler,
  getPurchaseByIdHandler,
  listPurchasesHandler,
  listSupplierPayablesHandler,
  recordPurchasePaymentHandler,
  updatePurchaseHandler,
} from './purchases.controller';
import {
  cancelPurchaseSchema,
  createPurchaseSchema,
  purchaseIdParamSchema,
  purchaseListQuerySchema,
  recordPurchasePaymentSchema,
  updatePurchaseSchema,
} from './purchases.schema';

export const purchasesRouter = Router();
purchasesRouter.use(authenticate);

purchasesRouter.get(
  '/',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ query: purchaseListQuerySchema }),
  listPurchasesHandler,
);
purchasesRouter.get(
  '/payables',
  authorizeRoles('Administrator', 'Manager'),
  listSupplierPayablesHandler,
);
purchasesRouter.get(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ params: purchaseIdParamSchema }),
  getPurchaseByIdHandler,
);
purchasesRouter.post(
  '/',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ body: createPurchaseSchema }),
  createPurchaseHandler,
);
purchasesRouter.patch(
  '/:id',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ params: purchaseIdParamSchema, body: updatePurchaseSchema }),
  updatePurchaseHandler,
);
purchasesRouter.post(
  '/:id/payments',
  authorizeRoles('Administrator', 'Manager'),
  validate({ params: purchaseIdParamSchema, body: recordPurchasePaymentSchema }),
  recordPurchasePaymentHandler,
);
purchasesRouter.post(
  '/:id/cancel',
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ params: purchaseIdParamSchema, body: cancelPurchaseSchema }),
  cancelPurchaseHandler,
);
