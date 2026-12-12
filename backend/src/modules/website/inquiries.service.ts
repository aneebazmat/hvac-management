import { query } from '../../db/pool';
import { BusinessRuleError, NotFoundError } from '../../utils/appError';
import type {
  CreateInquiryInput,
  InquiryListQuery,
  InquiryStatus,
  UpdateInquiryInput,
} from './website.schema';

export interface ContactInquiry {
  inquiryId: number;
  fullName: string;
  phone: string;
  email: string | null;
  dubaiArea: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
}

interface RawInquiryRow {
  InquiryId: number;
  FullName: string;
  Phone: string;
  Email: string | null;
  DubaiArea: string;
  Subject: string;
  Message: string;
  Status: InquiryStatus;
  CreatedAt: Date | string;
}

function mapInquiryRow(row: RawInquiryRow): ContactInquiry {
  return {
    inquiryId: row.InquiryId,
    fullName: row.FullName,
    phone: row.Phone,
    email: row.Email,
    dubaiArea: row.DubaiArea,
    subject: row.Subject,
    message: row.Message,
    status: row.Status,
    createdAt: new Date(row.CreatedAt).toISOString(),
  };
}

async function ensureInquiryTableExists(): Promise<void> {
  const check = await query<{ HasTable: number | null }>(
    `SELECT OBJECT_ID(N'dbo.ContactInquiry', N'U') AS HasTable`,
  );
  if (!check.recordset[0]?.HasTable) {
    throw new BusinessRuleError('Apply backend/sql/07_website_tables.sql before saving inquiries.');
  }
}

export async function listInquiries(filters: InquiryListQuery): Promise<ContactInquiry[]> {
  const searchTerm = filters.search.trim();
  const hasSearch = searchTerm.length > 0;

  const res = await query<RawInquiryRow>(
    `IF OBJECT_ID(N'dbo.ContactInquiry', N'U') IS NOT NULL
     BEGIN
       SELECT InquiryId, FullName, Phone, Email, DubaiArea, Subject, Message, Status, CreatedAt
       FROM dbo.ContactInquiry
       WHERE (@Status IS NULL OR Status = @Status)
         AND (
           @SearchPattern IS NULL
           OR FullName LIKE @SearchPattern
           OR Phone LIKE @SearchPattern
           OR ISNULL(Email, N'') LIKE @SearchPattern
           OR DubaiArea LIKE @SearchPattern
           OR Subject LIKE @SearchPattern
           OR Message LIKE @SearchPattern
         )
       ORDER BY CreatedAt DESC, InquiryId DESC;
     END`,
    {
      Status: filters.status ?? null,
      SearchPattern: hasSearch ? `%${searchTerm}%` : null,
    },
  );

  return res.recordset.map(mapInquiryRow);
}

export async function createInquiry(input: CreateInquiryInput): Promise<ContactInquiry> {
  await ensureInquiryTableExists();

  const insertRes = await query<RawInquiryRow>(
    `INSERT INTO dbo.ContactInquiry
       (FullName, Phone, Email, DubaiArea, Subject, Message, Status, CreatedAt)
     OUTPUT
       INSERTED.InquiryId, INSERTED.FullName, INSERTED.Phone, INSERTED.Email,
       INSERTED.DubaiArea, INSERTED.Subject, INSERTED.Message, INSERTED.Status, INSERTED.CreatedAt
     VALUES
       (@FullName, @Phone, @Email, @DubaiArea, @Subject, @Message, N'New', SYSUTCDATETIME())`,
    {
      FullName: input.fullName,
      Phone: input.phone,
      Email: input.email ?? null,
      DubaiArea: input.dubaiArea || 'Dubai',
      Subject: input.subject,
      Message: input.message,
    },
  );

  const created = insertRes.recordset[0];
  if (!created) {
    throw new Error('Failed to create contact inquiry');
  }
  return mapInquiryRow(created);
}

export async function updateInquiryStatus(
  id: number,
  input: UpdateInquiryInput,
): Promise<ContactInquiry> {
  await ensureInquiryTableExists();

  const updateRes = await query<RawInquiryRow>(
    `UPDATE dbo.ContactInquiry
     SET Status = @Status
     OUTPUT
       INSERTED.InquiryId, INSERTED.FullName, INSERTED.Phone, INSERTED.Email,
       INSERTED.DubaiArea, INSERTED.Subject, INSERTED.Message, INSERTED.Status, INSERTED.CreatedAt
     WHERE InquiryId = @InquiryId`,
    {
      InquiryId: id,
      Status: input.status,
    },
  );

  const updated = updateRes.recordset[0];
  if (!updated) {
    throw new NotFoundError(`Inquiry ${id} not found`);
  }
  return mapInquiryRow(updated);
}

export async function deleteInquiry(id: number): Promise<{ deleted: true; inquiryId: number }> {
  await ensureInquiryTableExists();

  const delRes = await query<{ InquiryId: number }>(
    `DELETE FROM dbo.ContactInquiry
     OUTPUT DELETED.InquiryId
     WHERE InquiryId = @InquiryId`,
    { InquiryId: id },
  );

  if (!delRes.recordset[0]) {
    throw new NotFoundError(`Inquiry ${id} not found`);
  }
  return { deleted: true, inquiryId: id };
}
