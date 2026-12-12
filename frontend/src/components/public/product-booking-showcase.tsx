'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckCircle2,
  FilterX,
  Package,
  Search,
  ShoppingBag,
  Snowflake,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProducts } from '@/hooks/use-catalog';
import { useBookPublicProduct, type BookProductResponse } from '@/hooks/use-website';
import { formatCurrency } from '@/lib/currency';
import { resolveMediaUrl } from '@/lib/media';
import { AC_TYPES } from '@/lib/constants/ac-types';
import type { ProductKind, ProductRecord } from '@/types/catalog';
import { ACTypeIllustration } from '@/components/modules/catalog/ac-type-illustration';
import { FormSheet } from '@/components/common/form-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const KIND_LABELS: Record<ProductKind, string> = {
  AC: 'Air Conditioners',
  Refrigerator: 'Refrigerators',
  WashingMachine: 'Washing Machines',
  Microwave: 'Microwaves',
  None: 'Parts & Accessories',
};

const productBookingSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().min(5, 'Phone number is required').max(25),
  email: z.string().trim().email('Invalid email').max(150).optional().or(z.literal('')),
  productId: z.coerce.number().int().positive('Please select a product model'),
  quantity: z.coerce.number().int().min(1, 'Minimum 1 unit').max(100),
  purchaseType: z.enum(['Retail', 'Wholesale']),
  deliveryDate: z.string().optional(),
  deliveryAddress: z.string().trim().min(5, 'Delivery address is required').max(300),
  notes: z.string().trim().max(500).optional(),
});

type ProductBookingValues = z.infer<typeof productBookingSchema>;

function formatProductSpecs(product: ProductRecord): string[] {
  const pills: string[] = [];
  if (product.kind === 'AC' && product.ac) {
    pills.push(product.ac.acType);
    pills.push(`${product.ac.coolingCapacity} Ton`);
    if (product.ac.refrigerantType) pills.push(product.ac.refrigerantType);
    pills.push(product.ac.isInverter ? 'Inverter' : 'Fixed Speed');
  } else if (product.kind === 'Refrigerator' && product.refrigerator) {
    pills.push(`${product.refrigerator.storageCapacity} L`);
    pills.push(product.refrigerator.isInverter ? 'Inverter' : 'Standard');
  } else if (product.kind === 'WashingMachine' && product.washingMachine) {
    pills.push(`${product.washingMachine.loadCapacity} kg`);
    pills.push(product.washingMachine.isInverter ? 'Inverter' : 'Standard');
  } else if (product.kind === 'Microwave' && product.microwave) {
    pills.push(`${product.microwave.volumeCapacity} L`);
    pills.push(`${product.microwave.powerOutputWatts} W`);
  }
  return pills;
}

