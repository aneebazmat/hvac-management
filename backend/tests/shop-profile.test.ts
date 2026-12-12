import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import * as dbPool from '../src/db/pool';

vi.mock('../src/middleware/auth.middleware', () => ({
  authenticate: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = {
      employeeId: 5,
      username: 'aneebazmat',
      role: 'Administrator',
      firstName: 'Aneeb',
      lastName: 'Azmat',
    };
    next();
  },
}));

vi.mock('../src/db/pool', async () => {
  const actual = await vi.importActual<typeof import('../src/db/pool')>('../src/db/pool');
  return {
    ...actual,
    query: vi.fn(),
  };
});

function sqlResult<T>(rows: T[]) {
  return {
    recordset: rows,
    recordsets: [rows],
    output: {},
    rowsAffected: [rows.length],
  } as never;
}

describe('Database-Backed Shop Profile & Media API (/api/v1/shop-profile, /api/v1/media)', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns default profile when dbo.ShopProfileSetting has no row yet', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([]));

    const res = await request(app).get('/api/v1/shop-profile');
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('CoolAir HVAC & Appliances (Demo)');
    expect(res.body.data.defaultTaxRate).toBe(0);
    expect(res.body.data.heroImageUrl).toBe('/images/hero-hvac.jpg');
    expect(res.body.data.shopImageUrl).toBe('/images/shop-showroom.jpg');
  });

  it('updates shop profile, extracts iframe src, and persists media URLs in SQL Server', async () => {
    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([]))
      .mockResolvedValueOnce(sqlResult([]));

    const res = await request(app)
      .patch('/api/v1/shop-profile')
      .send({
        name: 'Lahore Cooling Center',
        address: 'Shop 4, Brandreth Road, Lahore',
        phone: '+92-300-1122334',
        email: 'sales@lahorecooling.pk',
        defaultTaxRate: 0.17,
        heroImageUrl: '/api/v1/media/assets/10',
        shopImageUrl: '/api/v1/media/assets/11',
        logoUrl: '/api/v1/media/assets/12',
        mapEmbedUrl: '<iframe src="https://www.google.com/maps/embed?pb=!1m18" width="600"></iframe>',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Lahore Cooling Center');
    expect(res.body.data.mapEmbedUrl).toBe('https://www.google.com/maps/embed?pb=!1m18');
    expect(res.body.data.heroImageUrl).toBe('/api/v1/media/assets/10');
    expect(res.body.data.shopImageUrl).toBe('/api/v1/media/assets/11');
    expect(res.body.data.logoUrl).toBe('/api/v1/media/assets/12');
    expect(res.body.data.defaultTaxRate).toBe(0.17);
    expect(vi.mocked(dbPool.query)).toHaveBeenCalledTimes(2);
  });

  it('stores uploaded binary image in dbo.MediaAsset and serves bytes from GET /api/v1/media/assets/:id', async () => {
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const tinyPngDataUrl = `data:image/png;base64,${tinyPngBase64}`;

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([])) // Sha256 dedup check
      .mockResolvedValueOnce(sqlResult([{ MediaAssetId: 21 }])); // INSERT OUTPUT

    const uploadRes = await request(app).post('/api/v1/media/upload').send({
      fileName: 'hero-banner.png',
      dataUrl: tinyPngDataUrl,
    });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data).toEqual({
      mediaAssetId: 21,
      url: '/api/v1/media/assets/21',
    });

    const badRes = await request(app).post('/api/v1/media/upload').send({
      fileName: 'bad.svg',
      dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    });
    expect(badRes.status).toBe(400);

    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([
        {
          MediaAssetId: 21,
          FileName: 'hero-banner.png',
          MimeType: 'image/png',
          ByteSize: 68,
          ImageData: Buffer.from(tinyPngBase64, 'base64'),
          Sha256: 'abc123'.padEnd(64, '0'),
          CreatedAt: new Date(),
        },
      ]),
    );

    const fetchRes = await request(app).get('/api/v1/media/assets/21');
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.headers['content-type']).toContain('image/png');
    expect(Buffer.isBuffer(fetchRes.body)).toBe(true);

    vi.mocked(dbPool.query).mockResolvedValueOnce(sqlResult([]));
    const missRes = await request(app).get('/api/v1/media/assets/9999');
    expect(missRes.status).toBe(404);
  });

  it('reads and updates product image mappings in dbo.ProductMedia', async () => {
    vi.mocked(dbPool.query).mockResolvedValueOnce(
      sqlResult([{ EntityId: 1, ImageUrl: '/api/v1/media/assets/21' }]),
    );
    const listRes = await request(app).get('/api/v1/media/product-images');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual({ '1': '/api/v1/media/assets/21' });

    vi.mocked(dbPool.query)
      .mockResolvedValueOnce(sqlResult([{ MediaAssetId: 21 }]))
      .mockResolvedValueOnce(sqlResult([]));
    const putRes = await request(app)
      .put('/api/v1/media/product-images/1')
      .send({ imageUrl: '/api/v1/media/assets/21' });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data).toEqual({ productId: 1, imageUrl: '/api/v1/media/assets/21' });
  });

  it('rejects non-http map URLs (XSS protocol guard)', async () => {
    const res = await request(app).patch('/api/v1/shop-profile').send({
      mapEmbedUrl: 'javascript:alert(1)',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
