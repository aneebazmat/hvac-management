'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  CreditCard,
  Pencil,
  Printer,
  Receipt,
  User,
  Warehouse,
} from 'lucide-react';
import { useProducts } from '@/hooks/use-catalog';
import { useCustomers } from '@/hooks/use-customers';
import { useWarehouses } from '@/hooks/use-supply';
import { useSale } from '@/hooks/use-sales';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/common/page-header';
import { StatCard } from '@/components/common/stat-card';
import { StatusBadge } from '@/components/common/status-badge';
import { ErrorState } from '@/components/common/error-state';
import { SaleFormSheet } from '@/components/sales/sale-form-sheet';
import {
  CancelSaleDialog,
  ConfirmSaleDialog,
  RecordSalePaymentDialog,
} from '@/components/sales/sale-action-dialogs';

export default function SaleDetailPage() {
  const params = useParams<{ id: string }>();
  const saleId = Number(params.id);
  const { user } = useAuth();
  const canManageSales = rbac.canManageSales(user?.roleName);
  const canCollectPayments = rbac.canCollectPayments(user?.roleName);

  const [editOpen, setEditOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);

  const saleQuery = useSale(Number.isInteger(saleId) && saleId > 0 ? saleId : null);
  const customersLookup = useCustomers({ pageSize: 100 }, editOpen);
  const warehousesLookup = useWarehouses({ pageSize: 100 }, editOpen);
  const productsLookup = useProducts({ pageSize: 100 }, editOpen);

  if (saleQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (saleQuery.error || !saleQuery.data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/sales">
            <ArrowLeft className="h-4 w-4" />
            Back to Sales
          </Link>
        </Button>
        <ErrorState
          title="Sale not found"
          message={saleQuery.error?.message ?? 'Unable to load sale details.'}
          onRetry={() => void saleQuery.refetch()}
        />
      </div>
    );
  }

  const sale = saleQuery.data;
  const isDraft = sale.status === 'Draft';
  const isConfirmed = sale.status === 'Confirmed';
  const canPay = isConfirmed && sale.dueAmount > 0;
  const canCancel = isDraft || (isConfirmed && sale.payments.length === 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/sales">
            <ArrowLeft className="h-4 w-4" />
            Back to Sales
          </Link>
        </Button>

        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href={`/sales/${sale.saleId}/invoice`}>
            <Printer className="h-4 w-4" />
            Printable Invoice
          </Link>
        </Button>
      </div>

      <PageHeader
        title={`Sale #${sale.saleId}`}
        description={`Date: ${sale.saleDate.slice(0, 10)} · ${sale.saleType} Sale · Handled by ${sale.employeeName}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={sale.status} />
            {isConfirmed && <StatusBadge status={sale.paymentStatus} />}
            {canManageSales && isDraft && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Edit Draft
              </Button>
            )}
            {canManageSales && isDraft && (
              <Button onClick={() => setConfirmOpen(true)}>
                <CheckCircle2 className="h-4 w-4" />
                Confirm Sale
              </Button>
            )}
            {canCollectPayments && isConfirmed && (
              <Button disabled={!canPay} onClick={() => setPaymentOpen(true)}>
                <CreditCard className="h-4 w-4" />
                Collect Payment
              </Button>
            )}
            {canManageSales && (
              <Button
                variant="outline"
                disabled={!canCancel}
                onClick={() => setCancelOpen(true)}
                title={
                  isConfirmed && sale.payments.length > 0
                    ? 'Confirmed sales with recorded payments cannot be cancelled'
                    : undefined
                }
              >
                <Ban className="h-4 w-4" />
                Cancel Sale
              </Button>
            )}
          </div>
        }
      />

      <div className={`grid gap-4 ${canCollectPayments ? 'sm:grid-cols-3' : 'sm:grid-cols-1'}`}>
        <StatCard
          title="Invoice Total"
          value={formatCurrency(sale.totalAmount)}
          helper={`Subtotal ${formatCurrency(sale.subtotal)} · Disc ${formatCurrency(sale.discountAmount)} · Tax ${formatCurrency(sale.taxAmount)}`}
          icon={Receipt}
          index={0}
        />
        {canCollectPayments && (
          <>
            <StatCard title="Collected" value={formatCurrency(sale.paidAmount)} icon={CreditCard} index={1} />
            <StatCard title="Balance Due" value={formatCurrency(sale.dueAmount)} icon={CheckCircle2} index={2} />
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-primary" />
              Customer
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <Link
              href={`/customers/${sale.customerId}`}
              className="font-semibold text-primary hover:underline"
            >
              {sale.customerName}
            </Link>
            <p className="text-xs text-muted-foreground">
              {sale.customerType}
              {sale.businessName ? ` · ${sale.businessName}` : ''}
              {sale.customerPhone ? ` · ${sale.customerPhone}` : ''}
            </p>
            {sale.remarks && <p className="mt-1 text-xs text-muted-foreground">Note: {sale.remarks}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Warehouse className="h-4 w-4 text-primary" />
              Fulfilling Warehouse
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <p className="font-semibold">{sale.warehouseName}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {isDraft
                ? 'Draft mode: stock will be deducted upon confirmation.'
                : isConfirmed
                  ? 'Confirmed: stock deducted from warehouse.'
                  : 'Cancelled: stock restored if previously confirmed.'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sale Items</CardTitle>
          <CardDescription>{sale.lines.length} product line(s)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Subtotal</TableHead>
                  <TableHead>Sold Serial Units</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sale.lines.map((line) => (
                  <TableRow key={line.saleDetailId}>
                    <TableCell>
                      <p className="font-medium">{line.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        {line.brandName} · {line.categoryName}
                        {line.model ? ` · ${line.model}` : ''}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono">
                      {line.quantity} {line.unitOfMeasure}
                    </TableCell>
                    <TableCell className="font-mono">{formatCurrency(line.unitPrice)}</TableCell>
                    <TableCell className="font-mono font-semibold">
                      {formatCurrency(line.subtotal)}
                    </TableCell>
                    <TableCell>
                      {line.soldUnits.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {line.soldUnits.map((u) => (
                            <Badge key={u.productUnitId} variant="secondary" className="font-mono text-xs">
                              {u.serialNumber}
                              {u.warrantyEndDate ? ` (War -> ${u.warrantyEndDate.slice(0, 10)})` : ''}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {line.isSerialTracked
                            ? isDraft
                              ? 'Select serials on Confirm'
                              : 'None'
                            : 'Non-serialized'}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {canCollectPayments && (
        <Card>
          <CardHeader>
            <CardTitle>Customer Payments</CardTitle>
            <CardDescription>Incoming payments recorded for Sale #{sale.saleId}</CardDescription>
          </CardHeader>
          <CardContent>
            {sale.payments.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                No payments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border">
                {sale.payments.map((pay) => (
                  <div
                    key={pay.paymentId}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{pay.paymentMethod}</Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {pay.paymentDate.slice(0, 10)}
                        </span>
                        {pay.referenceNumber && (
                          <span className="font-mono text-xs text-muted-foreground">
                            Ref: {pay.referenceNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">Collected by {pay.employeeName}</p>
                    </div>
                    <span className="font-mono font-semibold">{formatCurrency(pay.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <SaleFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        customers={customersLookup.data?.items ?? []}
        warehouses={warehousesLookup.data?.items ?? []}
        products={productsLookup.data?.items ?? []}
        editingSale={sale}
      />

      <ConfirmSaleDialog open={confirmOpen} onOpenChange={setConfirmOpen} sale={sale} />

      <RecordSalePaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        saleId={sale.saleId}
        dueAmount={sale.dueAmount}
      />

      <CancelSaleDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        saleId={sale.saleId}
        status={sale.status}
      />
    </div>
  );
}
