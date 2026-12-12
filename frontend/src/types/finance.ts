export type PaymentType = 'SalePayment' | 'PurchasePayment' | 'ServiceOrderPayment' | 'Other';
export type PaymentDirection = 'Incoming' | 'Outgoing';
export type PaymentMethod = 'Cash' | 'BankTransfer' | 'Card' | 'Other';
export type ExpenseCategory =
  | 'Rent'
  | 'Utilities'
  | 'Transport'
  | 'Salaries'
  | 'Maintenance'
  | 'Other';

export interface PaymentRecord {
  paymentId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDirection: PaymentDirection;
  paymentDate: string;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
  type: PaymentType;
  linkedEntity: {
    kind: 'Sale' | 'Purchase' | 'ServiceOrder' | null;
    id: number | null;
  };
}

export interface ExpenseRecord {
  expenseId: number;
  employeeId: number;
  employeeName: string;
  expenseCategory: ExpenseCategory;
  amount: number;
  expenseDate: string | null;
  description: string | null;
  paymentMethod: PaymentMethod | null;
  referenceNumber: string | null;
}

export interface CashFlowResponse {
  groupBy: 'day' | 'month';
  series: Array<{
    period: string;
    cashIn: number;
    cashOutPayments: number;
    cashOutExpenses: number;
    totalCashOut: number;
    netCashFlow: number;
  }>;
  totals: {
    cashIn: number;
    cashOutPayments: number;
    cashOutExpenses: number;
    totalCashOut: number;
    netCashFlow: number;
  };
}

export interface ProfitSummaryResponse {
  isEstimated: boolean;
  cogsAssumption: string;
  salesSubtotal: number;
  salesDiscount: number;
  salesTax: number;
  salesRevenue: number;
  estimatedCogs: number;
  estimatedGrossProfit: number;
  completedServiceIncome: number;
  collectedServicePayments: number;
  totalExpenses: number;
  estimatedNetProfit: number;
  expenseByCategory: Array<{
    expenseCategory: ExpenseCategory;
    totalAmount: number;
    expenseCount: number;
  }>;
}
