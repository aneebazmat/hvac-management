'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Ban,
  CreditCard,
  PackageCheck,
  Pencil,
  Receipt,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { usePurchase } from '@/hooks/use-purchases';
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
import {
  CancelPurchaseDialog,
  EditPurchaseDialog,
  RecordPurchasePaymentDialog,
} from '@/components/purchases/purchase-action-dialogs';

export default function PurchaseDetailPage() {
  const params = useParams<{ id: string }>();
  const purchaseId = Number(params.id);
  const { user } = useAuth();
  const canManagePurchases = rbac.canManagePurchases(user?.roleName);
  const canRecordPayments = rbac.canRecordPurchasePayments(user?.roleName);

  const [editOpen, setEditOpen] = React.useState(false);
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);

  const purchaseQuery = usePurchase(
    Number.isInteger(purchaseId) && purchaseId > 0 ? purchaseId : null,
  );

  if (purchaseQuery.isLoading) {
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

  if (purchaseQuery.error || !purchaseQuery.data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/purchases">
            <ArrowLeft className="h-4 w-4" />
            Back to Purchases
          </Link>
        </Button>
        <ErrorState
          title="Purchase not found"
          message={purchaseQuery.error?.message ?? 'Unable to load purchase details.'}
          onRetry={() => void purchaseQuery.refetch()}
        />
      </div>
    );
  }

  const po = purchaseQuery.data;
  const canPay = po.status !== 'Cancelled' && po.status !== 'Paid' && po.dueAmount > 0;
  const canCancel = po.status !== 'Cancelled' && po.payments.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/purchases">
            <ArrowLeft className="h-4 w-4" />
            Back to Purchases
          </Link>
        </Button>
      </div>

      <PageHeader
        title={`Purchase Order #${po.purchaseId}`}
        description={`Purchased ${po.purchaseDate.slice(0, 10)} · Recorded by ${po.employeeName}${
          po.supplierInvoiceNumber ? ` · Supplier Invoice: ${po.supplierInvoiceNumber}` : ''
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={po.status} />
            {canManagePurchases && po.status !== 'Cancelled' && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Edit Details
              </Button>
            )}
            {canManagePurchases && (
              <Button
                variant="outline"
                disabled={!canCancel}
                onClick={() => setCancelOpen(true)}
                title={
                  po.payments.length > 0
                    ? 'Purchases with recorded payments cannot be cancelled'
                    : undefined
                }
              >
                <Ban className="h-4 w-4" />
                Cancel Purchase
              </Button>
            )}
            {canRecordPayments && (
              <Button disabled={!canPay} onClick={() => setPaymentOpen(true)}>
                <CreditCard className="h-4 w-4" />
                Record Payment
              </Button>
            )}
          </div>
        }
      />

      <div className={`grid gap-4 ${canRecordPayments ? 'sm:grid-cols-3' : 'sm:grid-cols-1'}`}>
        <StatCard title="Total Amount" value={formatCurrency(po.totalAmount)} icon={Receipt} index={0} />
        {canRecordPayments && (
          <>
            <StatCard title="Paid Amount" value={formatCurrency(po.paidAmount)} icon={CreditCard} index={1} />
            <StatCard title="Balance Due" value={formatCurrency(po.dueAmount)} icon={PackageCheck} index={2} />
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Truck className="h-4 w-4 text-primary" />
              Supplier
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href={`/suppliers/${po.supplierId}`}
              className="font-semibold text-primary hover:underline"
            >
              {po.supplierName}
            </Link>
            {po.remarks && <p className="mt-1 text-xs text-muted-foreground">Note: {po.remarks}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Warehouse className="h-4 w-4 text-primary" />
              Receiving Warehouse
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-semibold">{po.warehouseName}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Stock received into warehouse upon purchase creation
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Line Items */}
      <Card>
        <CardHeader>
          <CardTitle>Purchased Items</CardTitle>
          <CardDescription>
            {po.lines.length} line item(s) received into {po.warehouseName}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Unit Cost</TableHead>
                  <TableHead>Subtotal</TableHead>
                  <TableHead>Serial Units</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {po.lines.map((line) => (
                  <TableRow key={line.purchaseDetailId}>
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
                    <TableCell className="font-mono">{formatCurrency(line.unitCost)}</TableCell>
                    <TableCell className="font-mono font-semibold">
                      {formatCurrency(line.subtotal)}
                    </TableCell>
                    <TableCell>
                      {line.serialUnits.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {line.serialUnits.map((u) => (
                            <Badge key={u.productUnitId} variant="secondary" className="font-mono text-xs">
                              {u.serialNumber} ({u.unitStatus})
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {line.isSerialTracked ? 'No serials linked' : 'Non-serialized'}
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

      {/* Payments Timeline */}
      {canRecordPayments && (
        <Card>
          <CardHeader>
            <CardTitle>Payments Timeline</CardTitle>
            <CardDescription>
              Outgoing payments linked to Purchase #{po.purchaseId}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {po.payments.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                No outgoing payments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border">
                {po.payments.map((pay) => (
                  <div key={pay.paymentId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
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
                      <p className="text-xs text-muted-foreground">Recorded by {pay.employeeName}</p>
                    </div>
                    <span className="font-mono font-semibold">{formatCurrency(pay.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <RecordPurchasePaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        purchaseId={po.purchaseId}
        dueAmount={po.dueAmount}
      />

      <CancelPurchaseDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        purchaseId={po.purchaseId}
      />

      <EditPurchaseDialog open={editOpen} onOpenChange={setEditOpen} purchase={po} />
    </div>
  );
}
