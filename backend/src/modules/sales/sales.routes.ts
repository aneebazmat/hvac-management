import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  cancelSaleHandler,
  confirmSaleHandler,
  createSaleHandler,
  deleteSaleHandler,
  getSaleByIdHandler,
  listSalesHandler,
  recordSalePaymentHandler,
  updateSaleHandler,
} from './sales.controller';
import {
  cancelSaleSchema,
  confirmSaleSchema,
  createSaleSchema,
  recordSalePaymentSchema,
  saleIdParamSchema,
  saleListQuerySchema,
  updateSaleSchema,
} from './sales.schema';

const salesReaders = authorizeRoles('Administrator', 'Manager', 'Sales Staff', 'InventoryStaff');
const salesWriters = authorizeRoles('Administrator', 'Manager', 'Sales Staff');

export const salesRouter = Router();
salesRouter.use(authenticate);

salesRouter.get('/', salesReaders, validate({ query: saleListQuerySchema }), listSalesHandler);
salesRouter.get('/:id', salesReaders, validate({ params: saleIdParamSchema }), getSaleByIdHandler);
salesRouter.post('/', salesWriters, validate({ body: createSaleSchema }), createSaleHandler);
salesRouter.put(
  '/:id',
  salesWriters,
  validate({ params: saleIdParamSchema, body: updateSaleSchema }),
  updateSaleHandler,
);
salesRouter.post(
  '/:id/confirm',
  salesWriters,
  validate({ params: saleIdParamSchema, body: confirmSaleSchema }),
  confirmSaleHandler,
);
salesRouter.post(
  '/:id/cancel',
  salesWriters,
  validate({ params: saleIdParamSchema, body: cancelSaleSchema }),
  cancelSaleHandler,
);
salesRouter.post(
  '/:id/payments',
  salesWriters,
  validate({ params: saleIdParamSchema, body: recordSalePaymentSchema }),
  recordSalePaymentHandler,
);
salesRouter.delete('/:id', salesWriters, validate({ params: saleIdParamSchema }), deleteSaleHandler);
