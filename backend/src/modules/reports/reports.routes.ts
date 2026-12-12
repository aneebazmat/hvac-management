import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  getDashboardHandler,
  getNamedReportHandler,
  listReportsCatalogHandler,
} from './reports.controller';
import {
  dashboardQuerySchema,
  reportFilterQuerySchema,
  reportKeyParamSchema,
} from './reports.schema';

const allStaff = authorizeRoles(
  'Administrator',
  'Manager',
  'Sales Staff',
  'InventoryStaff',
  'Technician',
);

export const dashboardRouter = Router();
export const reportsRouter = Router();

dashboardRouter.use(authenticate, allStaff);
reportsRouter.use(authenticate, allStaff);

dashboardRouter.get('/', validate({ query: dashboardQuerySchema }), getDashboardHandler);

reportsRouter.get('/', listReportsCatalogHandler);
reportsRouter.get(
  '/:key',
  validate({ params: reportKeyParamSchema, query: reportFilterQuerySchema }),
  getNamedReportHandler,
);
