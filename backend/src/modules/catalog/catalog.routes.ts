import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  activateProductHandler,
  createBrandHandler,
  createCategoryHandler,
  createProductHandler,
  deactivateBrandHandler,
  deactivateCategoryHandler,
  deactivateProductHandler,
  getBrandByIdHandler,
  getCategoryByIdHandler,
  getProductByIdHandler,
  listBrandsHandler,
  listCategoriesHandler,
  listProductsHandler,
  updateBrandHandler,
  updateCategoryHandler,
  updateProductHandler,
} from './catalog.controller';
import {
  createBrandSchema,
  createCategorySchema,
  createProductSchema,
  idParamSchema,
  lookupListQuerySchema,
  productListQuerySchema,
  updateBrandSchema,
  updateCategorySchema,
  updateProductSchema,
} from './catalog.schema';

const catalogWriters = authorizeRoles('Administrator', 'Manager', 'InventoryStaff');

export const brandsRouter = Router();
brandsRouter.get('/', validate({ query: lookupListQuerySchema }), listBrandsHandler);
brandsRouter.get('/:id', validate({ params: idParamSchema }), getBrandByIdHandler);
brandsRouter.post('/', authenticate, catalogWriters, validate({ body: createBrandSchema }), createBrandHandler);
brandsRouter.patch(
  '/:id',
  authenticate,
  catalogWriters,
  validate({ params: idParamSchema, body: updateBrandSchema }),
  updateBrandHandler,
);
brandsRouter.delete('/:id', authenticate, catalogWriters, validate({ params: idParamSchema }), deactivateBrandHandler);

export const categoriesRouter = Router();
categoriesRouter.get('/', validate({ query: lookupListQuerySchema }), listCategoriesHandler);
categoriesRouter.get('/:id', validate({ params: idParamSchema }), getCategoryByIdHandler);
categoriesRouter.post(
  '/',
  authenticate,
  catalogWriters,
  validate({ body: createCategorySchema }),
  createCategoryHandler,
);
categoriesRouter.patch(
  '/:id',
  authenticate,
  catalogWriters,
  validate({ params: idParamSchema, body: updateCategorySchema }),
  updateCategoryHandler,
);
categoriesRouter.delete(
  '/:id',
  authenticate,
  catalogWriters,
  validate({ params: idParamSchema }),
  deactivateCategoryHandler,
);

export const productsRouter = Router();
productsRouter.get('/', validate({ query: productListQuerySchema }), listProductsHandler);
productsRouter.get('/:id', validate({ params: idParamSchema }), getProductByIdHandler);
productsRouter.post('/', authenticate, catalogWriters, validate({ body: createProductSchema }), createProductHandler);
productsRouter.patch(
  '/:id',
  authenticate,
  catalogWriters,
  validate({ params: idParamSchema, body: updateProductSchema }),
  updateProductHandler,
);
productsRouter.patch(
  '/:id/activate',
  authenticate,
  catalogWriters,
  validate({ params: idParamSchema }),
  activateProductHandler,
);
productsRouter.delete(
  '/:id',
  authenticate,
  catalogWriters,
  validate({ params: idParamSchema }),
  deactivateProductHandler,
);
