'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Plus } from 'lucide-react';
import { useProducts } from '@/hooks/use-catalog';
import { useSuppliers, useWarehouses } from '@/hooks/use-supply';
import { usePurchases } from '@/hooks/use-purchases';
import { PURCHASE_STATUS_OPTIONS } from '@/lib/validations/purchases';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import type { PurchaseRecord, PurchaseStatus } from '@/types/purchases';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { CreatePurchaseDialog } from '@/components/purchases/create-purchase-dialog';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function PurchasesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const canCreatePurchase = rbac.canManagePurchases(user?.roleName);
  const canViewPayments = rbac.canRecordPurchasePayments(user?.roleName);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('purchaseDate:desc');
  const [supplierFilter, setSupplierFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  const [createOpen, setCreateOpen] = React.useState(false);

  const suppliersLookup = useSuppliers({ pageSize: 100 });
  const warehousesLookup = useWarehouses({ pageSize: 100 });
  const productsLookup = useProducts({ pageSize: 100 });

  const purchasesQuery = usePurchases({
    page,
    pageSize: 20,
    search: search || undefined,
    sort: sort || undefined,
    supplierId: supplierFilter ? Number(supplierFilter) : undefined,
    status: (statusFilter as PurchaseStatus) || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const suppliers = suppliersLookup.data?.items ?? [];
  const warehouses = warehousesLookup.data?.items ?? [];
  const products = productsLookup.data?.items ?? [];

  const columns: DataTableColumn<PurchaseRecord>[] = [
    {
      key: 'purchaseId',
      header: 'PO #',
      sortable: true,
      render: (row) => (
        <Link
          href={`/purchases/${row.purchaseId}`}
          className="font-mono font-semibold text-primary hover:underline"
        >
          #{row.purchaseId}
        </Link>
      ),
    },
    {
      key: 'purchaseDate',
      header: 'Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.purchaseDate.slice(0, 10)}
        </span>
      ),
    },
    {
      key: 'supplierName',
      header: 'Supplier',
      sortable: true,
      render: (row) => (
        <div>
          <Link
            href={`/suppliers/${row.supplierId}`}
            className="font-medium text-foreground hover:underline"
          >
            {row.supplierName}
          </Link>
          {row.supplierInvoiceNumber && (
            <p className="font-mono text-xs text-muted-foreground">
              Inv: {row.supplierInvoiceNumber}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'warehouseName',
      header: 'Warehouse',
      sortable: true,
      render: (row) => <span>{row.warehouseName}</span>,
    },
    {
      key: 'totalAmount',
      header: 'Total',
      sortable: true,
      render: (row) => <span className="font-mono">{formatCurrency(row.totalAmount)}</span>,
    },
    ...(canViewPayments
      ? [
          {
            key: 'paidAmount',
            header: 'Paid / Due',
            render: (row: PurchaseRecord) => (
              <div className="font-mono text-xs">
                <p className="text-status-success">Paid: {formatCurrency(row.paidAmount)}</p>
                <p className={row.dueAmount > 0 ? 'text-status-danger' : 'text-muted-foreground'}>
                  Due: {formatCurrency(row.dueAmount)}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Procurement & Purchases"
        description="Supplier purchases, stock receipts, and outgoing payments."
        actions={
          canCreatePurchase ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New Purchase
            </Button>
          ) : undefined
        }
      />

      <DataTable<PurchaseRecord>
        columns={columns}
        data={purchasesQuery.data?.items ?? []}
        loading={purchasesQuery.isLoading}
        error={purchasesQuery.error?.message ?? null}
        onRetry={() => void purchasesQuery.refetch()}
        rowKey={(row) => row.purchaseId}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search supplier, warehouse, invoice # or remarks..."
        sort={sort}
        onSortChange={setSort}
        page={page}
        pageSize={20}
        total={purchasesQuery.data?.pagination.total ?? 0}
        onPageChange={setPage}
        emptyTitle="No purchases recorded"
        emptyDescription="Click New Purchase to record a supplier order and add stock."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by supplier"
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All suppliers</option>
              {suppliers.map((s) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.supplierName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by purchase status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={SELECT_CLASS}
            >
              <option value="">All statuses</option>
              {PURCHASE_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <Input
              aria-label="Purchase date from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36"
            />
            <Input
              aria-label="Purchase date to"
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
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/purchases/${row.purchaseId}`}>
              <Eye className="h-4 w-4" />
              View
            </Link>
          </Button>
        )}
      />

      <CreatePurchaseDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        suppliers={suppliers}
        warehouses={warehouses}
        products={products}
        onCreated={(purchaseId) => router.push(`/purchases/${purchaseId}`)}
      />
    </div>
  );
}
