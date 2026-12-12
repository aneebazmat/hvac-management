export type CustomerType = 'Retail' | 'Wholesale';

export interface CustomerRecord {
  customerId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  type: CustomerType;
  isActive: boolean;
  businessName: string | null;
  taxOrRegistrationNumber: string | null;
}
