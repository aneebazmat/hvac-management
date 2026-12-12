'use client';

import * as React from 'react';
import { BarChart3, Download } from 'lucide-react';
import { useNamedReport, useReportsCatalog } from '@/hooks/use-reports';
import { useWarehouses } from '@/hooks/use-supply';
import { downloadReportCsv } from '@/lib/csv-export';
import { formatCurrency } from '@/lib/currency';
import type { ReportColumnMeta, ReportKey } from '@/types/reports';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/common/page-header';
import { ErrorState } from '@/components/common/error-state';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function formatReportCell(value: unknown, col: ReportColumnMeta): string {
  if (value === null || value === undefined || value === '') return '—';
  if (col.format === 'currency') return formatCurrency(Number(value) || 0);
  if (col.format === 'number') return String(Number(value));
  if (col.format === 'date') return String(value).slice(0, 10);
  return String(value);
}

export default function ReportsPage() {
  const [selectedKey, setSelectedKey] = React.useState<ReportKey>('sales-by-period');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [warehouseId, setWarehouseId] = React.useState('');
  const [slowMovingDays, setSlowMovingDays] = React.useState('60');

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const keyParam = params.get('key');
    const validKeys: readonly ReportKey[] = [
      'sales-by-period',
      'sales-by-product',
      'customer-receivables',
      'stock-valuation',
      'low-stock',
      'supplier-payables',
      'technician-performance',
      'profit-summary',
      'slow-moving-stock',
    ];
    if (keyParam && validKeys.includes(keyParam as ReportKey)) {
      setSelectedKey(keyParam as ReportKey);
    }
  }, []);

  const catalogQuery = useReportsCatalog();
  const warehousesQuery = useWarehouses({ pageSize: 100 });
  const reportQuery = useNamedReport(selectedKey, {
    from: fromDate || undefined,
    to: toDate || undefined,
    warehouseId: warehouseId ? Number(warehouseId) : undefined,
    slowMovingDays: Number(slowMovingDays) || 60,
    topN: 25,
  });

  const catalog = catalogQuery.data ?? [];
  const report = reportQuery.data;

  const handleExportCsv = () => {
    if (!report) return;
    downloadReportCsv(`${report.key}-report.csv`, report.columns, report.rows);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytical Reports"
        description="Operational, financial, and inventory reports with CSV export."
        actions={
          <Button disabled={!report || report.rows.length === 0} onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2">
        {catalog.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={selectedKey === item.key ? 'default' : 'outline'}
            onClick={() => setSelectedKey(item.key)}
          >
            {item.title}
          </Button>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-5">
          <div className="space-y-1">
            <Label htmlFor="rep-from" className="text-xs">
              From Date
            </Label>
            <Input
              id="rep-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 w-40"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rep-to" className="text-xs">
              To Date
            </Label>
            <Input
              id="rep-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 w-40"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rep-wh" className="text-xs">
              Warehouse
            </Label>
            <select
              id="rep-wh"
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">All warehouses</option>
              {(warehousesQuery.data?.items ?? []).map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.warehouseName}
                </option>
              ))}
            </select>
          </div>
          {selectedKey === 'slow-moving-stock' && (
            <div className="space-y-1">
              <Label htmlFor="rep-days" className="text-xs">
                Lookback Days
              </Label>
              <Input
                id="rep-days"
                type="number"
                min={1}
                max={365}
                value={slowMovingDays}
                onChange={(e) => setSlowMovingDays(e.target.value)}
                className="h-9 w-28"
              />
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setFromDate('');
              setToDate('');
              setWarehouseId('');
              setSlowMovingDays('60');
            }}
          >
            Reset Filters
          </Button>
        </CardContent>
      </Card>

      {reportQuery.isError ? (
        <ErrorState
          title="Unable to run report"
          message={reportQuery.error.message}
          onRetry={() => void reportQuery.refetch()}
        />
      ) : reportQuery.isLoading || !report ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  {report.title}
                </CardTitle>
                <CardDescription className="mt-1">{report.description}</CardDescription>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                {report.rows.length} row(s)
              </Badge>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {report.conceptsUsed.map((concept) => (
                <Badge key={concept} variant="secondary" className="text-[11px]">
                  {concept}
                </Badge>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {report.rows.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                No rows matched the current filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {report.columns.map((col) => (
                        <TableHead key={col.key}>{col.label}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.rows.map((row, rIdx) => (
                      <TableRow key={rIdx}>
                        {report.columns.map((col) => (
                          <TableCell
                            key={col.key}
                            className={
                              col.format === 'currency' || col.format === 'number'
                                ? 'font-mono'
                                : undefined
                            }
                          >
                            {formatReportCell(row[col.key], col)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
