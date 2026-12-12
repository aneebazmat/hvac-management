'use client';

import * as React from 'react';
import Link from 'next/link';
import { PackageCheck, PackageX, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  useActivateProduct,
  useBrands,
  useCategories,
  useDeactivateProduct,
  useDeleteProduct,
  useProducts,
} from '@/hooks/use-catalog';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import { resolveMediaUrl } from '@/lib/media';
import { PRODUCT_KINDS } from '@/lib/validations/catalog';
import type { ProductKind, ProductRecord } from '@/types/catalog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ACTypeIllustration } from '@/components/modules/catalog/ac-type-illustration';
import { ProductFormSheet } from '@/components/modules/catalog/product-form-sheet';

function renderSpecSummary(row: ProductRecord): string {
  if (row.kind === 'AC' && row.ac) {
    const parts = [row.ac.acType, `${row.ac.coolingCapacity} TON`];
    if (row.ac.refrigerantType) parts.push(row.ac.refrigerantType);
    if (row.ac.isInverter) parts.push('Inverter');
    return parts.join(' · ');
  }
  if (row.kind === 'Refrigerator' && row.refrigerator) {
    return `${row.refrigerator.storageCapacity}L${row.refrigerator.isInverter ? ' · Inverter' : ''}`;
  }
  if (row.kind === 'WashingMachine' && row.washingMachine) {
    return `${row.washingMachine.loadCapacity} kg${row.washingMachine.isInverter ? ' · Inverter' : ''}`;
  }
  if (row.kind === 'Microwave' && row.microwave) {
    return `${row.microwave.volumeCapacity}L · ${row.microwave.powerOutputWatts}W`;
  }
  return `${row.unitOfMeasure}${row.isSerialTracked ? ' · Serial' : ' · Bulk'}`;
}

