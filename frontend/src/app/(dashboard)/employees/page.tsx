'use client';

import * as React from 'react';
import { Eye, KeyRound, Pencil, Plus, Trash2, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import {
  useDeactivateEmployee,
  useDeleteEmployee,
  useEmployees,
  useRoles,
} from '@/hooks/use-employees';
import { formatCurrency } from '@/lib/currency';
import { resolveMediaUrl } from '@/lib/media';
import type { EmployeeSummary } from '@/types/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { EmployeeFormSheet } from '@/components/modules/employees/employee-form-sheet';
import { ResetPasswordDialog } from '@/components/modules/employees/reset-password-dialog';
import { EmployeeDetailSheet } from '@/components/modules/employees/employee-detail-sheet';

export default function EmployeesPage() {
  const { user } = useAuth();
  const canRead = rbac.canReadEmployees(user?.roleName);
  const canWrite = rbac.canWriteEmployees(user?.roleName);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('employeeId:desc');
  const [roleIdFilter, setRoleIdFilter] = React.useState<string>('');
  const [typeFilter, setTypeFilter] = React.useState<string>('');
  const [statusFilter, setStatusFilter] = React.useState<string>('');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [detailId, setDetailId] = React.useState<number | null>(null);
  const [resetTarget, setResetTarget] = React.useState<{
    employeeId: number;
    fullName: string;
    username: string | null;
  } | null>(null);
  const [deactivateTarget, setDeactivateTarget] = React.useState<EmployeeSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<EmployeeSummary | null>(null);

  const rolesQuery = useRoles(canRead);
  const employeesQuery = useEmployees(
    {
      page,
      pageSize: 20,
      search: search || undefined,
      sort: sort || undefined,
      roleId: roleIdFilter ? Number(roleIdFilter) : undefined,
      type: typeFilter === 'Login' || typeFilter === 'NonLogin' ? typeFilter : undefined,
      isActive: statusFilter === 'true' ? true : statusFilter === 'false' ? false : undefined,
    },
    canRead,
  );
  const deactivateMutation = useDeactivateEmployee();
  const deleteMutation = useDeleteEmployee();

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivateMutation.mutateAsync(deactivateTarget.employeeId);
      toast.success(`${deactivateTarget.firstName} ${deactivateTarget.lastName} deactivated`);
      setDeactivateTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to deactivate employee');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.employeeId);
      toast.success(`${deleteTarget.firstName} ${deleteTarget.lastName} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete employee');
    }
  };

  const columns: DataTableColumn<EmployeeSummary>[] = [
    {
      key: 'firstName',
      header: 'Employee',
      sortable: true,
      render: (row) => {
        const avatarUrl = resolveMediaUrl(row.imageUrl);
        return (
          <div className="flex items-center gap-3">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={`${row.firstName} ${row.lastName}`}
                className="h-11 w-11 shrink-0 rounded-full border object-cover ring-1 ring-border"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-sm font-semibold text-primary">
                {(row.firstName[0] ?? '') + (row.lastName[0] ?? '')}
              </div>
            )}
            <div>
              <p className="font-medium text-foreground">
                {row.firstName} {row.lastName}
              </p>
              <p className="text-xs text-muted-foreground">
                {row.username ? `@${row.username}` : row.email ?? 'No login / email'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'roleName',
      header: 'Role',
      sortable: true,
      render: (row) => <Badge variant="outline">{row.roleName}</Badge>,
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">{row.type}</span>
      ),
    },
    {
      key: 'primaryPhone',
      header: 'Phone',
      render: (row) => (
        <span className="font-mono text-xs">{row.primaryPhone ?? '—'}</span>
      ),
    },
    {
      key: 'salary',
      header: 'Salary',
      sortable: true,
      render: (row) => <span className="tabular-nums">{formatCurrency(row.salary)}</span>,
    },
    {
      key: 'hireDate',
      header: 'Hire Date',
      sortable: true,
      render: (row) => <span className="font-mono text-xs">{row.hireDate}</span>,
    },
    {
      key: 'isActive',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Roles"
        description={
          canWrite
            ? 'Manage permanent login staff, technicians, and seasonal helpers.'
            : 'Read-only directory of shop employees and roles.'
        }
        actions={
          canWrite ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setEditingId(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Employee
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={employeesQuery.data?.items ?? []}
        rowKey={(row) => row.employeeId}
        loading={employeesQuery.isLoading}
        error={employeesQuery.error?.message ?? null}
        onRetry={() => void employeesQuery.refetch()}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search name, email, username..."
        sort={sort}
        onSortChange={(nextSort) => {
          setSort(nextSort);
          setPage(1);
        }}
        page={page}
        pageSize={20}
        total={employeesQuery.data?.pagination.total ?? 0}
        onPageChange={setPage}
        filters={
          <>
            <select
              aria-label="Filter by role"
              value={roleIdFilter}
              onChange={(e) => {
                setRoleIdFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Roles</option>
              {(rolesQuery.data ?? []).map((r) => (
                <option key={r.roleId} value={r.roleId}>
                  {r.roleName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by account type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Types</option>
              <option value="Login">Login</option>
              <option value="NonLogin">NonLogin</option>
            </select>

            <select
              aria-label="Filter by active status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </>
        }
        rowActions={(row) => (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`View ${row.firstName}`}
              onClick={() => setDetailId(row.employeeId)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            {canWrite && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${row.firstName}`}
                  onClick={() => {
                    setEditingId(row.employeeId);
                    setFormOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {row.type === 'Login' && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Reset password for ${row.firstName}`}
                    onClick={() =>
                      setResetTarget({
                        employeeId: row.employeeId,
                        fullName: `${row.firstName} ${row.lastName}`,
                        username: row.username,
                      })
                    }
                  >
                    <KeyRound className="h-4 w-4" />
                  </Button>
                )}
                {row.isActive && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title={`Deactivate ${row.firstName}`}
                    aria-label={`Deactivate ${row.firstName}`}
                    onClick={() => setDeactivateTarget(row)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <UserX className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  title={`Delete ${row.firstName}`}
                  aria-label={`Delete ${row.firstName}`}
                  onClick={() => setDeleteTarget(row)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        )}
      />

      <EmployeeFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        employeeId={editingId}
        roles={rolesQuery.data ?? []}
      />

      <EmployeeDetailSheet
        open={detailId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        employeeId={detailId}
      />

      <ResetPasswordDialog
        open={resetTarget !== null}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
        employee={resetTarget}
      />

      <ConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate Employee"
        description={
          deactivateTarget
            ? `Deactivate ${deactivateTarget.firstName} ${deactivateTarget.lastName}? They will no longer be able to sign in or be assigned new work.`
            : ''
        }
        confirmLabel="Deactivate"
        loading={deactivateMutation.isPending}
        onConfirm={handleDeactivate}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Employee"
        description={
          deleteTarget
            ? `Permanently delete ${deleteTarget.firstName} ${deleteTarget.lastName}? This only succeeds if the employee has no sales, purchases, payments, expenses, or service history.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
