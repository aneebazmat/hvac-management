import { describe, expect, it } from 'vitest';
import { supplierFormSchema, warehouseFormSchema } from '@/lib/validations/supply';

describe('M4 Warehouse & Supplier Validation', () => {
  it('requires warehouseName for warehouses', () => {
    expect(
      warehouseFormSchema.safeParse({
        warehouseName: '',
        warehouseLocation: 'Lahore',
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      warehouseFormSchema.safeParse({
        warehouseName: 'Main Shop',
        warehouseLocation: '',
        isActive: true,
      }).success,
    ).toBe(true);
  });

  it('requires supplierName and phone for suppliers', () => {
    expect(
      supplierFormSchema.safeParse({
        supplierName: 'CoolGas Co',
        contactPersonName: '',
        phone: '',
        email: '',
        address: '',
        taxOrRegistrationNumber: '',
        isActive: true,
      }).success,
    ).toBe(false);

    expect(
      supplierFormSchema.safeParse({
        supplierName: 'CoolGas Co',
        contactPersonName: 'Imran',
        phone: '0300-9876543',
        email: 'sales@coolgas.pk',
        address: 'Lahore',
        taxOrRegistrationNumber: 'NTN-4455',
        isActive: true,
      }).success,
    ).toBe(true);
  });
});
