'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  useCancelPurchase,
  useRecordPurchasePayment,
  useUpdatePurchase,
} from '@/hooks/use-purchases';
import {
  cancelPurchaseFormSchema,
  PAYMENT_METHOD_OPTIONS,
  recordPurchasePaymentFormSchema,
  updatePurchaseFormSchema,
  type CancelPurchaseFormValues,
  type RecordPurchasePaymentFormValues,
  type UpdatePurchaseFormValues,
} from '@/lib/validations/purchases';
import type { PurchaseDetailRecord } from '@/types/purchases';
import { formatCurrency } from '@/lib/currency';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface RecordPurchasePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchaseId: number;
  dueAmount: number;
}

export function RecordPurchasePaymentDialog({
  open,
  onOpenChange,
  purchaseId,
  dueAmount,
}: RecordPurchasePaymentDialogProps) {
  const mutation = useRecordPurchasePayment();

  const form = useForm<RecordPurchasePaymentFormValues>({
    resolver: zodResolver(recordPurchasePaymentFormSchema),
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

  const onSubmit = async (values: RecordPurchasePaymentFormValues) => {
    if (values.amount > dueAmount) {
      toast.error(`Amount cannot exceed remaining due balance (${formatCurrency(dueAmount)}).`);
      return;
    }

    try {
      const res = await mutation.mutateAsync({
        purchaseId,
        payload: {
          amount: values.amount,
          paymentMethod: values.paymentMethod,
          paymentDate: values.paymentDate || null,
          referenceNumber: values.referenceNumber?.trim() || null,
        },
      });
      toast.success(
        `Payment recorded (${formatCurrency(values.amount)}). Status: ${res.purchase.status}`,
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record payment');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Record Payment — PO #${purchaseId}`}
      description={`Remaining payable balance: ${formatCurrency(dueAmount)}`}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pay-amount">Amount (Rs.) *</Label>
            <Input
              id="pay-amount"
              type="number"
              min={0.01}
              step="0.01"
              {...form.register('amount')}
            />
            {form.formState.errors.amount && (
              <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-method">Method *</Label>
            <select id="pay-method" className={SELECT_CLASS} {...form.register('paymentMethod')}>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pay-date">Payment Date</Label>
            <Input id="pay-date" type="date" {...form.register('paymentDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-ref">Reference / Cheque #</Label>
            <Input
              id="pay-ref"
              placeholder="Bank tx ID / Receipt #"
              {...form.register('referenceNumber')}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Recording...' : 'Record Outgoing Payment'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface CancelPurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchaseId: number;
}

export function CancelPurchaseDialog({
  open,
  onOpenChange,
  purchaseId,
}: CancelPurchaseDialogProps) {
  const mutation = useCancelPurchase();

  const form = useForm<CancelPurchaseFormValues>({
    resolver: zodResolver(cancelPurchaseFormSchema),
    defaultValues: { reason: '' },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({ reason: '' });
  }, [open, form]);

  const onSubmit = async (values: CancelPurchaseFormValues) => {
    try {
      await mutation.mutateAsync({
        purchaseId,
        reason: values.reason?.trim() || null,
      });
      toast.success(`Purchase #${purchaseId} cancelled and received stock reversed`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel purchase');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Purchase #${purchaseId}`}
      description="Allowed only when zero payments exist and none of the units are sold."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason">Cancellation Reason</Label>
          <Input
            id="cancel-reason"
            placeholder="Entered wrong invoice / supplier cancelled shipment"
            {...form.register('reason')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Keep Purchase
          </Button>
          <Button type="submit" variant="destructive" disabled={mutation.isPending}>
            {mutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface EditPurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchase: PurchaseDetailRecord;
}

export function EditPurchaseDialog({
  open,
  onOpenChange,
  purchase,
}: EditPurchaseDialogProps) {
  const mutation = useUpdatePurchase();

  const form = useForm<UpdatePurchaseFormValues>({
    resolver: zodResolver(updatePurchaseFormSchema),
    defaultValues: {
      purchaseDate: purchase.purchaseDate.slice(0, 10),
      supplierInvoiceNumber: purchase.supplierInvoiceNumber ?? '',
      remarks: purchase.remarks ?? '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({
      purchaseDate: purchase.purchaseDate.slice(0, 10),
      supplierInvoiceNumber: purchase.supplierInvoiceNumber ?? '',
      remarks: purchase.remarks ?? '',
    });
  }, [open, purchase, form]);

  const onSubmit = async (values: UpdatePurchaseFormValues) => {
    try {
      await mutation.mutateAsync({
        purchaseId: purchase.purchaseId,
        payload: {
          purchaseDate: values.purchaseDate,
          supplierInvoiceNumber: values.supplierInvoiceNumber?.trim() || null,
          remarks: values.remarks?.trim() || null,
        },
      });
      toast.success(`Purchase #${purchase.purchaseId} details updated`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update purchase');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Edit Purchase #${purchase.purchaseId}`}
      description="Update supplier invoice number, purchase date, or remarks. Received stock quantities and recorded payments remain unchanged."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="ep-date">Purchase Date *</Label>
          <Input id="ep-date" type="date" {...form.register('purchaseDate')} />
          {form.formState.errors.purchaseDate && (
            <p className="text-xs text-destructive">{form.formState.errors.purchaseDate.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ep-inv">Supplier Invoice #</Label>
          <Input
            id="ep-inv"
            placeholder="SUP-INV-2026-001"
            {...form.register('supplierInvoiceNumber')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ep-remarks">Remarks</Label>
          <Input id="ep-remarks" placeholder="Delivery notes or terms" {...form.register('remarks')} />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
