export interface WarehouseRecord {
  warehouseId: number;
  warehouseName: string;
  warehouseLocation: string | null;
  isActive: boolean;
}

export interface SupplierRecord {
  supplierId: number;
  supplierName: string;
  contactPersonName: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  taxOrRegistrationNumber: string | null;
  isActive: boolean;
}
