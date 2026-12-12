'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { useInventory, useProductUnits } from '@/hooks/use-inventory';
import {
  useCancelSale,
  useConfirmSale,
  useRecordSalePayment,
  useUpdateSale,
} from '@/hooks/use-sales';
import {
  cancelSaleFormSchema,
  recordSalePaymentFormSchema,
  SALE_PAYMENT_METHOD_OPTIONS,
  type CancelSaleFormValues,
  type RecordSalePaymentFormValues,
} from '@/lib/validations/sales';
import { formatCurrency } from '@/lib/currency';
import type { SaleDetailRecord, SaleLineRecord } from '@/types/sales';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface SerialLinePickerProps {
  line: SaleLineRecord;
  selectedUnitIds: number[];
  warrantyStartDate: string;
  warrantyEndDate: string;
  onToggleUnit: (unitId: number) => void;
  onWarrantyChange: (field: 'warrantyStartDate' | 'warrantyEndDate', value: string) => void;
}

function SerialLinePicker({
  line,
  selectedUnitIds,
  warrantyStartDate,
  warrantyEndDate,
  onToggleUnit,
  onWarrantyChange,
}: SerialLinePickerProps) {
  const unitsQuery = useProductUnits({
    productId: line.productId,
    unitStatus: 'InStock',
    pageSize: 100,
  });

  const units = unitsQuery.data?.items ?? [];

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{line.productName}</p>
          <p className="text-xs text-muted-foreground">
            Required serials: <span className="font-mono">{line.quantity}</span>
          </p>
        </div>
        <Badge variant={selectedUnitIds.length === line.quantity ? 'success' : 'warning'}>
          {selectedUnitIds.length} / {line.quantity} selected
        </Badge>
      </div>

      {unitsQuery.isLoading ? (
        <p className="text-xs text-muted-foreground">Loading available serial units...</p>
      ) : units.length === 0 ? (
        <p className="text-xs text-destructive">
          No available serial units found for this product. Register or purchase units first.
        </p>
      ) : (
        <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {units.map((u) => {
            const checked = selectedUnitIds.includes(u.productUnitId);
            return (
              <label
                key={u.productUnitId}
                className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-1.5 text-xs ${
                  checked ? 'border-primary bg-primary/10' : 'border-border'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleUnit(u.productUnitId)}
                />
                <span className="font-mono font-medium">{u.serialNumber}</span>
              </label>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs">Warranty Start (Optional)</Label>
          <Input
            type="date"
            value={warrantyStartDate}
            onChange={(e) => onWarrantyChange('warrantyStartDate', e.target.value)}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Warranty End (Optional)</Label>
          <Input
            type="date"
            value={warrantyEndDate}
            onChange={(e) => onWarrantyChange('warrantyEndDate', e.target.value)}
            className="h-8 text-xs"
          />
        </div>
      </div>
    </div>
  );
}

interface ConfirmSaleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sale: SaleDetailRecord;
}

export function ConfirmSaleDialog({ open, onOpenChange, sale }: ConfirmSaleDialogProps) {
  const confirmMutation = useConfirmSale();
  const updateSaleMutation = useUpdateSale();
  const inventoryQuery = useInventory({ pageSize: 100 }, open);
  const serialLines = React.useMemo(
    () => sale.lines.filter((l) => l.isSerialTracked),
    [sale.lines],
  );

  const stockAnalysis = React.useMemo(() => {
    const rows = inventoryQuery.data?.items ?? [];
    if (!inventoryQuery.isSuccess) {
      return { shortages: [], matchingWarehouses: [] };
    }

    const qtyByWarehouseProduct = new Map<string, number>();
    const warehouseNames = new Map<number, string>();

    for (const r of rows) {
      warehouseNames.set(r.warehouseId, r.warehouseName);
      qtyByWarehouseProduct.set(`${r.warehouseId}:${r.productId}`, r.quantity);
    }

    const shortages = sale.lines
      .map((line) => {
        const availableHere = qtyByWarehouseProduct.get(`${sale.warehouseId}:${line.productId}`) ?? 0;
        const otherLocations = rows
          .filter(
            (r) =>
              r.productId === line.productId &&
              r.warehouseId !== sale.warehouseId &&
              r.quantity > 0,
          )
          .map((r) => ({
            warehouseId: r.warehouseId,
            warehouseName: r.warehouseName,
            quantity: r.quantity,
          }));
        return {
          productId: line.productId,
          productName: line.productName,
          required: line.quantity,
          availableHere,
          otherLocations,
        };
      })
      .filter((s) => s.availableHere < s.required);

    const matchingWarehouses: Array<{ warehouseId: number; warehouseName: string }> = [];
    for (const [whId, whName] of warehouseNames.entries()) {
      if (whId === sale.warehouseId) continue;
      const canFulfillAll = sale.lines.every(
        (line) => (qtyByWarehouseProduct.get(`${whId}:${line.productId}`) ?? 0) >= line.quantity,
      );
      if (canFulfillAll) {
        matchingWarehouses.push({ warehouseId: whId, warehouseName: whName });
      }
    }

    return { shortages, matchingWarehouses };
  }, [inventoryQuery.data?.items, inventoryQuery.isSuccess, sale.lines, sale.warehouseId]);

  const handleSwitchWarehouse = async (targetWarehouseId: number, targetWarehouseName: string) => {
    try {
      await updateSaleMutation.mutateAsync({
        id: sale.saleId,
        payload: {
          customerId: sale.customerId,
          warehouseId: targetWarehouseId,
          saleDate: sale.saleDate,
          saleType: sale.saleType,
          discountAmount: sale.discountAmount,
          taxAmount: sale.taxAmount,
          remarks: sale.remarks,
          lines: sale.lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          })),
        },
      });
      toast.success(`Sale #${sale.saleId} switched to ${targetWarehouseName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to switch warehouse');
    }
  };

  const [selections, setSelections] = React.useState<
    Record<
      number,
      { productUnitIds: number[]; warrantyStartDate: string; warrantyEndDate: string }
    >
  >({});

  React.useEffect(() => {
    if (!open) return;
    const init: Record<
      number,
      { productUnitIds: number[]; warrantyStartDate: string; warrantyEndDate: string }
    > = {};
    for (const line of serialLines) {
      init[line.saleDetailId] = {
        productUnitIds: [],
        warrantyStartDate: '',
        warrantyEndDate: '',
      };
    }
    setSelections(init);
  }, [open, serialLines]);

  const toggleUnit = (saleDetailId: number, unitId: number) => {
    setSelections((prev) => {
      const current = prev[saleDetailId] ?? {
        productUnitIds: [],
        warrantyStartDate: '',
        warrantyEndDate: '',
      };
      const exists = current.productUnitIds.includes(unitId);
      const nextIds = exists
        ? current.productUnitIds.filter((id) => id !== unitId)
        : [...current.productUnitIds, unitId];
      return { ...prev, [saleDetailId]: { ...current, productUnitIds: nextIds } };
    });
  };

  const updateWarranty = (
    saleDetailId: number,
    field: 'warrantyStartDate' | 'warrantyEndDate',
    value: string,
  ) => {
    setSelections((prev) => {
      const current = prev[saleDetailId] ?? {
        productUnitIds: [],
        warrantyStartDate: '',
        warrantyEndDate: '',
      };
      return { ...prev, [saleDetailId]: { ...current, [field]: value } };
    });
  };

  const handleConfirm = async () => {
    for (const line of serialLines) {
      const sel = selections[line.saleDetailId];
      const count = sel?.productUnitIds.length ?? 0;
      if (count !== line.quantity) {
        toast.error(
          `Select exact ${line.quantity} serial unit(s) for "${line.productName}" (currently ${count}).`,
        );
        return;
      }
      if (
        sel?.warrantyStartDate &&
        sel?.warrantyEndDate &&
        new Date(sel.warrantyEndDate) < new Date(sel.warrantyStartDate)
      ) {
        toast.error(`Warranty end date must be on or after start date for "${line.productName}".`);
        return;
      }
    }

    try {
      await confirmMutation.mutateAsync({
        saleId: sale.saleId,
        payload: {
          serialSelections: serialLines.map((line) => {
            const sel = selections[line.saleDetailId];
            return {
              saleDetailId: line.saleDetailId,
              productUnitIds: sel?.productUnitIds ?? [],
              warrantyStartDate: sel?.warrantyStartDate || null,
              warrantyEndDate: sel?.warrantyEndDate || null,
            };
          }),
        },
      });
      toast.success(`Sale #${sale.saleId} confirmed and warehouse inventory deducted`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to confirm sale');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Confirm Sale #${sale.saleId}`}
      description={`Confirm order and deduct stock from ${sale.warehouseName}.`}
      className="sm:max-w-xl"
    >
      <div className="space-y-4">
        {stockAnalysis.shortages.length > 0 && (
          <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <div className="flex items-start gap-2 font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Insufficient stock in {sale.warehouseName}</span>
            </div>
            <ul className="space-y-1 text-muted-foreground">
              {stockAnalysis.shortages.map((s) => (
                <li key={s.productId}>
                  <span className="font-medium text-foreground">{s.productName}</span>: {s.availableHere}{' '}
                  in {sale.warehouseName} (needed {s.required})
                  {s.otherLocations.length > 0 && (
                    <>
                      {' '}
                      · Available in{' '}
                      <span className="font-medium text-foreground">
                        {s.otherLocations.map((o) => `${o.warehouseName} (${o.quantity})`).join(', ')}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {stockAnalysis.matchingWarehouses.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {stockAnalysis.matchingWarehouses.map((wh) => (
                  <Button
                    key={wh.warehouseId}
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={updateSaleMutation.isPending}
                    onClick={() => void handleSwitchWarehouse(wh.warehouseId, wh.warehouseName)}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Switch Warehouse to {wh.warehouseName}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {serialLines.length === 0 ? (
          <p className="rounded-md border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
            No serial-tracked items on this order. Confirming will deduct {sale.lines.length} product
            line(s) from {sale.warehouseName}.
          </p>
        ) : (
          <div className="space-y-3">
            {serialLines.map((line) => {
              const sel = selections[line.saleDetailId] ?? {
                productUnitIds: [],
                warrantyStartDate: '',
                warrantyEndDate: '',
              };
              return (
                <SerialLinePicker
                  key={line.saleDetailId}
                  line={line}
                  selectedUnitIds={sel.productUnitIds}
                  warrantyStartDate={sel.warrantyStartDate}
                  warrantyEndDate={sel.warrantyEndDate}
                  onToggleUnit={(unitId) => toggleUnit(line.saleDetailId, unitId)}
                  onWarrantyChange={(f, v) => updateWarranty(line.saleDetailId, f, v)}
                />
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={
              confirmMutation.isPending ||
              updateSaleMutation.isPending ||
              stockAnalysis.shortages.length > 0
            }
            onClick={() => void handleConfirm()}
          >
            {confirmMutation.isPending ? 'Confirming...' : 'Confirm Sale & Deduct Stock'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

interface RecordSalePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saleId: number;
  dueAmount: number;
}

export function RecordSalePaymentDialog({
  open,
  onOpenChange,
  saleId,
  dueAmount,
}: RecordSalePaymentDialogProps) {
  const mutation = useRecordSalePayment();

  const form = useForm<RecordSalePaymentFormValues>({
    resolver: zodResolver(recordSalePaymentFormSchema),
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

  const onSubmit = async (values: RecordSalePaymentFormValues) => {
    if (values.amount > dueAmount) {
      toast.error(`Amount cannot exceed remaining due (${formatCurrency(dueAmount)}).`);
      return;
    }

    try {
      const res = await mutation.mutateAsync({
        saleId,
        payload: {
          amount: values.amount,
          paymentMethod: values.paymentMethod,
          paymentDate: values.paymentDate || null,
          referenceNumber: values.referenceNumber?.trim() || null,
        },
      });
      toast.success(
        `Payment collected (${formatCurrency(values.amount)}). Status: ${res.sale.paymentStatus}`,
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record sale payment');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Collect Payment — Sale #${saleId}`}
      description={`Remaining balance due: ${formatCurrency(dueAmount)}`}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sp-amount">Amount (Rs.) *</Label>
            <Input
              id="sp-amount"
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
            <Label htmlFor="sp-method">Method *</Label>
            <select id="sp-method" className={SELECT_CLASS} {...form.register('paymentMethod')}>
              {SALE_PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sp-date">Payment Date</Label>
            <Input id="sp-date" type="date" {...form.register('paymentDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sp-ref">Reference #</Label>
            <Input id="sp-ref" placeholder="POS Slip / Bank Ref" {...form.register('referenceNumber')} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Recording...' : 'Record Incoming Payment'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface CancelSaleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saleId: number;
  status: string;
}

export function CancelSaleDialog({ open, onOpenChange, saleId, status }: CancelSaleDialogProps) {
  const mutation = useCancelSale();

  const form = useForm<CancelSaleFormValues>({
    resolver: zodResolver(cancelSaleFormSchema),
    defaultValues: { reason: '' },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({ reason: '' });
  }, [open, form]);

  const onSubmit = async (values: CancelSaleFormValues) => {
    try {
      await mutation.mutateAsync({
        saleId,
        reason: values.reason?.trim() || null,
      });
      toast.success(
        status === 'Confirmed'
          ? `Sale #${saleId} cancelled, stock returned (ReturnIn), and units restored to InStock`
          : `Draft Sale #${saleId} cancelled`,
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel sale');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Sale #${saleId}`}
      description={
        status === 'Confirmed'
          ? 'Allowed only when zero payments exist. Restores Inventory (ReturnIn / SaleCancel), sets sold serial units back to InStock, and deletes SoldUnit links.'
          : 'Marks this Draft sale as Cancelled.'
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="sc-reason">Cancellation Reason</Label>
          <Input
            id="sc-reason"
            placeholder="Customer changed order / wrong pricing"
            {...form.register('reason')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Keep Sale
          </Button>
          <Button type="submit" variant="destructive" disabled={mutation.isPending}>
            {mutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
