import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  createExpenseHandler,
  createOtherPaymentHandler,
  deleteExpenseHandler,
  deletePaymentHandler,
  getCashFlowHandler,
  getProfitSummaryHandler,
  listExpensesHandler,
  listPaymentsHandler,
  updateExpenseHandler,
  updatePaymentHandler,
} from './finance.controller';
import {
  cashFlowQuerySchema,
  createExpenseSchema,
  createOtherPaymentSchema,
  expenseListQuerySchema,
  idParamSchema,
  paymentListQuerySchema,
  profitSummaryQuerySchema,
  updateExpenseSchema,
  updatePaymentSchema,
} from './finance.schema';

const financeGuard = authorizeRoles('Administrator', 'Manager');

export const paymentsRouter = Router();
export const expensesRouter = Router();
export const financeRouter = Router();

paymentsRouter.use(authenticate, financeGuard);
expensesRouter.use(authenticate, financeGuard);
financeRouter.use(authenticate, financeGuard);

paymentsRouter.get('/', validate({ query: paymentListQuerySchema }), listPaymentsHandler);
paymentsRouter.post('/other', validate({ body: createOtherPaymentSchema }), createOtherPaymentHandler);
paymentsRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updatePaymentSchema }),
  updatePaymentHandler,
);
paymentsRouter.delete('/:id', validate({ params: idParamSchema }), deletePaymentHandler);

expensesRouter.get('/', validate({ query: expenseListQuerySchema }), listExpensesHandler);
expensesRouter.post('/', validate({ body: createExpenseSchema }), createExpenseHandler);
expensesRouter.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateExpenseSchema }),
  updateExpenseHandler,
);
expensesRouter.delete('/:id', validate({ params: idParamSchema }), deleteExpenseHandler);

financeRouter.get('/cash-flow', validate({ query: cashFlowQuerySchema }), getCashFlowHandler);
financeRouter.get(
  '/profit-summary',
  validate({ query: profitSummaryQuerySchema }),
  getProfitSummaryHandler,
);
