import { BusinessRuleError, ConflictError, NotFoundError } from '../../utils/appError';
import type { AuthUser } from '../../types/api.types';
import { buildPaginationMeta, type PaginationMeta } from '../../utils/pagination';
import { resolveResponsibleEmployeeId } from '../inventory/inventory.helper';
import * as repo from './purchases.repository';
import type {
  CancelPurchaseInput,
  CreatePurchaseInput,
  PaymentMethod,
  PurchaseListQuery,
  PurchaseStatus,
  RecordPurchasePaymentInput,
  UpdatePurchaseInput,
} from './purchases.schema';

export interface PurchaseDto {
  purchaseId: number;
  supplierId: number;
  supplierName: string;
  warehouseId: number;
  warehouseName: string;
  employeeId: number;
  employeeName: string;
  purchaseDate: Date;
  supplierInvoiceNumber: string | null;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: PurchaseStatus;
  remarks: string | null;
  createdAt: Date;
}

export interface PurchaseLineDto {
  purchaseDetailId: number;
  purchaseId: number;
  productId: number;
  productName: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  unitOfMeasure: string;
  isSerialTracked: boolean;
  quantity: number;
  unitCost: number;
  subtotal: number;
  serialUnits: Array<{
    productUnitId: number;
    serialNumber: string;
    unitStatus: string;
  }>;
}

export interface PurchasePaymentDto {
  paymentId: number;
  purchaseId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDirection: string;
  paymentDate: Date;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
}

export interface PurchaseDetailDto extends PurchaseDto {
  lines: PurchaseLineDto[];
  payments: PurchasePaymentDto[];
}

export interface SupplierPayableDto {
  supplierId: number;
  supplierName: string;
  phone: string;
  isActive: boolean;
  purchaseCount: number;
  totalPurchased: number;
  totalPaid: number;
  totalDue: number;
}

function mapPurchaseHeader(row: repo.PurchaseHeaderRow): PurchaseDto {
  return {
    purchaseId: row.PurchaseId,
    supplierId: row.SupplierId,
    supplierName: row.SupplierName,
    warehouseId: row.WarehouseId,
    warehouseName: row.WarehouseName,
    employeeId: row.EmployeeId,
    employeeName: row.EmployeeName,
    purchaseDate: row.PurchaseDate,
    supplierInvoiceNumber: row.SupplierInvoiceNumber,
    totalAmount: Number(row.TotalAmount),
    paidAmount: Number(row.PaidAmount),
    dueAmount: Number(row.DueAmount),
    status: row.Status,
    remarks: row.Remarks,
    createdAt: row.CreatedAt,
  };
}

export async function listPurchases(
  filters: PurchaseListQuery,
): Promise<{ items: PurchaseDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listPurchases(filters);
  return {
    items: items.map(mapPurchaseHeader),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function getPurchaseById(
  purchaseId: number,
  actor?: AuthUser,
): Promise<PurchaseDetailDto> {
  const header = await repo.findPurchaseHeaderById(purchaseId);
  if (!header) {
    throw new NotFoundError(`Purchase ${purchaseId} not found`);
  }

  const [lines, units, payments] = await Promise.all([
    repo.listPurchaseLines(purchaseId),
    repo.listPurchasedUnits(purchaseId),
    repo.listPurchasePayments(purchaseId),
  ]);

  const unitsByDetail = new Map<
    number,
    Array<{ productUnitId: number; serialNumber: string; unitStatus: string }>
  >();
  for (const unit of units) {
    const bucket = unitsByDetail.get(unit.PurchaseDetailId) ?? [];
    bucket.push({
      productUnitId: unit.ProductUnitId,
      serialNumber: unit.SerialNumber,
      unitStatus: unit.UnitStatus,
    });
    unitsByDetail.set(unit.PurchaseDetailId, bucket);
  }

  return {
    ...mapPurchaseHeader(header),
    lines: lines.map((line) => ({
      purchaseDetailId: line.PurchaseDetailId,
      purchaseId: line.PurchaseId,
      productId: line.ProductId,
      productName: line.ProductName,
      model: line.Model,
      brandName: line.BrandName,
      categoryName: line.CategoryName,
      unitOfMeasure: line.UnitOfMeasure,
      isSerialTracked: Boolean(line.IsSerialTracked),
      quantity: line.Quantity,
      unitCost: Number(line.UnitCost),
      subtotal: Number(line.Subtotal),
      serialUnits: unitsByDetail.get(line.PurchaseDetailId) ?? [],
    })),
    payments:
      actor?.role === 'InventoryStaff'
        ? []
        : payments.map((p) => ({
            paymentId: p.PaymentId,
            purchaseId: p.PurchaseId,
            amount: Number(p.Amount),
            paymentMethod: p.PaymentMethod,
            paymentDirection: p.PaymentDirection,
            paymentDate: p.PaymentDate,
            employeeResponsibleId: p.EmployeeResponsibleId,
            employeeName: p.EmployeeName,
            referenceNumber: p.ReferenceNumber,
          })),
  };
}

export async function createPurchase(
  input: CreatePurchaseInput,
  authenticatedEmployeeId?: number | null,
): Promise<PurchaseDetailDto> {
  const uniqueProductIds = Array.from(new Set(input.lines.map((l) => l.productId)));
  const productMetas = await repo.getProductsTrackingMeta(uniqueProductIds);
  const metaMap = new Map(productMetas.map((m) => [m.ProductId, m]));

  for (const line of input.lines) {
    const meta = metaMap.get(line.productId);
    if (!meta) {
      throw new NotFoundError(`Product ${line.productId} not found`);
    }
    if (!meta.IsActive) {
      throw new BusinessRuleError(`Product "${meta.ProductName}" is inactive and cannot be purchased.`);
    }
    const serialCount = line.serialNumbers?.length ?? 0;
    if (meta.IsSerialTracked && serialCount !== line.quantity) {
      throw new BusinessRuleError(
        `Product "${meta.ProductName}" is serial-tracked: expected ${line.quantity} serial number(s), got ${serialCount}.`,
      );
    }
    if (!meta.IsSerialTracked && serialCount > 0) {
      throw new BusinessRuleError(
        `Product "${meta.ProductName}" is not serial-tracked and cannot receive serial numbers.`,
      );
    }
  }

  const employeeId = await resolveResponsibleEmployeeId(
    input.employeeId,
    authenticatedEmployeeId,
    ['Administrator', 'Manager', 'InventoryStaff'],
  );

  const linesJson = JSON.stringify(
    input.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      unitCost: line.unitCost,
      serialNumbers: line.serialNumbers ?? [],
    })),
  );

  const created = await repo.callSpCreatePurchase({
    supplierId: input.supplierId,
    warehouseId: input.warehouseId,
    employeeId,
    purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : null,
    supplierInvoiceNumber: input.supplierInvoiceNumber?.trim()
      ? input.supplierInvoiceNumber.trim()
      : null,
    remarks: input.remarks?.trim() ? input.remarks.trim() : null,
    linesJson,
  });

  return getPurchaseById(created.PurchaseId);
}

