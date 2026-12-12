'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import {
  useCreateWarehouse,
  useDeactivateWarehouse,
  useDeleteWarehouse,
  useUpdateWarehouse,
  useWarehouses,
} from '@/hooks/use-supply';
import { warehouseFormSchema, type WarehouseFormValues } from '@/lib/validations/supply';
import type { WarehouseRecord } from '@/types/supply';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { FormDialog } from '@/components/common/form-dialog';
import { ConfirmDialog } from '@/components/common/confirm-dialog';

export default function WarehousesPage() {
  const { user } = useAuth();
  const canWrite = rbac.canWriteWarehousesInventory(user?.roleName);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('warehouseName:asc');
  const [statusFilter, setStatusFilter] = React.useState('');

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<WarehouseRecord | null>(null);
  const [deactivateTarget, setDeactivateTarget] = React.useState<WarehouseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WarehouseRecord | null>(null);

  const warehousesQuery = useWarehouses({
    page,
    pageSize: 20,
    search: search || undefined,
    sort: sort || undefined,
    isActive: statusFilter === 'true' ? true : statusFilter === 'false' ? false : undefined,
  });

  const createMutation = useCreateWarehouse();
  const updateMutation = useUpdateWarehouse();
  const deactivateMutation = useDeactivateWarehouse();
  const deleteMutation = useDeleteWarehouse();

  const form = useForm<WarehouseFormValues>({
    resolver: zodResolver(warehouseFormSchema),
    defaultValues: {
      warehouseName: '',
      warehouseLocation: '',
      isActive: true,
    },
  });

  const openDialog = (warehouse: WarehouseRecord | null) => {
    setEditing(warehouse);
    form.reset({
      warehouseName: warehouse?.warehouseName ?? '',
      warehouseLocation: warehouse?.warehouseLocation ?? '',
      isActive: warehouse?.isActive ?? true,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: WarehouseFormValues) => {
    const payload = {
      warehouseName: values.warehouseName,
      warehouseLocation: values.warehouseLocation?.trim() ? values.warehouseLocation.trim() : null,
      isActive: values.isActive,
    };
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.warehouseId, payload });
        toast.success('Warehouse updated');
      } else {
        await createMutation.mutateAsync(payload);
        toast.success('Warehouse created');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save warehouse');
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivateMutation.mutateAsync(deactivateTarget.warehouseId);
      toast.success(`${deactivateTarget.warehouseName} deactivated`);
      setDeactivateTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to deactivate warehouse');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.warehouseId);
      toast.success(`${deleteTarget.warehouseName} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete warehouse');
    }
  };

  const columns: DataTableColumn<WarehouseRecord>[] = [
    {
      key: 'warehouseName',
      header: 'Warehouse Name',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <span className="font-medium">{row.warehouseName}</span>
        </div>
      ),
    },
    {
      key: 'warehouseLocation',
      header: 'Location',
      render: (row) => (
        <span className="text-sm text-muted-foreground">{row.warehouseLocation ?? '—'}</span>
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
        title="Warehouses"
        description="Shop storerooms, godowns, and stock locations."
        actions={
          canWrite ? (
            <Button size="sm" className="gap-1.5" onClick={() => openDialog(null)}>
              <Plus className="h-4 w-4" />
              New Warehouse
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={warehousesQuery.data?.items ?? []}
        rowKey={(r) => r.warehouseId}
        loading={warehousesQuery.isLoading}
        error={warehousesQuery.error?.message ?? null}
        onRetry={() => void warehousesQuery.refetch()}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search warehouse name or location..."
        sort={sort}
        onSortChange={setSort}
        page={page}
        pageSize={20}
        total={warehousesQuery.data?.pagination.total ?? 0}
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
        rowActions={
          canWrite
            ? (row) => (
                <div className="inline-flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${row.warehouseName}`}
                    onClick={() => openDialog(row)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {row.isActive ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Deactivate ${row.warehouseName}`}
                      onClick={() => setDeactivateTarget(row)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Activate ${row.warehouseName}`}
                      onClick={() =>
                        void updateMutation
                          .mutateAsync({ id: row.warehouseId, payload: { isActive: true } })
                          .then(() => toast.success(`${row.warehouseName} activated`))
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
                    title={`Delete ${row.warehouseName}`}
                    aria-label={`Delete ${row.warehouseName}`}
                    onClick={() => setDeleteTarget(row)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )
            : undefined
        }
      />

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? 'Edit Warehouse' : 'New Warehouse'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="warehouseName">Warehouse Name</Label>
            <Input id="warehouseName" placeholder="e.g., Main Shop" {...form.register('warehouseName')} />
            {form.formState.errors.warehouseName && (
              <p className="text-xs text-destructive">
                {form.formState.errors.warehouseName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="warehouseLocation">Location / Address (Optional)</Label>
            <Input
              id="warehouseLocation"
              placeholder="e.g., Ground Floor Storeroom"
              {...form.register('warehouseLocation')}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...form.register('isActive')}
            />
            Active Warehouse
          </label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              Save
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate Warehouse"
        description={
          deactivateTarget
            ? `Deactivate "${deactivateTarget.warehouseName}"? Warehouses that still hold Inventory quantity > 0 cannot be deactivated.`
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
        title="Delete Warehouse"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.warehouseName}"? This only succeeds if it holds no stock and has no movements, sales, or purchases.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
