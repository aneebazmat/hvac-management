import { query, withTransaction } from '../../db/pool';
import { ConflictError } from '../../utils/appError';
import { buildPaginationMeta, resolveOrderBy } from '../../utils/pagination';
import { hasAnyLinkedRow } from '../../utils/sqlChecks';
import type {
  ACType,
  CreateBrandInput,
  CreateCategoryInput,
  CreateProductInput,
  LookupListQuery,
  ProductKind,
  ProductListQuery,
  RefrigerantType,
  UpdateBrandInput,
  UpdateCategoryInput,
  UpdateProductInput,
} from './catalog.schema';

export interface BrandRecord {
  brandId: number;
  brandName: string;
  isActive: boolean;
}

export interface CategoryRecord {
  categoryId: number;
  categoryName: string;
  description: string | null;
  isActive: boolean;
}

export interface ProductRecord {
  productId: number;
  categoryId: number;
  categoryName: string;
  brandId: number;
  brandName: string;
  productName: string;
  model: string;
  unitOfMeasure: string;
  retailPrice: number;
  wholeSalePrice: number;
  isSerialTracked: boolean;
  isActive: boolean;
  kind: ProductKind;
  ac?: {
    acType: ACType;
    coolingCapacity: number;
    refrigerantType: RefrigerantType | null;
    isInverter: boolean;
  };
  refrigerator?: {
    storageCapacity: number;
    isInverter: boolean;
  };
  washingMachine?: {
    loadCapacity: number;
    isInverter: boolean;
  };
  microwave?: {
    volumeCapacity: number;
    powerOutputWatts: number;
  };
}

interface RawProductRow {
  ProductId: number;
  CategoryId: number;
  CategoryName: string;
  BrandId: number;
  BrandName: string;
  ProductName: string;
  Model: string;
  UnitOfMeasure: string;
  RetailPrice: number;
  WholeSalePrice: number;
  IsSerialTracked: boolean;
  IsActive: boolean;
  ProductKind: ProductKind;
  ACType: ACType | null;
  CoolingCapacity: number | null;
  RefrigerantType: RefrigerantType | null;
  ACIsInverter: boolean | null;
  StorageCapacity: number | null;
  RefrigeratorIsInverter: boolean | null;
  LoadCapacity: number | null;
  WashingMachineIsInverter: boolean | null;
  VolumeCapacity: number | null;
  PowerOutputWatts: number | null;
}

function mapProductRow(row: RawProductRow): ProductRecord {
  const base: ProductRecord = {
    productId: row.ProductId,
    categoryId: row.CategoryId,
    categoryName: row.CategoryName,
    brandId: row.BrandId,
    brandName: row.BrandName,
    productName: row.ProductName,
    model: row.Model,
    unitOfMeasure: row.UnitOfMeasure,
    retailPrice: Number(row.RetailPrice),
    wholeSalePrice: Number(row.WholeSalePrice),
    isSerialTracked: Boolean(row.IsSerialTracked),
    isActive: Boolean(row.IsActive),
    kind: row.ProductKind,
  };

  if (row.ProductKind === 'AC' && row.ACType !== null && row.CoolingCapacity !== null) {
    base.ac = {
      acType: row.ACType,
      coolingCapacity: Number(row.CoolingCapacity),
      refrigerantType: row.RefrigerantType,
      isInverter: Boolean(row.ACIsInverter),
    };
  } else if (row.ProductKind === 'Refrigerator' && row.StorageCapacity !== null) {
    base.refrigerator = {
      storageCapacity: Number(row.StorageCapacity),
      isInverter: Boolean(row.RefrigeratorIsInverter),
    };
  } else if (row.ProductKind === 'WashingMachine' && row.LoadCapacity !== null) {
    base.washingMachine = {
      loadCapacity: Number(row.LoadCapacity),
      isInverter: Boolean(row.WashingMachineIsInverter),
    };
  } else if (
    row.ProductKind === 'Microwave' &&
    row.VolumeCapacity !== null &&
    row.PowerOutputWatts !== null
  ) {
    base.microwave = {
      volumeCapacity: Number(row.VolumeCapacity),
      powerOutputWatts: Number(row.PowerOutputWatts),
    };
  }

  return base;
}