export async function updatePurchase(
  purchaseId: number,
  input: UpdatePurchaseInput,
): Promise<PurchaseDetailDto> {
  const existing = await repo.findPurchaseHeaderById(purchaseId);
  if (!existing) {
    throw new NotFoundError(`Purchase ${purchaseId} not found`);
  }
  if (existing.Status === 'Cancelled') {
    throw new ConflictError('Cannot edit a Cancelled purchase order.');
  }

  await repo.updatePurchaseMetadata(purchaseId, {
    purchaseDate: input.purchaseDate !== undefined ? (input.purchaseDate ? new Date(input.purchaseDate) : null) : undefined,
    supplierInvoiceNumber:
      input.supplierInvoiceNumber !== undefined
        ? input.supplierInvoiceNumber?.trim()
          ? input.supplierInvoiceNumber.trim()
          : null
        : undefined,
    remarks:
      input.remarks !== undefined
        ? input.remarks?.trim()
          ? input.remarks.trim()
          : null
        : undefined,
  });

  return getPurchaseById(purchaseId);
}

export async function recordPurchasePayment(
  purchaseId: number,
  input: RecordPurchasePaymentInput,
  authenticatedEmployeeId?: number | null,
): Promise<{
  payment: {
    paymentId: number;
    amount: number;
    paidAmount: number;
    dueAmount: number;
    status: PurchaseStatus;
    paymentDate: Date;
  };
  purchase: PurchaseDetailDto;
}> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Administrator', 'Manager'],
  );

  const spResult = await repo.callSpRecordPurchasePayment({
    purchaseId,
    amount: input.amount,
    paymentMethod: input.paymentMethod,
    employeeResponsibleId,
    paymentDate: input.paymentDate ? new Date(input.paymentDate) : null,
    referenceNumber: input.referenceNumber?.trim() ? input.referenceNumber.trim() : null,
  });

  const purchase = await getPurchaseById(purchaseId);

  return {
    payment: {
      paymentId: spResult.PaymentId,
      amount: Number(spResult.Amount),
      paidAmount: Number(spResult.PaidAmount),
      dueAmount: Number(spResult.DueAmount),
      status: spResult.ComputedStatus,
      paymentDate: spResult.PaymentDate,
    },
    purchase,
  };
}

export async function cancelPurchase(
  purchaseId: number,
  input: CancelPurchaseInput,
  authenticatedEmployeeId?: number | null,
): Promise<PurchaseDetailDto> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Administrator', 'Manager'],
  );

  await repo.callSpCancelPurchase({
    purchaseId,
    employeeResponsibleId,
    reason: input.reason?.trim() ? input.reason.trim() : null,
  });

  return getPurchaseById(purchaseId);
}

export async function listSupplierPayables(): Promise<SupplierPayableDto[]> {
  const rows = await repo.listSupplierPayables();
  return rows.map((r) => ({
    supplierId: r.SupplierId,
    supplierName: r.SupplierName,
    phone: r.Phone,
    isActive: Boolean(r.IsActive),
    purchaseCount: r.PurchaseCount,
    totalPurchased: Number(r.TotalPurchased),
    totalPaid: Number(r.TotalPaid),
    totalDue: Number(r.TotalDue),
  }));
}
