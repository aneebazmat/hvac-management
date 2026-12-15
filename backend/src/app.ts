import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { requestIdMiddleware } from './middleware/requestId.middleware';
import { httpLoggerMiddleware } from './middleware/httpLogger.middleware';
import { protectCookieAuthenticatedRequests } from './middleware/csrf.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { healthRouter } from './modules/health/health.routes';
import { authRouter } from './modules/auth/auth.routes';
import { employeesRouter, rolesRouter } from './modules/employees/employees.routes';
import { brandsRouter, categoriesRouter, productsRouter } from './modules/catalog/catalog.routes';
import { customersRouter } from './modules/customers/customers.routes';
import { warehousesRouter } from './modules/warehouses/warehouses.routes';
import { suppliersRouter } from './modules/suppliers/suppliers.routes';
import {
  inventoryRouter,
  productUnitsRouter,
  stockMovementsRouter,
} from './modules/inventory/inventory.routes';
import { purchasesRouter } from './modules/purchases/purchases.routes';
import { salesRouter } from './modules/sales/sales.routes';
import {
  assignmentsRouter,
  serviceOrdersRouter,
  serviceTypesRouter,
} from './modules/services/services.routes';
import {
  expensesRouter,
  financeRouter,
  paymentsRouter,
} from './modules/finance/finance.routes';
import { dashboardRouter, reportsRouter } from './modules/reports/reports.routes';
import { shopProfileRouter } from './modules/settings/shopProfile.routes';
import { mediaRouter } from './modules/media/media.routes';
import {
  blogRouter,
  inquiriesRouter,
  publicWebsiteRouter,
} from './modules/website/website.routes';

export function createApp(): express.Express {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(httpLoggerMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later.',
        },
      },
    }),
  );
  app.use(express.json({ limit: '8mb' }));
  app.use(cookieParser());
  app.use(protectCookieAuthenticatedRequests);

  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/roles', rolesRouter);
  app.use('/api/v1/employees', employeesRouter);
  app.use('/api/v1/brands', brandsRouter);
  app.use('/api/v1/categories', categoriesRouter);
  app.use('/api/v1/products', productsRouter);
  app.use('/api/v1/customers', customersRouter);
  app.use('/api/v1/warehouses', warehousesRouter);
  app.use('/api/v1/suppliers', suppliersRouter);
  app.use('/api/v1/inventory', inventoryRouter);
  app.use('/api/v1/stock-movements', stockMovementsRouter);
  app.use('/api/v1/product-units', productUnitsRouter);
  app.use('/api/v1/purchases', purchasesRouter);
  app.use('/api/v1/sales', salesRouter);
  app.use('/api/v1/service-types', serviceTypesRouter);
  app.use('/api/v1/service-orders', serviceOrdersRouter);
  app.use('/api/v1/assignments', assignmentsRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/expenses', expensesRouter);
  app.use('/api/v1/finance', financeRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/shop-profile', shopProfileRouter);
  app.use('/api/v1/media', mediaRouter);
  app.use('/api/v1/blog', blogRouter);
  app.use('/api/v1/inquiries', inquiriesRouter);
  app.use('/api/v1/public', publicWebsiteRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
