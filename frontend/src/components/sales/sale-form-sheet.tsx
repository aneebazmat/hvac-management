'use client';

import * as React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useCreateSale, useUpdateSale } from '@/hooks/use-sales';
import { useInventory } from '@/hooks/use-inventory';
import { saleFormSchema, SALE_TYPE_OPTIONS, type SaleFormValues } from '@/lib/validations/sales';
import { formatCurrency } from '@/lib/currency';
import { useShopProfile } from '@/hooks/use-shop-profile';
import type { CustomerRecord } from '@/types/customers';
import type { ProductRecord } from '@/types/catalog';
import type { WarehouseRecord } from '@/types/supply';
import type { SaleDetailRecord, SaleType } from '@/types/sales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSheet } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface SaleFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: CustomerRecord[];
  warehouses: WarehouseRecord[];
  products: ProductRecord[];
  editingSale?: SaleDetailRecord | null;
  onSaved?: (saleId: number) => void;
}

export function SaleFormSheet({
  open,
  onOpenChange,
  customers,
  warehouses,
  products,
  editingSale,
  onSaved,
}: SaleFormSheetProps) {
  const createMutation = useCreateSale();
  const updateMutation = useUpdateSale();
  const { data: shopProfile } = useShopProfile();
  const inventoryQuery = useInventory({ pageSize: 100 }, open);

  const activeCustomers = React.useMemo(() => customers.filter((c) => c.isActive), [customers]);
  const activeWarehouses = React.useMemo(() => warehouses.filter((w) => w.isActive), [warehouses]);
  const activeProducts = React.useMemo(() => products.filter((p) => p.isActive), [products]);
  const defaultCustomerId = activeCustomers[0]?.customerId ?? 0;
  const defaultWarehouseId = activeWarehouses[0]?.warehouseId ?? 0;
  const defaultProductId = activeProducts[0]?.productId ?? 0;
  const defaultRetailPrice = activeProducts[0]?.retailPrice ?? 0;
  const productMap = React.useMemo(
    () => new Map(activeProducts.map((p) => [p.productId, p])),
    [activeProducts],
  );
  const customerMap = React.useMemo(
    () => new Map(activeCustomers.map((c) => [c.customerId, c])),
    [activeCustomers],
  );

  const form = useForm<SaleFormValues>({
    resolver: zodResolver(saleFormSchema),
    defaultValues: {
      customerId: activeCustomers[0]?.customerId ?? 0,
      warehouseId: activeWarehouses[0]?.warehouseId ?? 0,
      saleDate: new Date().toISOString().slice(0, 10),
      saleType: 'Retail',
      discountAmount: 0,
      taxAmount: 0,
      remarks: '',
      lines: [
        {
          productId: activeProducts[0]?.productId ?? 0,
          quantity: 1,
          unitPrice: activeProducts[0]?.retailPrice ?? 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'lines',
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingSale) {
      form.reset({
        customerId: editingSale.customerId,
        warehouseId: editingSale.warehouseId,
        saleDate: editingSale.saleDate.slice(0, 10),
        saleType: editingSale.saleType,
        discountAmount: editingSale.discountAmount,
        taxAmount: editingSale.taxAmount,
        remarks: editingSale.remarks ?? '',
        lines: editingSale.lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      });
    } else {
      form.reset({
        customerId: defaultCustomerId,
        warehouseId: defaultWarehouseId,
        saleDate: new Date().toISOString().slice(0, 10),
        saleType: 'Retail',
        discountAmount: 0,
        taxAmount: 0,
        remarks: '',
        lines: [
          {
            productId: defaultProductId,
            quantity: 1,
            unitPrice: defaultRetailPrice,
          },
        ],
      });
    }
  }, [
    open,
    editingSale,
    defaultCustomerId,
    defaultWarehouseId,
    defaultProductId,
    defaultRetailPrice,
    form,
  ]);

  const saleType = form.watch('saleType');
  const customerId = form.watch('customerId');
  const selectedWarehouseId = Number(form.watch('warehouseId')) || 0;
  const watchedLines = form.watch('lines');
  const discountAmount = Number(form.watch('discountAmount')) || 0;
  const taxAmount = Number(form.watch('taxAmount')) || 0;

  const subtotal = React.useMemo(() => {
    return (watchedLines ?? []).reduce((sum, line) => {
      const q = Number(line.quantity) || 0;
      const p = Number(line.unitPrice) || 0;
      return sum + q * p;
    }, 0);
  }, [watchedLines]);

  const totalAmount = Math.round((subtotal - discountAmount + taxAmount + Number.EPSILON) * 100) / 100;
  const selectedCustomer = customerMap.get(Number(customerId));
  const wholesaleMismatch =
    saleType === 'Wholesale' && selectedCustomer && selectedCustomer.type !== 'Wholesale';

  const getDefaultUnitPrice = (productId: number, type: SaleType) => {
    const p = productMap.get(productId);
    if (!p) return 0;
    return type === 'Wholesale' ? p.wholeSalePrice : p.retailPrice;
  };

  const handleSaleTypeChange = (nextType: SaleType) => {
    form.setValue('saleType', nextType);
    const currentLines = form.getValues('lines');
    currentLines.forEach((line, idx) => {
      const nextPrice = getDefaultUnitPrice(Number(line.productId), nextType);
      form.setValue(`lines.${idx}.unitPrice`, nextPrice);
    });
  };

  const handleProductChange = (idx: number, nextProductId: number) => {
    form.setValue(`lines.${idx}.productId`, nextProductId);
    const nextPrice = getDefaultUnitPrice(nextProductId, form.getValues('saleType'));
    form.setValue(`lines.${idx}.unitPrice`, nextPrice);
  };

  const applyDefaultTax = () => {
    const computed =
      Math.round((subtotal * shopProfile.defaultTaxRate + Number.EPSILON) * 100) / 100;
    form.setValue('taxAmount', computed);
  };

  const onSubmit = async (values: SaleFormValues) => {
    if (wholesaleMismatch) {
      toast.error('Wholesale sales require selecting a customer with Type = Wholesale.');
      return;
    }
    if (totalAmount < 0) {
      toast.error('Total amount cannot be negative after discount.');
      return;
    }

    const payload = {
      customerId: values.customerId,
      warehouseId: values.warehouseId,
      saleDate: values.saleDate || null,
      saleType: values.saleType,
      discountAmount: values.discountAmount,
      taxAmount: values.taxAmount,
      remarks: values.remarks?.trim() || null,
      lines: values.lines.map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
      })),
    };

    try {
      const saved = editingSale
        ? await updateMutation.mutateAsync({ id: editingSale.saleId, payload })
        : await createMutation.mutateAsync(payload);
      toast.success(
        editingSale
          ? `Draft Sale #${saved.saleId} updated`
          : `Draft Sale #${saved.saleId} created (${formatCurrency(saved.totalAmount)})`,
      );
      onOpenChange(false);
      onSaved?.(saved.saleId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save draft sale');
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingSale ? `Edit Draft Sale #${editingSale.saleId}` : 'New Draft Sale'}
      description="Create an order draft with Retail or Wholesale pricing."
      className="sm:max-w-2xl"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sale-type">Sale Type *</Label>
            <select
              id="sale-type"
              className={SELECT_CLASS}
              value={saleType}
              onChange={(e) => handleSaleTypeChange(e.target.value as SaleType)}
            >
              {SALE_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sale-customer">Customer *</Label>
            <select id="sale-customer" className={SELECT_CLASS} {...form.register('customerId')}>
              <option value={0}>Select customer</option>
              {activeCustomers.map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.firstName} {c.lastName} ({c.type}
                  {c.businessName ? ` · ${c.businessName}` : ''})
                </option>
              ))}
            </select>
            {wholesaleMismatch && (
              <p className="text-xs text-destructive">
                Selected customer is Retail. Wholesale sales require a Wholesale customer.
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sale-warehouse">Fulfilling Warehouse *</Label>
            <select id="sale-warehouse" className={SELECT_CLASS} {...form.register('warehouseId')}>
              <option value={0}>Select warehouse</option>
              {activeWarehouses.map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.warehouseName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sale-date">Sale Date</Label>
            <Input id="sale-date" type="date" {...form.register('saleDate')} />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">Line Items *</h4>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const defaultProd = activeProducts[0];
                append({
                  productId: defaultProd?.productId ?? 0,
                  quantity: 1,
                  unitPrice: defaultProd
                    ? getDefaultUnitPrice(defaultProd.productId, saleType)
                    : 0,
                });
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Line
            </Button>
          </div>

          <div className="space-y-3">
            {fields.map((field, idx) => {
              const current = watchedLines?.[idx];
              const lineProdId = Number(current?.productId) || 0;
              const lineQty = Number(current?.quantity) || 0;
              const lineSub = lineQty * (Number(current?.unitPrice) || 0);
              const invItems = inventoryQuery.data?.items ?? [];
              const inSelectedWh =
                invItems.find(
                  (r) => r.warehouseId === selectedWarehouseId && r.productId === lineProdId,
                )?.quantity ?? 0;
              const otherStock = invItems.filter(
                (r) =>
                  r.productId === lineProdId &&
                  r.warehouseId !== selectedWarehouseId &&
                  r.quantity > 0,
              );
              return (
                <div key={field.id} className="space-y-2 rounded-lg border border-border p-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="space-y-1 sm:col-span-6">
                      <Label>Product *</Label>
                      <select
                        className={SELECT_CLASS}
                        value={current?.productId ?? 0}
                        onChange={(e) => handleProductChange(idx, Number(e.target.value))}
                      >
                        <option value={0}>Select product</option>
                        {activeProducts.map((p) => (
                          <option key={p.productId} value={p.productId}>
                            {p.productName} {p.model ? `(${p.model})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label>Qty *</Label>
                      <Input type="number" min={1} {...form.register(`lines.${idx}.quantity`)} />
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                      <Label>Unit Price (Rs.) *</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        {...form.register(`lines.${idx}.unitPrice`)}
                      />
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    {lineProdId > 0 && selectedWarehouseId > 0 && inventoryQuery.isSuccess ? (
                      <span
                        className={
                          inSelectedWh < lineQty
                            ? 'font-medium text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        Stock here: {inSelectedWh}
                        {inSelectedWh < lineQty && otherStock.length > 0
                          ? ` · In ${otherStock.map((o) => `${o.warehouseName}: ${o.quantity}`).join(', ')}`
                          : ''}
                      </span>
                    ) : (
                      <span />
                    )}
                    <div>
                      Line Subtotal:{' '}
                      <span className="ml-1 font-mono font-semibold text-foreground">
                        {formatCurrency(lineSub)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="sale-discount">Discount (Rs.)</Label>
            <Input
              id="sale-discount"
              type="number"
              min={0}
              step="0.01"
              {...form.register('discountAmount')}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="sale-tax">Tax (Rs.)</Label>
              {shopProfile.defaultTaxRate > 0 && (
                <button
                  type="button"
                  onClick={applyDefaultTax}
                  className="text-[11px] text-primary hover:underline"
                >
                  Apply {(shopProfile.defaultTaxRate * 100).toFixed(0)}%
                </button>
              )}
            </div>
            <Input
              id="sale-tax"
              type="number"
              min={0}
              step="0.01"
              {...form.register('taxAmount')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sale-remarks">Remarks</Label>
            <Input id="sale-remarks" placeholder="Optional invoice note" {...form.register('remarks')} />
          </div>
        </div>

        <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3 text-sm">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Subtotal</span>
            <span className="font-mono">{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Discount</span>
            <span className="font-mono">- {formatCurrency(discountAmount)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Tax</span>
            <span className="font-mono">+ {formatCurrency(taxAmount)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-semibold">
            <span>Total Amount</span>
            <span className={`font-mono text-base ${totalAmount < 0 ? 'text-destructive' : ''}`}>
              {formatCurrency(totalAmount)}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy}>
            {isBusy ? 'Saving...' : editingSale ? 'Update Draft Sale' : 'Create Draft Sale'}
          </Button>
        </div>
      </form>
    </FormSheet>
  );
}
