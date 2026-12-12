import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EmployeeDetail } from '@/types/auth';
import PublicHomePage from '../src/app/(public)/page';
import DubaiBlogPage from '../src/app/(public)/blog/page';

let mockAuthUser: EmployeeDetail | null = null;

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    user: mockAuthUser,
    isLoading: false,
    isAuthenticated: Boolean(mockAuthUser),
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/hooks/use-shop-profile', () => ({
  useShopProfile: () => ({
    data: {
      name: 'CoolAir Dubai & Appliances',
      address: 'Al Quoz Industrial Area 3, Dubai',
      phone: '+971-4-555-0192',
      email: 'service@coolair.ae',
      mapEmbedUrl: '',
      defaultTaxRate: 0,
      logoUrl: '',
      shopImageUrl: '/images/shop-showroom.jpg',
      heroImageUrl: '/images/hero-hvac.jpg',
    },
  }),
}));

vi.mock('@/hooks/use-services', () => ({
  useServiceTypes: () => ({
    isLoading: false,
    data: [
      {
        serviceTypeId: 1,
        serviceName: 'AC Coil Deep Clean & Gas Check',
        description: 'Tropicalized coil wash and refrigerant pressure calibration',
        defaultCharges: 3500,
        isActive: true,
      },
    ],
  }),
}));

vi.mock('@/hooks/use-catalog', () => ({
  useProducts: () => ({
    isLoading: false,
    data: {
      items: [
        {
          productId: 10,
          categoryId: 1,
          categoryName: 'Split AC',
          brandId: 1,
          brandName: 'Gree',
          productName: 'Gree T3 Inverter 2.0 Ton',
          model: 'GWH24-T3',
          unitOfMeasure: 'Unit',
          retailPrice: 185000,
          wholeSalePrice: 172000,
          isSerialTracked: true,
          isActive: true,
          imageUrl: '/images/hero-hvac.jpg',
          kind: 'AC',
          ac: { acType: 'Split', coolingCapacity: 2, refrigerantType: 'R32', isInverter: true },
        },
        {
          productId: 11,
          categoryId: 1,
          categoryName: 'Split AC',
          brandId: 2,
          brandName: 'Haier',
          productName: 'Haier Pearl 1.5 Ton',
          model: 'HSU-18HFM',
          unitOfMeasure: 'Unit',
          retailPrice: 145000,
          wholeSalePrice: 135000,
          isSerialTracked: true,
          isActive: true,
          imageUrl: '/images/hero-hvac.jpg',
          kind: 'AC',
          ac: { acType: 'Split', coolingCapacity: 1.5, refrigerantType: 'R32', isInverter: true },
        },
      ],
    },
  }),
}));