const BRAND_SORT: Record<string, string> = {
  brandId: 'BrandId',
  brandName: 'BrandName',
  isActive: 'IsActive',
};

export async function listBrands(params: LookupListQuery) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (params.search) {
    conditions.push('BrandName LIKE @search');
    sqlParams.search = `%${params.search}%`;
  }
  if (params.isActive !== undefined) {
    conditions.push('IsActive = @isActive');
    sqlParams.isActive = params.isActive ? 1 : 0;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, BRAND_SORT, 'BrandName ASC');

  const countRes = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total FROM dbo.Brand ${where}`,
    sqlParams,
  );
  const total = countRes.recordset[0]?.Total ?? 0;

  const listRes = await query<{ BrandId: number; BrandName: string; IsActive: boolean }>(
    `SELECT BrandId, BrandName, IsActive
     FROM dbo.Brand
     ${where}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listRes.recordset.map((r) => ({
      brandId: r.BrandId,
      brandName: r.BrandName,
      isActive: Boolean(r.IsActive),
    })),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function findBrandById(brandId: number): Promise<BrandRecord | null> {
  const res = await query<{ BrandId: number; BrandName: string; IsActive: boolean }>(
    `SELECT BrandId, BrandName, IsActive FROM dbo.Brand WHERE BrandId = @brandId`,
    { brandId },
  );
  const row = res.recordset[0];
  if (!row) return null;
  return { brandId: row.BrandId, brandName: row.BrandName, isActive: Boolean(row.IsActive) };
}

export async function createBrand(input: CreateBrandInput): Promise<BrandRecord> {
  const res = await query<{ BrandId: number; BrandName: string; IsActive: boolean }>(
    `INSERT INTO dbo.Brand (BrandName, IsActive)
     OUTPUT INSERTED.BrandId, INSERTED.BrandName, INSERTED.IsActive
     VALUES (@brandName, @isActive)`,
    { brandName: input.brandName, isActive: input.isActive ? 1 : 0 },
  );
  const row = res.recordset[0]!;
  return { brandId: row.BrandId, brandName: row.BrandName, isActive: Boolean(row.IsActive) };
}

export async function updateBrand(
  brandId: number,
  input: UpdateBrandInput,
  existing: BrandRecord,
): Promise<BrandRecord> {
  const res = await query<{ BrandId: number; BrandName: string; IsActive: boolean }>(
    `UPDATE dbo.Brand
     SET BrandName = @brandName, IsActive = @isActive
     OUTPUT INSERTED.BrandId, INSERTED.BrandName, INSERTED.IsActive
     WHERE BrandId = @brandId`,
    {
      brandId,
      brandName: input.brandName ?? existing.brandName,
      isActive: (input.isActive ?? existing.isActive) ? 1 : 0,
    },
  );
  const row = res.recordset[0]!;
  return { brandId: row.BrandId, brandName: row.BrandName, isActive: Boolean(row.IsActive) };
}

const CATEGORY_SORT: Record<string, string> = {
  categoryId: 'CategoryId',
  categoryName: 'CategoryName',
  isActive: 'IsActive',
};

