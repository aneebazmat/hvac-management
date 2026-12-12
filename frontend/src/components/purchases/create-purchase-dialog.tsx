'use client';

import * as React from 'react';
import Link from 'next/link';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Sparkles, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useCreatePurchase } from '@/hooks/use-purchases';
import { useCreateSupplier } from '@/hooks/use-supply';
import {
  createPurchaseFormSchema,
  parseSerialText,
  type CreatePurchaseFormValues,
} from '@/lib/validations/purchases';
import { formatCurrency } from '@/lib/currency';
import type { ProductRecord } from '@/types/catalog';
import type { SupplierRecord, WarehouseRecord } from '@/types/supply';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSheet } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface CreatePurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suppliers: SupplierRecord[];
  warehouses: WarehouseRecord[];
  products: ProductRecord[];
  onCreated?: (purchaseId: number) => void;
}

export function CreatePurchaseDialog({
  open,
  onOpenChange,
  suppliers,
  warehouses,
  products,
  onCreated,
}: CreatePurchaseDialogProps) {
  const createMutation = useCreatePurchase();
  const createSupplierMutation = useCreateSupplier();

  const [quickSupplierOpen, setQuickSupplierOpen] = React.useState(false);
  const [qsName, setQsName] = React.useState('');
  const [qsPhone, setQsPhone] = React.useState('');
  const [qsContact, setQsContact] = React.useState('');

  const activeSuppliers = React.useMemo(() => suppliers.filter((s) => s.isActive), [suppliers]);
  const activeWarehouses = React.useMemo(() => warehouses.filter((w) => w.isActive), [warehouses]);
  const activeProducts = React.useMemo(() => products.filter((p) => p.isActive), [products]);

  const defaultSupplierId = activeSuppliers[0]?.supplierId ?? 0;
  const defaultWarehouseId = activeWarehouses[0]?.warehouseId ?? 0;
  const defaultProduct = activeProducts[0] ?? null;

  const productMap = React.useMemo(
    () => new Map(activeProducts.map((p) => [p.productId, p])),
    [activeProducts],
  );

  const form = useForm<CreatePurchaseFormValues>({
    resolver: zodResolver(createPurchaseFormSchema),
    defaultValues: {
      supplierId: defaultSupplierId,
      warehouseId: defaultWarehouseId,
      purchaseDate: new Date().toISOString().slice(0, 10),
      supplierInvoiceNumber: '',
      remarks: '',
      lines: [
        {
          productId: defaultProduct?.productId ?? 0,
          quantity: 1,
          unitCost: defaultProduct?.wholeSalePrice ?? 0,
          serialsText: '',
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'lines',
  });

  // Reset only when dialog transitions from closed -> open
  const wasOpenRef = React.useRef(false);
  React.useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setQuickSupplierOpen(false);
      form.reset({
        supplierId: defaultSupplierId,
        warehouseId: defaultWarehouseId,
        purchaseDate: new Date().toISOString().slice(0, 10),
        supplierInvoiceNumber: '',
        remarks: '',
        lines: [
          {
            productId: defaultProduct?.productId ?? 0,
            quantity: 1,
            unitCost: defaultProduct?.wholeSalePrice ?? 0,
            serialsText: '',
          },
        ],
      });
    } else if (!open) {
      wasOpenRef.current = false;
    }
  }, [open, defaultSupplierId, defaultWarehouseId, defaultProduct, form]);

  // Fill async default selections safely without resetting user edits
  React.useEffect(() => {
    if (!open) return;
    if (Number(form.getValues('supplierId')) === 0 && defaultSupplierId > 0) {
      form.setValue('supplierId', defaultSupplierId);
    }
    if (Number(form.getValues('warehouseId')) === 0 && defaultWarehouseId > 0) {
      form.setValue('warehouseId', defaultWarehouseId);
    }
    if (Number(form.getValues('lines.0.productId')) === 0 && defaultProduct) {
      form.setValue('lines.0.productId', defaultProduct.productId);
      if (Number(form.getValues('lines.0.unitCost')) === 0 && defaultProduct.wholeSalePrice > 0) {
        form.setValue('lines.0.unitCost', defaultProduct.wholeSalePrice);
      }
    }
  }, [open, defaultSupplierId, defaultWarehouseId, defaultProduct, form]);

  const watchedLines = useWatch({ control: form.control, name: 'lines' }) ?? [];
  const calcLineSubtotal = (qtyValue: unknown, costValue: unknown) => {
    const q = Number(qtyValue);
    const c = Number(costValue);
    const safeQ = Number.isFinite(q) && q > 0 ? q : 0;
    const safeC = Number.isFinite(c) && c >= 0 ? c : 0;
    return Math.round((safeQ * safeC + Number.EPSILON) * 100) / 100;
  };
  const grandTotal = watchedLines.reduce((sum, l) => {
    const lineTotal = calcLineSubtotal(l?.quantity, l?.unitCost);
    return Math.round((sum + lineTotal + Number.EPSILON) * 100) / 100;
  }, 0);

  const handleQuickAddSupplier = async () => {
    const name = qsName.trim();
    const phone = qsPhone.trim();
    if (!name || phone.length < 3) {
      toast.error('Supplier name and phone number are required.');
      return;
    }
    try {
      const created = await createSupplierMutation.mutateAsync({
        supplierName: name,
        phone,
        contactPersonName: qsContact.trim() || null,
        email: null,
        address: null,
        taxOrRegistrationNumber: null,
        isActive: true,
      });
      form.setValue('supplierId', created.supplierId, { shouldValidate: true });
      setQsName('');
      setQsPhone('');
      setQsContact('');
      setQuickSupplierOpen(false);
      toast.success(`Supplier "${created.supplierName}" added and selected.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create supplier');
    }
  };

  const handleAutoFillSerials = (idx: number, productId: number, qty: number) => {
    const count = Math.max(1, Number(qty) || 1);
    const stamp = Date.now().toString().slice(-5);
    const generated = Array.from(
      { length: count },
      (_, i) => `SN-P${productId}-${stamp}-${String(i + 1).padStart(2, '0')}`,
    );
    form.setValue(`lines.${idx}.serialsText`, generated.join(', '), { shouldDirty: true });
  };

  const onSubmit = async (values: CreatePurchaseFormValues) => {
    const preparedLines = [];
    const seenSerials = new Set<string>();

    for (let i = 0; i < values.lines.length; i += 1) {
      const line = values.lines[i]!;
      const prod = productMap.get(Number(line.productId));
      const serials = parseSerialText(line.serialsText ?? '');

      if (prod?.isSerialTracked && serials.length !== line.quantity) {
        toast.error(
          `Line ${i + 1} (${prod.productName}): enter exact ${line.quantity} serial number(s), currently ${serials.length}.`,
        );
        return;
      }
      if (prod && !prod.isSerialTracked && serials.length > 0) {
        toast.error(
          `Line ${i + 1} (${prod.productName}) is not serial-tracked; remove serial numbers.`,
        );
        return;
      }
      for (const sn of serials) {
        const key = sn.toLowerCase();
        if (seenSerials.has(key)) {
          toast.error(`Duplicate serial number "${sn}" across purchase lines.`);
          return;
        }
        seenSerials.add(key);
      }

      preparedLines.push({
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        serialNumbers: serials,
      });
    }

    try {
      const created = await createMutation.mutateAsync({
        supplierId: values.supplierId,
        warehouseId: values.warehouseId,
        purchaseDate: values.purchaseDate || null,
        supplierInvoiceNumber: values.supplierInvoiceNumber?.trim() || null,
        remarks: values.remarks?.trim() || null,
        lines: preparedLines,
      });
      toast.success(
        `Purchase #${created.purchaseId} recorded (${formatCurrency(created.totalAmount)}) and stock received immediately.`,
      );
      onOpenChange(false);
      onCreated?.(created.purchaseId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create purchase');
    }
  };

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="New Purchase & Stock Receipt"
      description="Create a supplier purchase and receive stock into the warehouse."
      className="sm:max-w-2xl"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {(activeWarehouses.length === 0 || activeProducts.length === 0) && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground">
            {activeWarehouses.length === 0 && (
              <p>
                No active warehouses found.{' '}
                <Link href="/warehouses" className="font-semibold text-primary underline">
                  Add a warehouse
                </Link>{' '}
                before recording a purchase.
              </p>
            )}
            {activeProducts.length === 0 && (
              <p>
                No active products found.{' '}
                <Link href="/catalog" className="font-semibold text-primary underline">
                  Add a product
                </Link>{' '}
                before recording a purchase.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="po-supplier">Supplier *</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-1.5 text-xs text-primary"
                onClick={() => setQuickSupplierOpen((v) => !v)}
              >
                <UserPlus className="h-3.5 w-3.5" />
                {quickSupplierOpen ? 'Close' : '+ New Supplier'}
              </Button>
            </div>
            <select id="po-supplier" className={SELECT_CLASS} {...form.register('supplierId')}>
              <option value={0}>Select supplier</option>
              {activeSuppliers.map((s) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.supplierName}
                </option>
              ))}
            </select>
            {form.formState.errors.supplierId && (
              <p className="text-xs text-destructive">{form.formState.errors.supplierId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="po-warehouse">Receiving Warehouse *</Label>
            <select id="po-warehouse" className={SELECT_CLASS} {...form.register('warehouseId')}>
              <option value={0}>Select warehouse</option>
              {activeWarehouses.map((w) => (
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
        </div>

        {quickSupplierOpen && (
          <div className="space-y-3 rounded-lg border border-primary/25 bg-muted/40 p-3">
            <p className="text-xs font-semibold text-primary">Quick Add Supplier</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Input
                placeholder="Supplier Name *"
                value={qsName}
                onChange={(e) => setQsName(e.target.value)}
              />
              <Input
                placeholder="Phone *"
                value={qsPhone}
                onChange={(e) => setQsPhone(e.target.value)}
              />
              <Input
                placeholder="Contact Person"
                value={qsContact}
                onChange={(e) => setQsContact(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setQuickSupplierOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={createSupplierMutation.isPending}
                onClick={() => void handleQuickAddSupplier()}
              >
                {createSupplierMutation.isPending ? 'Saving...' : 'Save & Select'}
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="po-date">Purchase Date</Label>
            <Input id="po-date" type="date" {...form.register('purchaseDate')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="po-invoice">Supplier Invoice #</Label>
            <Input
              id="po-invoice"
              placeholder="e.g. INV-8821"
              {...form.register('supplierInvoiceNumber')}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="po-remarks">Remarks</Label>
            <Input id="po-remarks" placeholder="Optional notes" {...form.register('remarks')} />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">Line Items *</h4>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                append({
                  productId: defaultProduct?.productId ?? 0,
                  quantity: 1,
                  unitCost: defaultProduct?.wholeSalePrice ?? 0,
                  serialsText: '',
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Line
            </Button>
          </div>

          <div className="space-y-3">
            {fields.map((field, idx) => {
              const currentLine = watchedLines[idx];
              const selectedProd = productMap.get(Number(currentLine?.productId));
              const lineSub = calcLineSubtotal(currentLine?.quantity, currentLine?.unitCost);
              const enteredSerials = parseSerialText(currentLine?.serialsText ?? '');
              const lineErrors = form.formState.errors.lines?.[idx];
              const prodReg = form.register(`lines.${idx}.productId`);

              return (
                <div key={field.id} className="space-y-3 rounded-lg border border-border p-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="space-y-1 sm:col-span-6">
                      <Label htmlFor={`po-line-prod-${idx}`}>Product *</Label>
                      <select
                        id={`po-line-prod-${idx}`}
                        className={SELECT_CLASS}
                        {...prodReg}
                        onChange={(e) => {
                          void prodReg.onChange(e);
                          const nextProd = productMap.get(Number(e.target.value));
                          const costState = form.getFieldState(`lines.${idx}.unitCost`);
                          const currentCost = Number(form.getValues(`lines.${idx}.unitCost`));
                          if (nextProd && (!costState.isDirty || currentCost === 0)) {
                            form.setValue(`lines.${idx}.unitCost`, nextProd.wholeSalePrice, {
                              shouldDirty: false,
                              shouldValidate: true,
                            });
                          }
                        }}
                      >
                        <option value={0}>Select product</option>
                        {activeProducts.map((p) => (
                          <option key={p.productId} value={p.productId}>
                            {p.productName} {p.model ? `(${p.model})` : ''}
                          </option>
                        ))}
                      </select>
                      {lineErrors?.productId && (
                        <p className="text-xs text-destructive">{lineErrors.productId.message}</p>
                      )}
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor={`po-line-qty-${idx}`}>Qty *</Label>
                      <Input
                        id={`po-line-qty-${idx}`}
                        type="number"
                        min={1}
                        {...form.register(`lines.${idx}.quantity`)}
                      />
                      {lineErrors?.quantity && (
                        <p className="text-xs text-destructive">{lineErrors.quantity.message}</p>
                      )}
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                      <Label htmlFor={`po-line-cost-${idx}`}>Unit Cost (Rs.) *</Label>
                      <Input
                        id={`po-line-cost-${idx}`}
                        type="number"
                        min={0}
                        step="0.01"
                        {...form.register(`lines.${idx}.unitCost`)}
                      />
                      {lineErrors?.unitCost && (
                        <p className="text-xs text-destructive">{lineErrors.unitCost.message}</p>
                      )}
                    </div>

                    <div className="flex items-end justify-end sm:col-span-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={fields.length <= 1}
                        onClick={() => remove(idx)}
                        aria-label={`Remove line ${idx + 1}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  {selectedProd?.isSerialTracked && (
                    <div className="space-y-1.5 rounded-md bg-muted/40 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label className="text-xs">
                          Serial Numbers (one per line or comma-separated) *
                        </Label>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 gap-1 px-2 text-[11px]"
                            onClick={() =>
                              handleAutoFillSerials(
                                idx,
                                selectedProd.productId,
                                Number(currentLine?.quantity) || 1,
                              )
                            }
                          >
                            <Sparkles className="h-3 w-3 text-primary" />
                            Auto-fill Serials
                          </Button>
                          <Badge
                            variant={
                              enteredSerials.length === Number(currentLine?.quantity)
                                ? 'success'
                                : 'warning'
                            }
                          >
                            {enteredSerials.length} / {Number(currentLine?.quantity) || 0} serials
                          </Badge>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        placeholder="SN-001, SN-002"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        {...form.register(`lines.${idx}.serialsText`)}
                      />
                    </div>
                  )}

                  <div className="flex justify-end text-xs text-muted-foreground">
                    Line Subtotal:{' '}
                    <span className="ml-1 font-mono font-semibold text-foreground">
                      {formatCurrency(lineSub)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
          <span className="text-sm font-medium">Total Purchase Amount</span>
          <span
            data-testid="total-purchase-amount"
            className="font-mono text-lg font-bold text-foreground"
          >
            {formatCurrency(grandTotal)}
          </span>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              createMutation.isPending ||
              activeSuppliers.length === 0 ||
              activeWarehouses.length === 0 ||
              activeProducts.length === 0
            }
          >
            {createMutation.isPending ? 'Receiving Stock...' : 'Create & Receive Stock'}
          </Button>
        </div>
      </form>
    </FormSheet>
  );
}
