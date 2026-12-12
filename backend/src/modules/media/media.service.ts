import crypto from 'node:crypto';
import path from 'node:path';
import { query } from '../../db/pool';
import { BusinessRuleError, ValidationError } from '../../utils/appError';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const MIME_NORMALIZE_MAP: Record<string, 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'> = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/webp': 'image/webp',
  'image/gif': 'image/gif',
};

export interface MediaAssetRecord {
  mediaAssetId: number;
  fileName: string;
  mimeType: string;
  byteSize: number;
  imageData: Buffer;
  sha256: string;
  createdAt: Date;
}

export function isValidMediaUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (
    trimmed.startsWith('/api/v1/media/assets/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('/uploads/')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractMediaAssetId(rawUrl: string): number | null {
  const match = /^\/api\/v1\/media\/assets\/(\d+)$/.exec(rawUrl.trim());
  if (!match?.[1]) return null;
  const id = Number(match[1]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function saveUploadedImage(
  fileName: string,
  dataUrl: string,
  uploadedByEmployeeId: number | null = null,
): Promise<{ mediaAssetId: number; url: string }> {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
    dataUrl.trim(),
  );
  if (!match) {
    throw new ValidationError('Only PNG, JPG, WEBP, or GIF images are allowed.');
  }

  const normalizedMime = MIME_NORMALIZE_MAP[match[1]!.toLowerCase()];
  if (!normalizedMime) {
    throw new ValidationError('Unsupported image MIME type.');
  }

  const base64Body = match[2]!.replace(/\s+/g, '');
  const buffer = Buffer.from(base64Body, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new ValidationError('Image size must be between 1 byte and 4 MB.');
  }

  const safeBase = path
    .basename(fileName, path.extname(fileName))
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  const ext = normalizedMime.split('/')[1] === 'jpeg' ? 'jpg' : normalizedMime.split('/')[1];
  const cleanFileName = `${safeBase || 'image'}.${ext}`;
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  const existingRes = await query<{ MediaAssetId: number }>(
    `SELECT TOP 1 MediaAssetId
     FROM dbo.MediaAsset
     WHERE Sha256 = @Sha256 AND MimeType = @MimeType
     ORDER BY MediaAssetId DESC`,
    { Sha256: sha256, MimeType: normalizedMime },
  );

  const existingId = existingRes.recordset[0]?.MediaAssetId;
  if (existingId) {
    return {
      mediaAssetId: existingId,
      url: `/api/v1/media/assets/${existingId}`,
    };
  }

  const inserted = await query<{ MediaAssetId: number }>(
    `INSERT INTO dbo.MediaAsset (FileName, MimeType, ByteSize, ImageData, Sha256, UploadedByEmployeeId)
     OUTPUT INSERTED.MediaAssetId
     VALUES (@FileName, @MimeType, @ByteSize, @ImageData, @Sha256, @UploadedByEmployeeId)`,
    {
      FileName: cleanFileName,
      MimeType: normalizedMime,
      ByteSize: buffer.length,
      ImageData: buffer,
      Sha256: sha256,
      UploadedByEmployeeId: uploadedByEmployeeId,
    },
  );

  const mediaAssetId = inserted.recordset[0]?.MediaAssetId;
  if (!mediaAssetId) {
    throw new Error('Failed to store uploaded image in database');
  }

  return {
    mediaAssetId,
    url: `/api/v1/media/assets/${mediaAssetId}`,
  };
}

export async function getMediaAssetById(mediaAssetId: number): Promise<MediaAssetRecord | null> {
  const res = await query<{
    MediaAssetId: number;
    FileName: string;
    MimeType: string;
    ByteSize: number;
    ImageData: Buffer;
    Sha256: string;
    CreatedAt: Date;
  }>(
    `SELECT MediaAssetId, FileName, MimeType, ByteSize, ImageData, Sha256, CreatedAt
     FROM dbo.MediaAsset
     WHERE MediaAssetId = @MediaAssetId`,
    { MediaAssetId: mediaAssetId },
  );

  const row = res.recordset[0];
  if (!row) return null;

  return {
    mediaAssetId: row.MediaAssetId,
    fileName: row.FileName,
    mimeType: row.MimeType,
    byteSize: row.ByteSize,
    imageData: Buffer.isBuffer(row.ImageData) ? row.ImageData : Buffer.from(row.ImageData),
    sha256: row.Sha256,
    createdAt: row.CreatedAt,
  };
}

interface MediaMappingConfig {
  tableName: 'dbo.ProductMedia' | 'dbo.EmployeeMedia';
  idColumn: 'ProductId' | 'EmployeeId';
  guardMissingTable: boolean;
  missingTableMessage?: string;
}

const PRODUCT_MEDIA_CONFIG: MediaMappingConfig = {
  tableName: 'dbo.ProductMedia',
  idColumn: 'ProductId',
  guardMissingTable: false,
};

const EMPLOYEE_MEDIA_CONFIG: MediaMappingConfig = {
  tableName: 'dbo.EmployeeMedia',
  idColumn: 'EmployeeId',
  guardMissingTable: true,
  missingTableMessage: 'Apply backend/sql/06_employee_media.sql before saving employee profile pictures.',
};

async function getEntityImageMap(cfg: MediaMappingConfig): Promise<Record<string, string>> {
  const sqlText = cfg.guardMissingTable
    ? `IF OBJECT_ID(N'${cfg.tableName}', N'U') IS NOT NULL
       BEGIN
         SELECT ${cfg.idColumn} AS EntityId, ImageUrl
         FROM ${cfg.tableName}
         ORDER BY ${cfg.idColumn};
       END`
    : `SELECT ${cfg.idColumn} AS EntityId, ImageUrl
       FROM ${cfg.tableName}
       ORDER BY ${cfg.idColumn}`;

  const res = await query<{ EntityId: number; ImageUrl: string }>(sqlText);
  const clean: Record<string, string> = {};
  for (const row of res.recordset) {
    const trimmed = row.ImageUrl?.trim() ?? '';
    if (trimmed && isValidMediaUrl(trimmed)) {
      clean[String(row.EntityId)] = trimmed;
    }
  }
  return clean;
}

async function getEntityImageUrl(cfg: MediaMappingConfig, entityId: number): Promise<string | null> {
  const sqlText = cfg.guardMissingTable
    ? `IF OBJECT_ID(N'${cfg.tableName}', N'U') IS NOT NULL
       BEGIN
         SELECT ImageUrl
         FROM ${cfg.tableName}
         WHERE ${cfg.idColumn} = @EntityId;
       END`
    : `SELECT ImageUrl
       FROM ${cfg.tableName}
       WHERE ${cfg.idColumn} = @EntityId`;

  const res = await query<{ ImageUrl: string }>(sqlText, { EntityId: entityId });
  const url = res.recordset[0]?.ImageUrl?.trim() ?? '';
  return url && isValidMediaUrl(url) ? url : null;
}

async function setEntityImage(
  cfg: MediaMappingConfig,
  entityId: number,
  imageUrl: string | null,
): Promise<void> {
  const trimmed = imageUrl?.trim() ?? '';

  if (cfg.guardMissingTable) {
    const tableCheck = await query<{ HasTable: number | null }>(
      `SELECT OBJECT_ID(N'${cfg.tableName}', N'U') AS HasTable`,
    );
    if (!tableCheck.recordset[0]?.HasTable) {
      throw new BusinessRuleError(cfg.missingTableMessage ?? 'Media mapping table is missing.');
    }
  }

  if (!trimmed) {
    await query(`DELETE FROM ${cfg.tableName} WHERE ${cfg.idColumn} = @EntityId`, {
      EntityId: entityId,
    });
    return;
  }

  if (!isValidMediaUrl(trimmed)) {
    throw new ValidationError('Invalid image URL.');
  }

  const mediaAssetId = extractMediaAssetId(trimmed);
  if (mediaAssetId !== null) {
    const existsRes = await query<{ MediaAssetId: number }>(
      `SELECT MediaAssetId FROM dbo.MediaAsset WHERE MediaAssetId = @MediaAssetId`,
      { MediaAssetId: mediaAssetId },
    );
    if (!existsRes.recordset[0]) {
      throw new ValidationError('Referenced MediaAssetId does not exist in database.');
    }
  }

  await query(
    `IF EXISTS (SELECT 1 FROM ${cfg.tableName} WHERE ${cfg.idColumn} = @EntityId)
     BEGIN
       UPDATE ${cfg.tableName}
       SET MediaAssetId = @MediaAssetId,
           ImageUrl = @ImageUrl,
           UpdatedAt = SYSUTCDATETIME()
       WHERE ${cfg.idColumn} = @EntityId;
     END
     ELSE
     BEGIN
       INSERT INTO ${cfg.tableName} (${cfg.idColumn}, MediaAssetId, ImageUrl, UpdatedAt)
       VALUES (@EntityId, @MediaAssetId, @ImageUrl, SYSUTCDATETIME());
     END`,
    {
      EntityId: entityId,
      MediaAssetId: mediaAssetId,
      ImageUrl: trimmed,
    },
  );
}

export function getProductImageMap(): Promise<Record<string, string>> {
  return getEntityImageMap(PRODUCT_MEDIA_CONFIG);
}

export function getProductImageUrl(productId: number): Promise<string | null> {
  return getEntityImageUrl(PRODUCT_MEDIA_CONFIG, productId);
}

export function setProductImage(productId: number, imageUrl: string | null): Promise<void> {
  return setEntityImage(PRODUCT_MEDIA_CONFIG, productId, imageUrl);
}

export function getEmployeeImageMap(): Promise<Record<string, string>> {
  return getEntityImageMap(EMPLOYEE_MEDIA_CONFIG);
}

export function getEmployeeImageUrl(employeeId: number): Promise<string | null> {
  return getEntityImageUrl(EMPLOYEE_MEDIA_CONFIG, employeeId);
}

export function setEmployeeImage(employeeId: number, imageUrl: string | null): Promise<void> {
  return setEntityImage(EMPLOYEE_MEDIA_CONFIG, employeeId, imageUrl);
}