export default function CatalogProductsPage() {
  const { user } = useAuth();
  const canWrite = rbac.canWriteCatalog(user?.roleName);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('productId:desc');
  const [categoryId, setCategoryId] = React.useState('');
  const [brandId, setBrandId] = React.useState('');
  const [kindFilter, setKindFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [deactivateTarget, setDeactivateTarget] = React.useState<ProductRecord | null>(null);
  const [activateTarget, setActivateTarget] = React.useState<ProductRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProductRecord | null>(null);

  const brandsQuery = useBrands({ page: 1, pageSize: 100 });
  const categoriesQuery = useCategories({ page: 1, pageSize: 100 });
  const productsQuery = useProducts({
    page,
    pageSize: 20,
    search: search || undefined,
    sort: sort || undefined,
    categoryId: categoryId ? Number(categoryId) : undefined,
    brandId: brandId ? Number(brandId) : undefined,
    kind: (kindFilter as ProductKind) || undefined,
    isActive: statusFilter === 'true' ? true : statusFilter === 'false' ? false : undefined,
  });
  const deactivateMutation = useDeactivateProduct();
  const activateMutation = useActivateProduct();
  const deleteMutation = useDeleteProduct();

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivateMutation.mutateAsync(deactivateTarget.productId);
      toast.success(`${deactivateTarget.productName} deactivated`);
      setDeactivateTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to deactivate product');
    }
  };

  const handleActivate = async () => {
    if (!activateTarget) return;
    try {
      await activateMutation.mutateAsync(activateTarget.productId);
      toast.success(`${activateTarget.productName} reactivated`);
      setActivateTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reactivate product');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.productId);
      toast.success(`${deleteTarget.productName} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete product');
    }
  };

  const columns: DataTableColumn<ProductRecord>[] = [
    {
      key: 'productName',
      header: 'Product',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolveMediaUrl(row.imageUrl)}
              alt={row.productName}
              className="h-10 w-14 shrink-0 rounded border object-cover"
            />
          ) : row.kind === 'AC' && row.ac ? (
            <ACTypeIllustration acType={row.ac.acType} width={52} height={39} />
          ) : null}
          <div className="min-w-0">
            <p className="font-medium text-foreground">{row.productName}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.brandName} &middot; {row.model}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'kind',
      header: 'Kind / Specs',
      render: (row) => (
        <div>
          <Badge variant="outline">{row.kind === 'None' ? 'Part / Other' : row.kind}</Badge>
          <p className="mt-1 text-xs text-muted-foreground">{renderSpecSummary(row)}</p>
        </div>
      ),
    },
    {
      key: 'categoryName',
      header: 'Category',
      sortable: true,
      render: (row) => <span className="text-sm">{row.categoryName}</span>,
    },
    {
      key: 'retailPrice',
      header: 'Retail',
      sortable: true,
      render: (row) => (
        <span className="font-medium tabular-nums">{formatCurrency(row.retailPrice)}</span>
      ),
    },
    {
      key: 'wholeSalePrice',
      header: 'Wholesale',
      sortable: true,
      render: (row) => (
        <span className="text-muted-foreground tabular-nums">
          {formatCurrency(row.wholeSalePrice)}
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
        title="Product Catalog"
        description="Appliance models (AC, Refrigerator, Washing Machine, Microwave), spare parts, consumables, and gases."
        actions={
          <>
            <Button variant="outline" size="sm" asChild className="gap-1.5">
              <Link href="/catalog/brands-categories">
                <Tags className="h-4 w-4" />
                Brands & Categories
              </Link>
            </Button>
            {canWrite && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setEditingId(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                New Product
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={productsQuery.data?.items ?? []}
        rowKey={(row) => row.productId}
        loading={productsQuery.isLoading}
        error={productsQuery.error?.message ?? null}
        onRetry={() => void productsQuery.refetch()}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search product, model, brand..."
        sort={sort}
        onSortChange={(nextSort) => {
          setSort(nextSort);
          setPage(1);
        }}
        page={page}
        pageSize={20}
        total={productsQuery.data?.pagination.total ?? 0}
        onPageChange={setPage}
        filters={
          <>
            <select
              aria-label="Filter by kind"
              value={kindFilter}
              onChange={(e) => {
                setKindFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Kinds</option>
              {PRODUCT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k === 'None' ? 'Part / Other' : k}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Categories</option>
              {(categoriesQuery.data?.items ?? []).map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.categoryName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by brand"
              value={brandId}
              onChange={(e) => {
                setBrandId(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All Brands</option>
              {(brandsQuery.data?.items ?? []).map((b) => (
                <option key={b.brandId} value={b.brandId}>
                  {b.brandName}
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
        rowActions={
          canWrite
            ? (row) => (
                <div className="inline-flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${row.productName}`}
                    onClick={() => {
                      setEditingId(row.productId);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {row.isActive ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      title={`Deactivate ${row.productName}`}
                      aria-label={`Deactivate ${row.productName}`}
                      onClick={() => setDeactivateTarget(row)}
                      className="text-destructive hover:text-destructive"
                    >
                      <PackageX className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      title={`Reactivate ${row.productName}`}
                      aria-label={`Reactivate ${row.productName}`}
                      onClick={() => setActivateTarget(row)}
                      className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                    >
                      <PackageCheck className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    title={`Delete ${row.productName}`}
                    aria-label={`Delete ${row.productName}`}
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

      <ProductFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        productId={editingId}
        brands={brandsQuery.data?.items ?? []}
        categories={categoriesQuery.data?.items ?? []}
      />

      <ConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate Product"
        description={
          deactivateTarget
            ? `Deactivate "${deactivateTarget.productName}"? Existing history stays intact, but it cannot be added to new sales or purchases.`
            : ''
        }
        confirmLabel="Deactivate"
        loading={deactivateMutation.isPending}
        onConfirm={handleDeactivate}
      />

      <ConfirmDialog
        open={activateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setActivateTarget(null);
        }}
        title="Reactivate Product"
        description={
          activateTarget
            ? `Reactivate "${activateTarget.productName}" so it can be selected in new purchases and sales again?`
            : ''
        }
        confirmLabel="Reactivate"
        loading={activateMutation.isPending}
        onConfirm={handleActivate}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Product"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.productName}"? This only succeeds if the product has no stock units, purchases, or sales history.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
