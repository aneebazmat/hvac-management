import Link from 'next/link';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NavigationLoader } from '@/components/layout/navigation-loader';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

describe('NavigationLoader', () => {
  it('shows the animated navigation indicator when clicking an internal link', () => {
    render(
      <div>
        <NavigationLoader />
        <Link href="/sales">Go to Sales</Link>
      </div>,
    );

    expect(screen.queryByText('Loading view...')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Go to Sales'));

    expect(screen.getByText('Loading view...')).toBeInTheDocument();
  });

  it('does not trigger when clicking a link to the current URL', () => {
    render(
      <div>
        <NavigationLoader />
        <Link href="/">Reload Same</Link>
      </div>,
    );

    fireEvent.click(screen.getByText('Reload Same'));
    expect(screen.queryByText('Loading view...')).not.toBeInTheDocument();
  });
});
