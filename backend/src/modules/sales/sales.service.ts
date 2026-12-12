import { env } from '../../config/env';
import { BusinessRuleError, ConflictError, NotFoundError, ValidationError } from '../../utils/appError';
import type { AuthUser } from '../../types/api.types';
import { buildPaginationMeta, type PaginationMeta } from '../../utils/pagination';
import { resolveResponsibleEmployeeId } from '../inventory/inventory.helper';
import * as repo from './sales.repository';
import type {
  CancelSaleInput,
  ConfirmSaleInput,
  CreateSaleInput,
  RecordSalePaymentInput,
  SaleListQuery,
  SalePaymentMethod,
  SaleStatus,
  SaleType,
  UpdateSaleInput,
} from './sales.schema';

export interface SaleDto {
  saleId: number;
  customerId: number;
  customerName: string;
  customerType: string;
  customerPhone: string | null;
  customerAddress: string | null;
  businessName: string | null;
  warehouseId: number;
  warehouseName: string;
  employeeId: number;
  employeeName: string;
  saleDate: Date;
  saleType: SaleType;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: repo.ComputedPaymentStatus;
  status: SaleStatus;
  remarks: string | null;
}

export interface SaleLineDto {
  saleDetailId: number;
  saleId: number;
  productId: number;
  productName: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  unitOfMeasure: string;
  isSerialTracked: boolean;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  soldUnits: Array<{
    productUnitId: number;
    serialNumber: string;
    unitStatus: string;
    warrantyStartDate: Date | null;
    warrantyEndDate: Date | null;
  }>;
}

export interface SalePaymentDto {
  paymentId: number;
  saleId: number;
  amount: number;
  paymentMethod: SalePaymentMethod;
  paymentDirection: string;
  paymentDate: Date;
  employeeResponsibleId: number;
  employeeName: string;
  referenceNumber: string | null;
}

