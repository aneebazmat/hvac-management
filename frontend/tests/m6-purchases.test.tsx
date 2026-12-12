import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { CreatePurchaseDialog } from '@/components/purchases/create-purchase-dialog';
import { StatusBadge } from '@/components/common/status-badge';
import {
  createPurchaseFormSchema,
  parseSerialText,
  recordPurchasePaymentFormSchema,
} from '@/lib/validations/purchases';

vi.mock('@/hooks/use-purchases', () => ({
  useCreatePurchase: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock('@/hooks/use-supply', () => ({
  useCreateSupplier: () => ({
    isPending: false,
    mutateAsync: vi.fn().mockResolvedValue({
      supplierId: 99,
      supplierName: 'New HVAC Depot',
      contactPersonName: null,
      phone: '+92-300-1112233',
      email: null,
      address: null,
      taxOrRegistrationNumber: null,
      isActive: true,
    }),
  }),
}));

describe('M6 Procurement Validation & Badges', () => {
  it('parses newline and comma separated serial numbers cleanly', () => {
    expect(parseSerialText('SN-001, SN-002\n  SN-003 ,')).toEqual([
      'SN-001',
      'SN-002',
      'SN-003',
    ]);
  });

  it('validates purchase order form lines and payment amounts', () => {
    expect(
      createPurchaseFormSchema.safeParse({
        supplierId: 1,
        warehouseId: 1,
        lines: [{ productId: 5, quantity: 0, unitCost: 100, serialsText: '' }],
      }).success,
    ).toBe(false);

    expect(
      createPurchaseFormSchema.safeParse({
        supplierId: 1,
        warehouseId: 1,
        lines: [{ productId: 5, quantity: 2, unitCost: 120000, serialsText: 'SN-1, SN-2' }],
      }).success,
    ).toBe(true);

    expect(
      recordPurchasePaymentFormSchema.safeParse({
        amount: 0,
        paymentMethod: 'Cash',
      }).success,
    ).toBe(false);

    expect(
      recordPurchasePaymentFormSchema.safeParse({
        amount: 50000,
        paymentMethod: 'BankTransfer',
        referenceNumber: 'IBFT-99',
      }).success,
    ).toBe(true);
  });

  it('renders purchase StatusBadge values', () => {
    render(
      <div>
        <StatusBadge status="Unpaid" />
        <StatusBadge status="Partially Paid" />
        <StatusBadge status="Paid" />
      </div>,
    );
    expect(screen.getByText('Unpaid')).toBeInTheDocument();
    expect(screen.getByText('Partially Paid')).toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('auto-fills unitCost and supports Auto-fill Serials in CreatePurchaseDialog', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <CreatePurchaseDialog
          open={true}
          onOpenChange={vi.fn()}
          suppliers={[
            {
              supplierId: 1,
              supplierName: 'Gree Cooling Distributors',
              contactPersonName: 'Faisal',
              phone: '+92-300-4112201',
              email: null,
              address: null,
              taxOrRegistrationNumber: null,
              isActive: true,
            },
          ]}
          warehouses={[
            {
              warehouseId: 1,
              warehouseName: 'Main Shop',
              warehouseLocation: 'Shop',
              isActive: true,
            },
          ]}
          products={[
            {
              productId: 7,
              categoryId: 1,
              categoryName: 'Split AC',
              brandId: 1,
              brandName: 'Gree',
              productName: 'Gree Fairy 2',
              model: '4567',
              unitOfMeasure: 'Unit',
              retailPrice: 120000,
              wholeSalePrice: 100000,
              isSerialTracked: true,
              isActive: true,
              kind: 'AC',
              ac: { acType: 'Split', coolingCapacity: 2, refrigerantType: 'R32', isInverter: true },
            },
          ]}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText('0 / 1 serials')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Auto-fill Serials/i }));
    expect(screen.getByText('1 / 1 serials')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\+ New Supplier/i })).toBeInTheDocument();

    // Live calculation: initial 1 * 100,000 = Rs. 100,000
    expect(screen.getByTestId('total-purchase-amount')).toHaveTextContent('Rs. 100,000');

    // Change qty to 3 -> Rs. 300,000
    fireEvent.change(screen.getByLabelText('Qty *'), { target: { value: '3' } });
    expect(screen.getByTestId('total-purchase-amount')).toHaveTextContent('Rs. 300,000');

    // Change unit cost to 80,000 -> Rs. 240,000
    fireEvent.change(screen.getByLabelText('Unit Cost (Rs.) *'), { target: { value: '80000' } });
    expect(screen.getByTestId('total-purchase-amount')).toHaveTextContent('Rs. 240,000');

    // Add second line (default 1 * 100,000) -> Rs. 340,000
    fireEvent.click(screen.getByRole('button', { name: /Add Line/i }));
    expect(screen.getByTestId('total-purchase-amount')).toHaveTextContent('Rs. 340,000');

    // Remove first line -> Rs. 100,000
    fireEvent.click(screen.getByRole('button', { name: 'Remove line 1' }));
    expect(screen.getByTestId('total-purchase-amount')).toHaveTextContent('Rs. 100,000');
  });
});
