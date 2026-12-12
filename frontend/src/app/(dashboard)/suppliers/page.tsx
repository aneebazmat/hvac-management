'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import {
  useCreateSupplier,
  useDeactivateSupplier,
  useDeleteSupplier,
  useSuppliers,
  useUpdateSupplier,
} from '@/hooks/use-supply';
import { supplierFormSchema, type SupplierFormValues } from '@/lib/validations/supply';
import type { SupplierRecord } from '@/types/supply';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { FormSheet } from '@/components/common/form-dialog';
import { ConfirmDialog } from '@/components/common/confirm-dialog';

export default function SuppliersPage() {
  const { user } = useAuth();
  const canWrite = rbac.canManageSuppliers(user?.roleName);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('supplierName:asc');
  const [statusFilter, setStatusFilter] = React.useState('');

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SupplierRecord | null>(null);
  const [deactivateTarget, setDeactivateTarget] = React.useState<SupplierRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<SupplierRecord | null>(null);

  const suppliersQuery = useSuppliers({
    page,
    pageSize: 20,
    search: search || undefined,
    sort: sort || undefined,
    isActive: statusFilter === 'true' ? true : statusFilter === 'false' ? false : undefined,
  });

  const createMutation = useCreateSupplier();
  const updateMutation = useUpdateSupplier();
  const deactivateMutation = useDeactivateSupplier();
  const deleteMutation = useDeleteSupplier();

  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierFormSchema),
    defaultValues: {
      supplierName: '',
      contactPersonName: '',
      phone: '',
      email: '',
      address: '',
      taxOrRegistrationNumber: '',
      isActive: true,
    },
  });

  const openSheet = (supplier: SupplierRecord | null) => {
    setEditing(supplier);
    form.reset({
      supplierName: supplier?.supplierName ?? '',
      contactPersonName: supplier?.contactPersonName ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      address: supplier?.address ?? '',
      taxOrRegistrationNumber: supplier?.taxOrRegistrationNumber ?? '',
      isActive: supplier?.isActive ?? true,
    });
    setSheetOpen(true);
  };

  const onSubmit = async (values: SupplierFormValues) => {
    const payload = {
      supplierName: values.supplierName,
      contactPersonName: values.contactPersonName?.trim() ? values.contactPersonName.trim() : null,
      phone: values.phone,
      email: values.email?.trim() ? values.email.trim() : null,
      address: values.address?.trim() ? values.address.trim() : null,
      taxOrRegistrationNumber: values.taxOrRegistrationNumber?.trim()
        ? values.taxOrRegistrationNumber.trim()
        : null,
      isActive: values.isActive,
    };

    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.supplierId, payload });
        toast.success('Supplier updated');
      } else {
        await createMutation.mutateAsync(payload);
        toast.success('Supplier created');
      }
      setSheetOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save supplier');
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivateMutation.mutateAsync(deactivateTarget.supplierId);
      toast.success(`${deactivateTarget.supplierName} deactivated`);
      setDeactivateTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to deactivate supplier');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.supplierId);
      toast.success(`${deleteTarget.supplierName} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete supplier');
    }
  };

  const columns: DataTableColumn<SupplierRecord>[] = [
    {
      key: 'supplierName',
      header: 'Supplier',
      sortable: true,
      render: (row) => (
        <div>
          <Link
            href={`/suppliers/${row.supplierId}`}
            className="font-medium text-foreground hover:text-primary hover:underline"
          >
            {row.supplierName}
          </Link>
          {row.contactPersonName && (
            <p className="text-xs text-muted-foreground">Contact: {row.contactPersonName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => <span className="font-mono text-xs">{row.phone}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => <span className="text-sm text-muted-foreground">{row.email ?? '—'}</span>,
    },
    {
      key: 'taxOrRegistrationNumber',
      header: 'Tax / Reg #',
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.taxOrRegistrationNumber ?? '—'}
        </span>
      ),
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
        title="Suppliers"
        description="Vendors for HVAC units, spare parts, copper piping, and refrigerant cylinders."
        actions={
          canWrite ? (
            <Button size="sm" className="gap-1.5" onClick={() => openSheet(null)}>
              <Plus className="h-4 w-4" />
              New Supplier
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={suppliersQuery.data?.items ?? []}
        rowKey={(r) => r.supplierId}
        loading={suppliersQuery.isLoading}
        error={suppliersQuery.error?.message ?? null}
        onRetry={() => void suppliersQuery.refetch()}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search supplier, contact, phone, NTN..."
        sort={sort}
        onSortChange={setSort}
        page={page}
        pageSize={20}
        total={suppliersQuery.data?.pagination.total ?? 0}
        onPageChange={setPage}
        filters={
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
        }
        rowActions={(row) => (
          <div className="inline-flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" asChild aria-label={`View ${row.supplierName}`}>
              <Link href={`/suppliers/${row.supplierId}`}>
                <Eye className="h-4 w-4" />
              </Link>
            </Button>
            {canWrite && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${row.supplierName}`}
                  onClick={() => openSheet(row)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {row.isActive ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Deactivate ${row.supplierName}`}
                    onClick={() => setDeactivateTarget(row)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Power className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Activate ${row.supplierName}`}
                    onClick={() =>
                      void updateMutation
                        .mutateAsync({ id: row.supplierId, payload: { isActive: true } })
                        .then(() => toast.success(`${row.supplierName} activated`))
                        .catch((err) =>
                          toast.error(err instanceof Error ? err.message : 'Activation failed'),
                        )
                    }
                  >
                    <Power className="h-4 w-4 text-status-success" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  title={`Delete ${row.supplierName}`}
                  aria-label={`Delete ${row.supplierName}`}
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

      <FormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editing ? 'Edit Supplier' : 'New Supplier'}
        description="Manage vendor contact and registration details."
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="supplierName">Supplier Name</Label>
            <Input
              id="supplierName"
              placeholder="e.g., Hall Road HVAC Traders"
              {...form.register('supplierName')}
            />
            {form.formState.errors.supplierName && (
              <p className="text-xs text-destructive">
                {form.formState.errors.supplierName.message}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contactPersonName">Contact Person (Optional)</Label>
              <Input id="contactPersonName" {...form.register('contactPersonName')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sup-phone">Phone (Required)</Label>
              <Input id="sup-phone" placeholder="0300-1234567" {...form.register('phone')} />
              {form.formState.errors.phone && (
                <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sup-email">Email (Optional)</Label>
              <Input id="sup-email" type="email" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sup-tax">Tax / Registration # (Optional)</Label>
              <Input id="sup-tax" {...form.register('taxOrRegistrationNumber')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sup-address">Address (Optional)</Label>
            <Input id="sup-address" {...form.register('address')} />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...form.register('isActive')}
            />
            Active Supplier
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Save Changes' : 'Create Supplier'}
            </Button>
          </div>
        </form>
      </FormSheet>

      <ConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate Supplier"
        description={
          deactivateTarget
            ? `Deactivate "${deactivateTarget.supplierName}"? Past purchases remain preserved, but it cannot be selected for new purchases.`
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
        title="Delete Supplier"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.supplierName}"? This only succeeds if the supplier has no purchase orders.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
