import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import * as dbPool from '../src/db/pool';
import { validateSqlSafety, splitSqlBatches, isStandaloneUseBatch } from '../scripts/apply-sql';

vi.mock('../src/db/pool', async () => {
  const actual = await vi.importActual<typeof import('../src/db/pool')>('../src/db/pool');
  return {
    ...actual,
    query: vi.fn(),
  };
});

describe('GET /api/v1/health', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 and connected status when SELECT 1 succeeds', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce({
      recordset: [{ ok: 1 }],
      recordsets: [[{ ok: 1 }]],
      output: {},
      rowsAffected: [1],
    } as never);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
    expect(dbPool.query).toHaveBeenCalledWith('SELECT 1 AS ok');
  });

  it('returns clean 503 error envelope when DB connection fails', async () => {
    const dbErr = Object.assign(new Error('Connection refused'), { code: 'ESOCKET' });
    vi.mocked(dbPool.query).mockRejectedValueOnce(dbErr);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection is currently unavailable.',
      },
    });
  });

  it('returns 404 envelope for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

describe('apply-sql safety guard', () => {
  it('allows idempotent INSERT scripts even when comments mention DROP/ALTER', () => {
    const sql = `
      /* No DROP / ALTER / DELETE. */
      INSERT INTO dbo.Role (RoleName) SELECT N'Administrator' WHERE NOT EXISTS (SELECT 1 FROM dbo.Role);
      GO
    `;
    expect(validateSqlSafety(sql).safe).toBe(true);
    expect(splitSqlBatches(sql)).toHaveLength(1);
  });

  it('refuses DROP TABLE, ALTER TABLE, TRUNCATE, and DELETE/UPDATE without WHERE', () => {
    expect(validateSqlSafety('DROP TABLE dbo.Sale;').safe).toBe(false);
    expect(validateSqlSafety('ALTER TABLE dbo.Sale ADD Foo INT;').safe).toBe(false);
    expect(validateSqlSafety('TRUNCATE TABLE dbo.Sale;').safe).toBe(false);
    expect(validateSqlSafety('DELETE FROM dbo.Sale;').safe).toBe(false);
    expect(validateSqlSafety('UPDATE dbo.Sale SET Status = \'Cancelled\';').safe).toBe(false);
    expect(validateSqlSafety('UPDATE dbo.Sale SET Status = \'Cancelled\' WHERE SaleId = 1;').safe).toBe(true);
  });

  it('detects standalone USE batches and builds Azure SQL TLS configs cleanly', () => {
    expect(isStandaloneUseBatch('-- header\nUSE [HVAC_Management];')).toBe(true);
    expect(isStandaloneUseBatch('USE [HVAC_Management];\nSELECT 1;')).toBe(false);

    const azureCfg = dbPool.buildSqlConfig({
      server: 'tcp:myshop.database.windows.net,1433',
      port: 63714,
      instance: 'SQLEXPRESS01',
      encrypt: false,
      trustServerCertificate: false,
      connectionTimeoutMs: 30000,
    });
    expect(azureCfg.server).toBe('myshop.database.windows.net');
    expect(azureCfg.port).toBe(1433);
    expect(azureCfg.options?.encrypt).toBe(true);
    expect(azureCfg.options?.trustServerCertificate).toBe(false);
    expect(azureCfg.options?.instanceName).toBeUndefined();
    expect(azureCfg.connectionTimeout).toBe(30000);
  });
});