export interface SaleDetailDto extends SaleDto {
  lines: SaleLineDto[];
  payments: SalePaymentDto[];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function mapSaleHeader(row: repo.SaleHeaderRow): SaleDto {
  return {
    saleId: row.SaleId,
    customerId: row.CustomerId,
    customerName: row.CustomerName,
    customerType: row.CustomerType,
    customerPhone: row.CustomerPhone,
    customerAddress: row.CustomerAddress,
    businessName: row.BusinessName,
    warehouseId: row.WarehouseId,
    warehouseName: row.WarehouseName,
    employeeId: row.EmployeeId,
    employeeName: row.EmployeeName,
    saleDate: row.SaleDate,
    saleType: row.SaleType,
    subtotal: Number(row.Subtotal),
    discountAmount: Number(row.DiscountAmount),
    taxAmount: Number(row.TaxAmount),
    totalAmount: Number(row.TotalAmount),
    paidAmount: Number(row.PaidAmount),
    dueAmount: Number(row.DueAmount),
    paymentStatus: row.PaymentStatus,
    status: row.Status,
    remarks: row.Remarks,
  };
}

async function prepareValidatedSalePayload(
  input: CreateSaleInput,
  authenticatedEmployeeId?: number | null,
): Promise<repo.PreparedSalePayload> {
  const [customer, warehouse] = await Promise.all([
    repo.getCustomerMeta(input.customerId),
    repo.getWarehouseMeta(input.warehouseId),
  ]);

  if (!customer) {
    throw new NotFoundError(`Customer ${input.customerId} not found`);
  }
  if (!customer.IsActive) {
    throw new BusinessRuleError('Cannot create or update a sale for an inactive customer.');
  }
  if (input.saleType === 'Wholesale' && customer.Type !== 'Wholesale') {
    throw new BusinessRuleError('Wholesale sales require a customer with Type = Wholesale.');
  }

  if (!warehouse) {
    throw new NotFoundError(`Warehouse ${input.warehouseId} not found`);
  }
  if (!warehouse.IsActive) {
    throw new BusinessRuleError('Cannot create or update a sale in an inactive warehouse.');
  }

  const productIds = Array.from(new Set(input.lines.map((l) => l.productId)));
  const productMetas = await repo.getProductsPricingMeta(productIds);
  const metaMap = new Map(productMetas.map((p) => [p.ProductId, p]));

  let subtotal = 0;
  const preparedLines = input.lines.map((line) => {
    const prod = metaMap.get(line.productId);
    if (!prod) {
      throw new NotFoundError(`Product ${line.productId} not found`);
    }
    if (!prod.IsActive) {
      throw new BusinessRuleError(`Product "${prod.ProductName}" is inactive and cannot be sold.`);
    }

    const defaultPrice =
      input.saleType === 'Wholesale' ? Number(prod.WholeSalePrice) : Number(prod.RetailPrice);
    const effectivePrice =
      line.unitPrice !== undefined ? roundMoney(line.unitPrice) : roundMoney(defaultPrice);
    const lineSubtotal = roundMoney(line.quantity * effectivePrice);
    subtotal = roundMoney(subtotal + lineSubtotal);

    return {
      productId: line.productId,
      quantity: line.quantity,
      unitPrice: effectivePrice,
      subtotal: lineSubtotal,
    };
  });

  const discountAmount = roundMoney(input.discountAmount ?? 0);
  const taxAmount =
    input.taxAmount !== undefined
      ? roundMoney(input.taxAmount)
      : roundMoney(subtotal * env.DEFAULT_TAX_RATE);
  const totalAmount = roundMoney(subtotal - discountAmount + taxAmount);

  if (totalAmount < 0) {
    throw new ValidationError('Sale TotalAmount cannot be negative after discount and tax.');
  }

  const employeeId = await resolveResponsibleEmployeeId(
    input.employeeId,
    authenticatedEmployeeId,
    ['Sales Staff', 'Manager', 'Administrator'],
  );

  return {
    customerId: input.customerId,
    warehouseId: input.warehouseId,
    employeeId,
    saleDate: input.saleDate ? new Date(input.saleDate) : new Date(),
    saleType: input.saleType,
    subtotal,
    discountAmount,
    taxAmount,
    totalAmount,
    remarks: input.remarks?.trim() ? input.remarks.trim() : null,
    lines: preparedLines,
  };
}

export async function listSales(
  filters: SaleListQuery,
): Promise<{ items: SaleDto[]; pagination: PaginationMeta }> {
  const { items, total } = await repo.listSales(filters);
  return {
    items: items.map(mapSaleHeader),
    pagination: buildPaginationMeta(filters.page, filters.pageSize, total),
  };
}

export async function getSaleById(saleId: number, actor?: AuthUser): Promise<SaleDetailDto> {
  const header = await repo.findSaleHeaderById(saleId);
  if (!header) {
    throw new NotFoundError(`Sale ${saleId} not found`);
  }

  const [lines, soldUnits, payments] = await Promise.all([
    repo.listSaleLines(saleId),
    repo.listSoldUnits(saleId),
    repo.listSalePayments(saleId),
  ]);

  const unitsByDetail = new Map<number, SaleLineDto['soldUnits']>();
  for (const u of soldUnits) {
    const bucket = unitsByDetail.get(u.SaleDetailId) ?? [];
    bucket.push({
      productUnitId: u.ProductUnitId,
      serialNumber: u.SerialNumber,
      unitStatus: u.UnitStatus,
      warrantyStartDate: u.WarrantyStartDate,
      warrantyEndDate: u.WarrantyEndDate,
    });
    unitsByDetail.set(u.SaleDetailId, bucket);
  }

  return {
    ...mapSaleHeader(header),
    lines: lines.map((l) => ({
      saleDetailId: l.SaleDetailId,
      saleId: l.SaleId,
      productId: l.ProductId,
      productName: l.ProductName,
      model: l.Model,
      brandName: l.BrandName,
      categoryName: l.CategoryName,
      unitOfMeasure: l.UnitOfMeasure,
      isSerialTracked: Boolean(l.IsSerialTracked),
      quantity: l.Quantity,
      unitPrice: Number(l.UnitPrice),
      subtotal: Number(l.Subtotal),
      soldUnits: unitsByDetail.get(l.SaleDetailId) ?? [],
    })),
    payments:
      actor?.role === 'InventoryStaff'
        ? []
        : payments.map((p) => ({
            paymentId: p.PaymentId,
            saleId: p.SaleId,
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

export async function createDraftSale(
  input: CreateSaleInput,
  authenticatedEmployeeId?: number | null,
): Promise<SaleDetailDto> {
  const prepared = await prepareValidatedSalePayload(input, authenticatedEmployeeId);
  const saleId = await repo.createDraftSaleTx(prepared);
  return getSaleById(saleId);
}

export async function updateDraftSale(
  saleId: number,
  input: UpdateSaleInput,
  authenticatedEmployeeId?: number | null,
): Promise<SaleDetailDto> {
  const existing = await repo.findSaleHeaderById(saleId);
  if (!existing) {
    throw new NotFoundError(`Sale ${saleId} not found`);
  }
  if (existing.Status !== 'Draft') {
    throw new BusinessRuleError('Only Draft sales can be edited.');
  }

  const prepared = await prepareValidatedSalePayload(input, authenticatedEmployeeId);
  await repo.replaceDraftSaleTx(saleId, prepared);
  return getSaleById(saleId);
}

export async function confirmSale(
  saleId: number,
  input: ConfirmSaleInput,
  authenticatedEmployeeId?: number | null,
): Promise<SaleDetailDto> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Sales Staff', 'Manager', 'Administrator'],
  );

  const flatSelections: Array<{
    saleDetailId: number;
    productUnitId: number;
    warrantyStartDate: string | null;
    warrantyEndDate: string | null;
  }> = [];

  for (const sel of input.serialSelections) {
    for (const unitId of sel.productUnitIds) {
      flatSelections.push({
        saleDetailId: sel.saleDetailId,
        productUnitId: unitId,
        warrantyStartDate: sel.warrantyStartDate ?? null,
        warrantyEndDate: sel.warrantyEndDate ?? null,
      });
    }
  }

  await repo.callSpConfirmSale({
    saleId,
    employeeResponsibleId,
    serialSelectionsJson: flatSelections.length > 0 ? JSON.stringify(flatSelections) : null,
  });

  return getSaleById(saleId);
}

export async function cancelSale(
  saleId: number,
  input: CancelSaleInput,
  authenticatedEmployeeId?: number | null,
): Promise<SaleDetailDto> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Sales Staff', 'Manager', 'Administrator'],
  );

  await repo.callSpCancelSale({
    saleId,
    employeeResponsibleId,
    reason: input.reason?.trim() ? input.reason.trim() : null,
  });

  return getSaleById(saleId);
}

export async function recordSalePayment(
  saleId: number,
  input: RecordSalePaymentInput,
  authenticatedEmployeeId?: number | null,
): Promise<{
  payment: {
    paymentId: number;
    amount: number;
    paidAmount: number;
    dueAmount: number;
    paymentStatus: repo.ComputedPaymentStatus;
    paymentDate: Date;
  };
  sale: SaleDetailDto;
}> {
  const employeeResponsibleId = await resolveResponsibleEmployeeId(
    input.employeeResponsibleId,
    authenticatedEmployeeId,
    ['Sales Staff', 'Manager', 'Administrator'],
  );

  const spResult = await repo.callSpRecordSalePayment({
    saleId,
    amount: input.amount,
    paymentMethod: input.paymentMethod,
    employeeResponsibleId,
    paymentDate: input.paymentDate ? new Date(input.paymentDate) : null,
    referenceNumber: input.referenceNumber?.trim() ? input.referenceNumber.trim() : null,
  });

  const sale = await getSaleById(saleId);

  return {
    payment: {
      paymentId: spResult.PaymentId,
      amount: Number(spResult.Amount),
      paidAmount: Number(spResult.PaidAmount),
      dueAmount: Number(spResult.DueAmount),
      paymentStatus: spResult.ComputedStatus,
      paymentDate: spResult.PaymentDate,
    },
    sale,
  };
}

export async function deleteDraftSale(saleId: number): Promise<void> {
  const existing = await repo.findSaleHeaderById(saleId);
  if (!existing) {
    throw new NotFoundError(`Sale ${saleId} not found`);
  }
  if (existing.Status !== 'Draft') {
    throw new ConflictError('Only Draft sales can be deleted. Cancel unpaid Confirmed sales instead.');
  }
  if (Number(existing.PaidAmount) > 0) {
    throw new ConflictError('Cannot delete a sale with recorded payments.');
  }
  await repo.deleteDraftSaleTx(saleId);
}
