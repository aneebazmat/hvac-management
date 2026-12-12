'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Eye,
  Kanban,
  List,
  MapPin,
  Plus,
  Settings2,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCustomers } from '@/hooks/use-customers';
import { useProductUnits } from '@/hooks/use-inventory';
import {
  useDeleteServiceOrder,
  useServiceOrders,
  useServiceTypes,
  useTechnicianWorkloads,
} from '@/hooks/use-services';
import { SERVICE_ORDER_STATUS_OPTIONS } from '@/lib/validations/services';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import type { ServiceOrderRecord, ServiceOrderStatus } from '@/types/services';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ServiceOrderFormSheet } from '@/components/services/service-order-form-sheet';
import {
  AssignTechniciansDialog,
  ServiceTypesSheet,
} from '@/components/services/service-action-dialogs';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const DISPATCH_COLUMNS: ServiceOrderStatus[] = [
  'Pending',
  'Assigned',
  'InProgress',
  'Completed',
];

export default function ServiceOrdersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const canDispatch = rbac.canDispatchServiceOrders(user?.roleName);
  const canManageRates = rbac.canManageServiceTypes(user?.roleName);
  const [viewMode, setViewMode] = React.useState<'board' | 'list'>('board');

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('orderDate:desc');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('');
  const [techFilter, setTechFilter] = React.useState('');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  const [createOpen, setCreateOpen] = React.useState(false);
  const [ratesOpen, setRatesOpen] = React.useState(false);
  const [assignOrderId, setAssignOrderId] = React.useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ServiceOrderRecord | null>(null);
  const deleteMutation = useDeleteServiceOrder();

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.serviceOrderId);
      toast.success(`Service order #${deleteTarget.serviceOrderId} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete service order');
    }
  };

  const customersLookup = useCustomers({ pageSize: 100 }, createOpen && canDispatch);
  const serviceTypesQuery = useServiceTypes();
  const unitsLookup = useProductUnits({ pageSize: 100 }, createOpen && canDispatch);
  const workloadsQuery = useTechnicianWorkloads(canDispatch);

  const ordersQuery = useServiceOrders({
    page: viewMode === 'board' ? 1 : page,
    pageSize: viewMode === 'board' ? 100 : 20,
    search: search || undefined,
    sort: sort || undefined,
    status: viewMode === 'list' && statusFilter ? (statusFilter as ServiceOrderStatus) : undefined,
    serviceTypeId: typeFilter ? Number(typeFilter) : undefined,
    technicianId: techFilter ? Number(techFilter) : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const orders = React.useMemo(() => ordersQuery.data?.items ?? [], [ordersQuery.data?.items]);
  const serviceTypes = serviceTypesQuery.data ?? [];
  const technicians = workloadsQuery.data ?? [];

  const boardGroups = React.useMemo(() => {
    const grouped: Record<ServiceOrderStatus, ServiceOrderRecord[]> = {
      Pending: [],
      Assigned: [],
      InProgress: [],
      Completed: [],
      Cancelled: [],
    };
    for (const order of orders) {
      grouped[order.status].push(order);
    }
    return grouped;
  }, [orders]);

  const columns: DataTableColumn<ServiceOrderRecord>[] = [
    {
      key: 'serviceOrderId',
      header: 'Job #',
      sortable: true,
      render: (row) => (
        <Link
          href={`/service-orders/${row.serviceOrderId}`}
          className="font-mono font-semibold text-primary hover:underline"
        >
          #{row.serviceOrderId}
        </Link>
      ),
    },
    {
      key: 'orderDate',
      header: 'Booked / Scheduled',
      sortable: true,
      render: (row) => (
        <div className="font-mono text-xs">
          <p>{row.orderDate.slice(0, 10)}</p>
          {row.scheduleDate && (
            <p className="text-muted-foreground">Sched: {row.scheduleDate.slice(0, 10)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer & Site',
      sortable: true,
      render: (row) => (
        <div>
          <Link
            href={`/customers/${row.customerId}`}
            className="font-medium text-foreground hover:underline"
          >
            {row.customerName}
          </Link>
          <p className="max-w-xs truncate text-xs text-muted-foreground">{row.serviceAddress}</p>
        </div>
      ),
    },
    {
      key: 'serviceName',
      header: 'Service / Team',
      sortable: true,
      render: (row) => (
        <div>
          <Badge variant="outline">{row.serviceName}</Badge>
          <p className="mt-1 text-xs text-muted-foreground">
            {row.assignedTeam ? `Tech: ${row.assignedTeam}` : 'Unassigned'}
          </p>
        </div>
      ),
    },
    {
      key: 'serviceCharges',
      header: 'Charges / Due',
      sortable: true,
      render: (row) => (
        <div className="font-mono text-xs">
          <p className="font-semibold text-foreground">{formatCurrency(row.serviceCharges)}</p>
          <p className={row.dueAmount > 0 ? 'text-status-danger' : 'text-muted-foreground'}>
            Due: {formatCurrency(row.dueAmount)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.status} />
          {row.status !== 'Cancelled' && row.serviceCharges > 0 && (
            <StatusBadge status={row.paymentStatus} />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Orders & Dispatch"
        description="Schedule visits, assign technicians, and track service payments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-border bg-card p-0.5">
              <Button
                variant={viewMode === 'board' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('board')}
              >
                <Kanban className="h-4 w-4" />
                Dispatch Board
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
              >
                <List className="h-4 w-4" />
                List View
              </Button>
            </div>
            {canManageRates && (
              <Button variant="outline" onClick={() => setRatesOpen(true)}>
                <Settings2 className="h-4 w-4" />
                Service Rates
              </Button>
            )}
            {canDispatch && (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New Service Order
              </Button>
            )}
          </div>
        }
      />

      {/* Shared filter bar when in Dispatch Board mode */}
      {viewMode === 'board' && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
          <Input
            placeholder="Search customer, address, serial #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 max-w-xs"
          />
          <select
            aria-label="Filter by service type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">All service types</option>
            {serviceTypes.map((st) => (
              <option key={st.serviceTypeId} value={st.serviceTypeId}>
                {st.serviceName}
              </option>
            ))}
          </select>
          {canDispatch && (
            <select
              aria-label="Filter by technician"
              value={techFilter}
              onChange={(e) => setTechFilter(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">All technicians</option>
              {technicians.map((t) => (
                <option key={t.employeeId} value={t.employeeId}>
                  {t.technicianName} ({t.assignedCount + t.inProgressCount} active)
                </option>
              ))}
            </select>
          )}
          <Input
            type="date"
            aria-label="Filter date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-9 w-36"
          />
          <Input
            type="date"
            aria-label="Filter date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-9 w-36"
          />
        </div>
      )}

      {viewMode === 'board' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {DISPATCH_COLUMNS.map((colStatus) => {
            const colItems = boardGroups[colStatus];
            return (
              <Card key={colStatus} className="flex flex-col bg-muted/20">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                    <StatusBadge status={colStatus} />
                  </CardTitle>
                  <Badge variant="outline" className="font-mono">
                    {colItems.length}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  {ordersQuery.isLoading ? (
                    <p className="text-xs text-muted-foreground">Loading jobs...</p>
                  ) : colItems.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      No {colStatus} jobs
                    </p>
                  ) : (
                    colItems.map((job) => (
                      <div
                        key={job.serviceOrderId}
                        className="space-y-2 rounded-lg border border-border bg-card p-3 shadow-sm transition-colors hover:border-primary/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/service-orders/${job.serviceOrderId}`}
                            className="font-mono text-xs font-bold text-primary hover:underline"
                          >
                            #{job.serviceOrderId}
                          </Link>
                          <Badge variant="outline" className="text-[11px]">
                            {job.serviceName}
                          </Badge>
                        </div>

                        <div>
                          <p className="text-sm font-semibold leading-tight">{job.customerName}</p>
                          <p className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                            <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                            <span className="line-clamp-2">{job.serviceAddress}</span>
                          </p>
                        </div>

                        {job.scheduleDate && (
                          <p className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            {job.scheduleDate.slice(0, 10)}
                          </p>
                        )}

                        <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Users className="h-3 w-3" />
                            {job.assignedTeam ?? 'Unassigned'}
                          </span>
                          <span className="font-mono font-semibold">
                            {formatCurrency(job.serviceCharges)}
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          {canDispatch &&
                            (job.status === 'Pending' || job.status === 'Cancelled') && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                title={`Delete #${job.serviceOrderId}`}
                                aria-label={`Delete #${job.serviceOrderId}`}
                                onClick={() => setDeleteTarget(job)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          {canDispatch &&
                            (job.status === 'Pending' || job.status === 'Assigned') && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                onClick={() => setAssignOrderId(job.serviceOrderId)}
                              >
                                <UserCheck className="h-3 w-3" />
                                Assign
                              </Button>
                            )}
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" asChild>
                            <Link href={`/service-orders/${job.serviceOrderId}`}>Open</Link>
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <DataTable<ServiceOrderRecord>
          columns={columns}
          data={orders}
          loading={ordersQuery.isLoading}
          error={ordersQuery.error?.message ?? null}
          onRetry={() => void ordersQuery.refetch()}
          rowKey={(row) => row.serviceOrderId}
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search customer, address, serial # or notes..."
          sort={sort}
          onSortChange={setSort}
          page={page}
          pageSize={20}
          total={ordersQuery.data?.pagination.total ?? 0}
          onPageChange={setPage}
          emptyTitle="No service orders found"
          emptyDescription="Book an installation, repair, maintenance, or inspection visit using New Service Order."
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by order status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All statuses</option>
                {SERVICE_ORDER_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter list by service type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All service types</option>
                {serviceTypes.map((st) => (
                  <option key={st.serviceTypeId} value={st.serviceTypeId}>
                    {st.serviceName}
                  </option>
                ))}
              </select>

              {canDispatch && (
                <select
                  aria-label="Filter list by technician"
                  value={techFilter}
                  onChange={(e) => {
                    setTechFilter(e.target.value);
                    setPage(1);
                  }}
                  className={SELECT_CLASS}
                >
                  <option value="">All technicians</option>
                  {technicians.map((t) => (
                    <option key={t.employeeId} value={t.employeeId}>
                      {t.technicianName}
                    </option>
                  ))}
                </select>
              )}
            </div>
          }
          rowActions={(row) => (
            <div className="inline-flex items-center justify-end gap-1">
              <Button variant="ghost" size="sm" asChild>
                <Link href={`/service-orders/${row.serviceOrderId}`}>
                  <Eye className="h-4 w-4" />
                  View
                </Link>
              </Button>
              {canDispatch && (row.status === 'Pending' || row.status === 'Cancelled') && (
                <Button
                  variant="ghost"
                  size="icon"
                  title={`Delete #${row.serviceOrderId}`}
                  aria-label={`Delete #${row.serviceOrderId}`}
                  onClick={() => setDeleteTarget(row)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        />
      )}

      <ServiceOrderFormSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        customers={customersLookup.data?.items ?? []}
        serviceTypes={serviceTypes}
        units={unitsLookup.data?.items ?? []}
        onSaved={(serviceOrderId) => router.push(`/service-orders/${serviceOrderId}`)}
      />

      <ServiceTypesSheet open={ratesOpen} onOpenChange={setRatesOpen} serviceTypes={serviceTypes} />

      {assignOrderId !== null && (
        <AssignTechniciansDialog
          open={assignOrderId !== null}
          onOpenChange={(open) => {
            if (!open) setAssignOrderId(null);
          }}
          serviceOrderId={assignOrderId}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Service Order"
        description={
          deleteTarget
            ? `Permanently delete unpaid ${deleteTarget.status.toLowerCase()} service order #${deleteTarget.serviceOrderId}?`
            : ''
        }
        confirmLabel="Delete Order"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
