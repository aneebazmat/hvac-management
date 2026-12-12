'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useCreateServiceOrder, useUpdateServiceOrder } from '@/hooks/use-services';
import {
  serviceOrderFormSchema,
  type ServiceOrderFormValues,
} from '@/lib/validations/services';
import type { CustomerRecord } from '@/types/customers';
import type { ProductUnitRecord } from '@/types/inventory';
import type { ServiceOrderDetailRecord, ServiceTypeRecord } from '@/types/services';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSheet } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface ServiceOrderFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: CustomerRecord[];
  serviceTypes: ServiceTypeRecord[];
  units: ProductUnitRecord[];
  editingOrder?: ServiceOrderDetailRecord | null;
  onSaved?: (serviceOrderId: number) => void;
}

export function ServiceOrderFormSheet({
  open,
  onOpenChange,
  customers,
  serviceTypes,
  units,
  editingOrder,
  onSaved,
}: ServiceOrderFormSheetProps) {
  const createMutation = useCreateServiceOrder();
  const updateMutation = useUpdateServiceOrder();

  const activeCustomers = React.useMemo(() => customers.filter((c) => c.isActive), [customers]);
  const activeTypes = React.useMemo(() => serviceTypes.filter((t) => t.isActive), [serviceTypes]);
  const defaultCustomerId = activeCustomers[0]?.customerId ?? 0;
  const defaultCustomerAddress = activeCustomers[0]?.address ?? '';
  const defaultTypeId = activeTypes[0]?.serviceTypeId ?? 0;
  const defaultTypeCharges = activeTypes[0]?.defaultCharges ?? 0;
  const customerMap = React.useMemo(
    () => new Map(activeCustomers.map((c) => [c.customerId, c])),
    [activeCustomers],
  );
  const typeMap = React.useMemo(
    () => new Map(activeTypes.map((t) => [t.serviceTypeId, t])),
    [activeTypes],
  );

  const form = useForm<ServiceOrderFormValues>({
    resolver: zodResolver(serviceOrderFormSchema),
    defaultValues: {
      customerId: activeCustomers[0]?.customerId ?? 0,
      serviceTypeId: activeTypes[0]?.serviceTypeId ?? 0,
      productUnitId: 0,
      scheduleDate: '',
      serviceAddress: activeCustomers[0]?.address ?? '',
      serviceCharges: activeTypes[0]?.defaultCharges ?? 0,
      problemDescription: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingOrder) {
      form.reset({
        customerId: editingOrder.customerId,
        serviceTypeId: editingOrder.serviceTypeId,
        productUnitId: editingOrder.productUnitId ?? 0,
        scheduleDate: editingOrder.scheduleDate ? editingOrder.scheduleDate.slice(0, 10) : '',
        serviceAddress: editingOrder.serviceAddress,
        serviceCharges: editingOrder.serviceCharges,
        problemDescription: editingOrder.problemDescription ?? '',
      });
    } else {
      form.reset({
        customerId: defaultCustomerId,
        serviceTypeId: defaultTypeId,
        productUnitId: 0,
        scheduleDate: '',
        serviceAddress: defaultCustomerAddress,
        serviceCharges: defaultTypeCharges,
        problemDescription: '',
      });
    }
  }, [
    open,
    editingOrder,
    defaultCustomerId,
    defaultCustomerAddress,
    defaultTypeId,
    defaultTypeCharges,
    form,
  ]);

  const handleCustomerChange = (nextCustomerId: number) => {
    form.setValue('customerId', nextCustomerId);
    const cust = customerMap.get(nextCustomerId);
    if (cust?.address && !form.getValues('serviceAddress').trim()) {
      form.setValue('serviceAddress', cust.address);
    }
  };

  const handleServiceTypeChange = (nextTypeId: number) => {
    form.setValue('serviceTypeId', nextTypeId);
    const st = typeMap.get(nextTypeId);
    if (st) {
      form.setValue('serviceCharges', st.defaultCharges);
    }
  };

  const onSubmit = async (values: ServiceOrderFormValues) => {
    try {
      const saved = editingOrder
        ? await updateMutation.mutateAsync({
            id: editingOrder.serviceOrderId,
            payload: {
              serviceTypeId: values.serviceTypeId,
              productUnitId:
                values.productUnitId && values.productUnitId > 0 ? values.productUnitId : null,
              scheduleDate: values.scheduleDate || null,
              serviceAddress: values.serviceAddress,
              serviceCharges: values.serviceCharges,
              problemDescription: values.problemDescription?.trim() || null,
            },
          })
        : await createMutation.mutateAsync({
            customerId: values.customerId,
            serviceTypeId: values.serviceTypeId,
            productUnitId:
              values.productUnitId && values.productUnitId > 0 ? values.productUnitId : null,
            scheduleDate: values.scheduleDate || null,
            serviceAddress: values.serviceAddress,
            serviceCharges: values.serviceCharges,
            problemDescription: values.problemDescription?.trim() || null,
          });
      toast.success(
        editingOrder
          ? `Service Order #${saved.serviceOrderId} updated`
          : `Service Order #${saved.serviceOrderId} booked (Pending)`,
      );
      onOpenChange(false);
      onSaved?.(saved.serviceOrderId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save service order');
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        editingOrder
          ? `Edit Service Order #${editingOrder.serviceOrderId}`
          : 'New Service Order'
      }
      description="Book an Installation, Repairing, Maintenance, or Inspection visit."
      className="sm:max-w-lg"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="so-customer">Customer *</Label>
          <select
            id="so-customer"
            className={SELECT_CLASS}
            disabled={Boolean(editingOrder)}
            value={form.watch('customerId')}
            onChange={(e) => handleCustomerChange(Number(e.target.value))}
          >
            <option value={0}>Select customer</option>
            {activeCustomers.map((c) => (
              <option key={c.customerId} value={c.customerId}>
                {c.firstName} {c.lastName}
                {c.phone ? ` (${c.phone})` : ''}
              </option>
            ))}
          </select>
          {form.formState.errors.customerId && (
            <p className="text-xs text-destructive">{form.formState.errors.customerId.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="so-type">Service Type *</Label>
            <select
              id="so-type"
              className={SELECT_CLASS}
              value={form.watch('serviceTypeId')}
              onChange={(e) => handleServiceTypeChange(Number(e.target.value))}
            >
              <option value={0}>Select service type</option>
              {activeTypes.map((t) => (
                <option key={t.serviceTypeId} value={t.serviceTypeId}>
                  {t.serviceName}
                </option>
              ))}
            </select>
            {form.formState.errors.serviceTypeId && (
              <p className="text-xs text-destructive">
                {form.formState.errors.serviceTypeId.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="so-charges">Estimated Charges (Rs.) *</Label>
            <Input
              id="so-charges"
              type="number"
              min={0}
              step="0.01"
              {...form.register('serviceCharges')}
            />
            {form.formState.errors.serviceCharges && (
              <p className="text-xs text-destructive">
                {form.formState.errors.serviceCharges.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="so-schedule">Scheduled Date</Label>
            <Input id="so-schedule" type="date" {...form.register('scheduleDate')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="so-unit">Appliance Serial Unit (Optional)</Label>
            <select id="so-unit" className={SELECT_CLASS} {...form.register('productUnitId')}>
              <option value={0}>Not linked to serial unit</option>
              {units.map((u) => (
                <option key={u.productUnitId} value={u.productUnitId}>
                  {u.serialNumber} — {u.productName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="so-address">Service Address *</Label>
          <Input
            id="so-address"
            placeholder="Street, block, house/shop number, landmark"
            {...form.register('serviceAddress')}
          />
          {form.formState.errors.serviceAddress && (
            <p className="text-xs text-destructive">
              {form.formState.errors.serviceAddress.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="so-problem">Problem / Job Description</Label>
          <textarea
            id="so-problem"
            rows={3}
            placeholder="AC cooling low, gas top-up, indoor drain cleaning, etc."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...form.register('problemDescription')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy}>
            {isBusy ? 'Saving...' : editingOrder ? 'Save Changes' : 'Book Service Order'}
          </Button>
        </div>
      </form>
    </FormSheet>
  );
}
