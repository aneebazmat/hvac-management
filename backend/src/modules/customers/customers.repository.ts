import { query, withTransaction } from '../../db/pool';
import { ConflictError } from '../../utils/appError';
import { buildPaginationMeta, resolveOrderBy } from '../../utils/pagination';
import { hasAnyLinkedRow } from '../../utils/sqlChecks';
import type {
  CreateCustomerInput,
  CustomerListQuery,
  CustomerType,
  UpdateCustomerInput,
} from './customers.schema';

export interface CustomerRecord {
  customerId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  type: CustomerType;
  isActive: boolean;
  businessName: string | null;
  taxOrRegistrationNumber: string | null;
}

interface RawCustomerRow {
  CustomerId: number;
  FirstName: string;
  LastName: string;
  Email: string | null;
  Phone: string | null;
  Address: string | null;
  Type: CustomerType;
  IsActive: boolean | null;
  BusinessName: string | null;
  TaxOrRegistrationNumber: string | null;
}

function mapCustomer(row: RawCustomerRow): CustomerRecord {
  return {
    customerId: row.CustomerId,
    firstName: row.FirstName,
    lastName: row.LastName,
    email: row.Email,
    phone: row.Phone,
    address: row.Address,
    type: row.Type,
    isActive: row.IsActive !== false,
    businessName: row.BusinessName,
    taxOrRegistrationNumber: row.TaxOrRegistrationNumber,
  };
}

const CUSTOMER_SORT: Record<string, string> = {
  customerId: 'c.CustomerId',
  firstName: 'c.FirstName',
  lastName: 'c.LastName',
  type: 'c.Type',
  businessName: 'w.BusinessName',
  isActive: 'ISNULL(c.IsActive, 1)',
};

export async function listCustomers(params: CustomerListQuery, technicianId?: number) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (technicianId !== undefined) {
    conditions.push(
      `EXISTS (
         SELECT 1
         FROM dbo.ServiceOrder so
         INNER JOIN dbo.ServiceAssignment sa ON sa.ServiceOrderId = so.ServiceOrderId
         WHERE so.CustomerId = c.CustomerId
           AND sa.EmployeeId = @technicianId
       )`,
    );
    sqlParams.technicianId = technicianId;
  }

  if (params.search) {
    conditions.push(
      `(c.FirstName LIKE @search OR c.LastName LIKE @search OR c.Phone LIKE @search OR c.Email LIKE @search OR w.BusinessName LIKE @search OR w.TaxOrRegistrationNumber LIKE @search)`,
    );
    sqlParams.search = `%${params.search}%`;
  }
  if (params.type !== undefined) {
    conditions.push(`c.Type = @type`);
    sqlParams.type = params.type;
  }
  if (params.isActive !== undefined) {
    conditions.push(`ISNULL(c.IsActive, 1) = @isActive`);
    sqlParams.isActive = params.isActive ? 1 : 0;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, CUSTOMER_SORT, 'c.CustomerId DESC');

  const countRes = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total
     FROM dbo.Customer c
     LEFT JOIN dbo.WholeSaleCustomer w ON w.CustomerId = c.CustomerId
     ${where}`,
    sqlParams,
  );
  const total = countRes.recordset[0]?.Total ?? 0;

  const listRes = await query<RawCustomerRow>(
    `SELECT
       c.CustomerId,
       c.FirstName,
       c.LastName,
       c.Email,
       c.Phone,
       c.Address,
       c.Type,
       c.IsActive,
       w.BusinessName,
       w.TaxOrRegistrationNumber
     FROM dbo.Customer c
     LEFT JOIN dbo.WholeSaleCustomer w ON w.CustomerId = c.CustomerId
     ${where}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listRes.recordset.map(mapCustomer),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function isCustomerAssignedToTechnician(
  customerId: number,
  technicianId: number,
): Promise<boolean> {
  const res = await query<{ Matched: number }>(
    `SELECT TOP 1 1 AS Matched
     FROM dbo.ServiceOrder so
     INNER JOIN dbo.ServiceAssignment sa ON sa.ServiceOrderId = so.ServiceOrderId
     WHERE so.CustomerId = @customerId
       AND sa.EmployeeId = @technicianId`,
    { customerId, technicianId },
  );
  return Boolean(res.recordset[0]);
}

export async function findCustomerById(customerId: number): Promise<CustomerRecord | null> {
  const res = await query<RawCustomerRow>(
    `SELECT
       c.CustomerId,
       c.FirstName,
       c.LastName,
       c.Email,
       c.Phone,
       c.Address,
       c.Type,
       c.IsActive,
       w.BusinessName,
       w.TaxOrRegistrationNumber
     FROM dbo.Customer c
     LEFT JOIN dbo.WholeSaleCustomer w ON w.CustomerId = c.CustomerId
     WHERE c.CustomerId = @customerId`,
    { customerId },
  );
  const row = res.recordset[0];
  return row ? mapCustomer(row) : null;
}

