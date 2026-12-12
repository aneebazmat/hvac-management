'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useProducts } from '@/hooks/use-catalog';
import { useCustomers } from '@/hooks/use-customers';
import { useWarehouses } from '@/hooks/use-supply';
import { useDeleteSale, useSales } from '@/hooks/use-sales';
import { SALE_STATUS_OPTIONS, SALE_TYPE_OPTIONS } from '@/lib/validations/sales';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import type { SaleRecord, SaleStatus, SaleType } from '@/types/sales';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { SaleFormSheet } from '@/components/sales/sale-form-sheet';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function SalesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const canManageSales = rbac.canManageSales(user?.roleName);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('saleDate:desc');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  const [createOpen, setCreateOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<SaleRecord | null>(null);
  const deleteMutation = useDeleteSale();

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const statusParam = params.get('status');
    if (statusParam && (SALE_STATUS_OPTIONS as readonly string[]).includes(statusParam)) {
      setStatusFilter(statusParam);
      setPage(1);
    }
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.saleId);
      toast.success(`Draft invoice #${deleteTarget.saleId} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete draft sale');
    }
  };

  const customersLookup = useCustomers({ pageSize: 100 }, createOpen);
  const warehousesLookup = useWarehouses({ pageSize: 100 }, createOpen);
  const productsLookup = useProducts({ pageSize: 100 }, createOpen);

  const salesQuery = useSales({
    page,
    pageSize: 20,
    search: search || undefined,
    sort: sort || undefined,
    status: (statusFilter as SaleStatus) || undefined,
    saleType: (typeFilter as SaleType) || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const customers = customersLookup.data?.items ?? [];
  const warehouses = warehousesLookup.data?.items ?? [];
  const products = productsLookup.data?.items ?? [];

  const columns: DataTableColumn<SaleRecord>[] = [
    {
      key: 'saleId',
      header: 'Invoice #',
      sortable: true,
      render: (row) => (
        <Link
          href={`/sales/${row.saleId}`}
          className="font-mono font-semibold text-primary hover:underline"
        >
          #{row.saleId}
        </Link>
      ),
    },
    {
      key: 'saleDate',
      header: 'Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.saleDate.slice(0, 10)}
        </span>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer',
      sortable: true,
      render: (row) => (
        <div>
          <Link
            href={`/customers/${row.customerId}`}
            className="font-medium text-foreground hover:underline"
          >
            {row.customerName}
          </Link>
          {row.businessName && (
            <p className="text-xs text-muted-foreground">{row.businessName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'saleType',
      header: 'Type',
      sortable: true,
      render: (row) => (
        <Badge variant={row.saleType === 'Wholesale' ? 'info' : 'outline'}>{row.saleType}</Badge>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      sortable: true,
      render: (row) => <span className="font-mono">{formatCurrency(row.totalAmount)}</span>,
    },
    {
      key: 'paidAmount',
      header: 'Paid / Due',
      render: (row) => (
        <div className="font-mono text-xs">
          <p className="text-status-success">Paid: {formatCurrency(row.paidAmount)}</p>
          <p className={row.dueAmount > 0 ? 'text-status-danger' : 'text-muted-foreground'}>
            Due: {formatCurrency(row.dueAmount)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Order / Payment',
      sortable: true,
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.status} />
          {row.status === 'Confirmed' && <StatusBadge status={row.paymentStatus} />}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Invoices"
        description="Sales drafts, confirmed orders, and customer payments."
        actions={
          canManageSales ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New Draft Sale
            </Button>
          ) : undefined
        }
      />

      <DataTable<SaleRecord>
        columns={columns}
        data={salesQuery.data?.items ?? []}
        loading={salesQuery.isLoading}
        error={salesQuery.error?.message ?? null}
        onRetry={() => void salesQuery.refetch()}
        rowKey={(row) => row.saleId}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search customer, business, warehouse or remarks..."
        sort={sort}
        onSortChange={setSort}
        page={page}
        pageSize={20}
        total={salesQuery.data?.pagination.total ?? 0}
        onPageChange={setPage}
        emptyTitle="No sales recorded"
        emptyDescription="Click New Draft Sale to build a Retail or Wholesale customer invoice."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by sale status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All statuses</option>
              {SALE_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by sale type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All types</option>
              {SALE_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <Input
              aria-label="Sale date from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36"
            />
            <Input
              aria-label="Sale date to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36"
            />
          </div>
        }
        rowActions={(row) => (
          <div className="inline-flex items-center justify-end gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/sales/${row.saleId}`}>
                <Eye className="h-4 w-4" />
                View
              </Link>
            </Button>
            {canManageSales && row.status === 'Draft' && (
              <Button
                variant="ghost"
                size="icon"
                title={`Delete #${row.saleId}`}
                aria-label={`Delete #${row.saleId}`}
                onClick={() => setDeleteTarget(row)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      />

      <SaleFormSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        customers={customers}
        warehouses={warehouses}
        products={products}
        onSaved={(saleId) => router.push(`/sales/${saleId}`)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Draft Sale"
        description={
          deleteTarget
            ? `Permanently delete unpaid draft invoice #${deleteTarget.saleId} for ${deleteTarget.customerName}?`
            : ''
        }
        confirmLabel="Delete Draft"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
