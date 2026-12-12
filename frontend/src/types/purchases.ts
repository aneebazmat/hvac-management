export type PurchaseStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Cancelled';
export type PaymentMethod = 'Cash' | 'BankTransfer' | 'Card' | 'Other';

export interface PurchaseRecord {
  purchaseId: number;
  supplierId: number;
  supplierName: string;
  warehouseId: number;
  warehouseName: string;
  employeeId: number;
  employeeName: string;
  purchaseDate: string;
  supplierInvoiceNumber: string | null;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: PurchaseStatus;
  remarks: string | null;
  createdAt: string;
}

export interface PurchaseLineRecord {
  purchaseDetailId: number;
  purchaseId: number;
  productId: number;
  productName: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  unitOfMeasure: string;
  isSerialTracked: boolean;
  quantity: number;
  unitCost: number;
  subtotal: number;
  serialUnits: Array<{
    productUnitId: number;
    serialNumber: string;
    unitStatus: string;
  }>;
}

export interface PurchasePaymentRecord {
  paymentId: number;
  purchaseId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDirection: string;
  paymentDate: string;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
}

export interface PurchaseDetailRecord extends PurchaseRecord {
  lines: PurchaseLineRecord[];
  payments: PurchasePaymentRecord[];
}

export interface SupplierPayableRecord {
  supplierId: number;
  supplierName: string;
  phone: string;
  isActive: boolean;
  purchaseCount: number;
  totalPurchased: number;
  totalPaid: number;
  totalDue: number;
}
