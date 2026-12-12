import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeSwitcher } from '@/components/layout/theme-switcher';
import SettingsShopProfilePage from '@/app/(dashboard)/settings/page';

const setThemeMock = vi.fn();

vi.mock('next-themes', () => ({
  useTheme: () => ({
    theme: 'system',
    resolvedTheme: 'light',
    setTheme: setThemeMock,
  }),
}));

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    user: {
      employeeId: 5,
      roleId: 1,
      roleName: 'Administrator',
      firstName: 'Aneeb',
      lastName: 'Azmat',
      email: 'aneeb@coolair.pk',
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
    error: null,
    refetch: vi.fn(),
  }),
  useChangePassword: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

describe('ThemeSwitcher', () => {
  beforeEach(() => {
    setThemeMock.mockClear();
  });

  it('allows switching between Light, Dark, and System themes', async () => {
    render(<ThemeSwitcher />);

    const trigger = screen.getByRole('button', { name: /switch color theme/i });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    const darkOption = await screen.findByRole('menuitemradio', { name: /dark/i });
    fireEvent.click(darkOption);
    expect(setThemeMock).toHaveBeenCalledWith('dark');

    fireEvent.keyDown(trigger, { key: 'Enter' });
    const lightOption = await screen.findByRole('menuitemradio', { name: /light/i });
    fireEvent.click(lightOption);
    expect(setThemeMock).toHaveBeenCalledWith('light');

    fireEvent.keyDown(trigger, { key: 'Enter' });
    const systemOption = await screen.findByRole('menuitemradio', { name: /system/i });
    fireEvent.click(systemOption);
    expect(setThemeMock).toHaveBeenCalledWith('system');
  });
});

describe('SettingsShopProfilePage', () => {
  it('renders shop profile details and fallback message when map URL is empty', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <SettingsShopProfilePage />
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Shop Profile' })).toBeInTheDocument();
    expect(screen.getByText('CoolAir HVAC & Appliances (Demo)')).toBeInTheDocument();
    expect(screen.getByText(/Map embed URL not configured/i)).toBeInTheDocument();
    expect(screen.getByText(/Shop & Hero Pictures/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Profile/i })).toBeInTheDocument();
  });

  it('opens the responsive Edit Shop Profile sheet with picture uploaders', async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <SettingsShopProfilePage />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));

    expect(await screen.findByText('Edit Shop Profile')).toBeInTheDocument();
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText('Hero Section Picture')).toBeInTheDocument();
    expect(within(sheet).getByText('Shop Showroom Picture')).toBeInTheDocument();
    expect(within(sheet).getByText('Shop Logo (Optional)')).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Save Changes/i })).toBeInTheDocument();
  });
});
