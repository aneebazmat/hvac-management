'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  useCreateProductUnit,
  useProductUnitDetail,
  useUpdateProductUnit,
} from '@/hooks/use-inventory';
import {
  createProductUnitFormSchema,
  UNIT_STATUS_OPTIONS,
  updateProductUnitFormSchema,
  type CreateProductUnitFormValues,
  type UpdateProductUnitFormValues,
} from '@/lib/validations/inventory';
import type { ProductRecord } from '@/types/catalog';
import type { ProductUnitRecord } from '@/types/inventory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormDialog, FormSheet } from '@/components/common/form-dialog';
import { StatusBadge } from '@/components/common/status-badge';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

interface CreateProductUnitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serialTrackedProducts: ProductRecord[];
}

export function CreateProductUnitDialog({
  open,
  onOpenChange,
  serialTrackedProducts,
}: CreateProductUnitDialogProps) {
  const createMutation = useCreateProductUnit();
  const defaultProductId = serialTrackedProducts[0]?.productId ?? 0;

  const form = useForm<CreateProductUnitFormValues>({
    resolver: zodResolver(createProductUnitFormSchema),
    defaultValues: {
      productId: defaultProductId,
      serialNumber: '',
      unitStatus: 'InStock',
      warrantyStartDate: '',
      warrantyEndDate: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    form.reset({
      productId: defaultProductId,
      serialNumber: '',
      unitStatus: 'InStock',
      warrantyStartDate: '',
      warrantyEndDate: '',
    });
  }, [open, defaultProductId, form]);

  const onSubmit = async (values: CreateProductUnitFormValues) => {
    try {
      await createMutation.mutateAsync({
        productId: values.productId,
        serialNumber: values.serialNumber,
        unitStatus: values.unitStatus,
        warrantyStartDate: values.warrantyStartDate || null,
        warrantyEndDate: values.warrantyEndDate || null,
      });
      toast.success('Serial unit registered');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to register serial unit');
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Register Serial Unit"
      description="Add an individual serial-tracked unit (e.g. a refurbished AC brought into workshop or stock)."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="pu-product">Serial-Tracked Product *</Label>
          <select id="pu-product" className={SELECT_CLASS} {...form.register('productId')}>
            <option value={0}>Select serial-tracked product</option>
            {serialTrackedProducts.map((p) => (
              <option key={p.productId} value={p.productId}>
                {p.productName} {p.model ? `(${p.model})` : ''} — {p.brandName}
              </option>
            ))}
          </select>
          {serialTrackedProducts.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No active serial-tracked products found. Enable IsSerialTracked on a product in Catalog first.
            </p>
          )}
          {form.formState.errors.productId && (
            <p className="text-xs text-destructive">{form.formState.errors.productId.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pu-serial">Serial Number *</Label>
            <Input
              id="pu-serial"
              placeholder="e.g. SN-GREE-2026-001"
              className="font-mono"
              {...form.register('serialNumber')}
            />
            {form.formState.errors.serialNumber && (
              <p className="text-xs text-destructive">
                {form.formState.errors.serialNumber.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pu-status">Initial Status *</Label>
            <select id="pu-status" className={SELECT_CLASS} {...form.register('unitStatus')}>
              {UNIT_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pu-w-start">Warranty Start Date</Label>
            <Input id="pu-w-start" type="date" {...form.register('warrantyStartDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pu-w-end">Warranty End Date</Label>
            <Input id="pu-w-end" type="date" {...form.register('warrantyEndDate')} />
            {form.formState.errors.warrantyEndDate && (
              <p className="text-xs text-destructive">
                {form.formState.errors.warrantyEndDate.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Saving...' : 'Register Unit'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface EditProductUnitDialogProps {
  unit: ProductUnitRecord | null;
  onClose: () => void;
}

export function EditProductUnitDialog({ unit, onClose }: EditProductUnitDialogProps) {
  const updateMutation = useUpdateProductUnit();

  const form = useForm<UpdateProductUnitFormValues>({
    resolver: zodResolver(updateProductUnitFormSchema),
    defaultValues: {
      unitStatus: unit?.unitStatus ?? 'InStock',
      warrantyStartDate: toDateInputValue(unit?.warrantyStartDate ?? null),
      warrantyEndDate: toDateInputValue(unit?.warrantyEndDate ?? null),
    },
  });

  React.useEffect(() => {
    if (!unit) return;
    form.reset({
      unitStatus: unit.unitStatus,
      warrantyStartDate: toDateInputValue(unit.warrantyStartDate),
      warrantyEndDate: toDateInputValue(unit.warrantyEndDate),
    });
  }, [unit, form]);

  const onSubmit = async (values: UpdateProductUnitFormValues) => {
    if (!unit) return;
    try {
      await updateMutation.mutateAsync({
        id: unit.productUnitId,
        payload: {
          unitStatus: values.unitStatus,
          warrantyStartDate: values.warrantyStartDate || null,
          warrantyEndDate: values.warrantyEndDate || null,
        },
      });
      toast.success(`Unit ${unit.serialNumber} updated`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update product unit');
    }
  };

  return (
    <FormDialog
      open={Boolean(unit)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Update Serial Unit"
      description={unit ? `${unit.serialNumber} — ${unit.productName}` : undefined}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="epu-status">Unit Status *</Label>
          <select id="epu-status" className={SELECT_CLASS} {...form.register('unitStatus')}>
            {UNIT_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="epu-start">Warranty Start Date</Label>
            <Input id="epu-start" type="date" {...form.register('warrantyStartDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="epu-end">Warranty End Date</Label>
            <Input id="epu-end" type="date" {...form.register('warrantyEndDate')} />
            {form.formState.errors.warrantyEndDate && (
              <p className="text-xs text-destructive">
                {form.formState.errors.warrantyEndDate.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

interface ProductUnitDetailSheetProps {
  unitId: number | null;
  onClose: () => void;
  onEdit: (unit: ProductUnitRecord) => void;
}

export function ProductUnitDetailSheet({ unitId, onClose, onEdit }: ProductUnitDetailSheetProps) {
  const detailQuery = useProductUnitDetail(unitId);
  const unit = detailQuery.data;

  return (
    <FormSheet
      open={unitId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={unit ? `Serial: ${unit.serialNumber}` : 'Serial Unit Details'}
      description={unit ? `${unit.productName} (${unit.brandName})` : 'Loading unit history...'}
      className="sm:max-w-lg"
    >
      {detailQuery.isLoading ? (
        <div className="space-y-3 py-4 text-sm text-muted-foreground">Loading unit history...</div>
      ) : detailQuery.isError ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {detailQuery.error.message}
        </div>
      ) : unit ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
            <div>
              <p className="text-xs text-muted-foreground">Current Lifecycle Status</p>
              <div className="mt-1">
                <StatusBadge status={unit.unitStatus} />
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => onEdit(unit)}>
              Update Status / Warranty
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Category</p>
              <p className="font-medium">{unit.categoryName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Model</p>
              <p className="font-medium">{unit.model ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Warranty Start</p>
              <p className="font-medium">
                {unit.warrantyStartDate ? unit.warrantyStartDate.slice(0, 10) : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Warranty End</p>
              <p className="font-medium">
                {unit.warrantyEndDate ? unit.warrantyEndDate.slice(0, 10) : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Purchase Link</p>
              <p className="font-mono text-xs">
                {unit.history.purchaseDetailId
                  ? `PurchaseDetail #${unit.history.purchaseDetailId}`
                  : unit.isPurchasedUnit
                    ? 'Purchased (Unlinked)'
                    : 'Manual / Refurbished Entry'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Sale Link</p>
              <p className="font-mono text-xs">
                {unit.history.saleDetailId
                  ? `SaleDetail #${unit.history.saleDetailId}`
                  : unit.isSoldUnit
                    ? 'Sold (Unlinked)'
                    : 'Not Sold Yet'}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Recent Product Stock Movements</h4>
            {unit.history.movements.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
                No warehouse stock movements recorded for {unit.productName} yet.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border">
                {unit.history.movements.map((mv) => (
                  <div key={mv.movementId} className="flex items-center justify-between p-2.5 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={mv.movementType} />
                        <span className="font-medium">{mv.warehouseName}</span>
                      </div>
                      {mv.remarks && <p className="text-muted-foreground">{mv.remarks}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold">Qty {mv.quantity}</p>
                      <p className="text-muted-foreground">{mv.movementDate.slice(0, 10)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </FormSheet>
  );
}