vi.mock('@/hooks/use-website', async () => {
  const actual = await vi.importActual<typeof import('../src/hooks/use-website')>('../src/hooks/use-website');
  return {
    ...actual,
    useBlogPosts: () => ({
      isLoading: false,
      data: [
        {
          id: 1,
          slug: 'preparing-split-and-ducted-ac-for-dubai-48c-summer-peak',
          title: "Preparing Your Split & Ducted AC for Dubai's 48°C Summer Peak",
          excerpt: 'Essential coil chemical wash and capacitor checks before peak summer.',
          content: 'Detailed Dubai summer HVAC guide paragraph content for testing display.',
          category: 'Summer Prep',
          dubaiArea: 'Dubai Marina & JBR',
          author: 'Engr. Tariq Al-Mansoori',
          readTimeMinutes: 5,
          isPublished: true,
          createdAt: '2026-04-02T09:00:00.000Z',
          updatedAt: '2026-04-02T09:00:00.000Z',
        },
      ],
    }),
    useBookPublicProduct: () => ({
      isPending: false,
      mutateAsync: vi.fn().mockResolvedValue({
        bookingReference: '#701',
        saleId: 701,
        customerId: 88,
        productId: 11,
        productName: 'Haier Pearl 1.5 Ton',
        model: 'HSU-18HFM',
        brandName: 'Haier',
        categoryName: 'Split AC',
        specSummary: 'Split · 1.5 Ton · R32 · Inverter',
        quantity: 1,
        purchaseType: 'Retail',
        unitPrice: 145000,
        totalAmount: 145000,
        deliveryAddress: 'Marina Gate, Dubai',
        deliveryDate: null,
        status: 'Draft',
      }),
    }),
    useCreateBlogPost: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useUpdateBlogPost: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useDeleteBlogPost: () => ({ isPending: false, mutateAsync: vi.fn() }),
    usePublicStats: () => ({
      isLoading: false,
      data: {
        establishedYear: 2011,
        yearsOfService: 15,
        customersServed: 42,
        completedServices: 31,
        totalServiceOrders: 36,
        confirmedSales: 25,
        activeProducts: 18,
        activeBrands: 12,
        unitsDelivered: 64,
        totalCustomersServed: 12542,
        totalJobsHandled: 28436,
        totalUnitsDelivered: 36064,
      },
    }),
    useSiteSlides: () => ({
      isLoading: false,
      data: [
        {
          slideId: 1,
          pageKey: 'home',
          sortOrder: 1,
          src: '/api/v1/media/assets/10',
          alt: 'CoolAir Dubai & Appliances',
          badge: 'T3 Tropicalized Cooling',
          title: 'Showroom & Engineering',
          subtitle: 'Certified HVAC sales and service',
        },
        {
          slideId: 2,
          pageKey: 'home',
          sortOrder: 2,
          src: '/api/v1/media/assets/11',
          alt: 'Certified technician inspecting wall-mounted inverter AC',
          badge: 'Certified Dispatch',
          title: 'Clean Installations',
          subtitle: 'Calibrated commissioning',
        },
      ],
    }),
    usePublicReviews: () => ({
      isLoading: false,
      data: {
        summary: { totalCount: 1, averageRating: 5.0 },
        items: [
          {
            reviewId: 1,
            customerName: 'Faisal Al-Suwaidi',
            locationOrCompany: 'Al Barsha Villa, Dubai',
            serviceTag: 'AC Installation',
            rating: 5,
            comment: 'Supplied and installed three 2.0 Ton inverter units with OEM serial tracking.',
            verifiedCustomer: true,
            createdAt: '2026-10-18T10:15:00.000Z',
          },
        ],
      },
    }),
    useCreatePublicReview: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useDeletePublicReview: () => ({ isPending: false, mutateAsync: vi.fn() }),
  };
});

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Public Website Pages', () => {
  it('renders Home page with All Products filterable by Ton and interactive Book Product sheet', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderWithQuery(<PublicHomePage />);

      expect(
        screen.getByText(/Precision HVAC Systems, Rapid Repairs & Appliance Trading/i),
      ).toBeInTheDocument();
      expect(screen.getByText('AC Coil Deep Clean & Gas Check')).toBeInTheDocument();
      expect(screen.getByText('Gree T3 Inverter 2.0 Ton')).toBeInTheDocument();
      expect(screen.getByText('Haier Pearl 1.5 Ton')).toBeInTheDocument();
      expect(screen.getByAltText('CoolAir Dubai & Appliances')).toHaveAttribute(
        'src',
        'http://localhost:4000/api/v1/media/assets/10',
      );
      expect(screen.getByText('Customers Served')).toBeInTheDocument();
      expect(screen.getByText('12,542+')).toBeInTheDocument();
      expect(screen.getByText('15+ Years')).toBeInTheDocument();
      expect(screen.getByText('What Our Customers Say About Us')).toBeInTheDocument();
      expect(screen.getByText('Faisal Al-Suwaidi')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Write a Review/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Next slide' })).toBeInTheDocument();
      expect(screen.getByAltText('Gree T3 Inverter 2.0 Ton')).toHaveAttribute(
        'src',
        '/images/hero-hvac.jpg',
      );

      // Filter by 1.5 Ton
      const tonSelect = screen.getByLabelText('Filter by tonnage');
      fireEvent.change(tonSelect, { target: { value: '1.5' } });
      expect(screen.getByText('Haier Pearl 1.5 Ton')).toBeInTheDocument();
      expect(screen.queryByText('Gree T3 Inverter 2.0 Ton')).not.toBeInTheDocument();

      // Click Book Product on filtered card -> opens configurator sheet with AC Type, Ton, Model
      fireEvent.click(screen.getByRole('button', { name: /^Book Product$/i }));
      expect(screen.getByText('Book HVAC Product')).toBeInTheDocument();
      expect(screen.getByLabelText('Select Product / AC Model *')).toHaveValue('11');

      // Submit booking and verify confirmation receipt renders cleanly without invalid HTML nesting
      fireEvent.change(screen.getByLabelText('First Name *'), { target: { value: 'Ayesha' } });
      fireEvent.change(screen.getByLabelText('Last Name *'), { target: { value: 'Khan' } });
      fireEvent.change(screen.getByLabelText('Phone Number *'), {
        target: { value: '+971-50-2233445' },
      });
      fireEvent.change(screen.getByLabelText('Delivery / Installation Address *'), {
        target: { value: 'Marina Gate, Dubai' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Confirm Product Booking/i }));

      await waitFor(() => {
        expect(screen.getByText('#701')).toBeInTheDocument();
      });
      expect(screen.getByText('Draft')).toBeInTheDocument();
      const nestingErrors = errorSpy.mock.calls.filter((args) =>
        String(args[0]).includes('cannot be a descendant of'),
      );
      expect(nestingErrors).toHaveLength(0);
    } finally {
      errorSpy.mockRestore();
    }
  }, 15000);

  it('hides blog editorial actions from public visitors and shows New Article to Managers', () => {
    mockAuthUser = null;
    const firstRender = renderWithQuery(<DubaiBlogPage />);

    expect(screen.getByText('Blog')).toBeInTheDocument();
    expect(screen.getByText(/Dubai Cooling Guides, DEWA Tips & Technical Notes/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Article/i })).not.toBeInTheDocument();
    expect(screen.getByText('Dubai Marina & JBR')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search area, topic, refrigerant/i)).toBeInTheDocument();
    firstRender.unmount();

    mockAuthUser = {
      employeeId: 3,
      roleId: 2,
      roleName: 'Manager',
      firstName: 'Asif',
      lastName: 'Malik',
      email: null,
      hireDate: '2026-01-01',
      salary: 0,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      type: 'Login',
      username: 'asifmalik',
      primaryPhone: null,
      addresses: [],
      phones: [],
    };
    renderWithQuery(<DubaiBlogPage />);
    expect(screen.getByRole('button', { name: /New Article/i })).toBeInTheDocument();
    mockAuthUser = null;
  });
});
