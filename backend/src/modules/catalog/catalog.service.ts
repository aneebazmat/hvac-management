import { BusinessRuleError, NotFoundError, ValidationError } from '../../utils/appError';
import { getProductImageMap, getProductImageUrl, setProductImage } from '../media/media.service';
import * as catalogRepo from './catalog.repository';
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
export async function listBrands(query: LookupListQuery) {
  return catalogRepo.listBrands(query);
}

export async function getBrandById(brandId: number) {
  const brand = await catalogRepo.findBrandById(brandId);
  if (!brand) throw new NotFoundError('Brand not found');
  return brand;
}

export async function createBrand(input: CreateBrandInput) {
  return catalogRepo.createBrand(input);
}

export async function updateBrand(brandId: number, input: UpdateBrandInput) {
  const existing = await getBrandById(brandId);
  return catalogRepo.updateBrand(brandId, input, existing);
}

export async function deactivateBrand(brandId: number) {
  const existing = await getBrandById(brandId);
  return catalogRepo.updateBrand(brandId, { isActive: false }, existing);
}

export async function deleteBrandPermanent(brandId: number) {
  await getBrandById(brandId);
  await catalogRepo.deleteBrandPermanent(brandId);
}

// Categories
export async function listCategories(query: LookupListQuery) {
  return catalogRepo.listCategories(query);
}

export async function getCategoryById(categoryId: number) {
  const category = await catalogRepo.findCategoryById(categoryId);
  if (!category) throw new NotFoundError('Category not found');
  return category;
}

export async function createCategory(input: CreateCategoryInput) {
  return catalogRepo.createCategory(input);
}

export async function updateCategory(categoryId: number, input: UpdateCategoryInput) {
  const existing = await getCategoryById(categoryId);
  return catalogRepo.updateCategory(categoryId, input, existing);
}

export async function deactivateCategory(categoryId: number) {
  const existing = await getCategoryById(categoryId);
  return catalogRepo.updateCategory(categoryId, { isActive: false }, existing);
}

export async function deleteCategoryPermanent(categoryId: number) {
  await getCategoryById(categoryId);
  await catalogRepo.deleteCategoryPermanent(categoryId);
}

// Products
export async function listProducts(query: ProductListQuery) {
  const result = await catalogRepo.listProducts(query);
  if (result.items.length === 0) {
    return {
      ...result,
      items: [],
    };
  }
  const imageMap = await getProductImageMap();
  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      imageUrl: imageMap[String(item.productId)] ?? null,
    })),
  };
}

export async function getProductById(productId: number) {
  const product = await catalogRepo.findProductById(productId);
  if (!product) throw new NotFoundError('Product not found');
  const imageUrl = await getProductImageUrl(productId);
  return {
    ...product,
    imageUrl,
  };
}

export async function createProduct(input: CreateProductInput) {
  const [brand, category] = await Promise.all([
    catalogRepo.findBrandById(input.brandId),
    catalogRepo.findCategoryById(input.categoryId),
  ]);

  if (!brand || !brand.isActive) {
    throw new ValidationError('Selected brand does not exist or is inactive');
  }
  if (!category || !category.isActive) {
    throw new ValidationError('Selected category does not exist or is inactive');
  }

  const created = await catalogRepo.createProduct(input);
  if (input.imageUrl) {
    await setProductImage(created.productId, input.imageUrl);
  }
  return {
    ...created,
    imageUrl: input.imageUrl ?? null,
  };
}

export async function updateProduct(productId: number, input: UpdateProductInput) {
  const existing = await getProductById(productId);

  if (input.kind !== existing.kind) {
    throw new BusinessRuleError(
      `Product kind cannot be changed after creation (current: ${existing.kind})`,
    );
  }

  if (input.brandId !== existing.brandId) {
    const brand = await catalogRepo.findBrandById(input.brandId);
    if (!brand || !brand.isActive) {
      throw new ValidationError('Selected brand does not exist or is inactive');
    }
  }
  if (input.categoryId !== existing.categoryId) {
    const category = await catalogRepo.findCategoryById(input.categoryId);
    if (!category || !category.isActive) {
      throw new ValidationError('Selected category does not exist or is inactive');
    }
  }

  const updated = await catalogRepo.updateProduct(productId, input, existing);
  if (input.imageUrl !== undefined) {
    await setProductImage(productId, input.imageUrl);
  }
  return {
    ...updated,
    imageUrl: input.imageUrl !== undefined ? input.imageUrl : existing.imageUrl,
  };
}

export async function deactivateProduct(productId: number) {
  await getProductById(productId);
  await catalogRepo.deactivateProduct(productId);
}

export async function activateProduct(productId: number) {
  await getProductById(productId);
  await catalogRepo.setProductActive(productId, true);
  return getProductById(productId);
}

export async function deleteProductPermanent(productId: number) {
  await getProductById(productId);
  await catalogRepo.deleteProductPermanent(productId);
  await setProductImage(productId, null);
}
