import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { canAccessNav, canReadEmployees, canWriteEmployees } from '@/lib/permissions';
import { canAccessRoute, rbac } from '@/lib/rbac';
import { employeeFormSchema } from '@/lib/validations/employees';
import type { EmployeeDetail } from '@/types/auth';
import { AppShell } from '@/components/layout/app-shell';
import { SidebarContent } from '@/components/layout/sidebar';
import LoginPage from '@/app/(auth)/login/page';

const replaceMock = vi.fn();
let currentPathname = '/dashboard';
let mockAuthState: {
  user: EmployeeDetail | null;
  isLoading: boolean;
  isAuthenticated: boolean;
} = {
  user: null,
  isLoading: false,
  isAuthenticated: false,
};
const loginMutateAsyncMock = vi.fn();

let currentSearchParams = 'next=/sales';

vi.mock('next/navigation', () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(currentSearchParams),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'light', resolvedTheme: 'light', setTheme: vi.fn() }),
}));

vi.mock('@/hooks/use-auth', () => ({
  AUTH_QUERY_KEY: ['auth', 'me'],
  useAuth: () => ({
    ...mockAuthState,
    error: null,
    refetch: vi.fn(),
  }),
  useLogin: () => ({
    mutateAsync: loginMutateAsyncMock,
    isPending: false,
  }),
  useLogout: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ loggedOut: true }),
    isPending: false,
  }),
  useChangePassword: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUploadMyAvatar: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock('@/hooks/use-shop-profile', () => ({
  useShopProfile: () => ({
    data: {
      name: 'CoolAir Dubai & Appliances',
      address: 'Al Quoz, Dubai',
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

function makeUser(roleName: EmployeeDetail['roleName'], employeeId = 5): EmployeeDetail {
  return {
    employeeId,
    roleId: 1,
    roleName,
    firstName: 'Test',
    lastName: roleName,
    email: 'staff@coolair.ae',
    hireDate: '2026-01-01',
    salary: 0,
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    type: 'Login',
    username: roleName.toLowerCase().replace(/\s+/g, ''),
    primaryPhone: null,
    addresses: [],
    phones: [],
  };
}

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('RBAC permission helpers', () => {
  it('grants Employee read/write accurately per role', () => {
    expect(canReadEmployees('Administrator')).toBe(true);
    expect(canWriteEmployees('Administrator')).toBe(true);

    expect(canReadEmployees('Manager')).toBe(true);
    expect(canWriteEmployees('Manager')).toBe(false);

    expect(canReadEmployees('Sales Staff')).toBe(false);
    expect(canReadEmployees('InventoryStaff')).toBe(false);
    expect(canReadEmployees('Technician')).toBe(false);
  });

  it('enforces route permissions across all 5 operational roles', () => {
    expect(canAccessNav('Administrator', '/employees')).toBe(true);
    expect(canAccessRoute('Administrator', '/employees')).toBe(true);
    expect(canAccessRoute('Administrator', '/finance')).toBe(true);
    expect(canAccessRoute('Administrator', '/settings')).toBe(true);
    expect(rbac.canEditShopProfile('Administrator')).toBe(true);

    expect(canAccessRoute('Manager', '/settings')).toBe(false);
    expect(rbac.canEditShopProfile('Manager')).toBe(false);

    expect(canAccessRoute('Sales Staff', '/employees')).toBe(false);
    expect(canAccessRoute('Sales Staff', '/purchases')).toBe(false);
    expect(canAccessRoute('Sales Staff', '/sales')).toBe(true);
    expect(canAccessRoute('Sales Staff', '/service-orders')).toBe(true);

    expect(canAccessRoute('InventoryStaff', '/purchases')).toBe(true);
    expect(canAccessRoute('InventoryStaff', '/suppliers')).toBe(true);
    expect(canAccessRoute('InventoryStaff', '/finance')).toBe(false);
    expect(rbac.canRecordPurchasePayments('InventoryStaff')).toBe(false);

    expect(canAccessRoute('Technician', '/service-orders')).toBe(true);
    expect(canAccessRoute('Technician', '/customers')).toBe(true);
    expect(canAccessRoute('Technician', '/sales')).toBe(false);
    expect(canAccessRoute('Technician', '/settings')).toBe(false);
    expect(canAccessRoute(null, '/dashboard')).toBe(false);
  });
});

describe('Auth & AppShell RBAC enforcement', () => {
  beforeEach(() => {
    replaceMock.mockReset();
    loginMutateAsyncMock.mockReset();
    currentPathname = '/dashboard';
    currentSearchParams = 'next=/sales';
    mockAuthState = { user: null, isLoading: false, isAuthenticated: false };
  });

  it('redirects unauthenticated dashboard visitors to /login?next=...', async () => {
    currentPathname = '/purchases';
    renderWithQuery(
      <AppShell>
        <div>Secret Dashboard</div>
      </AppShell>,
    );

    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
    expect(screen.getByText('Redirecting to sign in...')).toBeInTheDocument();
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/login?next=%2Fpurchases');
    });
  });

  it('shows Access Restricted when signed-in role lacks route permission', () => {
    currentPathname = '/employees';
    mockAuthState = { user: makeUser('Technician', 1), isLoading: false, isAuthenticated: true };
    renderWithQuery(
      <AppShell>
        <div>Employees Secret Table</div>
      </AppShell>,
    );

    expect(screen.queryByText('Employees Secret Table')).not.toBeInTheDocument();
    expect(screen.getByText('Access Restricted')).toBeInTheDocument();
  });

  it('renders authorized children and hides forbidden links in SidebarContent', () => {
    currentPathname = '/service-orders';
    const techUser = makeUser('Technician', 1);
    mockAuthState = { user: techUser, isLoading: false, isAuthenticated: true };
    renderWithQuery(
      <AppShell>
        <div>Technician Dispatch</div>
      </AppShell>,
    );

    expect(screen.getByText('Technician Dispatch')).toBeInTheDocument();
    expect(screen.getByText('Technician Workspace')).toBeInTheDocument();

    const sidebarView = renderWithQuery(<SidebarContent collapsed={false} />);
    expect(sidebarView.getAllByText('Service Orders').length).toBeGreaterThan(0);
    expect(sidebarView.queryByText('Purchases')).not.toBeInTheDocument();
    expect(sidebarView.queryByText('Finance')).not.toBeInTheDocument();
    expect(sidebarView.queryByText('Employees')).not.toBeInTheDocument();
  });

  it('submits credentials on LoginPage and navigates to ?next path', async () => {
    loginMutateAsyncMock.mockResolvedValue({
      user: {
        employeeId: 5,
        username: 'aneebazmat',
        roleId: 1,
        role: 'Administrator',
        firstName: 'Aneeb',
        lastName: 'Azmat',
        email: null,
      },
      token: 'jwt-token',
    });

    renderWithQuery(<LoginPage />);

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'aneebazmat' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Admin@1234' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(loginMutateAsyncMock).toHaveBeenCalledWith({
        username: 'aneebazmat',
        password: 'Admin@1234',
      });
    });
    expect(replaceMock).toHaveBeenCalledWith('/sales');
  });

  it('auto-expires an elapsed session in AppShell and shows expiry notice on LoginPage', async () => {
    currentPathname = '/finance';
    mockAuthState = {
      user: {
        ...makeUser('Administrator', 5),
        sessionExpiresAt: new Date(Date.now() - 5000).toISOString(),
        idleTimeoutMinutes: 15,
      },
      isLoading: false,
      isAuthenticated: true,
    };

    renderWithQuery(
      <AppShell>
        <div>Finance Ledger</div>
      </AppShell>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/login?reason=expired&next=%2Ffinance');
    });

    currentSearchParams = 'reason=expired&next=/finance';
    mockAuthState = { user: null, isLoading: false, isAuthenticated: false };
    renderWithQuery(<LoginPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your login session expired. Please sign in again to continue.',
    );
  });
});

describe('M1 employeeFormSchema validation', () => {
  it('requires username and password when creating a Login employee', () => {
    const invalid = employeeFormSchema.safeParse({
      mode: 'create',
      hadLoginAccount: false,
      roleId: 3,
      firstName: 'Ali',
      lastName: 'Khan',
      email: '',
      hireDate: '2026-01-15',
      salary: 25000,
      isActive: true,
      type: 'Login',
      username: '',
      password: '',
      phonesText: '',
      addressesText: '',
    });
    expect(invalid.success).toBe(false);
  });

  it('allows creating a NonLogin helper without username or password', () => {
    const valid = employeeFormSchema.safeParse({
      mode: 'create',
      hadLoginAccount: false,
      roleId: 5,
      firstName: 'Usman',
      lastName: 'Shagird',
      email: '',
      hireDate: '2026-05-01',
      salary: 18000,
      isActive: true,
      type: 'NonLogin',
      username: '',
      password: '',
      phonesText: '+92-300-1112233',
      addressesText: 'Lahore',
    });
    expect(valid.success).toBe(true);
  });
});
