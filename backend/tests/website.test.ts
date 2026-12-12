import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

const dbMock = vi.hoisted(() => ({
  txQuery: vi.fn(),
  withTransaction: vi.fn(),
  query: vi.fn(),
  executeProcedure: vi.fn(),
  checkDbHealth: vi.fn(),
}));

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

vi.mock('../src/db/pool', () => ({
  withTransaction: dbMock.withTransaction,
  query: dbMock.query,
  executeProcedure: dbMock.executeProcedure,
  checkDbHealth: dbMock.checkDbHealth,
  getPool: vi.fn(),
  closePool: vi.fn(),
}));

describe('Website Module API (/api/v1/blog, /api/v1/inquiries, /api/v1/public)', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    dbMock.withTransaction.mockImplementation(
      async (callback: (tx: { query: typeof dbMock.txQuery }) => Promise<unknown>) =>
        callback({ query: dbMock.txQuery }),
    );
  });

  describe('Dubai Blog API (/api/v1/blog)', () => {
    it('lists published Dubai HVAC articles from SQL Server', async () => {
      dbMock.query.mockResolvedValueOnce({
        recordset: [
          {
            BlogPostId: 1,
            Slug: 'preparing-split-and-ducted-ac-for-dubai-48c-summer-peak',
            Title: "Preparing Your Split & Ducted AC for Dubai's 48°C Summer Peak",
            Excerpt: 'Essential coil wash and pressure checks before peak summer.',
            Content: 'Detailed pre-summer inspection steps across Dubai Marina and JBR.',
            Category: 'Summer Prep',
            DubaiArea: 'Dubai Marina & JBR',
            Author: 'Engr. Tariq Al-Mansoori',
            ReadTimeMinutes: 5,
            IsPublished: true,
            CreatedAt: '2026-04-02T09:00:00.000Z',
            UpdatedAt: '2026-04-02T09:00:00.000Z',
          },
        ],
      });

      const res = await request(app).get('/api/v1/blog').query({ category: 'Summer Prep' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({
        id: 1,
        category: 'Summer Prep',
        dubaiArea: 'Dubai Marina & JBR',
        isPublished: true,
      });
    });

    it('creates, updates, and deletes a Dubai blog article in SQL Server', async () => {
      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 12345 }] })
        .mockResolvedValueOnce({ recordset: [{ ExistingCount: 0 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              BlogPostId: 7,
              Slug: 'ductless-mini-split-guide-for-jvc-townhouses',
              Title: 'Ductless Mini-Split Guide for JVC Townhouses',
              Excerpt: 'Sizing tropicalized split AC units cleanly for Jumeirah Village Circle homes.',
              Content:
                'When sizing air conditioning for Jumeirah Village Circle townhouses, always verify T3 compressor ambient ratings and static air balance across upper bedrooms.',
              Category: 'Technical Guide',
              DubaiArea: 'Jumeirah Village Circle (JVC)',
              Author: 'Engr. Omar Farooq',
              ReadTimeMinutes: 5,
              IsPublished: true,
              CreatedAt: '2026-12-11T10:00:00.000Z',
              UpdatedAt: '2026-12-11T10:00:00.000Z',
            },
          ],
        });

      const createRes = await request(app).post('/api/v1/blog').send({
        title: 'Ductless Mini-Split Guide for JVC Townhouses',
        excerpt: 'Sizing tropicalized split AC units cleanly for Jumeirah Village Circle homes.',
        content:
          'When sizing air conditioning for Jumeirah Village Circle townhouses, always verify T3 compressor ambient ratings and static air balance across upper bedrooms.',
        category: 'Technical Guide',
        dubaiArea: 'Jumeirah Village Circle (JVC)',
        author: 'Engr. Omar Farooq',
        readTimeMinutes: 5,
        isPublished: true,
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data).toMatchObject({
        id: 7,
        slug: 'ductless-mini-split-guide-for-jvc-townhouses',
        dubaiArea: 'Jumeirah Village Circle (JVC)',
      });

      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 12345 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              BlogPostId: 7,
              Slug: 'ductless-mini-split-guide-for-jvc-townhouses',
              Title: 'Ductless Mini-Split Guide for JVC Townhouses',
              Excerpt: 'Sizing tropicalized split AC units cleanly for Jumeirah Village Circle homes.',
              Content:
                'When sizing air conditioning for Jumeirah Village Circle townhouses, always verify T3 compressor ambient ratings and static air balance across upper bedrooms.',
              Category: 'Technical Guide',
              DubaiArea: 'Jumeirah Village Circle (JVC)',
              Author: 'Engr. Omar Farooq',
              ReadTimeMinutes: 5,
              IsPublished: true,
              CreatedAt: '2026-12-11T10:00:00.000Z',
              UpdatedAt: '2026-12-11T10:00:00.000Z',
            },
          ],
        })
        .mockResolvedValueOnce({
          recordset: [
            {
              BlogPostId: 7,
              Slug: 'ductless-mini-split-guide-for-jvc-townhouses',
              Title: 'Updated Ductless Split Guide for JVC Homes',
              Excerpt: 'Sizing tropicalized split AC units cleanly for Jumeirah Village Circle homes.',
              Content:
                'When sizing air conditioning for Jumeirah Village Circle townhouses, always verify T3 compressor ambient ratings and static air balance across upper bedrooms.',
              Category: 'Technical Guide',
              DubaiArea: 'Jumeirah Village Circle (JVC)',
              Author: 'Engr. Omar Farooq',
              ReadTimeMinutes: 5,
              IsPublished: false,
              CreatedAt: '2026-12-11T10:00:00.000Z',
              UpdatedAt: '2026-12-11T10:05:00.000Z',
            },
          ],
        });

      const patchRes = await request(app).patch('/api/v1/blog/7').send({
        title: 'Updated Ductless Split Guide for JVC Homes',
        isPublished: false,
      });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.title).toBe('Updated Ductless Split Guide for JVC Homes');
      expect(patchRes.body.data.isPublished).toBe(false);

      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 12345 }] })
        .mockResolvedValueOnce({ recordset: [{ BlogPostId: 7 }] });

      const deleteRes = await request(app).delete('/api/v1/blog/7');
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data).toEqual({ deleted: true, id: 7 });
    });
  });

  describe('Contact Inquiries API (/api/v1/inquiries)', () => {
    it('creates, lists, updates status, and deletes an inquiry in SQL Server', async () => {
      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 23456 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              InquiryId: 1,
              FullName: 'Zainab Al-Kuwari',
              Phone: '+971-50-7654321',
              Email: 'zainab@example.com',
              DubaiArea: 'Downtown Dubai',
              Subject: 'VRF Coil Cleaning Quote',
              Message: 'Looking for an annual preventive maintenance contract for a 3-bedroom apartment.',
              Status: 'New',
              CreatedAt: '2026-12-11T10:00:00.000Z',
            },
          ],
        });

      const createRes = await request(app).post('/api/v1/inquiries').send({
        fullName: 'Zainab Al-Kuwari',
        phone: '+971-50-7654321',
        email: 'zainab@example.com',
        dubaiArea: 'Downtown Dubai',
        subject: 'VRF Coil Cleaning Quote',
        message: 'Looking for an annual preventive maintenance contract for a 3-bedroom apartment.',
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data).toMatchObject({
        inquiryId: 1,
        fullName: 'Zainab Al-Kuwari',
        status: 'New',
      });

      dbMock.query.mockResolvedValueOnce({
        recordset: [
          {
            InquiryId: 1,
            FullName: 'Zainab Al-Kuwari',
            Phone: '+971-50-7654321',
            Email: 'zainab@example.com',
            DubaiArea: 'Downtown Dubai',
            Subject: 'VRF Coil Cleaning Quote',
            Message: 'Looking for an annual preventive maintenance contract for a 3-bedroom apartment.',
            Status: 'New',
            CreatedAt: '2026-12-11T10:00:00.000Z',
          },
        ],
      });

      const listRes = await request(app).get('/api/v1/inquiries');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);

      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 23456 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              InquiryId: 1,
              FullName: 'Zainab Al-Kuwari',
              Phone: '+971-50-7654321',
              Email: 'zainab@example.com',
              DubaiArea: 'Downtown Dubai',
              Subject: 'VRF Coil Cleaning Quote',
              Message: 'Looking for an annual preventive maintenance contract for a 3-bedroom apartment.',
              Status: 'InReview',
              CreatedAt: '2026-12-11T10:00:00.000Z',
            },
          ],
        });

      const patchRes = await request(app).patch('/api/v1/inquiries/1').send({
        status: 'InReview',
      });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.status).toBe('InReview');

      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 23456 }] })
        .mockResolvedValueOnce({ recordset: [{ InquiryId: 1 }] });

      const deleteRes = await request(app).delete('/api/v1/inquiries/1');
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data).toEqual({ deleted: true, inquiryId: 1 });
    });
  });

  describe('Public Service Booking API (/api/v1/public/book-service)', () => {
    it('registers a new customer and inserts a Pending ServiceOrder in one transaction', async () => {
      dbMock.txQuery
        .mockResolvedValueOnce({
          recordset: [{ ServiceTypeId: 2, ServiceName: 'AC General Service & Coil Wash', DefaultCharges: 2500, IsActive: true }],
        })
        .mockResolvedValueOnce({ recordset: [] })
        .mockResolvedValueOnce({ recordset: [{ CustomerId: 42 }] })
        .mockResolvedValueOnce({ recordset: [{ ServiceOrderId: 109 }] });

      const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
      const res = await request(app).post('/api/v1/public/book-service').send({
        firstName: 'Tariq',
        lastName: 'Mehmood',
        phone: '+971-52-9988776',
        email: 'tariq@example.com',
        serviceTypeId: 2,
        scheduleDate: tomorrow,
        serviceAddress: 'Marina Gate 1, Apt 2104, Dubai Marina',
        problemDescription: 'Low cooling pressure on living room split unit.',
      });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        serviceOrderId: 109,
        customerId: 42,
        serviceName: 'AC General Service & Coil Wash',
        serviceCharges: 2500,
        status: 'Pending',
      });
      expect(dbMock.txQuery).toHaveBeenCalledTimes(4);
    });

    it('reuses an existing active Customer matched by phone number', async () => {
      dbMock.txQuery
        .mockResolvedValueOnce({
          recordset: [{ ServiceTypeId: 1, ServiceName: 'AC Installation', DefaultCharges: 4500, IsActive: true }],
        })
        .mockResolvedValueOnce({ recordset: [{ CustomerId: 15, IsActive: true }] })
        .mockResolvedValueOnce({ recordset: [{ ServiceOrderId: 110 }] });

      const res = await request(app).post('/api/v1/public/book-service').send({
        firstName: 'Tariq',
        lastName: 'Mehmood',
        phone: '+971-52-9988776',
        serviceTypeId: 1,
        serviceAddress: 'Villa 14, Arabian Ranches 2, Dubai',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.customerId).toBe(15);
      expect(res.body.data.serviceOrderId).toBe(110);
      expect(dbMock.txQuery).toHaveBeenCalledTimes(3);
    });
  });

  describe('Public Product Booking & Showcase API (/api/v1/public/*)', () => {
    it('creates a Draft Sale and SaleDetail in SQL Server for a booked AC unit', async () => {
      dbMock.txQuery
        .mockResolvedValueOnce({
          recordset: [
            {
              ProductId: 10,
              ProductName: 'Gree T3 Inverter Split AC',
              Model: 'GWH18-T3',
              RetailPrice: 165000,
              WholeSalePrice: 152000,
              IsActive: true,
              BrandName: 'Gree',
              CategoryName: 'Air Conditioners',
              ACType: 'Split',
              CoolingCapacity: 1.5,
              RefrigerantType: 'R32',
              ACInverter: true,
              StorageCapacity: null,
              RefInverter: null,
              LoadCapacity: null,
              WmInverter: null,
              VolumeCapacity: null,
              PowerOutputWatts: null,
            },
          ],
        })
        .mockResolvedValueOnce({ recordset: [] })
        .mockResolvedValueOnce({ recordset: [{ CustomerId: 55 }] })
        .mockResolvedValueOnce({ recordset: [] })
        .mockResolvedValueOnce({ recordset: [{ WarehouseId: 1 }] })
        .mockResolvedValueOnce({ recordset: [{ EmployeeId: 2 }] })
        .mockResolvedValueOnce({ recordset: [{ SaleId: 301 }] })
        .mockResolvedValueOnce({ recordset: [] });

      const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
      const res = await request(app).post('/api/v1/public/book-product').send({
        firstName: 'Ayesha',
        lastName: 'Khan',
        phone: '+971-50-2233445',
        email: 'ayesha@example.com',
        productId: 10,
        quantity: 2,
        purchaseType: 'Retail',
        deliveryDate: tomorrow,
        deliveryAddress: 'Marina Residences Tower 2, Dubai',
        notes: 'Include copper piping',
      });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        bookingReference: '#301',
        saleId: 301,
        customerId: 55,
        productId: 10,
        model: 'GWH18-T3',
        specSummary: 'Split · 1.5 Ton · R32 · Inverter',
        quantity: 2,
        unitPrice: 165000,
        totalAmount: 330000,
        status: 'Draft',
      });
      expect(dbMock.txQuery).toHaveBeenCalledTimes(8);
    });

    it('falls back to logging a SQL inquiry when no employee/warehouse exists yet', async () => {
      dbMock.txQuery
        .mockResolvedValueOnce({
          recordset: [
            {
              ProductId: 11,
              ProductName: 'Daikin 2.0 Ton Split',
              Model: 'FTKF24',
              RetailPrice: 210000,
              WholeSalePrice: 195000,
              IsActive: true,
              BrandName: 'Daikin',
              CategoryName: 'Air Conditioners',
              ACType: 'Split',
              CoolingCapacity: 2,
              RefrigerantType: 'R32',
              ACInverter: true,
              StorageCapacity: null,
              RefInverter: null,
              LoadCapacity: null,
              WmInverter: null,
              VolumeCapacity: null,
              PowerOutputWatts: null,
            },
          ],
        })
        .mockResolvedValueOnce({ recordset: [{ CustomerId: 60, IsActive: true }] })
        .mockResolvedValueOnce({ recordset: [] })
        .mockResolvedValueOnce({ recordset: [] })
        .mockResolvedValueOnce({ recordset: [] });

      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 23456 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              InquiryId: 9,
              FullName: 'Omar Farooq',
              Phone: '+971-55-7778899',
              Email: null,
              DubaiArea: 'Online Product Booking',
              Subject: 'Product Order: Daikin 2.0 Ton Split (Qty 1)',
              Message: 'Wholesale order inquiry',
              Status: 'New',
              CreatedAt: '2026-12-11T10:00:00.000Z',
            },
          ],
        });

      const res = await request(app).post('/api/v1/public/book-product').send({
        firstName: 'Omar',
        lastName: 'Farooq',
        phone: '+971-55-7778899',
        productId: 11,
        quantity: 1,
        purchaseType: 'Wholesale',
        deliveryAddress: 'Al Quoz Warehouse 8, Dubai',
      });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        bookingReference: '#60',
        saleId: null,
        customerId: 60,
        status: 'Requested',
        totalAmount: 195000,
      });
    });

    it('returns non-PII public shop stats for landing and about showcase cards', async () => {
      dbMock.query.mockResolvedValueOnce({
        recordset: [
          {
            CustomersServed: 24,
            CompletedServices: 18,
            TotalServiceOrders: 22,
            ConfirmedSales: 15,
            ActiveProducts: 30,
            ActiveBrands: 12,
            UnitsDelivered: 42,
          },
        ],
      });

      const res = await request(app).get('/api/v1/public/stats');
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        establishedYear: 2011,
        yearsOfService: expect.any(Number),
        customersServed: 24,
        completedServices: 18,
        totalServiceOrders: 22,
        confirmedSales: 15,
        activeProducts: 30,
        activeBrands: 12,
        unitsDelivered: 42,
        totalCustomersServed: 12524,
        totalJobsHandled: 28422,
        totalUnitsDelivered: 36042,
      });
      expect(res.body.data.yearsOfService).toBeGreaterThanOrEqual(15);
    });

    it('lists and creates customer reviews directly in SQL Server', async () => {
      dbMock.query.mockResolvedValueOnce({
        recordset: [
          {
            ReviewId: 1,
            CustomerName: 'Faisal Al-Suwaidi',
            LocationOrCompany: 'Al Barsha Villa, Dubai',
            ServiceTag: 'AC Installation',
            Rating: 5,
            Comment: 'Clean nitrogen pressure test and installation.',
            VerifiedCustomer: true,
            CreatedAt: '2026-10-18T10:15:00.000Z',
          },
        ],
      });

      const listRes = await request(app).get('/api/v1/public/reviews');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.items).toHaveLength(1);
      expect(listRes.body.data.summary.averageRating).toBe(5);

      dbMock.query
        .mockResolvedValueOnce({ recordset: [{ HasTable: 34567 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              ReviewId: 7,
              CustomerName: 'Bilal Ahmed',
              LocationOrCompany: 'DHA Phase 6',
              ServiceTag: 'AC Installation',
              Rating: 5,
              Comment: 'Quick clean installation and clear warranty documentation.',
              VerifiedCustomer: true,
              CreatedAt: '2026-12-11T10:10:00.000Z',
            },
          ],
        });

      const postRes = await request(app).post('/api/v1/public/reviews').send({
        customerName: 'Bilal Ahmed',
        locationOrCompany: 'DHA Phase 6',
        serviceTag: 'AC Installation',
        rating: 5,
        comment: 'Quick clean installation and clear warranty documentation.',
      });
      expect(postRes.status).toBe(201);
      expect(postRes.body.data.reviewId).toBe(7);
    });

    it('lists DB-backed site slider slides by pageKey', async () => {
      dbMock.query.mockResolvedValueOnce({
        recordset: [
          {
            SlideId: 1,
            PageKey: 'home',
            SortOrder: 1,
            ImageUrl: '/api/v1/media/assets/10',
            AltText: 'Showroom slide',
            Badge: 'T3 Cooling',
            Title: 'CoolTech Showroom',
            Subtitle: 'Certified sales & service',
          },
        ],
      });

      const res = await request(app).get('/api/v1/public/slides').query({ pageKey: 'home' });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].src).toBe('/api/v1/media/assets/10');
    });
  });
});
