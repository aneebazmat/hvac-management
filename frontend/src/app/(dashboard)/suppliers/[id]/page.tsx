'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Mail, MapPin, Phone, ShoppingCart, Truck, User } from 'lucide-react';
import { useSupplier } from '@/hooks/use-supply';
import { usePurchases } from '@/hooks/use-purchases';
import { formatCurrency } from '@/lib/currency';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';

export default function SupplierDetailPage() {
  const params = useParams<{ id: string }>();
  const supplierId = Number(params.id);
  const [activeTab, setActiveTab] = React.useState<'profile' | 'purchases'>('profile');

  const supplierQuery = useSupplier(Number.isInteger(supplierId) && supplierId > 0 ? supplierId : null);
  const purchasesQuery = usePurchases({
    supplierId: Number.isInteger(supplierId) && supplierId > 0 ? supplierId : undefined,
    pageSize: 50,
  });

  if (supplierQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (supplierQuery.error || !supplierQuery.data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/suppliers">
            <ArrowLeft className="h-4 w-4" />
            Back to Suppliers
          </Link>
        </Button>
        <ErrorState
          title="Supplier not found"
          message={supplierQuery.error?.message ?? 'Unable to load supplier profile.'}
          onRetry={() => void supplierQuery.refetch()}
        />
      </div>
    );
  }

  const supplier = supplierQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={supplier.supplierName}
        description={
          supplier.contactPersonName
            ? `Contact: ${supplier.contactPersonName}`
            : `Supplier #${supplier.supplierId}`
        }
        badge={<StatusBadge status={supplier.isActive ? 'Active' : 'Inactive'} />}
        actions={
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href="/suppliers">
              <ArrowLeft className="h-4 w-4" />
              Back to Suppliers
            </Link>
          </Button>
        }
      />

      <div
        role="tablist"
        aria-label="Supplier detail tabs"
        className="inline-flex rounded-lg border bg-card p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setActiveTab('profile')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'profile'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Profile
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'purchases'}
          onClick={() => setActiveTab('purchases')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'purchases'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Purchase History
        </button>
      </div>

      {activeTab === 'profile' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" />
              Vendor Profile
            </CardTitle>
            <CardDescription>Supplier ID #{supplier.supplierId}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-md border p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5 text-primary" />
                Contact Person
              </p>
              <p className="mt-1 font-medium">{supplier.contactPersonName ?? 'Not specified'}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Phone className="h-3.5 w-3.5 text-primary" />
                Phone
              </p>
              <p className="mt-1 font-mono text-xs sm:text-sm">{supplier.phone}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Mail className="h-3.5 w-3.5 text-primary" />
                Email
              </p>
              <p className="mt-1 break-all">{supplier.email ?? 'Not provided'}</p>
            </div>
            <div className="rounded-md border p-3">
              <p className="text-xs text-muted-foreground">Tax / Registration #</p>
              <p className="mt-1 font-mono text-xs sm:text-sm">
                {supplier.taxOrRegistrationNumber ?? 'Not provided'}
              </p>
            </div>
            <div className="rounded-md border p-3 sm:col-span-2">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                Address
              </p>
              <p className="mt-1">{supplier.address ?? 'Not provided'}</p>
            </div>
          </CardContent>
        </Card>
      ) : purchasesQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : purchasesQuery.error ? (
        <ErrorState
          title="Unable to load purchase history"
          message={purchasesQuery.error.message}
          onRetry={() => void purchasesQuery.refetch()}
        />
      ) : (purchasesQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No Purchases Yet"
          description="Purchases recorded for this supplier will appear here."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Purchase History</CardTitle>
            <CardDescription>
              {purchasesQuery.data?.pagination.total ?? 0} purchase order(s) for {supplier.supplierName}
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {purchasesQuery.data?.items.map((po) => (
              <div key={po.purchaseId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/purchases/${po.purchaseId}`}
                      className="font-mono font-semibold text-primary hover:underline"
                    >
                      #{po.purchaseId}
                    </Link>
                    <StatusBadge status={po.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {po.purchaseDate.slice(0, 10)} · {po.warehouseName}
                    {po.supplierInvoiceNumber ? ` · Inv ${po.supplierInvoiceNumber}` : ''}
                  </p>
                </div>
                <div className="text-right font-mono text-xs">
                  <p className="font-semibold text-foreground">{formatCurrency(po.totalAmount)}</p>
                  <p className={po.dueAmount > 0 ? 'text-status-danger' : 'text-muted-foreground'}>
                    Due: {formatCurrency(po.dueAmount)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
