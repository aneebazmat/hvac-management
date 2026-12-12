'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Printer } from 'lucide-react';
import { useSale } from '@/hooks/use-sales';
import { formatCurrency } from '@/lib/currency';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { BrandLogo } from '@/components/common/brand-logo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/common/error-state';

export default function SalePrintableInvoicePage() {
  const params = useParams<{ id: string }>();
  const saleId = Number(params.id);
  const saleQuery = useSale(Number.isInteger(saleId) && saleId > 0 ? saleId : null);
  const { data: shopProfile } = useShopProfile();

  if (saleQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (saleQuery.error || !saleQuery.data) {
    return (
      <ErrorState
        title="Invoice unavailable"
        message={saleQuery.error?.message ?? 'Unable to load sale invoice.'}
        onRetry={() => void saleQuery.refetch()}
      />
    );
  }

  const sale = saleQuery.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href={`/sales/${sale.saleId}`}>
            <ArrowLeft className="h-4 w-4" />
            Back to Sale Detail
          </Link>
        </Button>

        <Button size="sm" onClick={() => window.print()} className="gap-1.5">
          <Printer className="h-4 w-4" />
          Print Invoice
        </Button>
      </div>

      <div className="mx-auto max-w-3xl rounded-xl border bg-white p-8 text-slate-900 shadow-sm print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex items-start gap-3">
            {shopProfile.logoUrl && (
              <BrandLogo
                logoUrl={shopProfile.logoUrl}
                alt={shopProfile.name}
                size="2xl"
                className="border-slate-200"
              />
            )}
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{shopProfile.name}</h1>
              <p className="mt-1 text-xs text-slate-600">{shopProfile.address}</p>
              <p className="text-xs text-slate-600">
                {shopProfile.phone} · {shopProfile.email}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sales Invoice
            </p>
            <p className="font-mono text-xl font-bold">#{sale.saleId}</p>
            <p className="text-xs text-slate-600">Date: {sale.saleDate.slice(0, 10)}</p>
            <p className="mt-1 text-xs font-medium">
              Status: {sale.status} ({sale.saleType})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 py-5 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Bill To</p>
            <p className="mt-1 font-semibold">{sale.customerName}</p>
            {sale.businessName && <p className="text-xs text-slate-700">{sale.businessName}</p>}
            {sale.customerPhone && (
              <p className="font-mono text-xs text-slate-600">{sale.customerPhone}</p>
            )}
            {sale.customerAddress && (
              <p className="text-xs text-slate-600">{sale.customerAddress}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase text-slate-500">Fulfillment</p>
            <p className="mt-1 font-medium">{sale.warehouseName}</p>
            <p className="text-xs text-slate-600">Salesperson: {sale.employeeName}</p>
          </div>
        </div>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-50 text-left text-xs uppercase text-slate-600">
              <th className="py-2 pr-3">Item</th>
              <th className="py-2 pr-3 text-right">Qty</th>
              <th className="py-2 pr-3 text-right">Unit Price</th>
              <th className="py-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {sale.lines.map((line) => (
              <tr key={line.saleDetailId}>
                <td className="py-3 pr-3">
                  <p className="font-medium">
                    {line.productName} {line.model ? `(${line.model})` : ''}
                  </p>
                  <p className="text-xs text-slate-500">{line.brandName}</p>
                  {line.soldUnits.length > 0 && (
                    <p className="mt-1 font-mono text-[11px] text-slate-600">
                      Serials: {line.soldUnits.map((u) => u.serialNumber).join(', ')}
                    </p>
                  )}
                </td>
                <td className="py-3 pr-3 text-right font-mono">{line.quantity}</td>
                <td className="py-3 pr-3 text-right font-mono">
                  {formatCurrency(line.unitPrice)}
                </td>
                <td className="py-3 text-right font-mono font-semibold">
                  {formatCurrency(line.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <div className="w-64 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono">{formatCurrency(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="font-mono">- {formatCurrency(sale.discountAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tax</span>
              <span className="font-mono">+ {formatCurrency(sale.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-2 font-bold">
              <span>Total</span>
              <span className="font-mono">{formatCurrency(sale.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Paid</span>
              <span className="font-mono">{formatCurrency(sale.paidAmount)}</span>
            </div>
            <div className="flex justify-between text-xs font-semibold">
              <span>Balance Due</span>
              <span className="font-mono">{formatCurrency(sale.dueAmount)}</span>
            </div>
          </div>
        </div>

        <p className="mt-8 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
          Thank you for choosing {shopProfile.name}.
        </p>
      </div>
    </div>
  );
}
