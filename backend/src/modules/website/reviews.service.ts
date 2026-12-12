import { query } from '../../db/pool';
import { BusinessRuleError, NotFoundError } from '../../utils/appError';
import type { CreateReviewInput, ReviewServiceTag } from './website.schema';

export interface CustomerReviewRecord {
  reviewId: number;
  customerName: string;
  locationOrCompany: string;
  serviceTag: ReviewServiceTag;
  rating: number;
  comment: string;
  verifiedCustomer: boolean;
  createdAt: string;
}

export interface CustomerReviewsResponse {
  items: CustomerReviewRecord[];
  summary: {
    totalCount: number;
    averageRating: number;
  };
}

interface RawReviewRow {
  ReviewId: number;
  CustomerName: string;
  LocationOrCompany: string;
  ServiceTag: ReviewServiceTag;
  Rating: number;
  Comment: string;
  VerifiedCustomer: boolean;
  CreatedAt: Date | string;
}

function mapReviewRow(row: RawReviewRow): CustomerReviewRecord {
  return {
    reviewId: row.ReviewId,
    customerName: row.CustomerName,
    locationOrCompany: row.LocationOrCompany,
    serviceTag: row.ServiceTag,
    rating: Number(row.Rating),
    comment: row.Comment,
    verifiedCustomer: Boolean(row.VerifiedCustomer),
    createdAt: new Date(row.CreatedAt).toISOString(),
  };
}

function summarize(items: CustomerReviewRecord[]): CustomerReviewsResponse['summary'] {
  const totalCount = items.length;
  const averageRating =
    totalCount > 0
      ? Math.round((items.reduce((sum, r) => sum + r.rating, 0) / totalCount + Number.EPSILON) * 10) / 10
      : 5.0;

  return {
    totalCount,
    averageRating,
  };
}

async function ensureReviewTableExists(): Promise<void> {
  const check = await query<{ HasTable: number | null }>(
    `SELECT OBJECT_ID(N'dbo.CustomerReview', N'U') AS HasTable`,
  );
  if (!check.recordset[0]?.HasTable) {
    throw new BusinessRuleError('Apply backend/sql/07_website_tables.sql before modifying reviews.');
  }
}

export async function listCustomerReviews(serviceTag?: string): Promise<CustomerReviewsResponse> {
  const res = await query<RawReviewRow>(
    `IF OBJECT_ID(N'dbo.CustomerReview', N'U') IS NOT NULL
     BEGIN
       SELECT ReviewId, CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt
       FROM dbo.CustomerReview
       ORDER BY CreatedAt DESC, ReviewId DESC;
     END`,
  );

  const all = res.recordset.map(mapReviewRow);
  const filtered = serviceTag ? all.filter((r) => r.serviceTag === serviceTag) : all;

  return {
    items: filtered,
    summary: summarize(all),
  };
}

export async function createCustomerReview(input: CreateReviewInput): Promise<CustomerReviewRecord> {
  await ensureReviewTableExists();

  const insertRes = await query<RawReviewRow>(
    `INSERT INTO dbo.CustomerReview
       (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
     OUTPUT
       INSERTED.ReviewId, INSERTED.CustomerName, INSERTED.LocationOrCompany,
       INSERTED.ServiceTag, INSERTED.Rating, INSERTED.Comment,
       INSERTED.VerifiedCustomer, INSERTED.CreatedAt
     VALUES
       (@CustomerName, @LocationOrCompany, @ServiceTag, @Rating, @Comment, 1, SYSUTCDATETIME())`,
    {
      CustomerName: input.customerName,
      LocationOrCompany: input.locationOrCompany,
      ServiceTag: input.serviceTag,
      Rating: input.rating,
      Comment: input.comment,
    },
  );

  const created = insertRes.recordset[0];
  if (!created) {
    throw new Error('Failed to create customer review');
  }
  return mapReviewRow(created);
}

export async function deleteCustomerReview(reviewId: number): Promise<{ deleted: true; reviewId: number }> {
  await ensureReviewTableExists();

  const delRes = await query<{ ReviewId: number }>(
    `DELETE FROM dbo.CustomerReview
     OUTPUT DELETED.ReviewId
     WHERE ReviewId = @ReviewId`,
    { ReviewId: reviewId },
  );

  if (!delRes.recordset[0]) {
    throw new NotFoundError('Customer review not found');
  }
  return { deleted: true, reviewId };
}
