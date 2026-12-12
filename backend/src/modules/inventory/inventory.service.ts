import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../utils/appError';
import { buildPaginationMeta, type PaginationMeta } from '../../utils/pagination';
import { resolveResponsibleEmployeeId } from './inventory.helper';
import * as repo from './inventory.repository';
import type {
  AdjustStockInput,
  CreateProductUnitInput,
  InventoryListQuery,
  ProductUnitListQuery,
  StockMovementListQuery,
  TransferStockInput,
  UnitStatus,
  UpdateMinStockInput,
  UpdateProductUnitInput,
} from './inventory.schema';

export interface InventoryDto {
  inventoryId: number;
  warehouseId: number;
  warehouseName: string;
  warehouseLocation: string | null;
  warehouseIsActive: boolean;
  productId: number;
  productName: string;
  model: string | null;
  unitOfMeasure: string;
  retailPrice: number;
  wholeSalePrice: number;
  isSerialTracked: boolean;
  productIsActive: boolean;
  brandId: number;
  brandName: string;
  categoryId: number;
  categoryName: string;
  quantity: number;
  minStockQuantity: number;
  isLowStock: boolean;
  lastUpdatedAt: Date;
}

export interface StockMovementDto {
  movementId: number;
  warehouseId: number;
  warehouseName: string;
  productId: number;
  productName: string;
  model: string | null;
  employeeResponsibleId: number;
  employeeName: string;
  movementType: repo.StockMovementRow['MovementType'];
  quantity: number;
  movementDate: Date;
  causeType: string | null;
  causeId: number | null;
  remarks: string | null;
}

export interface ProductUnitDto {
  productUnitId: number;
  productId: number;
  productName: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  isSerialTracked: boolean;
  serialNumber: string;
  unitStatus: UnitStatus;
  warrantyStartDate: Date | null;
  warrantyEndDate: Date | null;
  isPurchasedUnit: boolean;
  isSoldUnit: boolean;
}

export interface ProductUnitDetailDto extends ProductUnitDto {
  history: {
    purchaseDetailId: number | null;
    saleDetailId: number | null;
    movements: StockMovementDto[];
  };
}

const ALLOWED_UNIT_TRANSITIONS: Record<UnitStatus, UnitStatus[]> = {
  InStock: ['InStock', 'Sold', 'Returned', 'UnderRepair', 'Retired'],
  Sold: ['Sold', 'Returned', 'UnderRepair', 'Retired'],
  Returned: ['Returned', 'UnderRepair', 'InStock', 'Retired'],
  UnderRepair: ['UnderRepair', 'InStock', 'Returned', 'Retired'],
  Retired: ['Retired'],
};

function mapInventory(row: repo.InventoryRow): InventoryDto {
  return {
    inventoryId: row.InventoryId,
    warehouseId: row.WarehouseId,
    warehouseName: row.WarehouseName,
    warehouseLocation: row.WarehouseLocation,
    warehouseIsActive: Boolean(row.WarehouseIsActive),
    productId: row.ProductId,
    productName: row.ProductName,
    model: row.Model,
    unitOfMeasure: row.UnitOfMeasure,
    retailPrice: Number(row.RetailPrice),
    wholeSalePrice: Number(row.WholeSalePrice),
    isSerialTracked: Boolean(row.IsSerialTracked),
    productIsActive: Boolean(row.ProductIsActive),
    brandId: row.BrandId,
    brandName: row.BrandName,
    categoryId: row.CategoryId,
    categoryName: row.CategoryName,
    quantity: row.Quantity,
    minStockQuantity: row.MinStockQuantity,
    isLowStock: Boolean(row.IsLowStock),
    lastUpdatedAt: row.LastUpdatedAt,
  };
}

function mapMovement(row: repo.StockMovementRow): StockMovementDto {
  return {
    movementId: row.MovementId,
    warehouseId: row.WarehouseId,
    warehouseName: row.WarehouseName,
    productId: row.ProductId,
    productName: row.ProductName,
    model: row.Model,
    employeeResponsibleId: row.EmployeeResponsibleId,
    employeeName: row.EmployeeName,
    movementType: row.MovementType,
    quantity: row.Quantity,
    movementDate: row.MovementDate,
    causeType: row.CauseType,
    causeId: row.CauseId,
    remarks: row.Remarks,
  };
}

function mapUnit(row: repo.ProductUnitRow): ProductUnitDto {
  return {
    productUnitId: row.ProductUnitId,
    productId: row.ProductId,
    productName: row.ProductName,
    model: row.Model,
    brandName: row.BrandName,
    categoryName: row.CategoryName,
    isSerialTracked: Boolean(row.IsSerialTracked),
    serialNumber: row.SerialNumber,
    unitStatus: row.UnitStatus,
    warrantyStartDate: row.WarrantyStartDate,
    warrantyEndDate: row.WarrantyEndDate,
    isPurchasedUnit: Boolean(row.IsPurchasedUnit),
    isSoldUnit: Boolean(row.IsSoldUnit),
  };
}

