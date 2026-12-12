import { query, withTransaction } from '../../db/pool';
import { BusinessRuleError, NotFoundError, ValidationError } from '../../utils/appError';
import * as inquiriesService from './inquiries.service';
import type { BookProductInput, BookServiceInput } from './website.schema';

function normalizeFutureDate(
  rawDate: string | null | undefined,
  now: Date,
  fieldLabel: string,
): Date | null {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  const todayStart = new Date(now);
  todayStart.setUTCHours(0, 0, 0, 0);
  if (parsed < todayStart) {
    throw new ValidationError(`Preferred ${fieldLabel} cannot be in the past.`);
  }
  return parsed < now ? new Date(now) : parsed;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function bookPublicServiceOrder(input: BookServiceInput) {
  const orderDate = new Date();
  const scheduleDate = normalizeFutureDate(input.scheduleDate, orderDate, 'service date');

  return withTransaction(async (tx) => {
    const typeRes = await tx.query<{
      ServiceTypeId: number;
      ServiceName: string;
      DefaultCharges: number;
      IsActive: boolean;
    }>(
      `SELECT ServiceTypeId, ServiceName, DefaultCharges, ISNULL(IsActive, 1) AS IsActive
       FROM dbo.ServiceType
       WHERE ServiceTypeId = @ServiceTypeId`,
      { ServiceTypeId: input.serviceTypeId },
    );

    const serviceType = typeRes.recordset[0];
    if (!serviceType) {
      throw new NotFoundError(`ServiceType ${input.serviceTypeId} not found`);
    }
    if (!serviceType.IsActive) {
      throw new BusinessRuleError(`Service "${serviceType.ServiceName}" is currently unavailable.`);
    }

    const existingCustRes = await tx.query<{
      CustomerId: number;
      IsActive: boolean;
    }>(
      `SELECT TOP 1 CustomerId, ISNULL(IsActive, 1) AS IsActive
       FROM dbo.Customer
       WHERE Phone = @Phone
       ORDER BY CustomerId DESC`,
      { Phone: input.phone },
    );

    let customerId = existingCustRes.recordset[0]?.CustomerId;
    if (!customerId) {
      const custInsert = await tx.query<{ CustomerId: number }>(
        `INSERT INTO dbo.Customer
           (FirstName, LastName, Email, Phone, Address, Type, IsActive)
         OUTPUT INSERTED.CustomerId
         VALUES
           (@FirstName, @LastName, @Email, @Phone, @Address, N'Retail', 1)`,
        {
          FirstName: input.firstName,
          LastName: input.lastName,
          Email: input.email ?? null,
          Phone: input.phone,
          Address: input.serviceAddress,
        },
      );
      customerId = custInsert.recordset[0]?.CustomerId;
      if (!customerId) throw new Error('Failed to register customer record');
    } else if (!existingCustRes.recordset[0]?.IsActive) {
      await tx.query(`UPDATE dbo.Customer SET IsActive = 1 WHERE CustomerId = @CustomerId`, {
        CustomerId: customerId,
      });
    }

    const charges = Number(serviceType.DefaultCharges ?? 0);
    const orderInsert = await tx.query<{ ServiceOrderId: number }>(
      `INSERT INTO dbo.ServiceOrder (
         CustomerId, ProductUnitId, ServiceTypeId, CreatedByEmployeeId,
         OrderDate, ScheduleDate, ServiceAddress, Status, ServiceCharges, ProblemDescription
       )
       OUTPUT INSERTED.ServiceOrderId
       VALUES (
         @CustomerId, NULL, @ServiceTypeId, NULL,
         @OrderDate, @ScheduleDate, @ServiceAddress, N'Pending', @ServiceCharges, @ProblemDescription
       )`,
      {
        CustomerId: customerId,
        ServiceTypeId: serviceType.ServiceTypeId,
        OrderDate: orderDate,
        ScheduleDate: scheduleDate,
        ServiceAddress: input.serviceAddress,
        ServiceCharges: charges,
        ProblemDescription: input.problemDescription?.trim()
          ? input.problemDescription.trim()
          : 'Online booking from website Services page',
      },
    );

    const serviceOrderId = orderInsert.recordset[0]?.ServiceOrderId;
    if (!serviceOrderId) throw new Error('Failed to create service order');

    return {
      serviceOrderId,
      customerId,
      serviceName: serviceType.ServiceName,
      serviceCharges: charges,
      status: 'Pending' as const,
      scheduleDate: scheduleDate ? scheduleDate.toISOString() : null,
    };
  });
}

interface ProductBookingMetaRow {
  ProductId: number;
  ProductName: string;
  Model: string;
  RetailPrice: number;
  WholeSalePrice: number;
  IsActive: boolean;
  BrandName: string;
  CategoryName: string;
  ACType: string | null;
  CoolingCapacity: number | null;
  RefrigerantType: string | null;
  ACInverter: boolean | null;
  StorageCapacity: number | null;
  RefInverter: boolean | null;
  LoadCapacity: number | null;
  WmInverter: boolean | null;
  VolumeCapacity: number | null;
  PowerOutputWatts: number | null;
}

function buildSpecSummary(product: ProductBookingMetaRow): string {
  const parts: string[] = [];
  if (product.ACType) {
    parts.push(product.ACType);
    if (product.CoolingCapacity !== null) parts.push(`${Number(product.CoolingCapacity)} Ton`);
    if (product.RefrigerantType) parts.push(product.RefrigerantType);
    if (product.ACInverter) parts.push('Inverter');
  } else if (product.StorageCapacity !== null) {
    parts.push(`${Number(product.StorageCapacity)} L`);
    if (product.RefInverter) parts.push('Inverter');
  } else if (product.LoadCapacity !== null) {
    parts.push(`${Number(product.LoadCapacity)} kg`);
    if (product.WmInverter) parts.push('Inverter');
  } else if (product.VolumeCapacity !== null) {
    parts.push(`${Number(product.VolumeCapacity)} L`);
    if (product.PowerOutputWatts !== null) parts.push(`${Number(product.PowerOutputWatts)} W`);
  }
  return parts.length > 0 ? parts.join(' · ') : product.CategoryName;
}

export async function bookPublicProductOrder(input: BookProductInput) {
  const now = new Date();
  const preferredDelivery = normalizeFutureDate(input.deliveryDate, now, 'delivery date');

  const txResult = await withTransaction(async (tx) => {
    const prodRes = await tx.query<ProductBookingMetaRow>(
      `SELECT
         p.ProductId,
         p.ProductName,
         p.Model,
         p.RetailPrice,
         p.WholeSalePrice,
         ISNULL(p.IsActive, 1) AS IsActive,
         b.BrandName,
         c.CategoryName,
         ac.ACType,
         ac.CoolingCapacity,
         ac.RefrigerantType,
         ac.IsInverter AS ACInverter,
         r.StorageCapacity,
         r.IsInverter AS RefInverter,
         wm.LoadCapacity,
         wm.IsInverter AS WmInverter,
         mw.VolumeCapacity,
         mw.PowerOutputWatts
       FROM dbo.Product p
       INNER JOIN dbo.Brand b ON b.BrandId = p.BrandId
       INNER JOIN dbo.Category c ON c.CategoryId = p.CategoryId
       LEFT JOIN dbo.AC ac ON ac.ProductId = p.ProductId
       LEFT JOIN dbo.Refrigerator r ON r.ProductId = p.ProductId
       LEFT JOIN dbo.WashingMachine wm ON wm.ProductId = p.ProductId
       LEFT JOIN dbo.Microwave mw ON mw.ProductId = p.ProductId
       WHERE p.ProductId = @ProductId`,
      { ProductId: input.productId },
    );

    const product = prodRes.recordset[0];
    if (!product) {
      throw new NotFoundError(`Product ${input.productId} not found`);
    }
    if (!product.IsActive) {
      throw new BusinessRuleError(`Product "${product.ProductName}" is currently unavailable.`);
    }

    const existingCustRes = await tx.query<{ CustomerId: number; IsActive: boolean }>(
      `SELECT TOP 1 CustomerId, ISNULL(IsActive, 1) AS IsActive
       FROM dbo.Customer
       WHERE Phone = @Phone
       ORDER BY CustomerId DESC`,
      { Phone: input.phone },
    );

    let customerId = existingCustRes.recordset[0]?.CustomerId;
    if (!customerId) {
      const custInsert = await tx.query<{ CustomerId: number }>(
        `INSERT INTO dbo.Customer
           (FirstName, LastName, Email, Phone, Address, Type, IsActive)
         OUTPUT INSERTED.CustomerId
         VALUES
           (@FirstName, @LastName, @Email, @Phone, @Address, N'Retail', 1)`,
        {
          FirstName: input.firstName,
          LastName: input.lastName,
          Email: input.email ?? null,
          Phone: input.phone,
          Address: input.deliveryAddress,
        },
      );
      customerId = custInsert.recordset[0]?.CustomerId;
      if (!customerId) throw new Error('Failed to register customer record');
    } else if (!existingCustRes.recordset[0]?.IsActive) {
      await tx.query(`UPDATE dbo.Customer SET IsActive = 1 WHERE CustomerId = @CustomerId`, {
        CustomerId: customerId,
      });
    }

    const wsRes = await tx.query<{ CustomerId: number }>(
      `SELECT TOP 1 CustomerId FROM dbo.WholeSaleCustomer WHERE CustomerId = @CustomerId`,
      { CustomerId: customerId },
    );
    const hasWholesaleAccount = Boolean(wsRes.recordset[0]);

    const unitPrice = roundMoney(
      input.purchaseType === 'Wholesale' ? Number(product.WholeSalePrice) : Number(product.RetailPrice),
    );
    const subtotal = roundMoney(unitPrice * input.quantity);
    const specSummary = buildSpecSummary(product);

    const whRes = await tx.query<{ WarehouseId: number }>(
      `SELECT TOP 1 w.WarehouseId
       FROM dbo.Warehouse w
       LEFT JOIN dbo.Inventory i ON i.WarehouseId = w.WarehouseId AND i.ProductId = @ProductId
       WHERE ISNULL(w.IsActive, 1) = 1
       ORDER BY ISNULL(i.Quantity, 0) DESC, w.WarehouseId ASC`,
      { ProductId: product.ProductId },
    );

    const empRes = await tx.query<{ EmployeeId: number }>(
      `SELECT TOP 1 e.EmployeeId
       FROM dbo.Employee e
       INNER JOIN dbo.Role r ON r.RoleId = e.RoleId
       WHERE ISNULL(e.IsActive, 1) = 1
         AND ISNULL(r.IsActive, 1) = 1
       ORDER BY
         CASE r.RoleName
           WHEN N'Sales Staff' THEN 0
           WHEN N'Manager' THEN 1
           WHEN N'Administrator' THEN 2
           WHEN N'InventoryStaff' THEN 3
           ELSE 4
         END ASC,
         e.EmployeeId ASC`,
    );

    const warehouseId = whRes.recordset[0]?.WarehouseId ?? null;
    const employeeId = empRes.recordset[0]?.EmployeeId ?? null;

    let saleId: number | null = null;
    if (warehouseId && employeeId) {
      const dbSaleType =
        input.purchaseType === 'Wholesale' && hasWholesaleAccount ? 'Wholesale' : 'Retail';
      const tierTag =
        input.purchaseType === 'Wholesale' && !hasWholesaleAccount ? ' [Wholesale Quote]' : '';
      const deliveryTag = preferredDelivery
        ? ` | Delivery: ${preferredDelivery.toISOString().slice(0, 10)}`
        : '';
      const notesTag = input.notes?.trim() ? ` | Notes: ${input.notes.trim()}` : '';
      const rawRemarks =
        `Website Product Booking${tierTag} | ${product.Model} (${specSummary})${deliveryTag} | Addr: ${input.deliveryAddress}${notesTag}`.slice(
          0,
          300,
        );

      const saleInsert = await tx.query<{ SaleId: number }>(
        `INSERT INTO dbo.Sale (
           CustomerId, WarehouseId, EmployeeId, SaleDate, SaleType,
           Subtotal, DiscountAmount, TaxAmount, TotalAmount, Status, Remarks
         )
         OUTPUT INSERTED.SaleId
         VALUES (
           @CustomerId, @WarehouseId, @EmployeeId, @SaleDate, @SaleType,
           @Subtotal, 0, 0, @TotalAmount, N'Draft', @Remarks
         )`,
        {
          CustomerId: customerId,
          WarehouseId: warehouseId,
          EmployeeId: employeeId,
          SaleDate: now,
          SaleType: dbSaleType,
          Subtotal: subtotal,
          TotalAmount: subtotal,
          Remarks: rawRemarks,
        },
      );
      saleId = saleInsert.recordset[0]?.SaleId ?? null;

      if (saleId) {
        await tx.query(
          `INSERT INTO dbo.SaleDetail (SaleId, ProductId, Quantity, UnitPrice, Subtotal)
           VALUES (@SaleId, @ProductId, @Quantity, @UnitPrice, @Subtotal)`,
          {
            SaleId: saleId,
            ProductId: product.ProductId,
            Quantity: input.quantity,
            UnitPrice: unitPrice,
            Subtotal: subtotal,
          },
        );
      }
    }

    return {
      saleId,
      customerId,
      productId: product.ProductId,
      productName: product.ProductName,
      model: product.Model,
      brandName: product.BrandName,
      categoryName: product.CategoryName,
      specSummary,
      quantity: input.quantity,
      purchaseType: input.purchaseType,
      unitPrice,
      totalAmount: subtotal,
      deliveryAddress: input.deliveryAddress,
      deliveryDate: preferredDelivery ? preferredDelivery.toISOString() : null,
      status: saleId ? ('Draft' as const) : ('Requested' as const),
    };
  });

  if (!txResult.saleId) {
    await inquiriesService.createInquiry({
      fullName: `${input.firstName} ${input.lastName}`.trim(),
      phone: input.phone,
      email: input.email ?? null,
      dubaiArea: 'Website Booking',
      subject: `Product Booking: ${txResult.productName} (${txResult.model}) x${txResult.quantity}`,
      message: `${txResult.specSummary} | Tier: ${txResult.purchaseType} | Total: Rs. ${txResult.totalAmount} | Address: ${txResult.deliveryAddress}${input.notes?.trim() ? ` | Notes: ${input.notes.trim()}` : ''}`,
    });
  }

  return {
    bookingReference: `#${txResult.saleId ?? txResult.customerId}`,
    ...txResult,
  };
}

export interface PublicShopStats {
  establishedYear: number;
  yearsOfService: number;
  customersServed: number;
  completedServices: number;
  totalServiceOrders: number;
  confirmedSales: number;
  activeProducts: number;
  activeBrands: number;
  unitsDelivered: number;
  totalCustomersServed: number;
  totalJobsHandled: number;
  totalUnitsDelivered: number;
}

const ESTABLISHED_YEAR = 2011;
const BASELINE_CUSTOMERS_SERVED = 12500;
const BASELINE_JOBS_HANDLED = 28400;
const BASELINE_UNITS_DELIVERED = 36000;

export async function getPublicShopStats(): Promise<PublicShopStats> {
  const res = await query<{
    CustomersServed: number;
    CompletedServices: number;
    TotalServiceOrders: number;
    ConfirmedSales: number;
    ActiveProducts: number;
    ActiveBrands: number;
    UnitsDelivered: number;
  }>(
    `SELECT
       ISNULL((SELECT COUNT(*) FROM dbo.Customer WHERE ISNULL(IsActive, 1) = 1), 0) AS CustomersServed,
       ISNULL((SELECT COUNT(*) FROM dbo.ServiceOrder WHERE Status = N'Completed'), 0) AS CompletedServices,
       ISNULL((SELECT COUNT(*) FROM dbo.ServiceOrder WHERE Status <> N'Cancelled'), 0) AS TotalServiceOrders,
       ISNULL((SELECT COUNT(*) FROM dbo.Sale WHERE Status = N'Confirmed'), 0) AS ConfirmedSales,
       ISNULL((SELECT COUNT(*) FROM dbo.Product WHERE ISNULL(IsActive, 1) = 1), 0) AS ActiveProducts,
       ISNULL((SELECT COUNT(*) FROM dbo.Brand WHERE ISNULL(IsActive, 1) = 1), 0) AS ActiveBrands,
       ISNULL((
         SELECT SUM(sd.Quantity)
         FROM dbo.SaleDetail sd
         INNER JOIN dbo.Sale s ON s.SaleId = sd.SaleId
         WHERE s.Status = N'Confirmed'
       ), 0) AS UnitsDelivered`,
  );

  const row = res.recordset[0];
  const customersServed = row?.CustomersServed ?? 0;
  const completedServices = row?.CompletedServices ?? 0;
  const totalServiceOrders = row?.TotalServiceOrders ?? 0;
  const confirmedSales = row?.ConfirmedSales ?? 0;
  const activeProducts = row?.ActiveProducts ?? 0;
  const activeBrands = row?.ActiveBrands ?? 0;
  const unitsDelivered = row?.UnitsDelivered ?? 0;
  const yearsOfService = Math.max(15, new Date().getUTCFullYear() - ESTABLISHED_YEAR);

  return {
    establishedYear: ESTABLISHED_YEAR,
    yearsOfService,
    customersServed,
    completedServices,
    totalServiceOrders,
    confirmedSales,
    activeProducts,
    activeBrands,
    unitsDelivered,
    totalCustomersServed: BASELINE_CUSTOMERS_SERVED + customersServed,
    totalJobsHandled: BASELINE_JOBS_HANDLED + totalServiceOrders,
    totalUnitsDelivered: BASELINE_UNITS_DELIVERED + unitsDelivered,
  };
}
