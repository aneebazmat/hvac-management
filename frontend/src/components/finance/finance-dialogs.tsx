'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  useCreateExpense,
  useCreateOtherPayment,
  useUpdateExpense,
  useUpdatePayment,
} from '@/hooks/use-finance';
import {
  editPaymentFormSchema,
  EXPENSE_CATEGORY_OPTIONS,
  expenseFormSchema,
  otherPaymentFormSchema,
  PAYMENT_DIRECTION_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  type EditPaymentFormValues,
  type ExpenseFormValues,
  type OtherPaymentFormValues,
} from '@/lib/validations/finance';
import { formatCurrency } from '@/lib/currency';
import type { ExpenseRecord, PaymentRecord } from '@/types/finance';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface CreateOtherPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateOtherPaymentDialog({
  open,
  onOpenChange,
}: CreateOtherPaymentDialogProps) {
  const mutation = useCreateOtherPayment();

  const form = useForm<OtherPaymentFormValues>({
    resolver: zodResolver(otherPaymentFormSchema),
    defaultValues: {
      amount: 0,
      paymentDirection: 'Incoming',
      paymentMethod: 'Cash',
      paymentDate: new Date().toISOString().slice(0, 10),
      referenceNumber: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({
      amount: 0,
      paymentDirection: 'Incoming',
      paymentMethod: 'Cash',
      paymentDate: new Date().toISOString().slice(0, 10),
      referenceNumber: '',
    });
  }, [open, form]);

  const onSubmit = async (values: OtherPaymentFormValues) => {
    try {
      const created = await mutation.mutateAsync({
        amount: values.amount,
        paymentDirection: values.paymentDirection,
        paymentMethod: values.paymentMethod,
        paymentDate: values.paymentDate || null,
        referenceNumber: values.referenceNumber?.trim() || null,
      });
      toast.success(
        `Standalone payment recorded (${created.paymentDirection} ${formatCurrency(created.amount)})`,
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
      title="Record Standalone (Other) Payment"
      description="Use this for miscellaneous cash inflows/outflows not tied to a Purchase, Sale, or Service Order."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="op-dir">Direction *</Label>
            <select id="op-dir" className={SELECT_CLASS} {...form.register('paymentDirection')}>
              {PAYMENT_DIRECTION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="op-method">Method *</Label>
            <select id="op-method" className={SELECT_CLASS} {...form.register('paymentMethod')}>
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
            <Label htmlFor="op-amount">Amount (Rs.) *</Label>
            <Input id="op-amount" type="number" min={0.01} step="0.01" {...form.register('amount')} />
            {form.formState.errors.amount && (
              <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="op-date">Payment Date</Label>
            <Input id="op-date" type="date" {...form.register('paymentDate')} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="op-ref">Reference / Note</Label>
          <Input
            id="op-ref"
            placeholder="Scrap copper sale / security deposit refund"
            {...form.register('referenceNumber')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Payment'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface ExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingExpense?: ExpenseRecord | null;
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  editingExpense,
}: ExpenseFormDialogProps) {
  const createMutation = useCreateExpense();
  const updateMutation = useUpdateExpense();

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      expenseCategory: 'Utilities',
      amount: 0,
      expenseDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'Cash',
      referenceNumber: '',
      description: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      form.reset({
        expenseCategory: editingExpense.expenseCategory,
        amount: editingExpense.amount,
        expenseDate: editingExpense.expenseDate ? editingExpense.expenseDate.slice(0, 10) : '',
        paymentMethod: editingExpense.paymentMethod ?? 'Cash',
        referenceNumber: editingExpense.referenceNumber ?? '',
        description: editingExpense.description ?? '',
      });
    } else {
      form.reset({
        expenseCategory: 'Utilities',
        amount: 0,
        expenseDate: new Date().toISOString().slice(0, 10),
        paymentMethod: 'Cash',
        referenceNumber: '',
        description: '',
      });
    }
  }, [open, editingExpense, form]);

  const onSubmit = async (values: ExpenseFormValues) => {
    try {
      if (editingExpense) {
        await updateMutation.mutateAsync({
          id: editingExpense.expenseId,
          payload: {
            expenseCategory: values.expenseCategory,
            amount: values.amount,
            expenseDate: values.expenseDate || null,
            paymentMethod: values.paymentMethod,
            referenceNumber: values.referenceNumber?.trim() || null,
            description: values.description?.trim() || null,
          },
        });
        toast.success('Expense updated');
      } else {
        await createMutation.mutateAsync({
          expenseCategory: values.expenseCategory,
          amount: values.amount,
          expenseDate: values.expenseDate || null,
          paymentMethod: values.paymentMethod,
          referenceNumber: values.referenceNumber?.trim() || null,
          description: values.description?.trim() || null,
        });
        toast.success('Expense recorded');
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save expense');
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingExpense ? `Edit Expense #${editingExpense.expenseId}` : 'Record Shop Expense'}
      description="Track operating costs across Rent, Utilities, Transport, Salaries, Maintenance, and Other."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ex-cat">Category *</Label>
            <select id="ex-cat" className={SELECT_CLASS} {...form.register('expenseCategory')}>
              {EXPENSE_CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ex-amount">Amount (Rs.) *</Label>
            <Input id="ex-amount" type="number" min={0} step="0.01" {...form.register('amount')} />
            {form.formState.errors.amount && (
              <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ex-date">Expense Date</Label>
            <Input id="ex-date" type="date" {...form.register('expenseDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ex-method">Payment Method *</Label>
            <select id="ex-method" className={SELECT_CLASS} {...form.register('paymentMethod')}>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ex-ref">Bill / Reference #</Label>
          <Input id="ex-ref" placeholder="LESCO bill # / Receipt #" {...form.register('referenceNumber')} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ex-desc">Description</Label>
          <Input
            id="ex-desc"
            placeholder="Monthly shop electricity bill, van diesel, etc."
            {...form.register('description')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy}>
            {isBusy ? 'Saving...' : editingExpense ? 'Update Expense' : 'Record Expense'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface EditPaymentDialogProps {
  payment: PaymentRecord | null;
  onClose: () => void;
}

export function EditPaymentDialog({ payment, onClose }: EditPaymentDialogProps) {
  const mutation = useUpdatePayment();
  const isStandalone = payment?.type === 'Other';

  const form = useForm<EditPaymentFormValues>({
    resolver: zodResolver(editPaymentFormSchema),
    defaultValues: {
      amount: payment?.amount ?? 0,
      paymentDirection: payment?.paymentDirection ?? 'Incoming',
      paymentMethod: payment?.paymentMethod ?? 'Cash',
      paymentDate: payment?.paymentDate.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      referenceNumber: payment?.referenceNumber ?? '',
    },
  });

  React.useEffect(() => {
    if (!payment) return;
    form.reset({
      amount: payment.amount,
      paymentDirection: payment.paymentDirection,
      paymentMethod: payment.paymentMethod,
      paymentDate: payment.paymentDate.slice(0, 10),
      referenceNumber: payment.referenceNumber ?? '',
    });
  }, [payment, form]);

  const onSubmit = async (values: EditPaymentFormValues) => {
    if (!payment) return;
    try {
      await mutation.mutateAsync({
        id: payment.paymentId,
        payload: {
          ...(isStandalone
            ? {
                amount: values.amount,
                paymentDirection: values.paymentDirection,
              }
            : {}),
          paymentMethod: values.paymentMethod,
          paymentDate: values.paymentDate,
          referenceNumber: values.referenceNumber?.trim() || null,
        },
      });
      toast.success(`Payment #${payment.paymentId} updated`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update payment');
    }
  };

  return (
    <FormDialog
      open={Boolean(payment)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Edit Payment #${payment?.paymentId ?? ''}`}
      description={
        isStandalone
          ? 'Standalone Other payment — amount, direction, method, date, and reference are all editable.'
          : 'Linked document payment — method, date, and reference are editable. Amount and direction stay locked to preserve invoice balance integrity.'
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="epay-dir">Direction</Label>
            <select
              id="epay-dir"
              disabled={!isStandalone}
              className={SELECT_CLASS}
              {...form.register('paymentDirection')}
            >
              {PAYMENT_DIRECTION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="epay-amount">Amount (Rs.)</Label>
            <Input
              id="epay-amount"
              type="number"
              min={1}
              step="0.01"
              disabled={!isStandalone}
              {...form.register('amount')}
            />
            {form.formState.errors.amount && (
              <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="epay-method">Payment Method *</Label>
            <select id="epay-method" className={SELECT_CLASS} {...form.register('paymentMethod')}>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="epay-date">Payment Date *</Label>
            <Input id="epay-date" type="date" {...form.register('paymentDate')} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="epay-ref">Reference / Receipt #</Label>
          <Input id="epay-ref" placeholder="Cheque #, bank ref, slip #" {...form.register('referenceNumber')} />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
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