export async function listCategories(params: LookupListQuery) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (params.search) {
    conditions.push('(CategoryName LIKE @search OR Description LIKE @search)');
    sqlParams.search = `%${params.search}%`;
  }
  if (params.isActive !== undefined) {
    conditions.push('IsActive = @isActive');
    sqlParams.isActive = params.isActive ? 1 : 0;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, CATEGORY_SORT, 'CategoryName ASC');

  const countRes = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total FROM dbo.Category ${where}`,
    sqlParams,
  );
  const total = countRes.recordset[0]?.Total ?? 0;

  const listRes = await query<{
    CategoryId: number;
    CategoryName: string;
    Description: string | null;
    IsActive: boolean;
  }>(
    `SELECT CategoryId, CategoryName, Description, IsActive
     FROM dbo.Category
     ${where}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listRes.recordset.map((r) => ({
      categoryId: r.CategoryId,
      categoryName: r.CategoryName,
      description: r.Description,
      isActive: Boolean(r.IsActive),
    })),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function findCategoryById(categoryId: number): Promise<CategoryRecord | null> {
  const res = await query<{
    CategoryId: number;
    CategoryName: string;
    Description: string | null;
    IsActive: boolean;
  }>(
    `SELECT CategoryId, CategoryName, Description, IsActive
     FROM dbo.Category WHERE CategoryId = @categoryId`,
    { categoryId },
  );
  const row = res.recordset[0];
  if (!row) return null;
  return {
    categoryId: row.CategoryId,
    categoryName: row.CategoryName,
    description: row.Description,
    isActive: Boolean(row.IsActive),
  };
}

export async function createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
  const res = await query<{
    CategoryId: number;
    CategoryName: string;
    Description: string | null;
    IsActive: boolean;
  }>(
    `INSERT INTO dbo.Category (CategoryName, Description, IsActive)
     OUTPUT INSERTED.CategoryId, INSERTED.CategoryName, INSERTED.Description, INSERTED.IsActive
     VALUES (@categoryName, @description, @isActive)`,
    {
      categoryName: input.categoryName,
      description: input.description ?? null,
      isActive: input.isActive ? 1 : 0,
    },
  );
  const row = res.recordset[0]!;
  return {
    categoryId: row.CategoryId,
    categoryName: row.CategoryName,
    description: row.Description,
    isActive: Boolean(row.IsActive),
  };
}

export async function updateCategory(
  categoryId: number,
  input: UpdateCategoryInput,
  existing: CategoryRecord,
): Promise<CategoryRecord> {
  const res = await query<{
    CategoryId: number;
    CategoryName: string;
    Description: string | null;
    IsActive: boolean;
  }>(
    `UPDATE dbo.Category
     SET CategoryName = @categoryName, Description = @description, IsActive = @isActive
     OUTPUT INSERTED.CategoryId, INSERTED.CategoryName, INSERTED.Description, INSERTED.IsActive
     WHERE CategoryId = @categoryId`,
    {
      categoryId,
      categoryName: input.categoryName ?? existing.categoryName,
      description: input.description !== undefined ? input.description : existing.description,
      isActive: (input.isActive ?? existing.isActive) ? 1 : 0,
    },
  );
  const row = res.recordset[0]!;
  return {
    categoryId: row.CategoryId,
    categoryName: row.CategoryName,
    description: row.Description,
    isActive: Boolean(row.IsActive),
  };
}

const PRODUCT_BASE_SELECT = `
  SELECT
    p.ProductId,
    p.CategoryId,
    c.CategoryName,
    p.BrandId,
    b.BrandName,
    p.ProductName,
    p.Model,
    p.UnitOfMeasure,
    p.RetailPrice,
    p.WholeSalePrice,
    p.IsSerialTracked,
    p.IsActive,
    CASE
      WHEN ac.ProductId IS NOT NULL THEN N'AC'
      WHEN rf.ProductId IS NOT NULL THEN N'Refrigerator'
      WHEN wm.ProductId IS NOT NULL THEN N'WashingMachine'
      WHEN mw.ProductId IS NOT NULL THEN N'Microwave'
      ELSE N'None'
    END AS ProductKind,
    ac.ACType,
    ac.CoolingCapacity,
    ac.RefrigerantType,
    ac.IsInverter AS ACIsInverter,
    rf.StorageCapacity,
    rf.IsInverter AS RefrigeratorIsInverter,
    wm.LoadCapacity,
    wm.IsInverter AS WashingMachineIsInverter,
    mw.VolumeCapacity,
    mw.PowerOutputWatts
  FROM dbo.Product p
  INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
  INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
  LEFT JOIN dbo.AC ac ON ac.ProductId = p.ProductId
  LEFT JOIN dbo.Refrigerator rf ON rf.ProductId = p.ProductId
  LEFT JOIN dbo.WashingMachine wm ON wm.ProductId = p.ProductId
  LEFT JOIN dbo.Microwave mw ON mw.ProductId = p.ProductId
`;

