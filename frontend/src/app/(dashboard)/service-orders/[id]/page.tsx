'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  CreditCard,
  MapPin,
  Pencil,
  Play,
  RefreshCw,
  User,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCustomers } from '@/hooks/use-customers';
import { useProductUnits } from '@/hooks/use-inventory';
import {
  useServiceOrder,
  useServiceTypes,
  useUpdateAssignmentStatus,
} from '@/hooks/use-services';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import type { ServiceAssignmentRecord } from '@/types/services';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/common/page-header';
import { StatCard } from '@/components/common/stat-card';
import { StatusBadge } from '@/components/common/status-badge';
import { ErrorState } from '@/components/common/error-state';
import { ServiceOrderFormSheet } from '@/components/services/service-order-form-sheet';
import {
  AssignTechniciansDialog,
  CancelServiceOrderDialog,
  CompleteAssignmentDialog,
  ReassignAssignmentDialog,
  RecordServicePaymentDialog,
} from '@/components/services/service-action-dialogs';

export default function ServiceOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const serviceOrderId = Number(params.id);
  const { user } = useAuth();
  const canDispatch = rbac.canDispatchServiceOrders(user?.roleName);
  const canCollectPayments = rbac.canCollectPayments(user?.roleName);
  const isTechnician = user?.roleName === 'Technician';

  const [editOpen, setEditOpen] = React.useState(false);
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [reassignTarget, setReassignTarget] = React.useState<ServiceAssignmentRecord | null>(null);
  const [completeTarget, setCompleteTarget] = React.useState<ServiceAssignmentRecord | null>(null);
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);

  const orderQuery = useServiceOrder(
    Number.isInteger(serviceOrderId) && serviceOrderId > 0 ? serviceOrderId : null,
  );
  const customersLookup = useCustomers({ pageSize: 100 }, editOpen && canDispatch);
  const serviceTypesLookup = useServiceTypes(undefined, editOpen && canDispatch);
  const unitsLookup = useProductUnits({ pageSize: 100 }, editOpen && canDispatch);
  const statusMutation = useUpdateAssignmentStatus();

  if (orderQuery.isLoading) {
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

  if (orderQuery.error || !orderQuery.data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/service-orders">
            <ArrowLeft className="h-4 w-4" />
            Back to Service Orders
          </Link>
        </Button>
        <ErrorState
          title="Service order not found"
          message={orderQuery.error?.message ?? 'Unable to load service order.'}
          onRetry={() => void orderQuery.refetch()}
        />
      </div>
    );
  }

  const order = orderQuery.data;
  const isClosed = order.status === 'Completed' || order.status === 'Cancelled';
  const canPay = order.status !== 'Cancelled' && order.dueAmount > 0;
  const canCancel = !isClosed && order.payments.length === 0;

  const handleStartAssignment = async (assignment: ServiceAssignmentRecord) => {
    try {
      await statusMutation.mutateAsync({
        assignmentId: assignment.serviceAssignmentId,
        status: 'InProgress',
      });
      toast.success(`${assignment.technicianName} started job`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start assignment');
    }
  };

  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" asChild className="gap-1.5">
        <Link href="/service-orders">
          <ArrowLeft className="h-4 w-4" />
          Back to Dispatch Board
        </Link>
      </Button>

      <PageHeader
        title={`Service Order #${order.serviceOrderId}`}
        description={`${order.serviceName} · Booked ${order.orderDate.slice(0, 10)}${
          order.scheduleDate ? ` · Scheduled ${order.scheduleDate.slice(0, 10)}` : ''
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            {order.status !== 'Cancelled' && order.serviceCharges > 0 && (
              <StatusBadge status={order.paymentStatus} />
            )}
            {canDispatch && !isClosed && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Edit Order
              </Button>
            )}
            {canDispatch && !isClosed && (
              <Button variant="outline" onClick={() => setAssignOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Assign Team
              </Button>
            )}
            {canCollectPayments && order.status !== 'Cancelled' && (
              <Button disabled={!canPay} onClick={() => setPaymentOpen(true)}>
                <CreditCard className="h-4 w-4" />
                Collect Payment
              </Button>
            )}
            {canDispatch && (
              <Button variant="outline" disabled={!canCancel} onClick={() => setCancelOpen(true)}>
                <Ban className="h-4 w-4" />
                Cancel
              </Button>
            )}
          </div>
        }
      />

      <div className={`grid gap-4 ${canCollectPayments ? 'sm:grid-cols-3' : 'sm:grid-cols-1'}`}>
        <StatCard
          title="Service Charges"
          value={formatCurrency(order.serviceCharges)}
          icon={Wrench}
          index={0}
        />
        {canCollectPayments && (
          <>
            <StatCard title="Paid" value={formatCurrency(order.paidAmount)} icon={CreditCard} index={1} />
            <StatCard title="Balance Due" value={formatCurrency(order.dueAmount)} icon={CheckCircle2} index={2} />
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-primary" />
              Customer & Site
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <Link
              href={`/customers/${order.customerId}`}
              className="font-semibold text-primary hover:underline"
            >
              {order.customerName}
            </Link>
            {order.customerPhone && (
              <p className="font-mono text-xs text-muted-foreground">{order.customerPhone}</p>
            )}
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              {order.serviceAddress}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wrench className="h-4 w-4 text-primary" />
              Job Scope & Unit
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="font-medium">
              {order.unitSerialNumber
                ? `Unit: ${order.unitSerialNumber} (${order.unitProductName})`
                : 'No specific serial unit linked'}
            </p>
            {order.problemDescription && (
              <p className="text-xs text-muted-foreground">
                Problem: {order.problemDescription}
              </p>
            )}
            {order.completionNotes && (
              <p className="text-xs text-foreground">Completion Notes: {order.completionNotes}</p>
            )}
            {order.warrantyExpiryDate && (
              <p className="font-mono text-xs text-muted-foreground">
                Service Warranty Until: {order.warrantyExpiryDate.slice(0, 10)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Technician Assignments */}
      <Card>
        <CardHeader>
          <CardTitle>Technician Assignments</CardTitle>
          <CardDescription>
            Workflow: Assigned -&gt; InProgress -&gt; Completed (or Reassigned). Completing the final
            active assignment marks the Service Order Completed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {order.assignments.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
              No technicians assigned yet. Click Assign Team above.
            </p>
          ) : (
            <div className="divide-y divide-border rounded-md border border-border">
              {order.assignments.map((a) => {
                const canActOnAssignment =
                  canDispatch || (isTechnician && a.employeeId === user?.employeeId);
                return (
                  <div
                    key={a.serviceAssignmentId}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{a.technicianName}</span>
                        <StatusBadge status={a.assignmentStatus} />
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        Assigned: {a.assignedDate.slice(0, 10)}
                        {a.completionDate ? ` · Closed: ${a.completionDate.slice(0, 10)}` : ''}
                      </p>
                      {a.remarks && <p className="text-xs text-muted-foreground">{a.remarks}</p>}
                    </div>

                    {!isClosed && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canActOnAssignment && a.assignmentStatus === 'Assigned' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={statusMutation.isPending}
                            onClick={() => void handleStartAssignment(a)}
                          >
                            <Play className="h-3.5 w-3.5" />
                            Start Job
                          </Button>
                        )}
                        {canActOnAssignment && a.assignmentStatus === 'InProgress' && (
                          <Button size="sm" onClick={() => setCompleteTarget(a)}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Complete Job
                          </Button>
                        )}
                        {canDispatch &&
                          (a.assignmentStatus === 'Assigned' ||
                            a.assignmentStatus === 'InProgress') && (
                            <Button size="sm" variant="ghost" onClick={() => setReassignTarget(a)}>
                              <RefreshCw className="h-3.5 w-3.5" />
                              Reassign
                            </Button>
                          )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payments Timeline */}
      {canCollectPayments && (
        <Card>
          <CardHeader>
            <CardTitle>Service Payments</CardTitle>
            <CardDescription>Payments collected for Service Order #{order.serviceOrderId}</CardDescription>
          </CardHeader>
          <CardContent>
            {order.payments.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                No payments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border">
                {order.payments.map((pay) => (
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

      <ServiceOrderFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        customers={customersLookup.data?.items ?? []}
        serviceTypes={serviceTypesLookup.data ?? []}
        units={unitsLookup.data?.items ?? []}
        editingOrder={order}
      />

      <AssignTechniciansDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        serviceOrderId={order.serviceOrderId}
      />

      <ReassignAssignmentDialog
        assignment={reassignTarget}
        onClose={() => setReassignTarget(null)}
      />

      <CompleteAssignmentDialog
        assignment={completeTarget}
        currentCharges={order.serviceCharges}
        existingNotes={order.completionNotes}
        onClose={() => setCompleteTarget(null)}
      />

      <RecordServicePaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        serviceOrderId={order.serviceOrderId}
        dueAmount={order.dueAmount}
      />

      <CancelServiceOrderDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        serviceOrderId={order.serviceOrderId}
      />
    </div>
  );
}
