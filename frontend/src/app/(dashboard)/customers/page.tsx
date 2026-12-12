'use client';

import * as React from 'react';
import Link from 'next/link';
import { Building2, Eye, Pencil, Plus, Trash2, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { useCustomers, useDeactivateCustomer, useDeleteCustomer } from '@/hooks/use-customers';
import { CUSTOMER_TYPES } from '@/lib/validations/customers';
import type { CustomerRecord, CustomerType } from '@/types/customers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { CustomerFormSheet } from '@/components/modules/customers/customer-form-sheet';

export default function CustomersPage() {
  const { user } = useAuth();
  const canWrite = rbac.canWriteCustomers(user?.roleName);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('customerId:desc');
  const [typeFilter, setTypeFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [deactivateTarget, setDeactivateTarget] = React.useState<CustomerRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<CustomerRecord | null>(null);

  const customersQuery = useCustomers({
    page,
    pageSize: 20,
    search: search || undefined,
    sort: sort || undefined,
    type: (typeFilter as CustomerType) || undefined,
    isActive: statusFilter === 'true' ? true : statusFilter === 'false' ? false : undefined,
  });
  const deactivateMutation = useDeactivateCustomer();
  const deleteMutation = useDeleteCustomer();

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivateMutation.mutateAsync(deactivateTarget.customerId);
      toast.success(`${deactivateTarget.firstName} ${deactivateTarget.lastName} deactivated`);
      setDeactivateTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to deactivate customer');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.customerId);
      toast.success(`${deleteTarget.firstName} ${deleteTarget.lastName} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete customer');
    }
  };

  const columns: DataTableColumn<CustomerRecord>[] = [
    {
      key: 'firstName',
      header: 'Customer',
      sortable: true,
      render: (row) => (
        <div>
          <Link
            href={`/customers/${row.customerId}`}
            className="font-medium text-foreground hover:text-primary hover:underline"
          >
            {row.firstName} {row.lastName}
          </Link>
          {row.businessName && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <Building2 className="h-3 w-3 text-primary" />
              {row.businessName}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      render: (row) => (
        <Badge variant={row.type === 'Wholesale' ? 'info' : 'outline'}>{row.type}</Badge>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => <span className="font-mono text-xs">{row.phone ?? '—'}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => <span className="text-sm text-muted-foreground">{row.email ?? '—'}</span>,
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
        title="Customers"
        description="Retail homeowners and Wholesale commercial clients (clinics, mosques, banks, dealers)."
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
              New Customer
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={customersQuery.data?.items ?? []}
        rowKey={(row) => row.customerId}
        loading={customersQuery.isLoading}
        error={customersQuery.error?.message ?? null}
        onRetry={() => void customersQuery.refetch()}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search name, phone, email, business..."
        sort={sort}
        onSortChange={(nextSort) => {
          setSort(nextSort);
          setPage(1);
        }}
        page={page}
        pageSize={20}
        total={customersQuery.data?.pagination.total ?? 0}
        onPageChange={setPage}
        filters={
          <>
            <select
              aria-label="Filter by customer type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Types</option>
              {CUSTOMER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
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
            <Button variant="ghost" size="icon" asChild aria-label={`View ${row.firstName}`}>
              <Link href={`/customers/${row.customerId}`}>
                <Eye className="h-4 w-4" />
              </Link>
            </Button>
            {canWrite && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${row.firstName}`}
                  onClick={() => {
                    setEditingId(row.customerId);
                    setFormOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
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

      <CustomerFormSheet open={formOpen} onOpenChange={setFormOpen} customerId={editingId} />

      <ConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate Customer"
        description={
          deactivateTarget
            ? `Deactivate ${deactivateTarget.firstName} ${deactivateTarget.lastName}? Past sales and service orders remain preserved.`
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
        title="Delete Customer"
        description={
          deleteTarget
            ? `Permanently delete ${deleteTarget.firstName} ${deleteTarget.lastName}? This only succeeds if the customer has no sales or service orders.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
