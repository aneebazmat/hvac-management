import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/components/common/status-badge';
import {
  completeAssignmentFormSchema,
  serviceOrderFormSchema,
} from '@/lib/validations/services';

describe('M8 Service Orders Validation & Badges', () => {
  it('validates ServiceOrder booking address and CompletionNotes requirement', () => {
    expect(
      serviceOrderFormSchema.safeParse({
        customerId: 12,
        serviceTypeId: 2,
        serviceAddress: 'AB',
        serviceCharges: 2000,
      }).success,
    ).toBe(false);

    expect(
      completeAssignmentFormSchema.safeParse({
        completionNotes: '   ',
        finalServiceCharges: 2500,
      }).success,
    ).toBe(false);

    expect(
      completeAssignmentFormSchema.safeParse({
        completionNotes: 'Replaced capacitor and tested cooling',
        finalServiceCharges: 2500,
      }).success,
    ).toBe(true);
  });

  it('renders StatusBadge for service workflow statuses', () => {
    render(
      <div>
        <StatusBadge status="Pending" />
        <StatusBadge status="Assigned" />
        <StatusBadge status="InProgress" />
        <StatusBadge status="Completed" />
        <StatusBadge status="Reassigned" />
      </div>,
    );
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Assigned')).toBeInTheDocument();
    expect(screen.getByText('InProgress')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('Reassigned')).toBeInTheDocument();
  });
});