const PRODUCT_SORT: Record<string, string> = {
  productId: 'p.ProductId',
  productName: 'p.ProductName',
  model: 'p.Model',
  brandName: 'b.BrandName',
  categoryName: 'c.CategoryName',
  retailPrice: 'p.RetailPrice',
  wholeSalePrice: 'p.WholeSalePrice',
  isActive: 'p.IsActive',
};

export async function listProducts(params: ProductListQuery) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (params.search) {
    conditions.push(
      '(p.ProductName LIKE @search OR p.Model LIKE @search OR b.BrandName LIKE @search OR c.CategoryName LIKE @search)',
    );
    sqlParams.search = `%${params.search}%`;
  }
  if (params.categoryId !== undefined) {
    conditions.push('p.CategoryId = @categoryId');
    sqlParams.categoryId = params.categoryId;
  }
  if (params.brandId !== undefined) {
    conditions.push('p.BrandId = @brandId');
    sqlParams.brandId = params.brandId;
  }
  if (params.isActive !== undefined) {
    conditions.push('p.IsActive = @isActive');
    sqlParams.isActive = params.isActive ? 1 : 0;
  }
  if (params.isSerialTracked !== undefined) {
    conditions.push('p.IsSerialTracked = @isSerialTracked');
    sqlParams.isSerialTracked = params.isSerialTracked ? 1 : 0;
  }
  if (params.kind === 'AC') {
    conditions.push('ac.ProductId IS NOT NULL');
  } else if (params.kind === 'Refrigerator') {
    conditions.push('rf.ProductId IS NOT NULL');
  } else if (params.kind === 'WashingMachine') {
    conditions.push('wm.ProductId IS NOT NULL');
  } else if (params.kind === 'Microwave') {
    conditions.push('mw.ProductId IS NOT NULL');
  } else if (params.kind === 'None') {
    conditions.push(
      'ac.ProductId IS NULL AND rf.ProductId IS NULL AND wm.ProductId IS NULL AND mw.ProductId IS NULL',
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, PRODUCT_SORT, 'p.ProductId DESC');

  const countRes = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total
     FROM dbo.Product p
     INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
     INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
     LEFT JOIN dbo.AC ac ON ac.ProductId = p.ProductId
     LEFT JOIN dbo.Refrigerator rf ON rf.ProductId = p.ProductId
     LEFT JOIN dbo.WashingMachine wm ON wm.ProductId = p.ProductId
     LEFT JOIN dbo.Microwave mw ON mw.ProductId = p.ProductId
     ${where}`,
    sqlParams,
  );
  const total = countRes.recordset[0]?.Total ?? 0;

  const listRes = await query<RawProductRow>(
    `${PRODUCT_BASE_SELECT}
     ${where}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listRes.recordset.map(mapProductRow),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function findProductById(productId: number): Promise<ProductRecord | null> {
  const res = await query<RawProductRow>(
    `${PRODUCT_BASE_SELECT}
     WHERE p.ProductId = @productId`,
    { productId },
  );
  const row = res.recordset[0];
  return row ? mapProductRow(row) : null;
}

export async function createProduct(input: CreateProductInput): Promise<ProductRecord> {
  const isSerialTracked =
    input.isSerialTracked !== undefined ? input.isSerialTracked : input.kind !== 'None';

  const productId = await withTransaction(async (tx) => {
    const inserted = await tx.query<{ ProductId: number }>(
      `INSERT INTO dbo.Product
         (CategoryId, BrandId, ProductName, Model, UnitOfMeasure, RetailPrice, WholeSalePrice, IsSerialTracked, IsActive)
       OUTPUT INSERTED.ProductId
       VALUES
         (@categoryId, @brandId, @productName, @model, @unitOfMeasure, @retailPrice, @wholeSalePrice, @isSerialTracked, @isActive)`,
      {
        categoryId: input.categoryId,
        brandId: input.brandId,
        productName: input.productName,
        model: input.model,
        unitOfMeasure: input.unitOfMeasure,
        retailPrice: input.retailPrice,
        wholeSalePrice: input.wholeSalePrice,
        isSerialTracked: isSerialTracked ? 1 : 0,
        isActive: input.isActive ? 1 : 0,
      },
    );

    const newId = inserted.recordset[0]?.ProductId;
    if (!newId) {
      throw new Error('Failed to insert Product');
    }

    if (input.kind === 'AC') {
      await tx.query(
        `INSERT INTO dbo.AC (ProductId, ACType, CoolingCapacity, RefrigerantType, IsInverter)
         VALUES (@productId, @acType, @coolingCapacity, @refrigerantType, @isInverter)`,
        {
          productId: newId,
          acType: input.acType,
          coolingCapacity: input.coolingCapacity,
          refrigerantType: input.refrigerantType ?? null,
          isInverter: input.isInverter ? 1 : 0,
        },
      );
    } else if (input.kind === 'Refrigerator') {
      await tx.query(
        `INSERT INTO dbo.Refrigerator (ProductId, StorageCapacity, IsInverter)
         VALUES (@productId, @storageCapacity, @isInverter)`,
        {
          productId: newId,
          storageCapacity: input.storageCapacity,
          isInverter: input.isInverter ? 1 : 0,
        },
      );
    } else if (input.kind === 'WashingMachine') {
      await tx.query(
        `INSERT INTO dbo.WashingMachine (ProductId, LoadCapacity, IsInverter)
         VALUES (@productId, @loadCapacity, @isInverter)`,
        {
          productId: newId,
          loadCapacity: input.loadCapacity,
          isInverter: input.isInverter ? 1 : 0,
        },
      );
    } else if (input.kind === 'Microwave') {
      await tx.query(
        `INSERT INTO dbo.Microwave (ProductId, VolumeCapacity, PowerOutputWatts)
         VALUES (@productId, @volumeCapacity, @powerOutputWatts)`,
        {
          productId: newId,
          volumeCapacity: input.volumeCapacity,
          powerOutputWatts: input.powerOutputWatts,
        },
      );
    }

    return newId;
  });

  const detail = await findProductById(productId);
  if (!detail) {
    throw new Error('Created product could not be loaded');
  }
  return detail;
}

export async function updateProduct(
  productId: number,
  input: UpdateProductInput,
  existing: ProductRecord,
): Promise<ProductRecord> {
  const isSerialTracked =
    input.isSerialTracked !== undefined ? input.isSerialTracked : existing.isSerialTracked;

  await withTransaction(async (tx) => {
    await tx.query(
      `UPDATE dbo.Product
       SET CategoryId = @categoryId,
           BrandId = @brandId,
           ProductName = @productName,
           Model = @model,
           UnitOfMeasure = @unitOfMeasure,
           RetailPrice = @retailPrice,
           WholeSalePrice = @wholeSalePrice,
           IsSerialTracked = @isSerialTracked,
           IsActive = @isActive
       WHERE ProductId = @productId`,
      {
        productId,
        categoryId: input.categoryId,
        brandId: input.brandId,
        productName: input.productName,
        model: input.model,
        unitOfMeasure: input.unitOfMeasure,
        retailPrice: input.retailPrice,
        wholeSalePrice: input.wholeSalePrice,
        isSerialTracked: isSerialTracked ? 1 : 0,
        isActive: (input.isActive ?? existing.isActive) ? 1 : 0,
      },
    );

    if (input.kind === 'AC') {
      await tx.query(
        `UPDATE dbo.AC
         SET ACType = @acType,
             CoolingCapacity = @coolingCapacity,
             RefrigerantType = @refrigerantType,
             IsInverter = @isInverter
         WHERE ProductId = @productId`,
        {
          productId,
          acType: input.acType,
          coolingCapacity: input.coolingCapacity,
          refrigerantType: input.refrigerantType ?? null,
          isInverter: input.isInverter ? 1 : 0,
        },
      );
    } else if (input.kind === 'Refrigerator') {
      await tx.query(
        `UPDATE dbo.Refrigerator
         SET StorageCapacity = @storageCapacity,
             IsInverter = @isInverter
         WHERE ProductId = @productId`,
        {
          productId,
          storageCapacity: input.storageCapacity,
          isInverter: input.isInverter ? 1 : 0,
        },
      );
    } else if (input.kind === 'WashingMachine') {
      await tx.query(
        `UPDATE dbo.WashingMachine
         SET LoadCapacity = @loadCapacity,
             IsInverter = @isInverter
         WHERE ProductId = @productId`,
        {
          productId,
          loadCapacity: input.loadCapacity,
          isInverter: input.isInverter ? 1 : 0,
        },
      );
    } else if (input.kind === 'Microwave') {
      await tx.query(
        `UPDATE dbo.Microwave
         SET VolumeCapacity = @volumeCapacity,
             PowerOutputWatts = @powerOutputWatts
         WHERE ProductId = @productId`,
        {
          productId,
          volumeCapacity: input.volumeCapacity,
          powerOutputWatts: input.powerOutputWatts,
        },
      );
    }
  });

  const detail = await findProductById(productId);
  if (!detail) {
    throw new Error('Updated product could not be loaded');
  }
  return detail;
}

export async function setProductActive(productId: number, isActive: boolean): Promise<void> {
  await query(`UPDATE dbo.Product SET IsActive = @isActive WHERE ProductId = @productId`, {
    productId,
    isActive: isActive ? 1 : 0,
  });
}

export async function deactivateProduct(productId: number): Promise<void> {
  await setProductActive(productId, false);
}

export async function deleteBrandPermanent(brandId: number): Promise<void> {
  const linked = await hasAnyLinkedRow([{ table: 'dbo.Product', where: 'BrandId = @brandId' }], {
    brandId,
  });
  if (linked) {
    throw new ConflictError('Cannot delete brand used by existing products. Deactivate instead.');
  }
  await query(`DELETE FROM dbo.Brand WHERE BrandId = @brandId`, { brandId });
}

export async function deleteCategoryPermanent(categoryId: number): Promise<void> {
  const linked = await hasAnyLinkedRow(
    [{ table: 'dbo.Product', where: 'CategoryId = @categoryId' }],
    { categoryId },
  );
  if (linked) {
    throw new ConflictError('Cannot delete category used by existing products. Deactivate instead.');
  }
  await query(`DELETE FROM dbo.Category WHERE CategoryId = @categoryId`, { categoryId });
}

export async function deleteProductPermanent(productId: number): Promise<void> {
  await withTransaction(async (tx) => {
    const linked = await hasAnyLinkedRow(
      [
        { table: 'dbo.PurchaseDetail', where: 'ProductId = @productId' },
        { table: 'dbo.SaleDetail', where: 'ProductId = @productId' },
        { table: 'dbo.StockMovement', where: 'ProductId = @productId' },
        { table: 'dbo.ProductUnit', where: 'ProductId = @productId' },
        { table: 'dbo.Inventory', where: 'ProductId = @productId AND Quantity > 0' },
      ],
      { productId },
      tx,
    );
    if (linked) {
      throw new ConflictError(
        'Cannot delete product with existing stock, units, purchases, or sales. Deactivate it instead.',
      );
    }

    await tx.query(`DELETE FROM dbo.Inventory WHERE ProductId = @productId AND Quantity = 0`, {
      productId,
    });
    await tx.query(`DELETE FROM dbo.AC WHERE ProductId = @productId`, { productId });
    await tx.query(`DELETE FROM dbo.Refrigerator WHERE ProductId = @productId`, { productId });
    await tx.query(`DELETE FROM dbo.WashingMachine WHERE ProductId = @productId`, { productId });
    await tx.query(`DELETE FROM dbo.Microwave WHERE ProductId = @productId`, { productId });
    await tx.query(`DELETE FROM dbo.Product WHERE ProductId = @productId`, { productId });
  });
}