export async function hasWholeSaleRow(customerId: number): Promise<boolean> {
  const res = await query<{ CustomerId: number }>(
    `SELECT CustomerId FROM dbo.WholeSaleCustomer WHERE CustomerId = @customerId`,
    { customerId },
  );
  return Boolean(res.recordset[0]);
}

export async function createCustomer(input: CreateCustomerInput): Promise<CustomerRecord> {
  const customerId = await withTransaction(async (tx) => {
    const inserted = await tx.query<{ CustomerId: number }>(
      `INSERT INTO dbo.Customer
         (FirstName, LastName, Email, Phone, Address, Type, IsActive)
       OUTPUT INSERTED.CustomerId
       VALUES
         (@firstName, @lastName, @email, @phone, @address, @type, @isActive)`,
      {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        address: input.address,
        type: input.type,
        isActive: input.isActive ? 1 : 0,
      },
    );

    const id = inserted.recordset[0]?.CustomerId;
    if (!id) throw new Error('Failed to insert Customer');

    if (input.type === 'Wholesale' && input.businessName) {
      await tx.query(
        `INSERT INTO dbo.WholeSaleCustomer (CustomerId, BusinessName, TaxOrRegistrationNumber)
         VALUES (@customerId, @businessName, @taxOrRegistrationNumber)`,
        {
          customerId: id,
          businessName: input.businessName.trim(),
          taxOrRegistrationNumber: input.taxOrRegistrationNumber,
        },
      );
    }

    return id;
  });

  const detail = await findCustomerById(customerId);
  if (!detail) throw new Error('Created customer could not be loaded');
  return detail;
}

export async function updateCustomer(
  customerId: number,
  input: UpdateCustomerInput,
): Promise<CustomerRecord> {
  await withTransaction(async (tx) => {
    await tx.query(
      `UPDATE dbo.Customer
       SET FirstName = @firstName,
           LastName = @lastName,
           Email = @email,
           Phone = @phone,
           Address = @address,
           Type = @type,
           IsActive = @isActive
       WHERE CustomerId = @customerId`,
      {
        customerId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        address: input.address,
        type: input.type,
        isActive: input.isActive ? 1 : 0,
      },
    );

    if (input.type === 'Wholesale' && input.businessName) {
      const existingWs = await tx.query<{ CustomerId: number }>(
        `SELECT CustomerId FROM dbo.WholeSaleCustomer WHERE CustomerId = @customerId`,
        { customerId },
      );

      if (existingWs.recordset[0]) {
        await tx.query(
          `UPDATE dbo.WholeSaleCustomer
           SET BusinessName = @businessName,
               TaxOrRegistrationNumber = @taxOrRegistrationNumber
           WHERE CustomerId = @customerId`,
          {
            customerId,
            businessName: input.businessName.trim(),
            taxOrRegistrationNumber: input.taxOrRegistrationNumber,
          },
        );
      } else {
        await tx.query(
          `INSERT INTO dbo.WholeSaleCustomer (CustomerId, BusinessName, TaxOrRegistrationNumber)
           VALUES (@customerId, @businessName, @taxOrRegistrationNumber)`,
          {
            customerId,
            businessName: input.businessName.trim(),
            taxOrRegistrationNumber: input.taxOrRegistrationNumber,
          },
        );
      }
    } else if (input.type === 'Retail' && input.confirmRemoveWholesaleDetails) {
      await tx.query(`DELETE FROM dbo.WholeSaleCustomer WHERE CustomerId = @customerId`, {
        customerId,
      });
    }
  });

  const detail = await findCustomerById(customerId);
  if (!detail) throw new Error('Updated customer could not be loaded');
  return detail;
}

export async function deactivateCustomer(customerId: number): Promise<void> {
  await query(`UPDATE dbo.Customer SET IsActive = 0 WHERE CustomerId = @customerId`, {
    customerId,
  });
}

export async function deleteCustomerPermanent(customerId: number): Promise<void> {
  await withTransaction(async (tx) => {
    const linked = await hasAnyLinkedRow(
      [
        { table: 'dbo.Sale', where: 'CustomerId = @customerId' },
        { table: 'dbo.ServiceOrder', where: 'CustomerId = @customerId' },
      ],
      { customerId },
      tx,
    );
    if (linked) {
      throw new ConflictError(
        'Cannot delete customer with existing sales or service orders. Deactivate instead.',
      );
    }
    await tx.query(`DELETE FROM dbo.WholeSaleCustomer WHERE CustomerId = @customerId`, {
      customerId,
    });
    await tx.query(`DELETE FROM dbo.Customer WHERE CustomerId = @customerId`, { customerId });
  });
}
