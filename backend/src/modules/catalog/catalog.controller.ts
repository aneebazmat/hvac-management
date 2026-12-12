import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as catalogService from './catalog.service';
import type {
  CreateBrandInput,
  CreateCategoryInput,
  CreateProductInput,
  LookupListQuery,
  ProductListQuery,
  UpdateBrandInput,
  UpdateCategoryInput,
  UpdateProductInput,
} from './catalog.schema';

// Brands
export async function listBrandsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await catalogService.listBrands(req.query as unknown as LookupListQuery);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getBrandByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const brand = await catalogService.getBrandById(Number(req.params.id));
    sendSuccess(res, brand);
  } catch (err) {
    next(err);
  }
}

export async function createBrandHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const brand = await catalogService.createBrand(req.body as CreateBrandInput);
    sendSuccess(res, brand, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateBrandHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const brand = await catalogService.updateBrand(
      Number(req.params.id),
      req.body as UpdateBrandInput,
    );
    sendSuccess(res, brand);
  } catch (err) {
    next(err);
  }
}

export async function deactivateBrandHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await catalogService.deleteBrandPermanent(id);
      sendSuccess(res, { deleted: true, brandId: id });
      return;
    }
    const brand = await catalogService.deactivateBrand(id);
    sendSuccess(res, brand);
  } catch (err) {
    next(err);
  }
}

// Categories
export async function listCategoriesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await catalogService.listCategories(req.query as unknown as LookupListQuery);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getCategoryByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await catalogService.getCategoryById(Number(req.params.id));
    sendSuccess(res, category);
  } catch (err) {
    next(err);
  }
}

export async function createCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await catalogService.createCategory(req.body as CreateCategoryInput);
    sendSuccess(res, category, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const category = await catalogService.updateCategory(
      Number(req.params.id),
      req.body as UpdateCategoryInput,
    );
    sendSuccess(res, category);
  } catch (err) {
    next(err);
  }
}

export async function deactivateCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await catalogService.deleteCategoryPermanent(id);
      sendSuccess(res, { deleted: true, categoryId: id });
      return;
    }
    const category = await catalogService.deactivateCategory(id);
    sendSuccess(res, category);
  } catch (err) {
    next(err);
  }
}

// Products
export async function listProductsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await catalogService.listProducts(req.query as unknown as ProductListQuery);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getProductByIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await catalogService.getProductById(Number(req.params.id));
    sendSuccess(res, product);
  } catch (err) {
    next(err);
  }
}

export async function createProductHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await catalogService.createProduct(req.body as CreateProductInput);
    sendSuccess(res, product, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateProductHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await catalogService.updateProduct(
      Number(req.params.id),
      req.body as UpdateProductInput,
    );
    sendSuccess(res, product);
  } catch (err) {
    next(err);
  }
}

export async function deactivateProductHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (req.query.permanent === 'true') {
      await catalogService.deleteProductPermanent(id);
      sendSuccess(res, { deleted: true, productId: id });
      return;
    }
    await catalogService.deactivateProduct(id);
    sendSuccess(res, { deactivated: true });
  } catch (err) {
    next(err);
  }
}

export async function activateProductHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await catalogService.activateProduct(Number(req.params.id));
    sendSuccess(res, product);
  } catch (err) {
    next(err);
  }
}
