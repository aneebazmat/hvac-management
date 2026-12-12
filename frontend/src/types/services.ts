export type ServiceOrderStatus = 'Pending' | 'Assigned' | 'InProgress' | 'Completed' | 'Cancelled';
export type AssignmentStatus = 'Assigned' | 'InProgress' | 'Completed' | 'Reassigned';
export type ServicePaymentMethod = 'Cash' | 'BankTransfer' | 'Card' | 'Other';
export type ComputedPaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Cancelled';

export interface ServiceTypeRecord {
  serviceTypeId: number;
  serviceName: string;
  description: string | null;
  defaultCharges: number;
  isActive: boolean;
}

export interface ServiceOrderRecord {
  serviceOrderId: number;
  customerId: number;
  customerName: string;
  customerPhone: string | null;
  serviceTypeId: number;
  serviceName: string;
  productUnitId: number | null;
  unitSerialNumber: string | null;
  unitProductName: string | null;
  createdByEmployeeId: number | null;
  createdByName: string | null;
  orderDate: string;
  scheduleDate: string | null;
  serviceAddress: string;
  status: ServiceOrderStatus;
  serviceCharges: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: ComputedPaymentStatus;
  assignedTeam: string | null;
  activeAssignmentCount: number;
  problemDescription: string | null;
  completionNotes: string | null;
  warrantyExpiryDate: string | null;
}

export interface ServiceAssignmentRecord {
  serviceAssignmentId: number;
  serviceOrderId: number;
  employeeId: number;
  technicianName: string;
  assignedDate: string;
  completionDate: string | null;
  assignmentStatus: AssignmentStatus;
  remarks: string | null;
}

export interface ServicePaymentRecord {
  paymentId: number;
  serviceOrderId: number;
  amount: number;
  paymentMethod: ServicePaymentMethod;
  paymentDirection: string;
  paymentDate: string;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
}

export interface ServiceOrderDetailRecord extends ServiceOrderRecord {
  assignments: ServiceAssignmentRecord[];
  payments: ServicePaymentRecord[];
}

export interface TechnicianWorkloadRecord {
  employeeId: number;
  technicianName: string;
  isActive: boolean;
  assignedCount: number;
  inProgressCount: number;
  completedCount: number;
}
