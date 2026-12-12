import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmSaleDialog } from '@/components/sales/sale-action-dialogs';
import { recordSalePaymentFormSchema, saleFormSchema } from '@/lib/validations/sales';

vi.mock('@/hooks/use-inventory', () => ({
  useProductUnits: () => ({ isLoading: false, data: { items: [] } }),
  useInventory: () => ({
    isLoading: false,
    isSuccess: true,
    data: {
      items: [
        {
          inventoryId: 1,
          warehouseId: 1,
          warehouseName: 'Main Shop',
          productId: 2,
          quantity: 10,
        },
        {
          inventoryId: 2,
          warehouseId: 2,
          warehouseName: 'Sharjah Branch',
          productId: 1,
          quantity: 10,
        },
      ],
    },
  }),
}));

describe('M7 Sales Validation & UI Badges', () => {
  it('validates Draft sale line quantities, pricing, discount and tax fields', () => {
    expect(
      saleFormSchema.safeParse({
        customerId: 12,
        warehouseId: 1,
        saleType: 'Retail',
        discountAmount: 0,
        taxAmount: 0,
        lines: [{ productId: 5, quantity: 0, unitPrice: 100 }],
      }).success,
    ).toBe(false);

    expect(
      saleFormSchema.safeParse({
        customerId: 12,
        warehouseId: 1,
        saleType: 'Wholesale',
        discountAmount: 2000,
        taxAmount: 0,
        lines: [{ productId: 5, quantity: 2, unitPrice: 175000 }],
      }).success,
    ).toBe(true);
  });

  it('rejects non-positive sale payments and renders StatusBadge order states', () => {
    expect(
      recordSalePaymentFormSchema.safeParse({
        amount: 0,
        paymentMethod: 'Cash',
      }).success,
    ).toBe(false);

    render(
      <div>
        <StatusBadge status="Draft" />
        <StatusBadge status="Confirmed" />
      </div>,
    );
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('shows warehouse shortage warning and one-click warehouse switch when stock is in another branch', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ConfirmSaleDialog
          open={true}
          onOpenChange={vi.fn()}
          sale={{
            saleId: 1,
            customerId: 2,
            customerName: 'Ayesha Khan',
            customerType: 'Retail',
            customerPhone: '0300',
            customerAddress: 'Marina',
            businessName: null,
            warehouseId: 1,
            warehouseName: 'Main Shop',
            employeeId: 4,
            employeeName: 'Gul Zaman',
            saleDate: '2026-12-10T00:00:00.000Z',
            saleType: 'Retail',
            subtotal: 500000,
            discountAmount: 0,
            taxAmount: 0,
            totalAmount: 500000,
            paidAmount: 0,
            dueAmount: 500000,
            paymentStatus: 'Unpaid',
            status: 'Draft',
            remarks: null,
            lines: [
              {
                saleDetailId: 1,
                saleId: 1,
                productId: 1,
                productName: 'Gree Fairy 1.5 Ton Inverter Split AC',
                model: 'GS-18PH23',
                brandName: 'Gree',
                categoryName: 'Split AC',
                unitOfMeasure: 'Unit',
                isSerialTracked: false,
                quantity: 2,
                unitPrice: 250000,
                subtotal: 500000,
                soldUnits: [],
              },
            ],
            payments: [],
          }}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Insufficient stock in Main Shop/i)).toBeInTheDocument();
    expect(screen.getByText(/Sharjah Branch \(10\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Switch Warehouse to Sharjah Branch/i })).toBeInTheDocument();
  });
});
