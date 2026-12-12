'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import {
  useCashFlow,
  useDeleteExpense,
  useDeletePayment,
  useExpenses,
  usePayments,
  useProfitSummary,
} from '@/hooks/use-finance';
import {
  EXPENSE_CATEGORY_OPTIONS,
  PAYMENT_DIRECTION_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
} from '@/lib/validations/finance';
import { formatCurrency } from '@/lib/currency';
import type {
  ExpenseCategory,
  ExpenseRecord,
  PaymentDirection,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
} from '@/types/finance';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/common/page-header';
import { StatCard } from '@/components/common/stat-card';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import {
  CreateOtherPaymentDialog,
  EditPaymentDialog,
  ExpenseFormDialog,
} from '@/components/finance/finance-dialogs';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function getLinkedHref(entity: PaymentRecord['linkedEntity']): string | null {
  if (!entity.kind || !entity.id) return null;
  if (entity.kind === 'Sale') return `/sales/${entity.id}`;
  if (entity.kind === 'Purchase') return `/purchases/${entity.id}`;
  if (entity.kind === 'ServiceOrder') return `/service-orders/${entity.id}`;
  return null;
}

export default function FinancePage() {
  const [activeTab, setActiveTab] = React.useState<'payments' | 'expenses'>('payments');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [groupBy, setGroupBy] = React.useState<'day' | 'month'>('month');

  // Payments filter state
  const [payPage, setPayPage] = React.useState(1);
  const [paySearch, setPaySearch] = React.useState('');
  const [paySort, setPaySort] = React.useState('paymentDate:desc');
  const [payType, setPayType] = React.useState('');
  const [payDirection, setPayDirection] = React.useState('');
  const [payMethod, setPayMethod] = React.useState('');

  // Expenses filter state
  const [expPage, setExpPage] = React.useState(1);
  const [expSearch, setExpSearch] = React.useState('');
  const [expSort, setExpSort] = React.useState('expenseDate:desc');
  const [expCategory, setExpCategory] = React.useState('');
  const [expMethod, setExpMethod] = React.useState('');

  // Dialog states
  const [otherPayOpen, setOtherPayOpen] = React.useState(false);
  const [editingPayment, setEditingPayment] = React.useState<PaymentRecord | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = React.useState<PaymentRecord | null>(null);
  const [expenseOpen, setExpenseOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<ExpenseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ExpenseRecord | null>(null);

  const profitQuery = useProfitSummary({
    from: fromDate || undefined,
    to: toDate || undefined,
  });

  const cashFlowQuery = useCashFlow({
    from: fromDate || undefined,
    to: toDate || undefined,
    groupBy,
  });

  const paymentsQuery = usePayments(
    {
      page: payPage,
      pageSize: 20,
      search: paySearch || undefined,
      sort: paySort || undefined,
      type: (payType as PaymentType) || undefined,
      direction: (payDirection as PaymentDirection) || undefined,
      method: (payMethod as PaymentMethod) || undefined,
      dateFrom: fromDate || undefined,
      dateTo: toDate || undefined,
    },
    activeTab === 'payments',
  );

  const expensesQuery = useExpenses(
    {
      page: expPage,
      pageSize: 20,
      search: expSearch || undefined,
      sort: expSort || undefined,
      category: (expCategory as ExpenseCategory) || undefined,
      paymentMethod: (expMethod as PaymentMethod) || undefined,
      dateFrom: fromDate || undefined,
      dateTo: toDate || undefined,
    },
    activeTab === 'expenses',
  );

  const deleteExpenseMutation = useDeleteExpense();
  const deletePaymentMutation = useDeletePayment();

  const profit = profitQuery.data;
  const cashFlow = cashFlowQuery.data;

  const paymentColumns: DataTableColumn<PaymentRecord>[] = [
    {
      key: 'paymentDate',
      header: 'Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.paymentDate.slice(0, 10)}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type & Source',
      sortable: true,
      render: (row) => {
        const href = getLinkedHref(row.linkedEntity);
        return (
          <div className="space-y-0.5">
            <Badge variant="outline">{row.type}</Badge>
            {href && (
              <div>
                <Link href={href} className="font-mono text-xs text-primary hover:underline">
                  {row.linkedEntity.kind} #{row.linkedEntity.id}
                </Link>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'paymentDirection',
      header: 'Direction',
      sortable: true,
      render: (row) => (
        <Badge
          variant={row.paymentDirection === 'Incoming' ? 'success' : 'warning'}
          className="gap-1"
        >
          {row.paymentDirection === 'Incoming' ? (
            <ArrowDownLeft className="h-3 w-3" />
          ) : (
            <ArrowUpRight className="h-3 w-3" />
          )}
          {row.paymentDirection}
        </Badge>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Method / Ref',
      sortable: true,
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium">{row.paymentMethod}</p>
          {row.referenceNumber && (
            <p className="font-mono text-muted-foreground">{row.referenceNumber}</p>
          )}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      sortable: true,
      render: (row) => <span className="font-mono font-semibold">{formatCurrency(row.amount)}</span>,
    },
    {
      key: 'employeeName',
      header: 'Recorded By',
      render: (row) => <span className="text-xs text-muted-foreground">{row.employeeName}</span>,
    },
  ];

  const expenseColumns: DataTableColumn<ExpenseRecord>[] = [
    {
      key: 'expenseDate',
      header: 'Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.expenseDate ? row.expenseDate.slice(0, 10) : '—'}
        </span>
      ),
    },
    {
      key: 'expenseCategory',
      header: 'Category',
      sortable: true,
      render: (row) => <Badge variant="secondary">{row.expenseCategory}</Badge>,
    },
    {
      key: 'description',
      header: 'Description / Ref',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{row.description ?? 'No description'}</p>
          {row.referenceNumber && (
            <p className="font-mono text-muted-foreground">Ref: {row.referenceNumber}</p>
          )}
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Method',
      sortable: true,
      render: (row) => <span className="text-xs">{row.paymentMethod ?? '—'}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      sortable: true,
      render: (row) => <span className="font-mono font-semibold">{formatCurrency(row.amount)}</span>,
    },
    {
      key: 'employeeName',
      header: 'Employee',
      render: (row) => <span className="text-xs text-muted-foreground">{row.employeeName}</span>,
    },
  ];

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteExpenseMutation.mutateAsync(deleteTarget.expenseId);
      toast.success(`Expense #${deleteTarget.expenseId} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete expense');
    }
  };

  const handleConfirmDeletePayment = async () => {
    if (!deletePaymentTarget) return;
    try {
      await deletePaymentMutation.mutateAsync(deletePaymentTarget.paymentId);
      toast.success(`Payment #${deletePaymentTarget.paymentId} deleted`);
      setDeletePaymentTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete payment');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance, Payments & Expenses"
        description="Unified payment ledger, operating expenses, cash flow chart, and estimated net profit."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Finance from date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPayPage(1);
                setExpPage(1);
              }}
              className="h-9 w-36"
            />
            <Input
              aria-label="Finance to date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPayPage(1);
                setExpPage(1);
              }}
              className="h-9 w-36"
            />
            <Button variant="outline" onClick={() => setOtherPayOpen(true)}>
              <Plus className="h-4 w-4" />
              Other Payment
            </Button>
            <Button
              onClick={() => {
                setEditingExpense(null);
                setExpenseOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Expense
            </Button>
          </div>
        }
      />

      {/* Profit Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Confirmed Sales Revenue"
          value={formatCurrency(profit?.salesRevenue ?? 0)}
          helper={`Est. COGS: ${formatCurrency(profit?.estimatedCogs ?? 0)}`}
          icon={Receipt}
          loading={profitQuery.isLoading}
          index={0}
        />
        <StatCard
          title="Est. Gross Profit (Sales)"
          value={formatCurrency(profit?.estimatedGrossProfit ?? 0)}
          helper="Estimated via latest PurchaseDetail UnitCost"
          icon={TrendingUp}
          loading={profitQuery.isLoading}
          index={1}
        />
        <StatCard
          title="Completed Service Income"
          value={formatCurrency(profit?.completedServiceIncome ?? 0)}
          helper={`Collected: ${formatCurrency(profit?.collectedServicePayments ?? 0)}`}
          icon={Banknote}
          loading={profitQuery.isLoading}
          index={2}
        />
        <StatCard
          title="Estimated Net Profit"
          value={formatCurrency(profit?.estimatedNetProfit ?? 0)}
          helper={`Expenses: ${formatCurrency(profit?.totalExpenses ?? 0)}`}
          icon={Wallet}
          loading={profitQuery.isLoading}
          index={3}
        />
      </div>

      {/* Cash Flow Chart */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Cash Flow</CardTitle>
            <CardDescription>
              Incoming payments vs Outgoing payments &amp; operating expenses · Net:{' '}
              <span className="font-mono font-semibold text-foreground">
                {formatCurrency(cashFlow?.totals.netCashFlow ?? 0)}
              </span>
            </CardDescription>
          </div>
          <div className="inline-flex rounded-md border border-border bg-card p-0.5">
            <Button
              size="sm"
              variant={groupBy === 'month' ? 'default' : 'ghost'}
              onClick={() => setGroupBy('month')}
            >
              Monthly
            </Button>
            <Button
              size="sm"
              variant={groupBy === 'day' ? 'default' : 'ghost'}
              onClick={() => setGroupBy('day')}
            >
              Daily
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {(cashFlow?.series.length ?? 0) === 0 ? (
            <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No payment or expense cash flows recorded in this period yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashFlow?.series ?? []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="period" fontSize={12} />
                  <YAxis fontSize={12} />
                  <RechartsTooltip
                    formatter={(val) => formatCurrency(Number(val ?? 0))}
                  />
                  <Legend />
                  <Bar dataKey="cashIn" name="Cash In" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalCashOut" name="Cash Out" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ledger vs Expenses Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        <Button
          size="sm"
          variant={activeTab === 'payments' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('payments')}
        >
          Payments Ledger
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'expenses' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('expenses')}
        >
          Operating Expenses
        </Button>
      </div>

      {activeTab === 'payments' && (
        <DataTable<PaymentRecord>
          columns={paymentColumns}
          data={paymentsQuery.data?.items ?? []}
          loading={paymentsQuery.isLoading}
          error={paymentsQuery.error?.message ?? null}
          onRetry={() => void paymentsQuery.refetch()}
          rowKey={(row) => row.paymentId}
          search={paySearch}
          onSearchChange={(val) => {
            setPaySearch(val);
            setPayPage(1);
          }}
          searchPlaceholder="Search reference #, employee or payment type..."
          sort={paySort}
          onSortChange={setPaySort}
          page={payPage}
          pageSize={20}
          total={paymentsQuery.data?.pagination.total ?? 0}
          onPageChange={setPayPage}
          emptyTitle="No payments recorded"
          emptyDescription="Sale, Purchase, Service payments and standalone Other payments appear here automatically."
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter payment type"
                value={payType}
                onChange={(e) => {
                  setPayType(e.target.value);
                  setPayPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All types</option>
                {PAYMENT_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter payment direction"
                value={payDirection}
                onChange={(e) => {
                  setPayDirection(e.target.value);
                  setPayPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All directions</option>
                {PAYMENT_DIRECTION_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter payment method"
                value={payMethod}
                onChange={(e) => {
                  setPayMethod(e.target.value);
                  setPayPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All methods</option>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          }
          rowActions={(row) => (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit payment ${row.paymentId}`}
                onClick={() => setEditingPayment(row)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              {row.type === 'Other' && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete payment ${row.paymentId}`}
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeletePaymentTarget(row)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        />
      )}

      {activeTab === 'expenses' && (
        <div className="space-y-4">
          {/* Category Chips */}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={expCategory === '' ? 'default' : 'outline'}
              onClick={() => {
                setExpCategory('');
                setExpPage(1);
              }}
            >
              All ({formatCurrency(profit?.totalExpenses ?? 0)})
            </Button>
            {EXPENSE_CATEGORY_OPTIONS.map((cat) => {
              const catStat = profit?.expenseByCategory.find((c) => c.expenseCategory === cat);
              return (
                <Button
                  key={cat}
                  size="sm"
                  variant={expCategory === cat ? 'default' : 'outline'}
                  onClick={() => {
                    setExpCategory(cat);
                    setExpPage(1);
                  }}
                >
                  {cat} ({formatCurrency(catStat?.totalAmount ?? 0)})
                </Button>
              );
            })}
          </div>

          <DataTable<ExpenseRecord>
            columns={expenseColumns}
            data={expensesQuery.data?.items ?? []}
            loading={expensesQuery.isLoading}
            error={expensesQuery.error?.message ?? null}
            onRetry={() => void expensesQuery.refetch()}
            rowKey={(row) => row.expenseId}
            search={expSearch}
            onSearchChange={(val) => {
              setExpSearch(val);
              setExpPage(1);
            }}
            searchPlaceholder="Search description or bill reference..."
            sort={expSort}
            onSortChange={setExpSort}
            page={expPage}
            pageSize={20}
            total={expensesQuery.data?.pagination.total ?? 0}
            onPageChange={setExpPage}
            emptyTitle="No expenses recorded"
            emptyDescription="Click New Expense to record shop rent, utilities, transport, salaries, or maintenance."
            filters={
              <select
                aria-label="Filter expense method"
                value={expMethod}
                onChange={(e) => {
                  setExpMethod(e.target.value);
                  setExpPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All methods</option>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            }
            rowActions={(row) => (
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit expense ${row.expenseId}`}
                  onClick={() => {
                    setEditingExpense(row);
                    setExpenseOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete expense ${row.expenseId}`}
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleteTarget(row)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            )}
          />
        </div>
      )}

      <CreateOtherPaymentDialog open={otherPayOpen} onOpenChange={setOtherPayOpen} />

      <EditPaymentDialog
        payment={editingPayment}
        onClose={() => setEditingPayment(null)}
      />

      <ExpenseFormDialog
        open={expenseOpen}
        onOpenChange={setExpenseOpen}
        editingExpense={editingExpense}
      />

      <ConfirmDialog
        open={Boolean(deletePaymentTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletePaymentTarget(null);
        }}
        title={`Delete Payment #${deletePaymentTarget?.paymentId ?? ''}`}
        description={`Are you sure you want to delete this standalone ${deletePaymentTarget?.paymentDirection ?? ''} payment of ${formatCurrency(deletePaymentTarget?.amount ?? 0)}?`}
        confirmLabel="Delete Payment"
        variant="destructive"
        loading={deletePaymentMutation.isPending}
        onConfirm={() => void handleConfirmDeletePayment()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete Expense #${deleteTarget?.expenseId ?? ''}`}
        description={`Are you sure you want to remove this ${deleteTarget?.expenseCategory ?? ''} expense of ${formatCurrency(deleteTarget?.amount ?? 0)}?`}
        confirmLabel="Delete Expense"
        variant="destructive"
        loading={deleteExpenseMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
