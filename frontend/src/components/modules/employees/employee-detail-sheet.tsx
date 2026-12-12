'use client';

import { Calendar, Mail, MapPin, Phone, Shield, User } from 'lucide-react';
import { useEmployee } from '@/hooks/use-employees';
import { formatCurrency } from '@/lib/currency';
import { resolveMediaUrl } from '@/lib/media';
import { StatusBadge } from '@/components/common/status-badge';
import { FormSheet } from '@/components/common/form-dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface EmployeeDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: number | null;
}

export function EmployeeDetailSheet({
  open,
  onOpenChange,
  employeeId,
}: EmployeeDetailSheetProps) {
  const { data: employee, isLoading } = useEmployee(open ? employeeId : null);

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Employee Profile"
      description="Staff record, role, and contact details."
    >
      {isLoading || !employee ? (
        <div className="space-y-3 py-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 p-3">
            <div className="flex items-center gap-3">
              {employee.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(employee.imageUrl)}
                  alt={`${employee.firstName} ${employee.lastName}`}
                  className="h-16 w-16 shrink-0 rounded-full border object-cover ring-2 ring-primary/20"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-base font-bold text-primary">
                  {(employee.firstName[0] ?? '') + (employee.lastName[0] ?? '')}
                </div>
              )}
              <div>
                <p className="text-base font-semibold">
                  {employee.firstName} {employee.lastName}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  {employee.roleName}
                  {employee.username ? ` · @${employee.username}` : ' · NonLogin Staff'}
                </p>
              </div>
            </div>
            <StatusBadge status={employee.isActive ? 'Active' : 'Inactive'} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Account Type</p>
              <div className="mt-1 flex items-center gap-1.5 font-medium">
                <User className="h-3.5 w-3.5 text-primary" />
                <Badge variant="outline">{employee.type}</Badge>
              </div>
            </div>

            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Monthly Salary</p>
              <p className="mt-1 font-semibold tabular-nums">{formatCurrency(employee.salary)}</p>
            </div>

            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Hire Date</p>
              <p className="mt-1 flex items-center gap-1.5 font-mono text-xs">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                {employee.hireDate}
              </p>
            </div>

            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Email</p>
              <p className="mt-1 flex items-center gap-1.5 break-all text-xs">
                <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
                {employee.email ?? 'Not provided'}
              </p>
            </div>
          </div>

          <div className="rounded-md border p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Phone className="h-3.5 w-3.5 text-primary" />
              Phone Numbers
            </p>
            {employee.phones.length === 0 ? (
              <p className="mt-1.5 text-xs text-muted-foreground">No phone numbers recorded</p>
            ) : (
              <ul className="mt-1.5 space-y-1 font-mono text-xs">
                {employee.phones.map((p) => (
                  <li key={p.phoneId}>{p.phoneNumber}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-md border p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              Addresses
            </p>
            {employee.addresses.length === 0 ? (
              <p className="mt-1.5 text-xs text-muted-foreground">No addresses recorded</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-xs">
                {employee.addresses.map((a) => (
                  <li key={a.addressId}>{a.address}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </FormSheet>
  );
}
