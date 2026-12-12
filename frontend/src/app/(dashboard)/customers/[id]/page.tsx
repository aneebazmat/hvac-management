'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Building2, Mail, MapPin, Pencil, Phone, Receipt, User, Wrench } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { canAccessRoute, rbac } from '@/lib/rbac';
import { useCustomer } from '@/hooks/use-customers';
import { useSales } from '@/hooks/use-sales';
import { useServiceOrders } from '@/hooks/use-services';
import { formatCurrency } from '@/lib/currency';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { CustomerFormSheet } from '@/components/modules/customers/customer-form-sheet';

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = Number(params.id);
  const { user } = useAuth();
  const canWrite = rbac.canWriteCustomers(user?.roleName);
  const canViewSales = canAccessRoute(user?.roleName, '/sales');
  const [activeTab, setActiveTab] = React.useState<'profile' | 'sales' | 'services'>('profile');
  const [editOpen, setEditOpen] = React.useState(false);

  const customerQuery = useCustomer(Number.isInteger(customerId) && customerId > 0 ? customerId : null);
  const salesQuery = useSales(
    {
      customerId: Number.isInteger(customerId) && customerId > 0 ? customerId : undefined,
      pageSize: 50,
    },
    canViewSales,
  );
  const servicesQuery = useServiceOrders({
    customerId: Number.isInteger(customerId) && customerId > 0 ? customerId : undefined,
    pageSize: 50,
  });

  if (customerQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (customerQuery.error || !customerQuery.data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/customers">
            <ArrowLeft className="h-4 w-4" />
            Back to Customers
          </Link>
        </Button>
        <ErrorState
          title="Customer not found"
          message={customerQuery.error?.message ?? 'Unable to load customer profile.'}
          onRetry={() => void customerQuery.refetch()}
        />
      </div>
    );
  }

  const customer = customerQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${customer.firstName} ${customer.lastName}`}
        description={customer.businessName ? customer.businessName : `${customer.type} Customer`}
        badge={
          <div className="flex items-center gap-2">
            <Badge variant={customer.type === 'Wholesale' ? 'info' : 'outline'}>
              {customer.type}
            </Badge>
            <StatusBadge status={customer.isActive ? 'Active' : 'Inactive'} />
          </div>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild className="gap-1.5">
              <Link href="/customers">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Link>
            </Button>
            {canWrite && (
              <Button size="sm" className="gap-1.5" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Edit Customer
              </Button>
            )}
          </>
        }
      />

      <div
        role="tablist"
        aria-label="Customer detail tabs"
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
        {canViewSales && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sales'}
            onClick={() => setActiveTab('sales')}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'sales'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Sales History
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'services'}
          onClick={() => setActiveTab('services')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'services'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Service History
        </button>
      </div>

      {activeTab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                Contact Details
              </CardTitle>
              <CardDescription>Customer ID #{customer.customerId}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="rounded-md border p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  Phone
                </p>
                <p className="mt-1 font-mono text-xs sm:text-sm">
                  {customer.phone ?? 'Not provided'}
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  Email
                </p>
                <p className="mt-1 break-all">{customer.email ?? 'Not provided'}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Address
                </p>
                <p className="mt-1">{customer.address ?? 'Not provided'}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Account Classification
              </CardTitle>
              <CardDescription>Retail vs Wholesale pricing & registration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Type</p>
                <p className="mt-1 font-medium">{customer.type}</p>
              </div>
              {customer.type === 'Wholesale' ? (
                <>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Business Name</p>
                    <p className="mt-1 font-semibold">{customer.businessName ?? '—'}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Tax / Registration Number</p>
                    <p className="mt-1 font-mono text-xs sm:text-sm">
                      {customer.taxOrRegistrationNumber ?? 'Not provided'}
                    </p>
                  </div>
                </>
              ) : (
                <p className="rounded-md border border-dashed p-4 text-xs text-muted-foreground">
                  Retail customer — billed at standard retail prices. Edit the customer to upgrade
                  to Wholesale if needed.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'sales' && (
        salesQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : salesQuery.error ? (
          <ErrorState
            title="Unable to load sales history"
            message={salesQuery.error.message}
            onRetry={() => void salesQuery.refetch()}
          />
        ) : (salesQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No Sales Yet"
            description="Invoices recorded for this customer will appear here."
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sales History</CardTitle>
              <CardDescription>
                {salesQuery.data?.pagination.total ?? 0} invoice(s) for {customer.firstName}{' '}
                {customer.lastName}
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {salesQuery.data?.items.map((sale) => (
                <div
                  key={sale.saleId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/sales/${sale.saleId}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        #{sale.saleId}
                      </Link>
                      <StatusBadge status={sale.status} />
                      {sale.status === 'Confirmed' && <StatusBadge status={sale.paymentStatus} />}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {sale.saleDate.slice(0, 10)} · {sale.saleType} · {sale.warehouseName}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <p className="font-semibold text-foreground">
                      {formatCurrency(sale.totalAmount)}
                    </p>
                    <p className={sale.dueAmount > 0 ? 'text-status-danger' : 'text-muted-foreground'}>
                      Due: {formatCurrency(sale.dueAmount)}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      )}

      {activeTab === 'services' && (
        servicesQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : servicesQuery.error ? (
          <ErrorState
            title="Unable to load service history"
            message={servicesQuery.error.message}
            onRetry={() => void servicesQuery.refetch()}
          />
        ) : (servicesQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No Service Orders Yet"
            description="Installations, repairs, and maintenance visits for this customer will appear here."
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Service History</CardTitle>
              <CardDescription>
                {servicesQuery.data?.pagination.total ?? 0} service order(s) for{' '}
                {customer.firstName} {customer.lastName}
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {servicesQuery.data?.items.map((job) => (
                <div
                  key={job.serviceOrderId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/service-orders/${job.serviceOrderId}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        #{job.serviceOrderId}
                      </Link>
                      <Badge variant="outline">{job.serviceName}</Badge>
                      <StatusBadge status={job.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {job.orderDate.slice(0, 10)} · {job.serviceAddress}
                      {job.assignedTeam ? ` · Tech: ${job.assignedTeam}` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <p className="font-semibold text-foreground">
                      {formatCurrency(job.serviceCharges)}
                    </p>
                    <p className={job.dueAmount > 0 ? 'text-status-danger' : 'text-muted-foreground'}>
                      Due: {formatCurrency(job.dueAmount)}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      )}

      <CustomerFormSheet open={editOpen} onOpenChange={setEditOpen} customerId={customer.customerId} />
    </div>
  );
}
