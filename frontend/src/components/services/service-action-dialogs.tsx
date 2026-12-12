'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  useAssignTechnicians,
  useCancelServiceOrder,
  useReassignAssignment,
  useRecordServicePayment,
  useTechnicianWorkloads,
  useUpdateAssignmentStatus,
  useUpdateServiceType,
} from '@/hooks/use-services';
import {
  completeAssignmentFormSchema,
  recordServicePaymentFormSchema,
  SERVICE_PAYMENT_METHOD_OPTIONS,
  type CompleteAssignmentFormValues,
  type RecordServicePaymentFormValues,
} from '@/lib/validations/services';
import { formatCurrency } from '@/lib/currency';
import type { ServiceAssignmentRecord, ServiceTypeRecord } from '@/types/services';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog, FormSheet } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface AssignTechniciansDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceOrderId: number;
}

export function AssignTechniciansDialog({
  open,
  onOpenChange,
  serviceOrderId,
}: AssignTechniciansDialogProps) {
  const workloadsQuery = useTechnicianWorkloads();
  const assignMutation = useAssignTechnicians();

  const [selectedIds, setSelectedIds] = React.useState<number[]>([]);
  const [remarks, setRemarks] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setSelectedIds([]);
    setRemarks('');
  }, [open]);

  const activeTechs = React.useMemo(
    () => (workloadsQuery.data ?? []).filter((t) => t.isActive),
    [workloadsQuery.data],
  );

  const toggle = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAssign = async () => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one technician');
      return;
    }
    try {
      await assignMutation.mutateAsync({
        serviceOrderId,
        technicianIds: selectedIds,
        remarks: remarks.trim() || null,
      });
      toast.success(`Assigned ${selectedIds.length} technician(s) to Service Order #${serviceOrderId}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to assign technicians');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Assign Technician Team — Order #${serviceOrderId}`}
      description="Select one or more technicians for this order."
    >
      <div className="space-y-4">
        {workloadsQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading technicians...</p>
        ) : activeTechs.length === 0 ? (
          <p className="rounded-md border border-dashed p-3 text-xs text-destructive">
            No active Technician employees found. Add an employee with Role = Technician in Employees first.
          </p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {activeTechs.map((tech) => {
              const checked = selectedIds.includes(tech.employeeId);
              return (
                <label
                  key={tech.employeeId}
                  className={`flex cursor-pointer items-center justify-between rounded-md border p-2.5 text-sm ${
                    checked ? 'border-primary bg-primary/10' : 'border-border'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(tech.employeeId)}
                    />
                    <span className="font-medium">{tech.technicianName}</span>
                  </div>
                  <div className="flex gap-1.5 text-xs">
                    <Badge variant="outline">Assigned: {tech.assignedCount}</Badge>
                    <Badge variant="outline">Active: {tech.inProgressCount}</Badge>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="assign-remarks">Dispatch Notes</Label>
          <Input
            id="assign-remarks"
            placeholder="Bring ladder, 1/4 copper flare tools, R32 cylinder..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={assignMutation.isPending} onClick={() => void handleAssign()}>
            {assignMutation.isPending ? 'Assigning...' : 'Assign Selected Team'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

interface ReassignAssignmentDialogProps {
  assignment: ServiceAssignmentRecord | null;
  onClose: () => void;
}

export function ReassignAssignmentDialog({ assignment, onClose }: ReassignAssignmentDialogProps) {
  const workloadsQuery = useTechnicianWorkloads();
  const reassignMutation = useReassignAssignment();
  const [newTechId, setNewTechId] = React.useState(0);
  const [remarks, setRemarks] = React.useState('');

  React.useEffect(() => {
    if (!assignment) return;
    setNewTechId(0);
    setRemarks('');
  }, [assignment]);

  const activeTechs = React.useMemo(
    () =>
      (workloadsQuery.data ?? []).filter(
        (t) => t.isActive && t.employeeId !== assignment?.employeeId,
      ),
    [workloadsQuery.data, assignment],
  );

  const handleReassign = async () => {
    if (!assignment) return;
    if (newTechId <= 0) {
      toast.error('Select a replacement technician');
      return;
    }
    try {
      await reassignMutation.mutateAsync({
        assignmentId: assignment.serviceAssignmentId,
        newTechnicianId: newTechId,
        remarks: remarks.trim() || null,
      });
      toast.success('Technician reassigned');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reassign technician');
    }
  };

  return (
    <FormDialog
      open={Boolean(assignment)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Reassign Technician"
      description={
        assignment ? `Marks ${assignment.technicianName} Reassigned and creates a new active assignment.` : undefined
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="re-tech">Replacement Technician *</Label>
          <select
            id="re-tech"
            className={SELECT_CLASS}
            value={newTechId}
            onChange={(e) => setNewTechId(Number(e.target.value))}
          >
            <option value={0}>Select technician</option>
            {activeTechs.map((t) => (
              <option key={t.employeeId} value={t.employeeId}>
                {t.technicianName} (Active: {t.assignedCount + t.inProgressCount})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="re-remarks">Reason / Remarks</Label>
          <Input
            id="re-remarks"
            placeholder="Previous technician delayed on emergency job"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={reassignMutation.isPending}
            onClick={() => void handleReassign()}
          >
            {reassignMutation.isPending ? 'Saving...' : 'Confirm Reassignment'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

interface CompleteAssignmentDialogProps {
  assignment: ServiceAssignmentRecord | null;
  currentCharges: number;
  existingNotes: string | null;
  onClose: () => void;
}

export function CompleteAssignmentDialog({
  assignment,
  currentCharges,
  existingNotes,
  onClose,
}: CompleteAssignmentDialogProps) {
  const statusMutation = useUpdateAssignmentStatus();

  const form = useForm<CompleteAssignmentFormValues>({
    resolver: zodResolver(completeAssignmentFormSchema),
    defaultValues: {
      completionNotes: existingNotes ?? '',
      finalServiceCharges: currentCharges,
      warrantyExpiryDate: '',
      remarks: '',
    },
  });

  React.useEffect(() => {
    if (!assignment) return;
    form.reset({
      completionNotes: existingNotes ?? '',
      finalServiceCharges: currentCharges,
      warrantyExpiryDate: '',
      remarks: '',
    });
  }, [assignment, currentCharges, existingNotes, form]);

  const onSubmit = async (values: CompleteAssignmentFormValues) => {
    if (!assignment) return;
    try {
      await statusMutation.mutateAsync({
        assignmentId: assignment.serviceAssignmentId,
        status: 'Completed',
        completionNotes: values.completionNotes,
        finalServiceCharges: values.finalServiceCharges,
        warrantyExpiryDate: values.warrantyExpiryDate || null,
        remarks: values.remarks?.trim() || null,
      });
      toast.success('Assignment marked Completed');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to complete assignment');
    }
  };

  return (
    <FormDialog
      open={Boolean(assignment)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Complete Technician Assignment"
      description={
        assignment
          ? `${assignment.technicianName} — when the final active technician finishes, completion notes & final charges finalize the Service Order.`
          : undefined
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="comp-notes">Completion Notes *</Label>
          <textarea
            id="comp-notes"
            rows={3}
            placeholder="Replaced 35uF run capacitor, checked pressure 125 PSI, tested cooling."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...form.register('completionNotes')}
          />
          {form.formState.errors.completionNotes && (
            <p className="text-xs text-destructive">
              {form.formState.errors.completionNotes.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="comp-charges">Final Service Charges (Rs.) *</Label>
            <Input
              id="comp-charges"
              type="number"
              min={0}
              step="0.01"
              {...form.register('finalServiceCharges')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="comp-warranty">Service Warranty Expiry</Label>
            <Input id="comp-warranty" type="date" {...form.register('warrantyExpiryDate')} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={statusMutation.isPending}>
            {statusMutation.isPending ? 'Saving...' : 'Mark Completed'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface RecordServicePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceOrderId: number;
  dueAmount: number;
}

export function RecordServicePaymentDialog({
  open,
  onOpenChange,
  serviceOrderId,
  dueAmount,
}: RecordServicePaymentDialogProps) {
  const mutation = useRecordServicePayment();

  const form = useForm<RecordServicePaymentFormValues>({
    resolver: zodResolver(recordServicePaymentFormSchema),
    defaultValues: {
      amount: dueAmount > 0 ? dueAmount : 0,
      paymentMethod: 'Cash',
      paymentDate: new Date().toISOString().slice(0, 10),
      referenceNumber: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({
      amount: dueAmount > 0 ? dueAmount : 0,
      paymentMethod: 'Cash',
      paymentDate: new Date().toISOString().slice(0, 10),
      referenceNumber: '',
    });
  }, [open, dueAmount, form]);

  const onSubmit = async (values: RecordServicePaymentFormValues) => {
    if (values.amount > dueAmount) {
      toast.error(`Amount cannot exceed remaining due (${formatCurrency(dueAmount)}).`);
      return;
    }

    try {
      const res = await mutation.mutateAsync({
        serviceOrderId,
        payload: {
          amount: values.amount,
          paymentMethod: values.paymentMethod,
          paymentDate: values.paymentDate || null,
          referenceNumber: values.referenceNumber?.trim() || null,
        },
      });
      toast.success(
        `Collected ${formatCurrency(values.amount)}. Status: ${res.serviceOrder.paymentStatus}`,
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to collect service payment');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Collect Payment — Service Order #${serviceOrderId}`}
      description={`Remaining service charges due: ${formatCurrency(dueAmount)}`}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sop-amount">Amount (Rs.) *</Label>
            <Input
              id="sop-amount"
              type="number"
              min={0.01}
              step="0.01"
              {...form.register('amount')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sop-method">Method *</Label>
            <select id="sop-method" className={SELECT_CLASS} {...form.register('paymentMethod')}>
              {SERVICE_PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sop-date">Payment Date</Label>
            <Input id="sop-date" type="date" {...form.register('paymentDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sop-ref">Reference #</Label>
            <Input id="sop-ref" placeholder="Cash slip / IBFT" {...form.register('referenceNumber')} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Recording...' : 'Record Service Payment'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface CancelServiceOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceOrderId: number;
}

export function CancelServiceOrderDialog({
  open,
  onOpenChange,
  serviceOrderId,
}: CancelServiceOrderDialogProps) {
  const mutation = useCancelServiceOrder();
  const [reason, setReason] = React.useState('');

  React.useEffect(() => {
    if (open) setReason('');
  }, [open]);

  const handleCancel = async () => {
    try {
      await mutation.mutateAsync({ serviceOrderId, reason: reason.trim() || null });
      toast.success(`Service Order #${serviceOrderId} cancelled`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel service order');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Service Order #${serviceOrderId}`}
      description="Allowed only while the order is not Completed and has no recorded payments."
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="soc-reason">Cancellation Reason</Label>
          <Input
            id="soc-reason"
            placeholder="Customer rescheduled indefinitely"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Keep Order
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => void handleCancel()}
          >
            {mutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

interface ServiceTypesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceTypes: ServiceTypeRecord[];
}

export function ServiceTypesSheet({ open, onOpenChange, serviceTypes }: ServiceTypesSheetProps) {
  const updateMutation = useUpdateServiceType();
  const [drafts, setDrafts] = React.useState<
    Record<number, { defaultCharges: string; isActive: boolean }>
  >({});

  React.useEffect(() => {
    if (!open) return;
    const init: Record<number, { defaultCharges: string; isActive: boolean }> = {};
    for (const t of serviceTypes) {
      init[t.serviceTypeId] = {
        defaultCharges: String(t.defaultCharges),
        isActive: t.isActive,
      };
    }
    setDrafts(init);
  }, [open, serviceTypes]);

  const saveType = async (t: ServiceTypeRecord) => {
    const d = drafts[t.serviceTypeId];
    if (!d) return;
    const parsedCharges = Number(d.defaultCharges);
    if (!Number.isFinite(parsedCharges) || parsedCharges < 0) {
      toast.error('Charges must be >= 0');
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: t.serviceTypeId,
        payload: { defaultCharges: parsedCharges, isActive: d.isActive },
      });
      toast.success(`${t.serviceName} rates updated`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update service rate');
    }
  };

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Service Types & Default Charges"
      description="Update default service charges and availability."
    >
      <div className="space-y-3">
        {serviceTypes.map((t) => {
          const d = drafts[t.serviceTypeId] ?? {
            defaultCharges: String(t.defaultCharges),
            isActive: t.isActive,
          };
          return (
            <div key={t.serviceTypeId} className="space-y-2.5 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{t.serviceName}</p>
                  {t.description && (
                    <p className="text-xs text-muted-foreground">{t.description}</p>
                  )}
                </div>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={d.isActive}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [t.serviceTypeId]: { ...d, isActive: e.target.checked },
                      }))
                    }
                  />
                  Active
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={d.defaultCharges}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [t.serviceTypeId]: { ...d, defaultCharges: e.target.value },
                    }))
                  }
                  className="h-8 font-mono text-xs"
                />
                <Button
                  size="sm"
                  disabled={updateMutation.isPending}
                  onClick={() => void saveType(t)}
                >
                  Save
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </FormSheet>
  );
}
