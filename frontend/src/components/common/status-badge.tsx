import { Badge, type BadgeProps } from '@/components/ui/badge';

export type StatusValue =
  | 'Pending'
  | 'Assigned'
  | 'InProgress'
  | 'Completed'
  | 'Cancelled'
  | 'Reassigned'
  | 'Draft'
  | 'Confirmed'
  | 'Unpaid'
  | 'Partially Paid'
  | 'Paid'
  | 'InStock'
  | 'Sold'
  | 'Returned'
  | 'UnderRepair'
  | 'Retired'
  | 'Active'
  | 'Inactive'
  | 'PurchaseIn'
  | 'SaleOut'
  | 'TransferIn'
  | 'TransferOut'
  | 'AdjustmentIn'
  | 'AdjustmentOut'
  | 'ReturnIn';

const STATUS_VARIANT_MAP: Record<StatusValue, NonNullable<BadgeProps['variant']>> = {
  // ServiceOrder & ServiceAssignment
  Pending: 'warning',
  Assigned: 'info',
  InProgress: 'violet',
  Completed: 'success',
  Cancelled: 'neutral',
  Reassigned: 'warning',

  // Sale
  Draft: 'neutral',
  Confirmed: 'success',

  // Purchase & Computed Payment Status
  Unpaid: 'danger',
  'Partially Paid': 'warning',
  Paid: 'success',

  // ProductUnit
  InStock: 'success',
  Sold: 'info',
  Returned: 'warning',
  UnderRepair: 'violet',
  Retired: 'neutral',

  // Master active flags
  Active: 'success',
  Inactive: 'neutral',

  // StockMovement types
  PurchaseIn: 'success',
  SaleOut: 'info',
  TransferIn: 'success',
  TransferOut: 'warning',
  AdjustmentIn: 'success',
  AdjustmentOut: 'danger',
  ReturnIn: 'violet',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const variant =
    STATUS_VARIANT_MAP[status as StatusValue] ?? 'neutral';

  return (
    <Badge variant={variant} className={className}>
      {status}
    </Badge>
  );
}
