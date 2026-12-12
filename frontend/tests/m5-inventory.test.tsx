import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/components/common/status-badge';
import {
  adjustStockFormSchema,
  createProductUnitFormSchema,
  transferStockFormSchema,
} from '@/lib/validations/inventory';

describe('M5 Inventory Validation & UI Badges', () => {
  it('rejects transfers between identical warehouses and zero quantities', () => {
    expect(
      transferStockFormSchema.safeParse({
        fromWarehouseId: 1,
        toWarehouseId: 1,
        productId: 5,
        quantity: 2,
      }).success,
    ).toBe(false);

    expect(
      adjustStockFormSchema.safeParse({
        warehouseId: 1,
        productId: 5,
        direction: 'In',
        quantity: 0,
      }).success,
    ).toBe(false);
  });

  it('validates product unit serial number and warranty date ordering', () => {
    expect(
      createProductUnitFormSchema.safeParse({
        productId: 5,
        serialNumber: 'SN-1001',
        unitStatus: 'InStock',
        warrantyStartDate: '2026-06-01',
        warrantyEndDate: '2026-01-01',
      }).success,
    ).toBe(false);

    expect(
      createProductUnitFormSchema.safeParse({
        productId: 5,
        serialNumber: 'SN-1001',
        unitStatus: 'UnderRepair',
        warrantyStartDate: '2026-01-01',
        warrantyEndDate: '2027-01-01',
      }).success,
    ).toBe(true);
  });

  it('renders StatusBadge for product units and stock movements', () => {
    render(
      <div>
        <StatusBadge status="UnderRepair" />
        <StatusBadge status="AdjustmentOut" />
      </div>,
    );
    expect(screen.getByText('UnderRepair')).toBeInTheDocument();
    expect(screen.getByText('AdjustmentOut')).toBeInTheDocument();
  });
});
