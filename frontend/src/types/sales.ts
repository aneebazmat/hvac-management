export type SaleStatus = 'Draft' | 'Confirmed' | 'Cancelled';
export type SaleType = 'Retail' | 'Wholesale';
export type SalePaymentMethod = 'Cash' | 'BankTransfer' | 'Card' | 'Other';
export type ComputedPaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Cancelled';

export interface SaleRecord {
  saleId: number;
  customerId: number;
  customerName: string;
  customerType: string;
  customerPhone: string | null;
  customerAddress: string | null;
  businessName: string | null;
  warehouseId: number;
  warehouseName: string;
  employeeId: number;
  employeeName: string;
  saleDate: string;
  saleType: SaleType;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: ComputedPaymentStatus;
  status: SaleStatus;
  remarks: string | null;
}

export interface SaleLineRecord {
  saleDetailId: number;
  saleId: number;
  productId: number;
  productName: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  unitOfMeasure: string;
  isSerialTracked: boolean;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  soldUnits: Array<{
    productUnitId: number;
    serialNumber: string;
    unitStatus: string;
    warrantyStartDate: string | null;
    warrantyEndDate: string | null;
  }>;
}

export interface SalePaymentRecord {
  paymentId: number;
  saleId: number;
  amount: number;
  paymentMethod: SalePaymentMethod;
  paymentDirection: string;
  paymentDate: string;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
}

export interface SaleDetailRecord extends SaleRecord {
  lines: SaleLineRecord[];
  payments: SalePaymentRecord[];
}
