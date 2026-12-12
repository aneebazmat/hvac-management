import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/components/common/status-badge';
import { formatCurrency } from '@/lib/currency';

describe('StatusBadge', () => {
  it('renders status label with expected semantic badge classes', () => {
    render(
      <div>
        <StatusBadge status="Pending" />
        <StatusBadge status="Confirmed" />
        <StatusBadge status="Unpaid" />
        <StatusBadge status="InProgress" />
        <StatusBadge status="Retired" />
      </div>,
    );

    expect(screen.getByText('Pending')).toHaveClass('text-status-warning');
    expect(screen.getByText('Confirmed')).toHaveClass('text-status-success');
    expect(screen.getByText('Unpaid')).toHaveClass('text-status-danger');
    expect(screen.getByText('InProgress')).toHaveClass('text-status-violet');
    expect(screen.getByText('Retired')).toHaveClass('text-status-neutral');
  });
});

describe('formatCurrency', () => {
  it('formats PKR currency with Rs. prefix', () => {
    expect(formatCurrency(45000)).toBe('Rs. 45,000');
    expect(formatCurrency(0)).toBe('Rs. 0');
  });
});
