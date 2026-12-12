export type AdjustmentDirection = 'In' | 'Out';

export type MovementType =
  | 'PurchaseIn'
  | 'SaleOut'
  | 'TransferIn'
  | 'TransferOut'
  | 'AdjustmentIn'
  | 'AdjustmentOut'
  | 'ReturnIn';

export type UnitStatus = 'InStock' | 'Sold' | 'Returned' | 'UnderRepair' | 'Retired';

export interface InventoryRecord {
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
  lastUpdatedAt: string;
}

export interface StockMovementRecord {
  movementId: number;
  warehouseId: number;
  warehouseName: string;
  productId: number;
  productName: string;
  model: string | null;
  employeeResponsibleId: number;
  employeeName: string;
  movementType: MovementType;
  quantity: number;
  movementDate: string;
  causeType: string | null;
  causeId: number | null;
  remarks: string | null;
}

export interface ProductUnitRecord {
  productUnitId: number;
  productId: number;
  productName: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  isSerialTracked: boolean;
  serialNumber: string;
  unitStatus: UnitStatus;
  warrantyStartDate: string | null;
  warrantyEndDate: string | null;
  isPurchasedUnit: boolean;
  isSoldUnit: boolean;
}

export interface ProductUnitDetailRecord extends ProductUnitRecord {
  history: {
    purchaseDetailId: number | null;
    saleDetailId: number | null;
    movements: StockMovementRecord[];
  };
}

export interface AdjustStockResult {
  inventoryId: number;
  movementId: number;
  warehouseId: number;
  productId: number;
  movementType: MovementType;
  adjustedQuantity: number;
  newQuantity: number;
  movementDate: string;
}

export interface TransferStockResult {
  outMovementId: number;
  inMovementId: number;
  fromWarehouseId: number;
  toWarehouseId: number;
  productId: number;
  quantity: number;
  fromNewQuantity: number;
  toNewQuantity: number;
  movementDate: string;
}
