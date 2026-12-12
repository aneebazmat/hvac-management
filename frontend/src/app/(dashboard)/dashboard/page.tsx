'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock,
  CreditCard,
  DollarSign,
  Globe,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { useDashboardSummary } from '@/hooks/use-reports';
import { useTechnicianWorkloads } from '@/hooks/use-services';
import { formatCurrency } from '@/lib/currency';
import type { RoleView } from '@/types/reports';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/common/page-header';
import { StatCard } from '@/components/common/stat-card';
import { ErrorState } from '@/components/common/error-state';

const ROLE_PERSPECTIVES: RoleView[] = [
  'All',
  'Manager',
  'Sales Staff',
  'InventoryStaff',
  'Technician',
];

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const PIE_COLORS = ['#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#64748b'];

function getActivityHref(type: string, id: number): string {
  if (type === 'Sale') return `/sales/${id}`;
  if (type === 'Purchase') return `/purchases/${id}`;
  if (type === 'ServiceOrder') return `/service-orders/${id}`;
  return '/inventory';
}

export default function DashboardHomePage() {
  const { user } = useAuth();
  const canSwitchPerspective = rbac.canSwitchDashboardPerspective(user?.roleName);
  const canDispatch = rbac.canDispatchServiceOrders(user?.roleName);
  const [roleView, setRoleView] = React.useState<RoleView>('All');
  const [technicianId, setTechnicianId] = React.useState('');

  const effectiveRoleView: RoleView = canSwitchPerspective
    ? roleView
    : user?.roleName === 'Sales Staff' ||
        user?.roleName === 'InventoryStaff' ||
        user?.roleName === 'Technician'
      ? user.roleName
      : 'All';

  const workloadsQuery = useTechnicianWorkloads(canDispatch);
  const dashboardQuery = useDashboardSummary({
    roleView: effectiveRoleView,
    technicianId:
      canSwitchPerspective && effectiveRoleView === 'Technician' && technicianId
        ? Number(technicianId)
        : undefined,
  });

  const data = dashboardQuery.data;
  const visible = new Set(data?.visibleWidgets ?? ['sales', 'stock', 'services', 'finance']);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Dashboard"
        description="Overview of sales, inventory, service orders, and cash flow."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canSwitchPerspective && (
              <>
                <select
                  aria-label="Dashboard role perspective"
                  value={roleView}
                  onChange={(e) => setRoleView(e.target.value as RoleView)}
                  className={SELECT_CLASS}
                >
                  {ROLE_PERSPECTIVES.map((r) => (
                    <option key={r} value={r}>
                      View: {r === 'All' ? 'All Shop Modules' : r}
                    </option>
                  ))}
                </select>

                {roleView === 'Technician' && (
                  <select
                    aria-label="Filter technician jobs"
                    value={technicianId}
                    onChange={(e) => setTechnicianId(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="">All Technicians</option>
                    {(workloadsQuery.data ?? []).map((t) => (
                      <option key={t.employeeId} value={t.employeeId}>
                        {t.technicianName}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}

            <Button variant="outline" size="sm" asChild>
              <Link href="/reports">
                <BarChart3 className="h-4 w-4" />
                Open Reports
              </Link>
            </Button>
          </div>
        }
      />

      {dashboardQuery.isError ? (
        <ErrorState
          title="Unable to load dashboard"
          message={dashboardQuery.error.message}
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : (
        <>
          {/* Role-Aware Clickable KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visible.has('sales') && (
              <>
                <StatCard
                  title="Incoming Draft Orders"
                  value={data?.kpis.incomingDraftSalesCount ?? 0}
                  helper="Web bookings & pending sales"
                  icon={ShoppingBag}
                  href="/sales?status=Draft"
                  loading={dashboardQuery.isLoading}
                  index={0}
                />
                <StatCard
                  title="Today's Sales"
                  value={formatCurrency(data?.kpis.todaySalesAmount ?? 0)}
                  helper={`${data?.kpis.todaySalesCount ?? 0} confirmed order(s) today`}
                  icon={Receipt}
                  href="/sales?status=Confirmed"
                  loading={dashboardQuery.isLoading}
                  index={1}
                />
                <StatCard
                  title="This Month's Revenue"
                  value={formatCurrency(data?.kpis.monthRevenue ?? 0)}
                  helper={`Receivables: ${formatCurrency(data?.kpis.customerReceivables ?? 0)}`}
                  icon={TrendingUp}
                  href="/reports?key=sales-by-period"
                  loading={dashboardQuery.isLoading}
                  index={2}
                />
              </>
            )}

            {visible.has('services') && (
              <StatCard
                title={
                  effectiveRoleView === 'Technician'
                    ? 'My Open Service Jobs'
                    : 'Open Service Orders'
                }
                value={
                  effectiveRoleView === 'Technician'
                    ? (data?.kpis.myOpenJobs ?? 0)
                    : (data?.kpis.openServiceOrders ?? 0)
                }
                helper="Pending, Assigned & InProgress"
                icon={Wrench}
                href="/service-orders"
                loading={dashboardQuery.isLoading}
                index={3}
              />
            )}

            {visible.has('stock') && (
              <StatCard
                title="Low-Stock Alerts"
                value={data?.kpis.lowStockItems ?? 0}
                helper="Active SKUs <= MinStockQuantity"
                icon={AlertTriangle}
                href="/inventory?lowStockOnly=true"
                loading={dashboardQuery.isLoading}
                index={4}
              />
            )}

            {visible.has('finance') && (
              <>
                <StatCard
                  title="Supplier Payables"
                  value={formatCurrency(data?.kpis.supplierPayables ?? 0)}
                  helper="Unpaid & partially paid POs"
                  icon={Truck}
                  href="/purchases"
                  loading={dashboardQuery.isLoading}
                  index={5}
                />
                <StatCard
                  title="Customer Receivables"
                  value={formatCurrency(data?.kpis.customerReceivables ?? 0)}
                  helper="Unpaid Confirmed invoices"
                  icon={CreditCard}
                  href="/reports?key=customer-receivables"
                  loading={dashboardQuery.isLoading}
                  index={6}
                />
                <StatCard
                  title="This Month's Expenses"
                  value={formatCurrency(data?.kpis.monthExpenses ?? 0)}
                  helper="Rent, utilities, salaries & ops"
                  icon={Wallet}
                  href="/finance"
                  loading={dashboardQuery.isLoading}
                  index={7}
                />
              </>
            )}
          </div>

          {/* Incoming Sales Orders (Front View Queue) */}
          {visible.has('sales') && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShoppingBag className="h-4 w-4 text-primary" />
                    Incoming Sales Orders
                    {(data?.kpis.incomingDraftSalesCount ?? 0) > 0 && (
                      <Badge variant="info" className="font-mono">
                        {data?.kpis.incomingDraftSalesCount} Pending Review
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    Draft customer orders and online product bookings awaiting warehouse confirmation
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/sales?status=Draft">
                      View All Drafts
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/sales">
                      All Sales
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {dashboardQuery.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : (data?.incomingSalesOrders?.length ?? 0) === 0 ? (
                  <p className="rounded-md border border-dashed p-5 text-center text-sm text-muted-foreground">
                    No pending draft sales orders right now. New online product bookings and drafts will appear here.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {(data?.incomingSalesOrders ?? []).map((order) => (
                      <div
                        key={order.saleId}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/sales/${order.saleId}`}
                              className="font-mono font-semibold text-primary hover:underline"
                            >
                              Sale #{order.saleId}
                            </Link>
                            <Badge variant={order.saleType === 'Wholesale' ? 'info' : 'outline'}>
                              {order.saleType}
                            </Badge>
                            {order.isWebBooking && (
                              <Badge variant="secondary" className="gap-1 text-[11px]">
                                <Globe className="h-3 w-3 text-primary" />
                                Web Booking
                              </Badge>
                            )}
                            <Link
                              href={`/customers/${order.customerId}`}
                              className="font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {order.customerName}
                            </Link>
                            {order.customerPhone && (
                              <span className="font-mono text-xs text-muted-foreground">
                                {order.customerPhone}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {order.itemsSummary || `${order.itemCount} item(s)`} · {order.warehouseName}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right font-mono text-xs">
                            <p className="font-semibold text-foreground">
                              {formatCurrency(order.totalAmount)}
                            </p>
                            <p className="text-muted-foreground">{order.saleDate.slice(0, 10)}</p>
                          </div>
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/sales/${order.saleId}`}>
                              Review
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            {(visible.has('sales') || visible.has('finance')) && (
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <DollarSign className="h-4 w-4 text-primary" />
                      Monthly Revenue vs Purchases &amp; Expenses
                    </CardTitle>
                    <CardDescription>Confirmed Sales + Service Income vs Purchases &amp; Expenses</CardDescription>
                  </div>
                  {visible.has('finance') && (
                    <Button variant="ghost" size="sm" asChild className="shrink-0">
                      <Link href="/finance">
                        Finance
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {dashboardQuery.isLoading ? (
                    <Skeleton className="h-64 w-full" />
                  ) : (data?.charts.monthlyRevenueVsExpenses.length ?? 0) === 0 ? (
                    <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                      No monthly financial activity yet.
                    </p>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data?.charts.monthlyRevenueVsExpenses ?? []}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="period" fontSize={12} />
                          <YAxis fontSize={12} />
                          <RechartsTooltip formatter={(v) => formatCurrency(Number(v ?? 0))} />
                          <Legend />
                          <Bar dataKey="salesRevenue" name="Sales Revenue" fill="#0891b2" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="serviceIncome" name="Service Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Bar
                            dataKey="expensesAndPurchases"
                            name="Purchases & Expenses"
                            fill="#f43f5e"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {(visible.has('sales') || visible.has('stock')) && (
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Package className="h-4 w-4 text-primary" />
                      Top 10 Selling Products
                    </CardTitle>
                    <CardDescription>Ranked by Confirmed sales revenue (RANK() OVER)</CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" asChild className="shrink-0">
                    <Link
                      href={
                        visible.has('sales')
                          ? '/reports?key=sales-by-product'
                          : '/reports?key=stock-valuation'
                      }
                    >
                      Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {dashboardQuery.isLoading ? (
                    <Skeleton className="h-64 w-full" />
                  ) : (data?.charts.topSellingProducts.length ?? 0) === 0 ? (
                    <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                      Confirm sales orders to populate top-selling products.
                    </p>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={data?.charts.topSellingProducts ?? []}
                          layout="vertical"
                          margin={{ left: 20 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis type="number" fontSize={12} />
                          <YAxis type="category" dataKey="productName" width={120} fontSize={11} />
                          <RechartsTooltip formatter={(v) => formatCurrency(Number(v ?? 0))} />
                          <Bar
                            dataKey="totalSalesAmount"
                            name="Revenue"
                            fill="#0891b2"
                            radius={[0, 4, 4, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {visible.has('services') && (
              <>
                <Card>
                  <CardHeader className="flex flex-row items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Wrench className="h-4 w-4 text-primary" />
                        Service Orders by Status
                      </CardTitle>
                      <CardDescription>Current breakdown across workflow states</CardDescription>
                    </div>
                    <Button variant="ghost" size="sm" asChild className="shrink-0">
                      <Link href="/service-orders">
                        Dispatch
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {dashboardQuery.isLoading ? (
                      <Skeleton className="h-64 w-full" />
                    ) : (data?.charts.serviceOrdersByStatus.length ?? 0) === 0 ? (
                      <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                        No service orders recorded yet.
                      </p>
                    ) : (
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={data?.charts.serviceOrdersByStatus ?? []}
                              dataKey="orderCount"
                              nameKey="status"
                              cx="50%"
                              cy="50%"
                              outerRadius={80}
                              label
                            >
                              {(data?.charts.serviceOrdersByStatus ?? []).map((entry, idx) => (
                                <Cell
                                  key={entry.status}
                                  fill={PIE_COLORS[idx % PIE_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <RechartsTooltip />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Users className="h-4 w-4 text-primary" />
                      Technician Workload
                    </CardTitle>
                    <CardDescription>Active vs completed assignments per Technician</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {dashboardQuery.isLoading ? (
                      <Skeleton className="h-64 w-full" />
                    ) : (data?.charts.technicianWorkload.length ?? 0) === 0 ? (
                      <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                        No active Technician employees found.
                      </p>
                    ) : (
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data?.charts.technicianWorkload ?? []}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                            <XAxis dataKey="technicianName" fontSize={12} />
                            <YAxis fontSize={12} />
                            <RechartsTooltip />
                            <Legend />
                            <Bar dataKey="assignedCount" name="Assigned" stackId="a" fill="#3b82f6" />
                            <Bar dataKey="inProgressCount" name="InProgress" stackId="a" fill="#8b5cf6" />
                            <Bar dataKey="completedCount" name="Completed" stackId="a" fill="#10b981" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="h-4 w-4 text-primary" />
                  Recent Shop Activity
                </CardTitle>
                <CardDescription>Latest Sales, Purchases, Service Orders, and Stock Movements</CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {visible.has('sales') && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/sales">Sales</Link>
                  </Button>
                )}
                {visible.has('services') && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/service-orders">Service Orders</Link>
                  </Button>
                )}
                {visible.has('stock') && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/inventory">Inventory</Link>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {dashboardQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (data?.recentActivity.length ?? 0) === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                  No recent activity recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {(data?.recentActivity ?? []).map((item) => (
                    <div
                      key={`${item.entityType}-${item.entityId}-${item.activityDate}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{item.entityType}</Badge>
                          <Link
                            href={getActivityHref(item.entityType, item.entityId)}
                            className="font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {item.title}
                          </Link>
                        </div>
                        <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right font-mono text-xs">
                          <p className="font-semibold">
                            {item.entityType === 'StockMovement'
                              ? item.amountOrQty
                              : formatCurrency(Number(item.amountOrQty) || 0)}
                          </p>
                          <p className="text-muted-foreground">{item.activityDate.slice(0, 10)}</p>
                        </div>
                        <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-xs">
                          <Link href={getActivityHref(item.entityType, item.entityId)}>
                            Open
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
