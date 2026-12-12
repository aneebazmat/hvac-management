import { query } from '../../db/pool';
import { ConflictError } from '../../utils/appError';
import { buildPaginationMeta, resolveOrderBy } from '../../utils/pagination';
import { hasAnyLinkedRow } from '../../utils/sqlChecks';
import type {
  CreateSupplierInput,
  SupplierListQuery,
  UpdateSupplierInput,
} from './suppliers.schema';

export interface SupplierRecord {
  supplierId: number;
  supplierName: string;
  contactPersonName: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  taxOrRegistrationNumber: string | null;
  isActive: boolean;
}

interface RawSupplierRow {
  SupplierId: number;
  SupplierName: string;
  ContactPersonName: string | null;
  Phone: string;
  Email: string | null;
  Address: string | null;
  TaxOrRegistrationNumber: string | null;
  IsActive: boolean;
}

function mapSupplier(row: RawSupplierRow): SupplierRecord {
  return {
    supplierId: row.SupplierId,
    supplierName: row.SupplierName,
    contactPersonName: row.ContactPersonName,
    phone: row.Phone,
    email: row.Email,
    address: row.Address,
    taxOrRegistrationNumber: row.TaxOrRegistrationNumber,
    isActive: Boolean(row.IsActive),
  };
}

const SUPPLIER_SORT: Record<string, string> = {
  supplierId: 'SupplierId',
  supplierName: 'SupplierName',
  contactPersonName: 'ContactPersonName',
  isActive: 'IsActive',
};

export async function listSuppliers(params: SupplierListQuery) {
  const conditions: string[] = [];
  const sqlParams: Record<string, unknown> = {
    offset: (params.page - 1) * params.pageSize,
    pageSize: params.pageSize,
  };

  if (params.search) {
    conditions.push(
      `(SupplierName LIKE @search OR ContactPersonName LIKE @search OR Phone LIKE @search OR Email LIKE @search OR TaxOrRegistrationNumber LIKE @search)`,
    );
    sqlParams.search = `%${params.search}%`;
  }
  if (params.isActive !== undefined) {
    conditions.push('IsActive = @isActive');
    sqlParams.isActive = params.isActive ? 1 : 0;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = resolveOrderBy(params.sort, SUPPLIER_SORT, 'SupplierName ASC');

  const countRes = await query<{ Total: number }>(
    `SELECT COUNT(*) AS Total FROM dbo.Supplier ${where}`,
    sqlParams,
  );
  const total = countRes.recordset[0]?.Total ?? 0;

  const listRes = await query<RawSupplierRow>(
    `SELECT
       SupplierId,
       SupplierName,
       ContactPersonName,
       Phone,
       Email,
       Address,
       TaxOrRegistrationNumber,
       IsActive
     FROM dbo.Supplier
     ${where}
     ORDER BY ${orderBy}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    sqlParams,
  );

  return {
    items: listRes.recordset.map(mapSupplier),
    pagination: buildPaginationMeta(params.page, params.pageSize, total),
  };
}

export async function findSupplierById(supplierId: number): Promise<SupplierRecord | null> {
  const res = await query<RawSupplierRow>(
    `SELECT
       SupplierId,
       SupplierName,
       ContactPersonName,
       Phone,
       Email,
       Address,
       TaxOrRegistrationNumber,
       IsActive
     FROM dbo.Supplier
     WHERE SupplierId = @supplierId`,
    { supplierId },
  );
  const row = res.recordset[0];
  return row ? mapSupplier(row) : null;
}

export async function createSupplier(input: CreateSupplierInput): Promise<SupplierRecord> {
  const res = await query<RawSupplierRow>(
    `INSERT INTO dbo.Supplier
       (SupplierName, ContactPersonName, Phone, Email, Address, TaxOrRegistrationNumber, IsActive)
     OUTPUT
       INSERTED.SupplierId,
       INSERTED.SupplierName,
       INSERTED.ContactPersonName,
       INSERTED.Phone,
       INSERTED.Email,
       INSERTED.Address,
       INSERTED.TaxOrRegistrationNumber,
       INSERTED.IsActive
     VALUES
       (@supplierName, @contactPersonName, @phone, @email, @address, @taxOrRegistrationNumber, @isActive)`,
    {
      supplierName: input.supplierName,
      contactPersonName: input.contactPersonName ?? null,
      phone: input.phone,
      email: input.email ?? null,
      address: input.address ?? null,
      taxOrRegistrationNumber: input.taxOrRegistrationNumber ?? null,
      isActive: input.isActive ? 1 : 0,
    },
  );
  return mapSupplier(res.recordset[0]!);
}

export async function updateSupplier(
  supplierId: number,
  input: UpdateSupplierInput,
  existing: SupplierRecord,
): Promise<SupplierRecord> {
  const res = await query<RawSupplierRow>(
    `UPDATE dbo.Supplier
     SET SupplierName = @supplierName,
         ContactPersonName = @contactPersonName,
         Phone = @phone,
         Email = @email,
         Address = @address,
         TaxOrRegistrationNumber = @taxOrRegistrationNumber,
         IsActive = @isActive
     OUTPUT
       INSERTED.SupplierId,
       INSERTED.SupplierName,
       INSERTED.ContactPersonName,
       INSERTED.Phone,
       INSERTED.Email,
       INSERTED.Address,
       INSERTED.TaxOrRegistrationNumber,
       INSERTED.IsActive
     WHERE SupplierId = @supplierId`,
    {
      supplierId,
      supplierName: input.supplierName ?? existing.supplierName,
      contactPersonName:
        input.contactPersonName !== undefined
          ? input.contactPersonName
          : existing.contactPersonName,
      phone: input.phone ?? existing.phone,
      email: input.email !== undefined ? input.email : existing.email,
      address: input.address !== undefined ? input.address : existing.address,
      taxOrRegistrationNumber:
        input.taxOrRegistrationNumber !== undefined
          ? input.taxOrRegistrationNumber
          : existing.taxOrRegistrationNumber,
      isActive: (input.isActive ?? existing.isActive) ? 1 : 0,
    },
  );
  return mapSupplier(res.recordset[0]!);
}

export async function deleteSupplierPermanent(supplierId: number): Promise<void> {
  const linked = await hasAnyLinkedRow(
    [{ table: 'dbo.Purchase', where: 'SupplierId = @supplierId' }],
    { supplierId },
  );
  if (linked) {
    throw new ConflictError('Cannot delete supplier with existing purchases. Deactivate instead.');
  }
  await query(`DELETE FROM dbo.Supplier WHERE SupplierId = @supplierId`, { supplierId });
}
