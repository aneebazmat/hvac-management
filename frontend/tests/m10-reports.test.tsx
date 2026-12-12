import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { buildCsvContent } from '@/lib/csv-export';
import DashboardHomePage from '@/app/(dashboard)/dashboard/page';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    user: {
      employeeId: 5,
      roleId: 1,
      roleName: 'Administrator',
      firstName: 'Aneeb',
      lastName: 'Azmat',
      email: null,
      hireDate: '2026-01-01',
      salary: 0,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      type: 'Login',
      username: 'aneebazmat',
      primaryPhone: null,
      addresses: [],
      phones: [],
    },
    isLoading: false,
    isAuthenticated: true,
  }),
}));

vi.mock('@/hooks/use-services', () => ({
  useTechnicianWorkloads: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/hooks/use-reports', () => ({
  useDashboardSummary: () => ({
    isLoading: false,
    isError: false,
    data: {
      roleView: 'All',
      visibleWidgets: ['sales', 'stock', 'services', 'finance'],
      kpis: {
        todaySalesAmount: 185000,
        todaySalesCount: 1,
        monthRevenue: 540000,
        openServiceOrders: 3,
        lowStockItems: 2,
        supplierPayables: 95000,
        customerReceivables: 40000,
        monthExpenses: 25000,
        myOpenJobs: 0,
        incomingDraftSalesCount: 1,
      },
      charts: {
        monthlyRevenueVsExpenses: [],
        topSellingProducts: [],
        serviceOrdersByStatus: [],
        technicianWorkload: [],
      },
      incomingSalesOrders: [
        {
          saleId: 45,
          customerId: 12,
          customerName: 'Ayesha Khan',
          customerPhone: '+971-50-2233445',
          warehouseName: 'Main Shop',
          saleType: 'Retail',
          saleDate: '2026-12-11T09:00:00.000Z',
          totalAmount: 185000,
          remarks: '[Web Product Booking] Call first',
          isWebBooking: true,
          itemCount: 1,
          itemsSummary: 'Gree T3 Inverter 2.0 Ton ×1',
        },
      ],
      recentActivity: [
        {
          entityType: 'Sale',
          entityId: 40,
          title: 'Sale #40 (Confirmed)',
          subtitle: 'Hamza Tariq',
          amountOrQty: '185000',
          activityDate: '2026-12-10T11:00:00.000Z',
        },
      ],
    },
  }),
}));

describe('M10 Reports CSV Export Utility', () => {
  it('formats CSV headers, escapes quotes/commas, and neutralizes formula injection prefixes', () => {
    const csv = buildCsvContent(
      [
        { key: 'ProductName', label: 'Product', format: 'text' },
        { key: 'Total', label: 'Total (Rs.)', format: 'currency' },
      ],
      [
        { ProductName: 'Gree "Fairy", 1.5T', Total: 185000 },
        { ProductName: '=SUM(A1:A2)', Total: 0 },
      ],
    );

    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Product,Total (Rs.)');
    expect(lines[1]).toBe('"Gree ""Fairy"", 1.5T",185000');
    expect(lines[2]).toBe("'=SUM(A1:A2),0");
  });
});

describe('M10 Dashboard Front View Incoming Orders & Clickable Links', () => {
  it('renders incoming sales orders and clickable KPI and detail links', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <DashboardHomePage />
      </QueryClientProvider>,
    );

    expect(screen.getByText('Incoming Sales Orders')).toBeInTheDocument();
    expect(screen.getByText('Web Booking')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sale #45' })).toHaveAttribute('href', '/sales/45');
    expect(screen.getByRole('link', { name: 'Ayesha Khan' })).toHaveAttribute(
      'href',
      '/customers/12',
    );
    expect(screen.getByRole('link', { name: /View All Drafts/i })).toHaveAttribute(
      'href',
      '/sales?status=Draft',
    );
    expect(screen.getByRole('link', { name: /Incoming Draft Orders/i })).toHaveAttribute(
      'href',
      '/sales?status=Draft',
    );
    expect(screen.getByRole('link', { name: /Low-Stock Alerts/i })).toHaveAttribute(
      'href',
      '/inventory?lowStockOnly=true',
    );
  });
});