export function ProductBookingShowcase() {
  const productsQuery = useProducts({ pageSize: 100, isActive: true, sort: 'productName:asc' });
  const bookMutation = useBookPublicProduct();

  // All-products grid filters
  const [search, setSearch] = React.useState('');
  const [kindFilter, setKindFilter] = React.useState<string>('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('');
  const [brandFilter, setBrandFilter] = React.useState<string>('');
  const [acTypeFilter, setAcTypeFilter] = React.useState<string>('');
  const [tonFilter, setTonFilter] = React.useState<string>('');
  const [inverterOnly, setInverterOnly] = React.useState(false);

  // Booking drawer state + selector filters inside configurator
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [bookedReceipt, setBookedReceipt] = React.useState<BookProductResponse | null>(null);
  const [pickerKind, setPickerKind] = React.useState<string>('');
  const [pickerAcType, setPickerAcType] = React.useState<string>('');
  const [pickerTon, setPickerTon] = React.useState<string>('');
  const [pickerBrand, setPickerBrand] = React.useState<string>('');

  const allProducts = React.useMemo(
    () => (productsQuery.data?.items ?? []).filter((p) => p.isActive),
    [productsQuery.data?.items],
  );

  // Dynamic options derived from live products
  const categoryOptions = React.useMemo(
    () => Array.from(new Set(allProducts.map((p) => p.categoryName))).sort(),
    [allProducts],
  );
  const brandOptions = React.useMemo(
    () => Array.from(new Set(allProducts.map((p) => p.brandName))).sort(),
    [allProducts],
  );
  const tonOptions = React.useMemo(() => {
    const tons = new Set<number>();
    for (const p of allProducts) {
      if (p.kind === 'AC' && p.ac?.coolingCapacity) {
        tons.add(Number(p.ac.coolingCapacity));
      }
    }
    return Array.from(tons).sort((a, b) => a - b);
  }, [allProducts]);

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (kindFilter && p.kind !== kindFilter) return false;
      if (categoryFilter && p.categoryName !== categoryFilter) return false;
      if (brandFilter && p.brandName !== brandFilter) return false;
      if (acTypeFilter && (p.kind !== 'AC' || p.ac?.acType !== acTypeFilter)) return false;
      if (tonFilter && (p.kind !== 'AC' || String(p.ac?.coolingCapacity) !== tonFilter)) return false;
      if (inverterOnly) {
        const isInv =
          (p.kind === 'AC' && Boolean(p.ac?.isInverter)) ||
          (p.kind === 'Refrigerator' && Boolean(p.refrigerator?.isInverter)) ||
          (p.kind === 'WashingMachine' && Boolean(p.washingMachine?.isInverter));
        if (!isInv) return false;
      }
      if (q) {
        const haystack = [
          p.productName,
          p.model,
          p.brandName,
          p.categoryName,
          p.ac?.acType ?? '',
          p.ac?.coolingCapacity ? `${p.ac.coolingCapacity} ton` : '',
          p.ac?.refrigerantType ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allProducts, search, kindFilter, categoryFilter, brandFilter, acTypeFilter, tonFilter, inverterOnly]);

  const form = useForm<ProductBookingValues>({
    resolver: zodResolver(productBookingSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      productId: 0,
      quantity: 1,
      purchaseType: 'Retail',
      deliveryDate: new Date().toISOString().slice(0, 10),
      deliveryAddress: '',
      notes: '',
    },
  });

  const pickerMatchingProducts = React.useMemo(() => {
    return allProducts.filter((p) => {
      if (pickerKind && p.kind !== pickerKind) return false;
      if (pickerBrand && p.brandName !== pickerBrand) return false;
      if (pickerAcType && (p.kind !== 'AC' || p.ac?.acType !== pickerAcType)) return false;
      if (pickerTon && (p.kind !== 'AC' || String(p.ac?.coolingCapacity) !== pickerTon)) return false;
      return true;
    });
  }, [allProducts, pickerKind, pickerBrand, pickerAcType, pickerTon]);

  const selectedProductId = Number(form.watch('productId')) || 0;
  const watchedQuantity = Math.max(1, Number(form.watch('quantity')) || 1);
  const watchedTier = form.watch('purchaseType');

  const selectedProduct = React.useMemo(
    () => allProducts.find((p) => p.productId === selectedProductId) ?? null,
    [allProducts, selectedProductId],
  );

  const unitPrice = selectedProduct
    ? watchedTier === 'Wholesale'
      ? selectedProduct.wholeSalePrice
      : selectedProduct.retailPrice
    : 0;
  const estimatedTotal = Math.round((unitPrice * watchedQuantity + Number.EPSILON) * 100) / 100;

  const syncFirstMatchingModel = (
    nextKind: string,
    nextAcType: string,
    nextTon: string,
    nextBrand: string,
  ) => {
    const matches = allProducts.filter((p) => {
      if (nextKind && p.kind !== nextKind) return false;
      if (nextBrand && p.brandName !== nextBrand) return false;
      if (nextAcType && (p.kind !== 'AC' || p.ac?.acType !== nextAcType)) return false;
      if (nextTon && (p.kind !== 'AC' || String(p.ac?.coolingCapacity) !== nextTon)) return false;
      return true;
    });
    const currentStillValid = matches.some((m) => m.productId === selectedProductId);
    if (!currentStillValid) {
      form.setValue('productId', matches[0]?.productId ?? 0, { shouldValidate: true });
    }
  };

  const openBookingSheet = (product: ProductRecord | null) => {
    setBookedReceipt(null);
    const target = product ?? filteredProducts[0] ?? allProducts[0] ?? null;
    if (product) {
      setPickerKind(product.kind);
      setPickerBrand(product.brandName);
      setPickerAcType(product.kind === 'AC' && product.ac ? product.ac.acType : '');
      setPickerTon(product.kind === 'AC' && product.ac ? String(product.ac.coolingCapacity) : '');
    } else {
      setPickerKind(kindFilter);
      setPickerBrand(brandFilter);
      setPickerAcType(acTypeFilter);
      setPickerTon(tonFilter);
    }

    form.reset({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      productId: target?.productId ?? 0,
      quantity: 1,
      purchaseType: 'Retail',
      deliveryDate: new Date().toISOString().slice(0, 10),
      deliveryAddress: '',
      notes: '',
    });
    setSheetOpen(true);
  };

  const resetAllFilters = () => {
    setSearch('');
    setKindFilter('');
    setCategoryFilter('');
    setBrandFilter('');
    setAcTypeFilter('');
    setTonFilter('');
    setInverterOnly(false);
  };

  const hasActiveFilters = Boolean(
    search || kindFilter || categoryFilter || brandFilter || acTypeFilter || tonFilter || inverterOnly,
  );

  const onSubmit = async (values: ProductBookingValues) => {
    try {
      const receipt = await bookMutation.mutateAsync({
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone,
        email: values.email?.trim() || null,
        productId: values.productId,
        quantity: values.quantity,
        purchaseType: values.purchaseType,
        deliveryDate: values.deliveryDate || null,
        deliveryAddress: values.deliveryAddress,
        notes: values.notes?.trim() || null,
      });
      setBookedReceipt(receipt);
      toast.success(`Booking ${receipt.bookingReference} confirmed`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to book product');
    }
  };

  return (
    <section id="products" className="border-y bg-muted/30 py-14">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">All Products</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Filter by AC type, tonnage, brand, or model and book online.
            </p>
          </div>
          <Button onClick={() => openBookingSheet(null)} disabled={allProducts.length === 0} className="gap-1.5">
            <ShoppingBag className="h-4 w-4" />
            Configure &amp; Book Product
          </Button>
        </div>

        {/* Multi-spec Filter Bar */}
        <Card className="border-primary/15">
          <CardContent className="space-y-3 p-4">

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  aria-label="Search all products by model, name, or refrigerant"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search model, name, R32..."
                  className="pl-8"
                />
              </div>

              <select
                aria-label="Filter by product type"
                className={SELECT_CLASS}
                value={kindFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setKindFilter(val);
                  if (val && val !== 'AC') {
                    setAcTypeFilter('');
                    setTonFilter('');
                  }
                }}
              >
                <option value="">All Equipment Types</option>
                {(Object.keys(KIND_LABELS) as ProductKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by AC type"
                className={SELECT_CLASS}
                value={acTypeFilter}
                onChange={(e) => {
                  setAcTypeFilter(e.target.value);
                  if (e.target.value) setKindFilter('AC');
                }}
              >
                <option value="">All AC Types</option>
                {AC_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by tonnage"
                className={SELECT_CLASS}
                value={tonFilter}
                onChange={(e) => {
                  setTonFilter(e.target.value);
                  if (e.target.value) setKindFilter('AC');
                }}
              >
                <option value="">All Tons (Capacity)</option>
                {tonOptions.map((ton) => (
                  <option key={ton} value={String(ton)}>
                    {ton} Ton
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by brand"
                className={SELECT_CLASS}
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
              >
                <option value="">All Brands</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {categoryOptions.length > 0 && (
                  <select
                    aria-label="Filter by category"
                    className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="">All Categories</option>
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}

                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={inverterOnly}
                    onChange={(e) => setInverterOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-input accent-primary"
                  />
                  Inverter models only
                </label>
              </div>

              <div className="flex items-center gap-3">
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={resetAllFilters} className="h-7 gap-1 px-2 text-xs">
                    <FilterX className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                )}
                <span className="text-xs text-muted-foreground">
                  {filteredProducts.length} of {allProducts.length} products
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* All Products Grid */}
        {productsQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-48" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Package className="h-9 w-9 text-primary" />
              <p className="mt-2 font-medium">
                {allProducts.length === 0
                  ? 'Catalog products appear here automatically'
                  : 'No products match the selected filters'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {allProducts.length === 0
                  ? 'Add ACs or appliances in the Dashboard Product Catalog to allow online bookings.'
                  : 'Try clearing the AC Type, Ton, or search filter above.'}
              </p>
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={resetAllFilters} className="mt-3">
                  Reset Filters
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const specs = formatProductSpecs(product);
              const imgUrl = resolveMediaUrl(product.imageUrl);
              return (
                <Card
                  key={product.productId}
                  className="group flex flex-col justify-between overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
                >
                  {imgUrl && (
                    <div className="aspect-[16/10] w-full overflow-hidden border-b bg-muted/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgUrl}
                        alt={product.productName}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <CardContent className="flex flex-1 flex-col justify-between gap-4 p-4">
                    <div className="flex items-start gap-3.5">
                      {!imgUrl && (
                        product.kind === 'AC' && product.ac ? (
                          <ACTypeIllustration acType={product.ac.acType} width={72} height={54} />
                        ) : (
                          <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                            <Snowflake className="h-6 w-6" />
                          </div>
                        )
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <Badge variant="outline" className="text-[10px]">
                          {product.brandName} · {product.categoryName}
                        </Badge>
                        <h3 className="truncate text-sm font-semibold">{product.productName}</h3>
                        <p className="font-mono text-xs text-muted-foreground">Model: {product.model}</p>
                        {specs.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {specs.map((pill) => (
                              <Badge key={pill} variant="secondary" className="text-[10px] font-normal">
                                {pill}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t pt-3">
                      <p className="font-mono text-sm font-bold text-primary">
                        {formatCurrency(product.retailPrice)}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => openBookingSheet(product)}
                        className="gap-1.5"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Book Product
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Configurator & Booking Drawer */}
      <FormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Book HVAC Product"
        description="Select specifications, quantity, and delivery details."
      >
        {bookedReceipt ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="space-y-1.5 text-sm">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                  <span>Booking Confirmed</span>
                  <Badge variant="outline" className="font-mono text-xs">
                    {bookedReceipt.bookingReference}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {bookedReceipt.brandName} {bookedReceipt.productName} ({bookedReceipt.model}) ·{' '}
                  {bookedReceipt.specSummary}
                </p>
                <p className="text-xs text-muted-foreground">
                  Qty: <span className="font-mono font-medium">{bookedReceipt.quantity}</span> ·{' '}
                  {bookedReceipt.purchaseType} · Total:{' '}
                  <span className="font-mono font-semibold text-foreground">
                    {formatCurrency(bookedReceipt.totalAmount)}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>Status:</span>
                  <Badge variant="secondary">{bookedReceipt.status}</Badge>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSheetOpen(false)}>
                Close
              </Button>
              <Button onClick={() => openBookingSheet(selectedProduct)}>
                Book Another Product
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Step 1: Model & Spec Chooser */}
            <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                1. Choose Specifications &amp; Model
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="pb-kind" className="text-xs">
                    Equipment Type
                  </Label>
                  <select
                    id="pb-kind"
                    className={SELECT_CLASS}
                    value={pickerKind}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPickerKind(val);
                      const nextAc = val && val !== 'AC' ? '' : pickerAcType;
                      const nextTon = val && val !== 'AC' ? '' : pickerTon;
                      setPickerAcType(nextAc);
                      setPickerTon(nextTon);
                      syncFirstMatchingModel(val, nextAc, nextTon, pickerBrand);
                    }}
                  >
                    <option value="">All Equipment</option>
                    {(Object.keys(KIND_LABELS) as ProductKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="pb-brand" className="text-xs">
                    Brand
                  </Label>
                  <select
                    id="pb-brand"
                    className={SELECT_CLASS}
                    value={pickerBrand}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPickerBrand(val);
                      syncFirstMatchingModel(pickerKind, pickerAcType, pickerTon, val);
                    }}
                  >
                    <option value="">All Brands</option>
                    {brandOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="pb-actype" className="text-xs">
                    AC Type (Optional)
                  </Label>
                  <select
                    id="pb-actype"
                    className={SELECT_CLASS}
                    value={pickerAcType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPickerAcType(val);
                      const nextKind = val ? 'AC' : pickerKind;
                      if (val) setPickerKind('AC');
                      syncFirstMatchingModel(nextKind, val, pickerTon, pickerBrand);
                    }}
                  >
                    <option value="">Any AC Type</option>
                    {AC_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="pb-ton" className="text-xs">
                    Cooling Capacity (Ton)
                  </Label>
                  <select
                    id="pb-ton"
                    className={SELECT_CLASS}
                    value={pickerTon}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPickerTon(val);
                      const nextKind = val ? 'AC' : pickerKind;
                      if (val) setPickerKind('AC');
                      syncFirstMatchingModel(nextKind, pickerAcType, val, pickerBrand);
                    }}
                  >
                    <option value="">Any Ton</option>
                    {tonOptions.map((ton) => (
                      <option key={ton} value={String(ton)}>
                        {ton} Ton
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="pb-model" className="text-xs">
                  Select Product / AC Model *
                </Label>
                <select
                  id="pb-model"
                  className={SELECT_CLASS}
                  {...form.register('productId', { valueAsNumber: true })}
                >
                  {pickerMatchingProducts.length === 0 ? (
                    <option value={0}>No models match the chosen specs</option>
                  ) : (
                    pickerMatchingProducts.map((p) => {
                      const specs = formatProductSpecs(p).join(' · ');
                      return (
                        <option key={p.productId} value={p.productId}>
                          {p.brandName} {p.productName} ({p.model}){specs ? ` — ${specs}` : ''} —{' '}
                          {formatCurrency(p.retailPrice)}
                        </option>
                      );
                    })
                  )}
                </select>
                {form.formState.errors.productId && (
                  <p className="text-xs text-destructive">{form.formState.errors.productId.message}</p>
                )}
              </div>

              {selectedProduct && (
                <div className="flex items-center justify-between gap-3 rounded-md border bg-card p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {selectedProduct.brandName} {selectedProduct.productName}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Model: {selectedProduct.model}
                      {formatProductSpecs(selectedProduct).length > 0
                        ? ` · ${formatProductSpecs(selectedProduct).join(' · ')}`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-primary">
                      {formatCurrency(estimatedTotal)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {watchedQuantity} × {formatCurrency(unitPrice)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Order & Contact Details */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pb-qty">Quantity *</Label>
                <Input id="pb-qty" type="number" min={1} max={100} {...form.register('quantity')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pb-tier">Order Type *</Label>
                <select id="pb-tier" className={SELECT_CLASS} {...form.register('purchaseType')}>
                  <option value="Retail">Retail (Standard Price)</option>
                  <option value="Wholesale">Wholesale Quote</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pb-first">First Name *</Label>
                <Input id="pb-first" placeholder="Ayesha" {...form.register('firstName')} />
                {form.formState.errors.firstName && (
                  <p className="text-xs text-destructive">{form.formState.errors.firstName.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="pb-last">Last Name *</Label>
                <Input id="pb-last" placeholder="Khan" {...form.register('lastName')} />
                {form.formState.errors.lastName && (
                  <p className="text-xs text-destructive">{form.formState.errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pb-phone">Phone Number *</Label>
                <Input id="pb-phone" placeholder="+971-50-555-0148" {...form.register('phone')} />
                {form.formState.errors.phone && (
                  <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="pb-email">Email (Optional)</Label>
                <Input id="pb-email" type="email" placeholder="you@example.com" {...form.register('email')} />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pb-date">Preferred Delivery Date</Label>
                <Input
                  id="pb-date"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  {...form.register('deliveryDate')}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pb-notes">Installation / Model Notes</Label>
                <Input
                  id="pb-notes"
                  placeholder="Include copper piping / wall bracket"
                  {...form.register('notes')}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="pb-addr">Delivery / Installation Address *</Label>
              <Input
                id="pb-addr"
                placeholder="Building / Villa #, Area, City"
                {...form.register('deliveryAddress')}
              />
              {form.formState.errors.deliveryAddress && (
                <p className="text-xs text-destructive">{form.formState.errors.deliveryAddress.message}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={bookMutation.isPending || pickerMatchingProducts.length === 0}>
                {bookMutation.isPending ? 'Submitting...' : 'Confirm Product Booking'}
              </Button>
            </div>
          </form>
        )}
      </FormSheet>
    </section>
  );
}
