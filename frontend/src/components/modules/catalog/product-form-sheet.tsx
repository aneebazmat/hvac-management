'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreateProduct,
  useProduct,
  useUpdateProduct,
  type ProductUpsertPayload,
} from '@/hooks/use-catalog';
import {
  AC_TYPES,
  REFRIGERANT_TYPES,
  TON_PRESETS_BY_AC_TYPE,
  type ACType,
  type RefrigerantType,
} from '@/lib/constants/ac-types';
import {
  PRODUCT_KINDS,
  productFormSchema,
  type ProductFormValues,
} from '@/lib/validations/catalog';
import type { BrandRecord, CategoryRecord, ProductKind } from '@/types/catalog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSheet } from '@/components/common/form-dialog';
import { ImageUploadField } from '@/components/common/image-upload-field';
import { ACTypeIllustration } from './ac-type-illustration';

interface ProductFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: number | null;
  brands: BrandRecord[];
  categories: CategoryRecord[];
}

export function ProductFormSheet({
  open,
  onOpenChange,
  productId,
  brands,
  categories,
}: ProductFormSheetProps) {
  const isEdit = productId !== null;
  const detailQuery = useProduct(open && isEdit ? productId : null);
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();

  const activeBrands = React.useMemo(() => brands.filter((b) => b.isActive), [brands]);
  const activeCategories = React.useMemo(() => categories.filter((c) => c.isActive), [categories]);
  const defaultCategoryId = activeCategories[0]?.categoryId ?? 1;
  const defaultBrandId = activeBrands[0]?.brandId ?? 1;

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      kind: 'AC',
      categoryId: defaultCategoryId,
      brandId: defaultBrandId,
      productName: '',
      model: '',
      unitOfMeasure: 'Unit',
      retailPrice: 0,
      wholeSalePrice: 0,
      isSerialTracked: true,
      isActive: true,
      imageUrl: '',
      acType: 'Split',
      coolingCapacity: 1.5,
      refrigerantType: 'R32',
      acIsInverter: true,
      storageCapacity: 300,
      refrigeratorIsInverter: true,
      loadCapacity: 7,
      washingMachineIsInverter: true,
      volumeCapacity: 25,
      powerOutputWatts: 900,
    },
  });

  React.useEffect(() => {
    if (!open) return;

    if (!isEdit) {
      form.reset({
        kind: 'AC',
        categoryId: defaultCategoryId,
        brandId: defaultBrandId,
        productName: '',
        model: '',
        unitOfMeasure: 'Unit',
        retailPrice: 0,
        wholeSalePrice: 0,
        isSerialTracked: true,
        isActive: true,
        imageUrl: '',
        acType: 'Split',
        coolingCapacity: 1.5,
        refrigerantType: 'R32',
        acIsInverter: true,
        storageCapacity: 300,
        refrigeratorIsInverter: true,
        loadCapacity: 7,
        washingMachineIsInverter: true,
        volumeCapacity: 25,
        powerOutputWatts: 900,
      });
      return;
    }

    if (detailQuery.data) {
      const p = detailQuery.data;
      form.reset({
        kind: p.kind,
        categoryId: p.categoryId,
        brandId: p.brandId,
        productName: p.productName,
        model: p.model,
        unitOfMeasure: p.unitOfMeasure,
        retailPrice: p.retailPrice,
        wholeSalePrice: p.wholeSalePrice,
        isSerialTracked: p.isSerialTracked,
        isActive: p.isActive,
        imageUrl: p.imageUrl ?? '',
        acType: p.ac?.acType ?? 'Split',
        coolingCapacity: p.ac?.coolingCapacity ?? 1.5,
        refrigerantType: p.ac?.refrigerantType ?? '',
        acIsInverter: p.ac?.isInverter ?? true,
        storageCapacity: p.refrigerator?.storageCapacity ?? 300,
        refrigeratorIsInverter: p.refrigerator?.isInverter ?? true,
        loadCapacity: p.washingMachine?.loadCapacity ?? 7,
        washingMachineIsInverter: p.washingMachine?.isInverter ?? true,
        volumeCapacity: p.microwave?.volumeCapacity ?? 25,
        powerOutputWatts: p.microwave?.powerOutputWatts ?? 900,
      });
    }
  }, [open, isEdit, detailQuery.data, defaultBrandId, defaultCategoryId, form]);

  const watchedKind = form.watch('kind');
  const watchedAcType = (form.watch('acType') ?? 'Split') as ACType;
  const watchedRetail = Number(form.watch('retailPrice') ?? 0);
  const watchedWholesale = Number(form.watch('wholeSalePrice') ?? 0);
  const tonPresets = TON_PRESETS_BY_AC_TYPE[watchedAcType] ?? [];

  const handleKindChange = (nextKind: ProductKind) => {
    form.setValue('kind', nextKind);
    if (!isEdit) {
      form.setValue('isSerialTracked', nextKind !== 'None');
    }
  };

  const buildPayload = (values: ProductFormValues): ProductUpsertPayload => {
    const base = {
      categoryId: values.categoryId,
      brandId: values.brandId,
      productName: values.productName,
      model: values.model,
      unitOfMeasure: values.unitOfMeasure,
      retailPrice: values.retailPrice,
      wholeSalePrice: values.wholeSalePrice,
      isSerialTracked: values.isSerialTracked,
      isActive: values.isActive,
      imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : null,
    };

    if (values.kind === 'AC') {
      return {
        kind: 'AC',
        ...base,
        acType: (values.acType ?? 'Split') as ACType,
        coolingCapacity: values.coolingCapacity ?? 0,
        refrigerantType: values.refrigerantType
          ? (values.refrigerantType as RefrigerantType)
          : null,
        isInverter: values.acIsInverter ?? true,
      };
    }
    if (values.kind === 'Refrigerator') {
      return {
        kind: 'Refrigerator',
        ...base,
        storageCapacity: values.storageCapacity ?? 1,
        isInverter: values.refrigeratorIsInverter ?? true,
      };
    }
    if (values.kind === 'WashingMachine') {
      return {
        kind: 'WashingMachine',
        ...base,
        loadCapacity: values.loadCapacity ?? 1,
        isInverter: values.washingMachineIsInverter ?? true,
      };
    }
    if (values.kind === 'Microwave') {
      return {
        kind: 'Microwave',
        ...base,
        volumeCapacity: values.volumeCapacity ?? 1,
        powerOutputWatts: values.powerOutputWatts ?? 1,
      };
    }
    return { kind: 'None', ...base };
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: ProductFormValues) => {
    const payload = buildPayload(values);
    try {
      if (!isEdit) {
        await createMutation.mutateAsync(payload);
        toast.success('Product created');
      } else if (productId !== null) {
        await updateMutation.mutateAsync({ id: productId, payload });
        toast.success('Product updated');
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save product');
    }
  };

  // Ensure current brand/category appears in edit mode even if later deactivated
  const brandOptions = isEdit ? brands : activeBrands;
  const categoryOptions = isEdit ? categories : activeCategories;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Edit Product' : 'New Product'}
      description={
        isEdit
          ? 'Update product pricing, specifications, or active status (kind cannot change).'
          : 'Add an AC, Refrigerator, Washing Machine, Microwave, spare part, or gas item.'
      }
    >
      {isEdit && detailQuery.isLoading ? (
        <p className="py-6 text-sm text-muted-foreground">Loading product...</p>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="kind">Appliance / Product Kind</Label>
            <select
              id="kind"
              disabled={isEdit}
              value={watchedKind}
              onChange={(e) => handleKindChange(e.target.value as ProductKind)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              {PRODUCT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k === 'None' ? 'None (Spare Part / Consumable / Gas / Other)' : k}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brandId">Brand</Label>
              <select
                id="brandId"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register('brandId', { valueAsNumber: true })}
              >
                {brandOptions.map((b) => (
                  <option key={b.brandId} value={b.brandId}>
                    {b.brandName}
                    {!b.isActive ? ' (Inactive)' : ''}
                  </option>
                ))}
              </select>
              {form.formState.errors.brandId && (
                <p className="text-xs text-destructive">{form.formState.errors.brandId.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="categoryId">Category</Label>
              <select
                id="categoryId"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register('categoryId', { valueAsNumber: true })}
              >
                {categoryOptions.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.categoryName}
                    {!c.isActive ? ' (Inactive)' : ''}
                  </option>
                ))}
              </select>
              {form.formState.errors.categoryId && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.categoryId.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="productName">Product Name</Label>
            <Input
              id="productName"
              placeholder="e.g., Gree Fairy 1.5 Ton Inverter Split AC"
              {...form.register('productName')}
            />
            {form.formState.errors.productName && (
              <p className="text-xs text-destructive">
                {form.formState.errors.productName.message}
              </p>
            )}
          </div>

          <ImageUploadField
            id="product-image"
            label="Product Picture"
            value={form.watch('imageUrl') ?? ''}
            onChange={(url) => form.setValue('imageUrl', url, { shouldDirty: true })}
            placeholder="/api/v1/media/assets/... or https://..."
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="model">Model Code</Label>
              <Input id="model" placeholder="e.g., GS-18PITH11" {...form.register('model')} />
              {form.formState.errors.model && (
                <p className="text-xs text-destructive">{form.formState.errors.model.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="unitOfMeasure">Unit of Measure</Label>
              <Input
                id="unitOfMeasure"
                placeholder="Unit, Roll, Cylinder, Piece"
                {...form.register('unitOfMeasure')}
              />
              {form.formState.errors.unitOfMeasure && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.unitOfMeasure.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="retailPrice">Retail Price (PKR)</Label>
              <Input
                id="retailPrice"
                type="number"
                min={0}
                step="0.01"
                {...form.register('retailPrice')}
              />
              {form.formState.errors.retailPrice && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.retailPrice.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wholeSalePrice">Wholesale Price (PKR)</Label>
              <Input
                id="wholeSalePrice"
                type="number"
                min={0}
                step="0.01"
                {...form.register('wholeSalePrice')}
              />
              {form.formState.errors.wholeSalePrice && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.wholeSalePrice.message}
                </p>
              )}
            </div>
          </div>

          {watchedWholesale > watchedRetail && (
            <div className="flex items-center gap-2 rounded-md border border-status-warning/30 bg-status-warning-bg px-3 py-2 text-xs text-status-warning">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Wholesale price is higher than retail price. Please verify pricing.</span>
            </div>
          )}

          {watchedKind === 'AC' && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    AC Specifications
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Preview updates automatically per AC type
                  </p>
                </div>
                <ACTypeIllustration acType={watchedAcType} width={76} height={57} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="acType">AC Type</Label>
                  <select
                    id="acType"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...form.register('acType')}
                  >
                    {AC_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="refrigerantType">Refrigerant (Optional)</Label>
                  <select
                    id="refrigerantType"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...form.register('refrigerantType')}
                  >
                    <option value="">Not specified</option>
                    {REFRIGERANT_TYPES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coolingCapacity">Cooling Capacity (TON)</Label>
                {tonPresets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {tonPresets.map((ton) => (
                      <Button
                        key={ton}
                        type="button"
                        size="sm"
                        variant={
                          Number(form.watch('coolingCapacity')) === ton ? 'default' : 'outline'
                        }
                        onClick={() => form.setValue('coolingCapacity', ton)}
                        className="h-7 px-2.5 text-xs"
                      >
                        {ton} TON
                      </Button>
                    ))}
                  </div>
                )}
                <Input
                  id="coolingCapacity"
                  type="number"
                  min={0}
                  step="0.25"
                  {...form.register('coolingCapacity')}
                />
                {form.formState.errors.coolingCapacity && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.coolingCapacity.message}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  {...form.register('acIsInverter')}
                />
                DC Inverter Technology
              </label>
            </div>
          )}

          {watchedKind === 'Refrigerator' && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Refrigerator Specifications
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="storageCapacity">Storage Capacity (Liters)</Label>
                <Input
                  id="storageCapacity"
                  type="number"
                  min={1}
                  {...form.register('storageCapacity')}
                />
                {form.formState.errors.storageCapacity && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.storageCapacity.message}
                  </p>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  {...form.register('refrigeratorIsInverter')}
                />
                Inverter Compressor
              </label>
            </div>
          )}

          {watchedKind === 'WashingMachine' && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Washing Machine Specifications
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="loadCapacity">Load Capacity (kg)</Label>
                <Input
                  id="loadCapacity"
                  type="number"
                  min={0.5}
                  step="0.5"
                  {...form.register('loadCapacity')}
                />
                {form.formState.errors.loadCapacity && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.loadCapacity.message}
                  </p>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  {...form.register('washingMachineIsInverter')}
                />
                Inverter Motor
              </label>
            </div>
          )}

          {watchedKind === 'Microwave' && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Microwave Specifications
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="volumeCapacity">Volume Capacity (Liters)</Label>
                  <Input
                    id="volumeCapacity"
                    type="number"
                    min={1}
                    {...form.register('volumeCapacity')}
                  />
                  {form.formState.errors.volumeCapacity && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.volumeCapacity.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="powerOutputWatts">Power Output (Watts)</Label>
                  <Input
                    id="powerOutputWatts"
                    type="number"
                    min={1}
                    {...form.register('powerOutputWatts')}
                  />
                  {form.formState.errors.powerOutputWatts && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.powerOutputWatts.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                {...form.register('isSerialTracked')}
              />
              Serial Number Tracked
            </label>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                {...form.register('isActive')}
              />
              Active Product
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      )}
    </FormSheet>
  );
}