export async function listInventory(
  filters: InventoryListQuery,
): Promise<{ items: InventoryDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listInventory(filters);
  return {
    items: items.map(mapInventory),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function updateMinStock(id: number, input: UpdateMinStockInput): Promise<InventoryDto> {
  const existing = await repo.findInventoryById(id);
  if (!existing) {
    throw new NotFoundError(`Inventory record ${id} not found`);
  }
  const updated = await repo.updateInventoryMinStock(id, input.minStockQuantity);
  if (!updated) {
    throw new NotFoundError(`Inventory record ${id} not found`);
  }
  return mapInventory(updated);
}

export async function adjustStock(
  input: AdjustStockInput,
  authenticatedEmployeeId?: number | null,
) {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['InventoryStaff', 'Manager', 'Administrator'],
  );

  const result = await repo.callSpAdjustStock({
    ...input,
    employeeResponsibleId,
  });

  return {
    inventoryId: result.InventoryId,
    movementId: result.MovementId,
    warehouseId: result.WarehouseId,
    productId: result.ProductId,
    movementType: result.MovementType,
    adjustedQuantity: result.AdjustedQuantity,
    newQuantity: result.NewQuantity,
    movementDate: result.MovementDate,
  };
}

export async function transferStock(
  input: TransferStockInput,
  authenticatedEmployeeId?: number | null,
) {
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new ValidationError('Source and destination warehouses must be different');
  }

  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['InventoryStaff', 'Manager', 'Administrator'],
  );

  const result = await repo.callSpTransferStock({
    ...input,
    employeeResponsibleId,
  });

  return {
    outMovementId: result.OutMovementId,
    inMovementId: result.InMovementId,
    fromWarehouseId: result.FromWarehouseId,
    toWarehouseId: result.ToWarehouseId,
    productId: result.ProductId,
    quantity: result.Quantity,
    fromNewQuantity: result.FromNewQuantity,
    toNewQuantity: result.ToNewQuantity,
    movementDate: result.MovementDate,
  };
}

export async function listStockMovements(
  filters: StockMovementListQuery,
): Promise<{ items: StockMovementDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listStockMovements(filters);
  return {
    items: items.map(mapMovement),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function listProductUnits(
  filters: ProductUnitListQuery,
): Promise<{ items: ProductUnitDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listProductUnits(filters);
  return {
    items: items.map(mapUnit),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function getProductUnitDetail(id: number): Promise<ProductUnitDetailDto> {
  const unit = await repo.findProductUnitById(id);
  if (!unit) {
    throw new NotFoundError(`Product unit ${id} not found`);
  }
  const history = await repo.getProductUnitHistory(unit);
  return {
    ...mapUnit(unit),
    history: {
      purchaseDetailId: history.purchaseDetailId,
      saleDetailId: history.saleDetailId,
      movements: history.movements.map(mapMovement),
    },
  };
}

export async function createProductUnit(input: CreateProductUnitInput): Promise<ProductUnitDto> {
  const product = await repo.findProductTrackingInfo(input.productId);
  if (!product) {
    throw new NotFoundError(`Product ${input.productId} not found`);
  }
  if (!product.IsActive) {
    throw new BusinessRuleError('Cannot create a serial unit for an inactive product.');
  }
  if (!product.IsSerialTracked) {
    throw new BusinessRuleError(
      'Only serial-tracked products (IsSerialTracked = true) can have ProductUnit records.',
    );
  }

  const duplicate = await repo.findProductUnitBySerial(input.serialNumber);
  if (duplicate) {
    throw new ConflictError(`Serial number "${input.serialNumber}" is already registered.`);
  }

  const created = await repo.createProductUnit(input);
  return mapUnit(created);
}

export async function updateProductUnit(
  id: number,
  input: UpdateProductUnitInput,
): Promise<ProductUnitDto> {
  const existing = await repo.findProductUnitById(id);
  if (!existing) {
    throw new NotFoundError(`Product unit ${id} not found`);
  }

  if (input.unitStatus !== undefined) {
    const allowed = ALLOWED_UNIT_TRANSITIONS[existing.UnitStatus] ?? [];
    if (!allowed.includes(input.unitStatus)) {
      throw new BusinessRuleError(
        `Invalid unit status transition from "${existing.UnitStatus}" to "${input.unitStatus}".`,
      );
    }
  }

  const effectiveStart =
    input.warrantyStartDate !== undefined
      ? input.warrantyStartDate
        ? new Date(input.warrantyStartDate)
        : null
      : existing.WarrantyStartDate;
  const effectiveEnd =
    input.warrantyEndDate !== undefined
      ? input.warrantyEndDate
        ? new Date(input.warrantyEndDate)
        : null
      : existing.WarrantyEndDate;

  if (effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) {
    throw new ValidationError('Warranty end date must be on or after warranty start date');
  }

  const updated = await repo.updateProductUnit(id, input);
  if (!updated) {
    throw new NotFoundError(`Product unit ${id} not found`);
  }
  return mapUnit(updated);
}
