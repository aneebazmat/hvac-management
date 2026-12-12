'use client';

import * as React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  History,
  Package,
  Pencil,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useBrands, useCategories, useProducts } from '@/hooks/use-catalog';
import { useEmployees } from '@/hooks/use-employees';
import { useWarehouses } from '@/hooks/use-supply';
import {
  useInventory,
  useProductUnits,
  useStockMovements,
} from '@/hooks/use-inventory';
import {
  MOVEMENT_TYPE_OPTIONS,
  UNIT_STATUS_OPTIONS,
} from '@/lib/validations/inventory';
import type {
  InventoryRecord,
  MovementType,
  ProductUnitRecord,
  StockMovementRecord,
  UnitStatus,
} from '@/types/inventory';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { formatCurrency } from '@/lib/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import {
  AdjustStockDialog,
  MinStockDialog,
  TransferStockDialog,
} from '@/components/inventory/stock-dialogs';
import {
  CreateProductUnitDialog,
  EditProductUnitDialog,
  ProductUnitDetailSheet,
} from '@/components/inventory/product-unit-dialogs';

type InventoryTab = 'stock' | 'movements' | 'units';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function InventoryPage() {
  const { user } = useAuth();
  const canWrite = rbac.canWriteWarehousesInventory(user?.roleName);
  const canReadEmployees = rbac.canReadEmployees(user?.roleName);
  const [activeTab, setActiveTab] = React.useState<InventoryTab>('stock');

  // Stock Levels state
  const [stockPage, setStockPage] = React.useState(1);
  const [stockSearch, setStockSearch] = React.useState('');
  const [stockSort, setStockSort] = React.useState('lastUpdatedAt:desc');
  const [warehouseFilter, setWarehouseFilter] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('');
  const [brandFilter, setBrandFilter] = React.useState('');
  const [lowStockOnly, setLowStockOnly] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('lowStockOnly') === 'true') {
      setActiveTab('stock');
      setLowStockOnly(true);
      setStockPage(1);
    }
  }, []);

  // Stock Movements state
  const [mvPage, setMvPage] = React.useState(1);
  const [mvSearch, setMvSearch] = React.useState('');
  const [mvSort, setMvSort] = React.useState('movementDate:desc');
  const [mvWarehouseFilter, setMvWarehouseFilter] = React.useState('');
  const [mvTypeFilter, setMvTypeFilter] = React.useState('');

  // Product Units state
  const [unitPage, setUnitPage] = React.useState(1);
  const [unitSearch, setUnitSearch] = React.useState('');
  const [unitSort, setUnitSort] = React.useState('productUnitId:desc');
  const [unitStatusFilter, setUnitStatusFilter] = React.useState('');
  const [unitProductFilter, setUnitProductFilter] = React.useState('');

  // Dialogs / drawers state
  const [adjustOpen, setAdjustOpen] = React.useState(false);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [prefillRow, setPrefillRow] = React.useState<InventoryRecord | null>(null);
  const [minStockTarget, setMinStockTarget] = React.useState<InventoryRecord | null>(null);

  const [createUnitOpen, setCreateUnitOpen] = React.useState(false);
  const [editUnitTarget, setEditUnitTarget] = React.useState<ProductUnitRecord | null>(null);
  const [detailUnitId, setDetailUnitId] = React.useState<number | null>(null);

  // Shared lookup lists for filters and dialogs (deferred until active/open)
  const needStockDialogs = adjustOpen || transferOpen;
  const warehousesLookup = useWarehouses({ pageSize: 100 });
  const brandsLookup = useBrands({ pageSize: 100 }, activeTab === 'stock');
  const categoriesLookup = useCategories({ pageSize: 100 }, activeTab === 'stock');
  const productsLookup = useProducts({ pageSize: 100 }, needStockDialogs);
  const serialProductsLookup = useProducts(
    { pageSize: 100, isSerialTracked: true, isActive: true },
    activeTab === 'units' || createUnitOpen,
  );
  const employeesLookup = useEmployees(
    { pageSize: 100, isActive: true },
    needStockDialogs && canReadEmployees,
  );

  const warehouses = warehousesLookup.data?.items ?? [];
  const brands = brandsLookup.data?.items ?? [];
  const categories = categoriesLookup.data?.items ?? [];
  const products = productsLookup.data?.items ?? [];
  const serialTrackedProducts = serialProductsLookup.data?.items ?? [];
  const employees =
    employeesLookup.data?.items && employeesLookup.data.items.length > 0
      ? employeesLookup.data.items
      : user
        ? [user]
        : [];

  const inventoryQuery = useInventory(
    {
      page: stockPage,
      pageSize: 20,
      search: stockSearch || undefined,
      sort: stockSort || undefined,
      warehouseId: warehouseFilter ? Number(warehouseFilter) : undefined,
      categoryId: categoryFilter ? Number(categoryFilter) : undefined,
      brandId: brandFilter ? Number(brandFilter) : undefined,
      lowStockOnly: lowStockOnly ? true : undefined,
    },
    activeTab === 'stock',
  );

  const movementsQuery = useStockMovements(
    {
      page: mvPage,
      pageSize: 20,
      search: mvSearch || undefined,
      sort: mvSort || undefined,
      warehouseId: mvWarehouseFilter ? Number(mvWarehouseFilter) : undefined,
      movementType: (mvTypeFilter as MovementType) || undefined,
    },
    activeTab === 'movements',
  );

  const unitsQuery = useProductUnits(
    {
      page: unitPage,
      pageSize: 20,
      search: unitSearch || undefined,
      sort: unitSort || undefined,
      unitStatus: (unitStatusFilter as UnitStatus) || undefined,
      productId: unitProductFilter ? Number(unitProductFilter) : undefined,
    },
    activeTab === 'units',
  );

  const inventoryColumns: DataTableColumn<InventoryRecord>[] = [
    {
      key: 'productName',
      header: 'Product',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.productName}</p>
          <p className="text-xs text-muted-foreground">
            {row.brandName} · {row.categoryName}
            {row.model ? ` · ${row.model}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'warehouseName',
      header: 'Warehouse',
      sortable: true,
      render: (row) => <span className="font-medium">{row.warehouseName}</span>,
    },
    {
      key: 'quantity',
      header: 'On Hand',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold">{row.quantity}</span>
          <span className="text-xs text-muted-foreground">{row.unitOfMeasure}</span>
          {row.isLowStock && (
            <Badge variant="warning" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              Low
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'minStockQuantity',
      header: 'Min Threshold',
      sortable: true,
      render: (row) => <span className="font-mono">{row.minStockQuantity}</span>,
    },
    {
      key: 'retailPrice',
      header: 'Retail Price',
      render: (row) => <span className="font-mono text-xs">{formatCurrency(row.retailPrice)}</span>,
    },
    {
      key: 'lastUpdatedAt',
      header: 'Updated',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.lastUpdatedAt ? row.lastUpdatedAt.slice(0, 10) : '—'}
        </span>
      ),
    },
  ];

  const movementColumns: DataTableColumn<StockMovementRecord>[] = [
    {
      key: 'movementDate',
      header: 'Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.movementDate.slice(0, 16).replace('T', ' ')}
        </span>
      ),
    },
    {
      key: 'movementType',
      header: 'Type',
      sortable: true,
      render: (row) => <StatusBadge status={row.movementType} />,
    },
    {
      key: 'productName',
      header: 'Product',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium">{row.productName}</p>
          {row.model && <p className="text-xs text-muted-foreground">{row.model}</p>}
        </div>
      ),
    },
    {
      key: 'warehouseName',
      header: 'Warehouse',
      sortable: true,
      render: (row) => <span>{row.warehouseName}</span>,
    },
    {
      key: 'quantity',
      header: 'Qty',
      sortable: true,
      render: (row) => <span className="font-mono font-semibold">{row.quantity}</span>,
    },
    {
      key: 'causeType',
      header: 'Cause / Employee',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium">{row.causeType ?? 'System'}</p>
          <p className="text-muted-foreground">{row.employeeName}</p>
        </div>
      ),
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: (row) => (
        <span className="text-xs text-muted-foreground">{row.remarks ?? '—'}</span>
      ),
    },
  ];

  const unitColumns: DataTableColumn<ProductUnitRecord>[] = [
    {
      key: 'serialNumber',
      header: 'Serial Number',
      sortable: true,
      render: (row) => (
        <button
          type="button"
          className="font-mono font-semibold text-primary hover:underline"
          onClick={() => setDetailUnitId(row.productUnitId)}
        >
          {row.serialNumber}
        </button>
      ),
    },
    {
      key: 'productName',
      header: 'Product',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium">{row.productName}</p>
          <p className="text-xs text-muted-foreground">
            {row.brandName} · {row.categoryName}
          </p>
        </div>
      ),
    },
    {
      key: 'unitStatus',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.unitStatus} />,
    },
    {
      key: 'warrantyEndDate',
      header: 'Warranty',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.warrantyStartDate || row.warrantyEndDate
            ? `${row.warrantyStartDate?.slice(0, 10) ?? '—'} -> ${row.warrantyEndDate?.slice(0, 10) ?? '—'}`
            : 'No warranty set'}
        </span>
      ),
    },
    {
      key: 'isPurchasedUnit',
      header: 'Origin',
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.isPurchasedUnit ? 'Purchased' : 'Manual / Refurbished'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Serial Units"
        description="Stock levels, adjustments, warehouse transfers, and serial units."
        actions={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPrefillRow(null);
                  setTransferOpen(true);
                }}
              >
                <ArrowLeftRight className="h-4 w-4" />
                Transfer Stock
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setPrefillRow(null);
                  setAdjustOpen(true);
                }}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Adjust Stock
              </Button>
              <Button onClick={() => setCreateUnitOpen(true)}>
                <Plus className="h-4 w-4" />
                Register Serial Unit
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        <Button
          variant={activeTab === 'stock' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('stock')}
        >
          <Package className="h-4 w-4" />
          Stock Levels
        </Button>
        <Button
          variant={activeTab === 'movements' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('movements')}
        >
          <History className="h-4 w-4" />
          Movement History
        </Button>
        <Button
          variant={activeTab === 'units' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('units')}
        >
          <Barcode className="h-4 w-4" />
          Serial Units
        </Button>
      </div>

      {activeTab === 'stock' && (
        <DataTable<InventoryRecord>
          columns={inventoryColumns}
          data={inventoryQuery.data?.items ?? []}
          loading={inventoryQuery.isLoading}
          error={inventoryQuery.error?.message ?? null}
          onRetry={() => void inventoryQuery.refetch()}
          rowKey={(row) => row.inventoryId}
          search={stockSearch}
          onSearchChange={(val) => {
            setStockSearch(val);
            setStockPage(1);
          }}
          searchPlaceholder="Search product, model, brand or warehouse..."
          sort={stockSort}
          onSortChange={setStockSort}
          page={stockPage}
          pageSize={20}
          total={inventoryQuery.data?.pagination.total ?? 0}
          onPageChange={setStockPage}
          emptyTitle="No inventory records found"
          emptyDescription="Adjust stock or record a purchase to populate warehouse inventory."
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by warehouse"
                value={warehouseFilter}
                onChange={(e) => {
                  setWarehouseFilter(e.target.value);
                  setStockPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All warehouses</option>
                {warehouses.map((w) => (
                  <option key={w.warehouseId} value={w.warehouseId}>
                    {w.warehouseName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setStockPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.categoryName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by brand"
                value={brandFilter}
                onChange={(e) => {
                  setBrandFilter(e.target.value);
                  setStockPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b.brandId} value={b.brandId}>
                    {b.brandName}
                  </option>
                ))}
              </select>

              <Button
                type="button"
                size="sm"
                variant={lowStockOnly ? 'default' : 'outline'}
                onClick={() => {
                  setLowStockOnly((prev) => !prev);
                  setStockPage(1);
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Low Stock Only
              </Button>
            </div>
          }
          rowActions={
            canWrite
              ? (row) => (
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMinStockTarget(row)}
                      title="Edit minimum stock threshold"
                    >
                      Min Stock
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPrefillRow(row);
                        setAdjustOpen(true);
                      }}
                    >
                      Adjust
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPrefillRow(row);
                        setTransferOpen(true);
                      }}
                    >
                      Transfer
                    </Button>
                  </div>
                )
              : undefined
          }
        />
      )}

      {activeTab === 'movements' && (
        <DataTable<StockMovementRecord>
          columns={movementColumns}
          data={movementsQuery.data?.items ?? []}
          loading={movementsQuery.isLoading}
          error={movementsQuery.error?.message ?? null}
          onRetry={() => void movementsQuery.refetch()}
          rowKey={(row) => row.movementId}
          search={mvSearch}
          onSearchChange={(val) => {
            setMvSearch(val);
            setMvPage(1);
          }}
          searchPlaceholder="Search product, warehouse or remarks..."
          sort={mvSort}
          onSortChange={setMvSort}
          page={mvPage}
          pageSize={20}
          total={movementsQuery.data?.pagination.total ?? 0}
          onPageChange={setMvPage}
          emptyTitle="No stock movements recorded"
          emptyDescription="Adjustments, transfers, purchases, and sales appear here automatically."
          filters={
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter movement warehouse"
                value={mvWarehouseFilter}
                onChange={(e) => {
                  setMvWarehouseFilter(e.target.value);
                  setMvPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All warehouses</option>
                {warehouses.map((w) => (
                  <option key={w.warehouseId} value={w.warehouseId}>
                    {w.warehouseName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter movement type"
                value={mvTypeFilter}
                onChange={(e) => {
                  setMvTypeFilter(e.target.value);
                  setMvPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All movement types</option>
                {MOVEMENT_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          }
        />
      )}

      {activeTab === 'units' && (
        <DataTable<ProductUnitRecord>
          columns={unitColumns}
          data={unitsQuery.data?.items ?? []}
          loading={unitsQuery.isLoading}
          error={unitsQuery.error?.message ?? null}
          onRetry={() => void unitsQuery.refetch()}
          rowKey={(row) => row.productUnitId}
          search={unitSearch}
          onSearchChange={(val) => {
            setUnitSearch(val);
            setUnitPage(1);
          }}
          searchPlaceholder="Search serial number, product or model..."
          sort={unitSort}
          onSortChange={setUnitSort}
          page={unitPage}
          pageSize={20}
          total={unitsQuery.data?.pagination.total ?? 0}
          onPageChange={setUnitPage}
          emptyTitle="No serial units found"
          emptyDescription="Register serial numbers for tracked ACs and appliances."
          filters={
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter unit status"
                value={unitStatusFilter}
                onChange={(e) => {
                  setUnitStatusFilter(e.target.value);
                  setUnitPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All statuses</option>
                {UNIT_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter unit product"
                value={unitProductFilter}
                onChange={(e) => {
                  setUnitProductFilter(e.target.value);
                  setUnitPage(1);
                }}
                className={SELECT_CLASS}
              >
                <option value="">All serial products</option>
                {serialTrackedProducts.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.productName}
                  </option>
                ))}
              </select>
            </div>
          }
          rowActions={(row) => (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDetailUnitId(row.productUnitId)}
              >
                Inspect
              </Button>
              {canWrite && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditUnitTarget(row)}
                  aria-label={`Edit ${row.serialNumber}`}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        />
      )}

      <AdjustStockDialog
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        warehouses={warehouses}
        products={products}
        employees={employees}
        initialRow={prefillRow}
      />

      <TransferStockDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        warehouses={warehouses}
        products={products}
        employees={employees}
        initialRow={prefillRow}
      />

      <MinStockDialog target={minStockTarget} onClose={() => setMinStockTarget(null)} />

      <CreateProductUnitDialog
        open={createUnitOpen}
        onOpenChange={setCreateUnitOpen}
        serialTrackedProducts={serialTrackedProducts}
      />

      <EditProductUnitDialog unit={editUnitTarget} onClose={() => setEditUnitTarget(null)} />

      <ProductUnitDetailSheet
        unitId={detailUnitId}
        onClose={() => setDetailUnitId(null)}
        onEdit={(u) => setEditUnitTarget(u)}
      />
    </div>
  );
}
