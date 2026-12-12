'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAdjustStock, useTransferStock, useUpdateMinStock } from '@/hooks/use-inventory';
import {
  adjustStockFormSchema,
  minStockFormSchema,
  transferStockFormSchema,
  type AdjustStockFormValues,
  type MinStockFormValues,
  type TransferStockFormValues,
} from '@/lib/validations/inventory';
import type { InventoryRecord } from '@/types/inventory';
import type { ProductRecord } from '@/types/catalog';
import type { WarehouseRecord } from '@/types/supply';
import type { EmployeeSummary } from '@/types/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface AdjustStockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouses: WarehouseRecord[];
  products: ProductRecord[];
  employees: EmployeeSummary[];
  initialRow?: InventoryRecord | null;
}

export function AdjustStockDialog({
  open,
  onOpenChange,
  warehouses,
  products,
  employees,
  initialRow,
}: AdjustStockDialogProps) {
  const adjustMutation = useAdjustStock();
  const defaultWarehouseId = initialRow?.warehouseId ?? warehouses[0]?.warehouseId ?? 0;
  const defaultProductId = initialRow?.productId ?? products[0]?.productId ?? 0;
  const defaultEmployeeId = employees[0]?.employeeId ?? undefined;

  const form = useForm<AdjustStockFormValues>({
    resolver: zodResolver(adjustStockFormSchema),
    defaultValues: {
      warehouseId: defaultWarehouseId,
      productId: defaultProductId,
      direction: 'In',
      quantity: 1,
      employeeResponsibleId: defaultEmployeeId,
      remarks: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({
      warehouseId: defaultWarehouseId,
      productId: defaultProductId,
      direction: 'In',
      quantity: 1,
      employeeResponsibleId: defaultEmployeeId,
      remarks: '',
    });
  }, [open, defaultWarehouseId, defaultProductId, defaultEmployeeId, form]);

  const onSubmit = async (values: AdjustStockFormValues) => {
    try {
      const res = await adjustMutation.mutateAsync({
        warehouseId: values.warehouseId,
        productId: values.productId,
        direction: values.direction,
        quantity: values.quantity,
        employeeResponsibleId:
          values.employeeResponsibleId && values.employeeResponsibleId > 0
            ? values.employeeResponsibleId
            : null,
        remarks: values.remarks?.trim() ? values.remarks.trim() : null,
      });
      toast.success(`Stock adjusted (${res.movementType}). New quantity: ${res.newQuantity}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Stock adjustment failed');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Adjust Stock Level"
      description="Record an atomic stock addition or deduction with an immutable StockMovement entry."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="adj-warehouse">Warehouse *</Label>
            <select
              id="adj-warehouse"
              className={SELECT_CLASS}
              {...form.register('warehouseId')}
            >
              <option value={0}>Select warehouse</option>
              {warehouses
                .filter((w) => w.isActive)
                .map((w) => (
                  <option key={w.warehouseId} value={w.warehouseId}>
                    {w.warehouseName}
                  </option>
                ))}
            </select>
            {form.formState.errors.warehouseId && (
              <p className="text-xs text-destructive">
                {form.formState.errors.warehouseId.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-product">Product *</Label>
            <select id="adj-product" className={SELECT_CLASS} {...form.register('productId')}>
              <option value={0}>Select product</option>
              {products
                .filter((p) => p.isActive)
                .map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.productName} {p.model ? `(${p.model})` : ''}
                  </option>
                ))}
            </select>
            {form.formState.errors.productId && (
              <p className="text-xs text-destructive">{form.formState.errors.productId.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="adj-direction">Direction *</Label>
            <select id="adj-direction" className={SELECT_CLASS} {...form.register('direction')}>
              <option value="In">Stock In (+)</option>
              <option value="Out">Stock Out (-)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-quantity">Quantity *</Label>
            <Input id="adj-quantity" type="number" min={1} {...form.register('quantity')} />
            {form.formState.errors.quantity && (
              <p className="text-xs text-destructive">{form.formState.errors.quantity.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adj-employee">Responsible Employee</Label>
          <select
            id="adj-employee"
            className={SELECT_CLASS}
            {...form.register('employeeResponsibleId')}
          >
            <option value={0}>Auto-assign active employee</option>
            {employees
              .filter((e) => e.isActive)
              .map((e) => (
                <option key={e.employeeId} value={e.employeeId}>
                  {e.firstName} {e.lastName} ({e.roleName})
                </option>
              ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adj-remarks">Remarks</Label>
          <Input
            id="adj-remarks"
            placeholder="Opening stock count, damaged item write-off, etc."
            {...form.register('remarks')}
          />
          {form.formState.errors.remarks && (
            <p className="text-xs text-destructive">{form.formState.errors.remarks.message}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={adjustMutation.isPending}>
            {adjustMutation.isPending ? 'Saving...' : 'Apply Adjustment'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface TransferStockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouses: WarehouseRecord[];
  products: ProductRecord[];
  employees: EmployeeSummary[];
  initialRow?: InventoryRecord | null;
}

export function TransferStockDialog({
  open,
  onOpenChange,
  warehouses,
  products,
  employees,
  initialRow,
}: TransferStockDialogProps) {
  const transferMutation = useTransferStock();
  const activeWarehouses = React.useMemo(
    () => warehouses.filter((w) => w.isActive),
    [warehouses],
  );
  const defaultFromWarehouseId = initialRow?.warehouseId ?? activeWarehouses[0]?.warehouseId ?? 0;
  const defaultToWarehouseId =
    activeWarehouses.find((w) => w.warehouseId !== defaultFromWarehouseId)?.warehouseId ?? 0;
  const defaultTransferProductId = initialRow?.productId ?? products[0]?.productId ?? 0;
  const defaultTransferEmployeeId = employees[0]?.employeeId ?? undefined;

  const form = useForm<TransferStockFormValues>({
    resolver: zodResolver(transferStockFormSchema),
    defaultValues: {
      fromWarehouseId: defaultFromWarehouseId,
      toWarehouseId: defaultToWarehouseId,
      productId: defaultTransferProductId,
      quantity: 1,
      employeeResponsibleId: defaultTransferEmployeeId,
      remarks: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({
      fromWarehouseId: defaultFromWarehouseId,
      toWarehouseId: defaultToWarehouseId,
      productId: defaultTransferProductId,
      quantity: 1,
      employeeResponsibleId: defaultTransferEmployeeId,
      remarks: '',
    });
  }, [
    open,
    defaultFromWarehouseId,
    defaultToWarehouseId,
    defaultTransferProductId,
    defaultTransferEmployeeId,
    form,
  ]);

  const onSubmit = async (values: TransferStockFormValues) => {
    try {
      const res = await transferMutation.mutateAsync({
        fromWarehouseId: values.fromWarehouseId,
        toWarehouseId: values.toWarehouseId,
        productId: values.productId,
        quantity: values.quantity,
        employeeResponsibleId:
          values.employeeResponsibleId && values.employeeResponsibleId > 0
            ? values.employeeResponsibleId
            : null,
        remarks: values.remarks?.trim() ? values.remarks.trim() : null,
      });
      toast.success(
        `Transferred ${res.quantity} unit(s). Source qty: ${res.fromNewQuantity}, Dest qty: ${res.toNewQuantity}`,
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Stock transfer failed');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Transfer Stock Between Warehouses"
      description="Executes sp_TransferStock inside a single transaction recording TransferOut and TransferIn movements."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="tr-from">From Warehouse *</Label>
            <select id="tr-from" className={SELECT_CLASS} {...form.register('fromWarehouseId')}>
              <option value={0}>Select source</option>
              {activeWarehouses.map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.warehouseName}
                </option>
              ))}
            </select>
            {form.formState.errors.fromWarehouseId && (
              <p className="text-xs text-destructive">
                {form.formState.errors.fromWarehouseId.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tr-to">To Warehouse *</Label>
            <select id="tr-to" className={SELECT_CLASS} {...form.register('toWarehouseId')}>
              <option value={0}>Select destination</option>
              {activeWarehouses.map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.warehouseName}
                </option>
              ))}
            </select>
            {form.formState.errors.toWarehouseId && (
              <p className="text-xs text-destructive">
                {form.formState.errors.toWarehouseId.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="tr-product">Product *</Label>
            <select id="tr-product" className={SELECT_CLASS} {...form.register('productId')}>
              <option value={0}>Select product</option>
              {products
                .filter((p) => p.isActive)
                .map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.productName} {p.model ? `(${p.model})` : ''}
                  </option>
                ))}
            </select>
            {form.formState.errors.productId && (
              <p className="text-xs text-destructive">{form.formState.errors.productId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tr-qty">Quantity *</Label>
            <Input id="tr-qty" type="number" min={1} {...form.register('quantity')} />
            {form.formState.errors.quantity && (
              <p className="text-xs text-destructive">{form.formState.errors.quantity.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tr-employee">Responsible Employee</Label>
          <select
            id="tr-employee"
            className={SELECT_CLASS}
            {...form.register('employeeResponsibleId')}
          >
            <option value={0}>Auto-assign active employee</option>
            {employees
              .filter((e) => e.isActive)
              .map((e) => (
                <option key={e.employeeId} value={e.employeeId}>
                  {e.firstName} {e.lastName} ({e.roleName})
                </option>
              ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tr-remarks">Remarks</Label>
          <Input
            id="tr-remarks"
            placeholder="Dispatch to workshop / branch restock"
            {...form.register('remarks')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={transferMutation.isPending}>
            {transferMutation.isPending ? 'Transferring...' : 'Transfer Stock'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface MinStockDialogProps {
  target: InventoryRecord | null;
  onClose: () => void;
}

export function MinStockDialog({ target, onClose }: MinStockDialogProps) {
  const mutation = useUpdateMinStock();

  const form = useForm<MinStockFormValues>({
    resolver: zodResolver(minStockFormSchema),
    defaultValues: {
      minStockQuantity: target?.minStockQuantity ?? 0,
    },
  });

  React.useEffect(() => {
    if (!target) return;
    form.reset({ minStockQuantity: target.minStockQuantity });
  }, [target, form]);

  const onSubmit = async (values: MinStockFormValues) => {
    if (!target) return;
    try {
      await mutation.mutateAsync({
        id: target.inventoryId,
        minStockQuantity: values.minStockQuantity,
      });
      toast.success('Minimum stock threshold updated');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update minimum stock');
    }
  };

  return (
    <FormDialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Update Minimum Stock Threshold"
      description={
        target
          ? `${target.productName} at ${target.warehouseName} (current: ${target.quantity})`
          : undefined
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="min-stock-qty">Minimum Stock Quantity *</Label>
          <Input id="min-stock-qty" type="number" min={0} {...form.register('minStockQuantity')} />
          {form.formState.errors.minStockQuantity && (
            <p className="text-xs text-destructive">
              {form.formState.errors.minStockQuantity.message}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Threshold'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
