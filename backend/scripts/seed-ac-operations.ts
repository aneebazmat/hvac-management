import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { closePool, query } from '../src/db/pool';
import * as catalogService from '../src/modules/catalog/catalog.service';
import type { ACType, RefrigerantType } from '../src/modules/catalog/catalog.schema';
import * as customersService from '../src/modules/customers/customers.service';
import * as financeService from '../src/modules/finance/finance.service';
import * as inventoryService from '../src/modules/inventory/inventory.service';
import { saveUploadedImage } from '../src/modules/media/media.service';
import * as purchasesService from '../src/modules/purchases/purchases.service';
import * as salesService from '../src/modules/sales/sales.service';
import * as servicesService from '../src/modules/services/services.service';
import { updateShopProfile } from '../src/modules/settings/shopProfile.service';

interface AcSeedSpec {
  productName: string;
  model: string;
  brandName: string;
  retailPrice: number;
  wholeSalePrice: number;
  acType: ACType;
  coolingCapacity: number;
  refrigerantType: RefrigerantType;
  isInverter: boolean;
  imageKey: 'hero' | 'install' | 'commercial' | 'showroom';
}

const AC_PRODUCTS: AcSeedSpec[] = [
  {
    productName: 'O General Tropical 2.0 Ton Inverter Split AC',
    model: 'ASGG24CPTA-V',
    brandName: 'O General',
    retailPrice: 295000,
    wholeSalePrice: 268000,
    acType: 'Split',
    coolingCapacity: 2.0,
    refrigerantType: 'R32',
    isInverter: true,
    imageKey: 'install',
  },
  {
    productName: 'Midea Xtreme 1.0 Ton Inverter Split AC',
    model: 'MSAGBU-12HRFN8',
    brandName: 'Midea',
    retailPrice: 158000,
    wholeSalePrice: 142000,
    acType: 'Split',
    coolingCapacity: 1.0,
    refrigerantType: 'R32',
    isInverter: true,
    imageKey: 'hero',
  },
  {
    productName: 'O General Heavy Duty 1.5 Ton Window AC',
    model: 'AXGA18FHTB-T3',
    brandName: 'O General',
    retailPrice: 195000,
    wholeSalePrice: 176000,
    acType: 'Window',
    coolingCapacity: 1.5,
    refrigerantType: 'R410A',
    isInverter: false,
    imageKey: 'install',
  },
  {
    productName: 'Aftron Tropical 2.0 Ton Window AC',
    model: 'AFW-24800T3',
    brandName: 'Aftron',
    retailPrice: 182000,
    wholeSalePrice: 165000,
    acType: 'Window',
    coolingCapacity: 2.0,
    refrigerantType: 'R22',
    isInverter: false,
    imageKey: 'showroom',
  },
  {
    productName: 'LG Dual-Vane 3.0 Ton 4-Way Cassette Inverter AC',
    model: 'ZTNQ36GMLA0',
    brandName: 'LG',
    retailPrice: 520000,
    wholeSalePrice: 475000,
    acType: 'Cassette (Ceiling-Mounted)',
    coolingCapacity: 3.0,
    refrigerantType: 'R32',
    isInverter: true,
    imageKey: 'commercial',
  },
  {
    productName: 'Midea BreezeleSS 4.0 Ton Ceiling Cassette AC',
    model: 'MCD1-48HRFN8',
    brandName: 'Midea',
    retailPrice: 640000,
    wholeSalePrice: 590000,
    acType: 'Cassette (Ceiling-Mounted)',
    coolingCapacity: 4.0,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'commercial',
  },
  {
    productName: 'Carrier Concealed 3.5 Ton Ducted Split AC',
    model: '42QTD042DS-T3',
    brandName: 'Carrier',
    retailPrice: 610000,
    wholeSalePrice: 560000,
    acType: 'Ducted Split',
    coolingCapacity: 3.5,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'install',
  },
  {
    productName: 'Samsung High-Static 5.0 Ton Ducted Split AC',
    model: 'AC052RNMDKG-SG',
    brandName: 'Samsung',
    retailPrice: 790000,
    wholeSalePrice: 730000,
    acType: 'Ducted Split',
    coolingCapacity: 5.0,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'commercial',
  },
  {
    productName: 'Carrier Rooftop 5.0 Ton Packaged Central AC',
    model: '50TC-06A2A0',
    brandName: 'Carrier',
    retailPrice: 980000,
    wholeSalePrice: 910000,
    acType: 'Central',
    coolingCapacity: 5.0,
    refrigerantType: 'R410A',
    isInverter: false,
    imageKey: 'commercial',
  },
  {
    productName: 'Mitsubishi Electric 6.0 Ton Central Air Handler AC',
    model: 'PEAD-RP140JAQ',
    brandName: 'Mitsubishi',
    retailPrice: 1250000,
    wholeSalePrice: 1150000,
    acType: 'Central',
    coolingCapacity: 6.0,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'commercial',
  },
  {
    productName: 'LG Multi V 8.0 Ton VRF Outdoor System',
    model: 'ARUN080LTE5',
    brandName: 'LG',
    retailPrice: 2150000,
    wholeSalePrice: 1980000,
    acType: 'VRF / VRV',
    coolingCapacity: 8.0,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'commercial',
  },
  {
    productName: 'Mitsubishi City Multi 10.0 Ton VRF Modular AC',
    model: 'PUHY-P300YNW-A1',
    brandName: 'Mitsubishi',
    retailPrice: 2850000,
    wholeSalePrice: 2620000,
    acType: 'VRF / VRV',
    coolingCapacity: 10.0,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'commercial',
  },
  {
    productName: 'Gree I-Shine 4.0 Ton Commercial Floor Standing AC',
    model: 'GVH48AL-M3NNC7A',
    brandName: 'Gree',
    retailPrice: 585000,
    wholeSalePrice: 535000,
    acType: 'Floor Standing',
    coolingCapacity: 4.0,
    refrigerantType: 'R410A',
    isInverter: true,
    imageKey: 'showroom',
  },
  {
    productName: 'Hisense Compact 1.0 Ton Portable AC',
    model: 'AP-10CR1SEPS',
    brandName: 'Hisense',
    retailPrice: 118000,
    wholeSalePrice: 105000,
    acType: 'Portable',
    coolingCapacity: 1.0,
    refrigerantType: 'R32',
    isInverter: false,
    imageKey: 'hero',
  },
  {
    productName: 'Westpoint 1.5 Ton Inverter Portable AC',
    model: 'WPC-1812E',
    brandName: 'Westpoint',
    retailPrice: 145000,
    wholeSalePrice: 130000,
    acType: 'Portable',
    coolingCapacity: 1.5,
    refrigerantType: 'R32',
    isInverter: true,
    imageKey: 'install',
  },
];

async function uploadLocalImageToDb(
  filePath: string,
  fileName: string,
  adminId: number,
): Promise<{ mediaAssetId: number; url: string }> {
  const buf = await fs.readFile(filePath);
  const dataUrl = `data:image/jpeg;base64,${buf.toString('base64')}`;
  return saveUploadedImage(fileName, dataUrl, adminId);
}

async function main() {
  console.log('--- Seeding AC-Only Products & Operational Modules directly into SQL Server ---');

  const empRes = await query<{ EmployeeId: number; FirstName: string; RoleName: string }>(
    `SELECT e.EmployeeId, e.FirstName, r.RoleName
     FROM dbo.Employee e
     JOIN dbo.Role r ON r.RoleId = e.RoleId
     WHERE e.IsActive = 1`,
  );
  const adminId = empRes.recordset.find((e) => e.RoleName === 'Administrator')?.EmployeeId ?? 5;
  const salesId = empRes.recordset.find((e) => e.RoleName === 'Sales Staff')?.EmployeeId ?? 4;
  const invId = empRes.recordset.find((e) => e.RoleName === 'InventoryStaff')?.EmployeeId ?? 6;
  const techIds = empRes.recordset
    .filter((e) => e.RoleName === 'Technician')
    .map((e) => e.EmployeeId);
  const tech1 = techIds[0] ?? 1;
  const tech2 = techIds[1] ?? tech1;

  // 1. Upload Showroom/Hero/HVAC photos into SQL Server MediaAsset (binary VARBINARY(MAX))
  const imagesDir = path.resolve(process.cwd(), '../frontend/public/images');
  const heroMedia = await uploadLocalImageToDb(
    path.join(imagesDir, 'hero-hvac.jpg'),
    'hero-hvac.jpg',
    adminId,
  );
  const showroomMedia = await uploadLocalImageToDb(
    path.join(imagesDir, 'shop-showroom.jpg'),
    'shop-showroom.jpg',
    adminId,
  );
  const installMedia = await uploadLocalImageToDb(
    path.join(imagesDir, 'hvac-installation.jpg'),
    'hvac-installation.jpg',
    adminId,
  );
  const commercialMedia = await uploadLocalImageToDb(
    path.join(imagesDir, 'hvac-commercial.jpg'),
    'hvac-commercial.jpg',
    adminId,
  );

  const imageMap = {
    hero: heroMedia,
    showroom: showroomMedia,
    install: installMedia,
    commercial: commercialMedia,
  } as const;

  // Link ShopProfileSetting hero + showroom images directly to SQL MediaAsset URLs
  await updateShopProfile({
    heroImageUrl: heroMedia.url,
    shopImageUrl: showroomMedia.url,
  });
  console.log('1. Uploaded MediaAssets & linked ShopProfileSetting to SQL Server URLs:', {
    hero: heroMedia.url,
    shop: showroomMedia.url,
  });

  // Seed SiteSlide rows if dbo.SiteSlide exists
  const slideTableCheck = await query<{ HasTable: number | null }>(
    `SELECT OBJECT_ID(N'dbo.SiteSlide', N'U') AS HasTable`,
  );
  if (slideTableCheck.recordset[0]?.HasTable) {
    const slideSeeds = [
      {
        pageKey: 'home',
        sortOrder: 1,
        media: heroMedia,
        alt: 'CoolTech Services showroom and AC lineup',
        badge: 'T3 Tropicalized Cooling',
        title: 'Showroom & HVAC Engineering',
        subtitle: 'Certified AC sales, installation, and inverter diagnostics.',
      },
      {
        pageKey: 'home',
        sortOrder: 2,
        media: installMedia,
        alt: 'Certified technician inspecting wall-mounted inverter split AC',
        badge: 'Certified Dispatch',
        title: 'Clean Residential & Villa Installations',
        subtitle: 'Nitrogen flushing, vacuum pull-down, and OEM warranty logging.',
      },
      {
        pageKey: 'home',
        sortOrder: 3,
        media: commercialMedia,
        alt: 'Commercial rooftop VRF condenser installation',
        badge: 'Commercial & 48°C Rated',
        title: 'VRF, Ducted & Central Rooftop Systems',
        subtitle: 'Engineered to maintain steady capacity in peak summer heat.',
      },
      {
        pageKey: 'home',
        sortOrder: 4,
        media: showroomMedia,
        alt: 'Showroom workshop and counter',
        badge: 'Visit Our Showroom',
        title: 'Walk-in Sales & Spare Parts Counter',
        subtitle: 'Retail and wholesale HVAC inventory ready for pickup.',
      },
      {
        pageKey: 'about',
        sortOrder: 1,
        media: showroomMedia,
        alt: 'Showroom display floor',
        badge: 'Showroom & Workshop',
        title: 'Showroom & Workshop Display Floor',
        subtitle: '15+ years serving residential and commercial properties.',
      },
      {
        pageKey: 'about',
        sortOrder: 2,
        media: installMedia,
        alt: 'Technician commissioning inverter AC unit',
        badge: 'Field Team',
        title: 'Trained Installation & Repair Specialists',
        subtitle: 'Clean indoor workmanship & calibrated system diagnostics.',
      },
      {
        pageKey: 'about',
        sortOrder: 3,
        media: commercialMedia,
        alt: 'High-capacity commercial rooftop HVAC',
        badge: 'Commercial HVAC',
        title: 'High-Capacity Multi-Zone Cooling',
        subtitle: 'Reliable T3 condensers built for extreme peak ambient heat.',
      },
      {
        pageKey: 'services',
        sortOrder: 1,
        media: installMedia,
        alt: 'Technician inspecting split AC system',
        badge: 'Residential Service',
        title: 'Split & Multi-Split Diagnostics',
        subtitle: 'Coil washing, capacitor testing, and inverter board inspection.',
      },
      {
        pageKey: 'services',
        sortOrder: 2,
        media: commercialMedia,
        alt: 'Rooftop commercial condenser service',
        badge: 'Commercial & VRF',
        title: 'Rooftop Condenser & Ducted Maintenance',
        subtitle: 'Preventive AMC contracts engineered for 48°C summer peaks.',
      },
      {
        pageKey: 'contact',
        sortOrder: 1,
        media: showroomMedia,
        alt: 'Showroom and parts counter',
        badge: 'Showroom & Counter',
        title: 'Direct Showroom Pickup & Inquiries',
        subtitle: 'Fast callbacks for residential & commercial HVAC requests.',
      },
      {
        pageKey: 'contact',
        sortOrder: 2,
        media: heroMedia,
        alt: 'Installed cooling units',
        badge: 'Technical Support',
        title: 'Site Surveys & Annual Maintenance Quotes',
        subtitle: 'Talk directly with our HVAC dispatch desk.',
      },
    ];

    for (const s of slideSeeds) {
      await query(
        `IF NOT EXISTS (SELECT 1 FROM dbo.SiteSlide WHERE PageKey = @PageKey AND SortOrder = @SortOrder)
         BEGIN
           INSERT INTO dbo.SiteSlide (PageKey, SortOrder, MediaAssetId, ImageUrl, AltText, Badge, Title, Subtitle, IsActive)
           VALUES (@PageKey, @SortOrder, @MediaAssetId, @ImageUrl, @AltText, @Badge, @Title, @Subtitle, 1);
         END`,
        {
          PageKey: s.pageKey,
          SortOrder: s.sortOrder,
          MediaAssetId: s.media.mediaAssetId,
          ImageUrl: s.media.url,
          AltText: s.alt,
          Badge: s.badge,
          Title: s.title,
          Subtitle: s.subtitle,
        },
      );
    }
    console.log('   Seeded dbo.SiteSlide records linked to dbo.MediaAsset.');
  } else {
    console.log('   Skipping dbo.SiteSlide (apply sql/07_website_tables.sql when ready).');
  }

  // 2. Seed AC Products ONLY (all 8 ACTypes) into dbo.Product + dbo.AC + dbo.ProductMedia
  const catRes = await query<{ CategoryId: number }>(
    `SELECT TOP 1 CategoryId FROM dbo.Category WHERE CategoryName = N'Air Conditioner'`,
  );
  const acCategoryId = catRes.recordset[0]?.CategoryId ?? 1;

  const brandRows = await query<{ BrandId: number; BrandName: string }>(
    `SELECT BrandId, BrandName FROM dbo.Brand`,
  );
  const brandByName = new Map(brandRows.recordset.map((b) => [b.BrandName.toLowerCase(), b.BrandId]));

  const existingProducts = await query<{ ProductId: number; Model: string }>(
    `SELECT ProductId, Model FROM dbo.Product`,
  );
  const productByModel = new Map(existingProducts.recordset.map((p) => [p.Model, p.ProductId]));

  for (const spec of AC_PRODUCTS) {
    const existingId = productByModel.get(spec.model);
    if (existingId) {
      continue;
    }
    const brandId = brandByName.get(spec.brandName.toLowerCase());
    if (!brandId) {
      throw new Error(`Brand "${spec.brandName}" not found in dbo.Brand`);
    }
    const created = await catalogService.createProduct({
      kind: 'AC',
      categoryId: acCategoryId,
      brandId,
      productName: spec.productName,
      model: spec.model,
      unitOfMeasure: 'Unit',
      retailPrice: spec.retailPrice,
      wholeSalePrice: spec.wholeSalePrice,
      isSerialTracked: true,
      isActive: true,
      imageUrl: imageMap[spec.imageKey].url,
      acType: spec.acType,
      coolingCapacity: spec.coolingCapacity,
      refrigerantType: spec.refrigerantType,
      isInverter: spec.isInverter,
    });
    productByModel.set(spec.model, created.productId);
  }
  console.log(`2. AC Catalog ready in DB (${productByModel.size} AC models total).`);

  // Ensure ProductId 2 uses DB MediaAsset too instead of external CDN URL if desired? Only if missing or external:
  // Leaving Product 2's user-chosen image intact unless missing.

  // 3. Seed Retail & Wholesale Customers
  const custSeeds = [
    {
      firstName: 'Al-Zahra',
      lastName: 'Hospitality',
      email: 'procurement@alzahra-hotels.ae',
      phone: '+971-4-409-2211',
      address: 'Marina Promenade Tower 4, Dubai Marina',
      type: 'Wholesale' as const,
      businessName: 'Al-Zahra Hospitality LLC',
      taxOrRegistrationNumber: 'TRN-100442198200003',
    },
    {
      firstName: 'Bilal',
      lastName: 'Farooq',
      email: 'projects@gulfmech.ae',
      phone: '+971-50-611-8899',
      address: 'Warehouse 21, Al Quoz Industrial Area 2, Dubai',
      type: 'Wholesale' as const,
      businessName: 'Gulf Electromechanical Contractors',
      taxOrRegistrationNumber: 'TRN-100559120400003',
    },
    {
      firstName: 'Omar',
      lastName: 'Al-Mansoori',
      email: 'omar.mansoori@arabianhome.ae',
      phone: '+971-52-334-7711',
      address: 'Villa 42, Saheel, Arabian Ranches, Dubai',
      type: 'Retail' as const,
      businessName: null,
      taxOrRegistrationNumber: null,
    },
    {
      firstName: 'Tariq',
      lastName: 'Mehmood',
      email: 'tariq.mehmood@sharjahmail.ae',
      phone: '+971-56-882-1940',
      address: 'Al Majaz 2, Corniche Street, Sharjah',
      type: 'Retail' as const,
      businessName: null,
      taxOrRegistrationNumber: null,
    },
  ];

  const existingCustomers = await query<{ CustomerId: number; Phone: string | null }>(
    `SELECT CustomerId, Phone FROM dbo.Customer`,
  );
  const customerByPhone = new Map(
    existingCustomers.recordset.filter((c) => c.Phone).map((c) => [c.Phone!, c.CustomerId]),
  );

  for (const c of custSeeds) {
    if (customerByPhone.has(c.phone)) continue;
    const created = await customersService.createCustomer({
      firstName: c.firstName,
      lastName: c.lastName,
      email: c.email,
      phone: c.phone,
      address: c.address,
      type: c.type,
      isActive: true,
      businessName: c.businessName,
      taxOrRegistrationNumber: c.taxOrRegistrationNumber,
      confirmRemoveWholesaleDetails: false,
    } as Parameters<typeof customersService.createCustomer>[0]);
    customerByPhone.set(c.phone, created.customerId);
  }
  console.log(`3. Customers ready in DB (${customerByPhone.size} total).`);

  // Helper to get ProductId reliably
  const pid = (model: string): number => {
    const id = productByModel.get(model);
    if (!id) throw new Error(`Missing seeded product ${model}`);
    return id;
  };

  // 4. Seed Purchases + ProductUnit Serial Numbers + PurchasePayments (Administrator)
  const existingPurchaseRes = await query<{ PurchaseId: number; SupplierInvoiceNumber: string | null }>(
    `SELECT PurchaseId, SupplierInvoiceNumber FROM dbo.Purchase WHERE SupplierInvoiceNumber IS NOT NULL`,
  );
  const existingInvoices = new Set(existingPurchaseRes.recordset.map((p) => p.SupplierInvoiceNumber!));

  const purchaseDefs = [
    {
      invoice: 'INV-GR-2026-001',
      supplierId: 1, // Gree Cooling Distributors
      warehouseId: 1, // Main Shop
      remarks: 'Split, Floor Standing & Portable AC stock replenishment (Paid)',
      payFraction: 1,
      paymentMethod: 'BankTransfer' as const,
      lines: [
        {
          productId: pid('MSAGBU-12HRFN8'),
          quantity: 6,
          unitCost: 118000,
          serialNumbers: ['MD12-001', 'MD12-002', 'MD12-003', 'MD12-004', 'MD12-005', 'MD12-006'],
        },
        {
          productId: pid('GVH48AL-M3NNC7A'),
          quantity: 4,
          unitCost: 470000,
          serialNumbers: ['GR48-001', 'GR48-002', 'GR48-003', 'GR48-004'],
        },
        {
          productId: pid('WPC-1812E'),
          quantity: 5,
          unitCost: 108000,
          serialNumbers: ['WP18-001', 'WP18-002', 'WP18-003', 'WP18-004', 'WP18-005'],
        },
      ],
    },
    {
      invoice: 'INV-AF-2026-002',
      supplierId: 3, // Al-Futtaim Gulf HVAC Trading
      warehouseId: 1, // Main Shop
      remarks: 'O General & LG Cassette commercial consignment (Partially Paid)',
      payFraction: 0.5,
      paymentMethod: 'Card' as const,
      lines: [
        {
          productId: pid('ASGG24CPTA-V'),
          quantity: 6,
          unitCost: 235000,
          serialNumbers: ['OG24-001', 'OG24-002', 'OG24-003', 'OG24-004', 'OG24-005', 'OG24-006'],
        },
        {
          productId: pid('AXGA18FHTB-T3'),
          quantity: 5,
          unitCost: 148000,
          serialNumbers: ['OG18W-001', 'OG18W-002', 'OG18W-003', 'OG18W-004', 'OG18W-005'],
        },
        {
          productId: pid('ZTNQ36GMLA0'),
          quantity: 3,
          unitCost: 425000,
          serialNumbers: ['LGC36-001', 'LGC36-002', 'LGC36-003'],
        },
      ],
    },
    {
      invoice: 'INV-DV-2026-003',
      supplierId: 4, // Daikin & VRF Systems Depot
      warehouseId: 2, // Sharjah Branch
      remarks: 'Ducted, Central & VRF high-capacity commercial stock (Unpaid credit)',
      payFraction: 0,
      paymentMethod: 'BankTransfer' as const,
      lines: [
        {
          productId: pid('42QTD042DS-T3'),
          quantity: 3,
          unitCost: 500000,
          serialNumbers: ['CR42D-001', 'CR42D-002', 'CR42D-003'],
        },
        {
          productId: pid('PEAD-RP140JAQ'),
          quantity: 2,
          unitCost: 1020000,
          serialNumbers: ['ME140C-001', 'ME140C-002'],
        },
        {
          productId: pid('ARUN080LTE5'),
          quantity: 2,
          unitCost: 1750000,
          serialNumbers: ['LGV80-001', 'LGV80-002'],
        },
      ],
    },
    {
      invoice: 'INV-HS-2026-004',
      supplierId: 2, // Haier Commercial Appliances Supply
      warehouseId: 2, // Sharjah Branch
      remarks: 'Multi-category AC showroom stock (Window, Cassette, Ducted, Central, VRF, Portable)',
      payFraction: 0.6,
      paymentMethod: 'BankTransfer' as const,
      lines: [
        {
          productId: pid('AP-10CR1SEPS'),
          quantity: 6,
          unitCost: 89000,
          serialNumbers: ['HS10P-001', 'HS10P-002', 'HS10P-003', 'HS10P-004', 'HS10P-005', 'HS10P-006'],
        },
        {
          productId: pid('AFW-24800T3'),
          quantity: 4,
          unitCost: 142000,
          serialNumbers: ['AF24W-001', 'AF24W-002', 'AF24W-003', 'AF24W-004'],
        },
        {
          productId: pid('MCD1-48HRFN8'),
          quantity: 2,
          unitCost: 525000,
          serialNumbers: ['MDC48-001', 'MDC48-002'],
        },
        {
          productId: pid('AC052RNMDKG-SG'),
          quantity: 2,
          unitCost: 650000,
          serialNumbers: ['SM52D-001', 'SM52D-002'],
        },
        {
          productId: pid('50TC-06A2A0'),
          quantity: 2,
          unitCost: 810000,
          serialNumbers: ['CR50C-001', 'CR50C-002'],
        },
        {
          productId: pid('PUHY-P300YNW-A1'),
          quantity: 1,
          unitCost: 2350000,
          serialNumbers: ['ME300V-001'],
        },
      ],
    },
  ];

  for (const p of purchaseDefs) {
    if (existingInvoices.has(p.invoice)) continue;
    const created = await purchasesService.createPurchase(
      {
        supplierId: p.supplierId,
        warehouseId: p.warehouseId,
        employeeId: adminId,
        supplierInvoiceNumber: p.invoice,
        remarks: p.remarks,
        lines: p.lines,
      },
      adminId,
    );
    if (p.payFraction > 0 && created.totalAmount > 0) {
      const amount = Math.round(created.totalAmount * p.payFraction);
      await purchasesService.recordPurchasePayment(
        created.purchaseId,
        {
          amount,
          paymentMethod: p.paymentMethod,
          referenceNumber: `PAY-${p.invoice}`,
          employeeResponsibleId: adminId,
        },
        adminId,
      );
    }
  }
  console.log('4. Seeded Purchases, ProductUnit serials & Administrator PurchasePayments.');

  // 5. Inventory min-stock & branch Stock Transfer (Main Shop -> Sharjah Branch)
  const vrfInv = await query<{ InventoryId: number; MinStockQuantity: number }>(
    `SELECT InventoryId, MinStockQuantity
     FROM dbo.Inventory
     WHERE ProductId = @ProductId AND WarehouseId = 2`,
    { ProductId: pid('PUHY-P300YNW-A1') },
  );
  if (vrfInv.recordset[0] && vrfInv.recordset[0].MinStockQuantity < 2) {
    await inventoryService.updateMinStock(vrfInv.recordset[0].InventoryId, {
      minStockQuantity: 2,
    });
  }

  const splitInv = await query<{ InventoryId: number; MinStockQuantity: number }>(
    `SELECT InventoryId, MinStockQuantity
     FROM dbo.Inventory
     WHERE ProductId = @ProductId AND WarehouseId = 1`,
    { ProductId: pid('ASGG24CPTA-V') },
  );
  if (splitInv.recordset[0] && splitInv.recordset[0].MinStockQuantity < 3) {
    await inventoryService.updateMinStock(splitInv.recordset[0].InventoryId, {
      minStockQuantity: 3,
    });
  }

  const transferCheck = await query<{ MovementId: number }>(
    `SELECT TOP 1 MovementId
     FROM dbo.StockMovement
     WHERE MovementType = N'TransferOut' AND Remarks LIKE N'%SEED-XFER-01%'`,
  );
  if (!transferCheck.recordset[0]) {
    await inventoryService.transferStock(
      {
        fromWarehouseId: 1,
        toWarehouseId: 2,
        productId: pid('MSAGBU-12HRFN8'),
        quantity: 2,
        employeeResponsibleId: invId,
        remarks: 'SEED-XFER-01: Balancing 1.0 Ton Midea Split stock to Sharjah Branch',
      },
      invId,
    );
  }
  console.log('5. Updated Low Stock thresholds & executed branch Stock Transfer.');

  // Helper to fetch InStock ProductUnitIds for a product
  async function findInStockUnitIds(productId: number, limit: number): Promise<number[]> {
    const res = await query<{ ProductUnitId: number }>(
      `SELECT TOP (@Limit) ProductUnitId
       FROM dbo.ProductUnit
       WHERE ProductId = @ProductId AND UnitStatus = N'InStock'
       ORDER BY ProductUnitId ASC`,
      { ProductId: productId, Limit: limit },
    );
    return res.recordset.map((r) => r.ProductUnitId);
  }

  // 6. Seed Sales (Retail + Wholesale, Paid / Partially Paid / Unpaid / Draft)
  const existingSalesRemarks = await query<{ Remarks: string | null }>(
    `SELECT Remarks FROM dbo.Sale WHERE Remarks LIKE N'SEED-SALE-%'`,
  );
  const seededSalesTags = new Set(
    existingSalesRemarks.recordset.map((r) => r.Remarks?.split(':')[0] ?? ''),
  );

  // Sale A: Confirmed + Paid Retail Sale (Omar Al-Mansoori - O General 2.0T Split)
  if (!seededSalesTags.has('SEED-SALE-01')) {
    const prodId = pid('ASGG24CPTA-V');
    const custId = customerByPhone.get('+971-52-334-7711')!;
    const draft = await salesService.createDraftSale(
      {
        customerId: custId,
        warehouseId: 1,
        employeeId: salesId,
        saleType: 'Retail',
        discountAmount: 10000,
        taxAmount: 0,
        remarks: 'SEED-SALE-01: Retail villa split AC supply (Paid)',
        lines: [{ productId: prodId, quantity: 2 }],
      },
      salesId,
    );
    const unitIds = await findInStockUnitIds(prodId, 2);
    const start = new Date().toISOString().slice(0, 10);
    const end = new Date(Date.now() + 365 * 3 * 86400_000).toISOString().slice(0, 10);
    const confirmed = await salesService.confirmSale(
      draft.saleId,
      {
        employeeResponsibleId: salesId,
        serialSelections:
          unitIds.length === 2
            ? [
                {
                  saleDetailId: draft.lines[0]!.saleDetailId,
                  productUnitIds: unitIds,
                  warrantyStartDate: start,
                  warrantyEndDate: end,
                },
              ]
            : [],
      },
      salesId,
    );
    await salesService.recordSalePayment(
      confirmed.saleId,
      {
        amount: confirmed.totalAmount,
        paymentMethod: 'Card',
        referenceNumber: 'RCPT-SALE-001',
        employeeResponsibleId: salesId,
      },
      salesId,
    );
  }

  // Sale B: Confirmed + Partially Paid Wholesale Sale (Al-Zahra Hospitality - LG 3.0T Cassette)
  if (!seededSalesTags.has('SEED-SALE-02')) {
    const prodId = pid('ZTNQ36GMLA0');
    const custId = customerByPhone.get('+971-4-409-2211')!;
    const draft = await salesService.createDraftSale(
      {
        customerId: custId,
        warehouseId: 1,
        employeeId: salesId,
        saleType: 'Wholesale',
        discountAmount: 25000,
        taxAmount: 0,
        remarks: 'SEED-SALE-02: Wholesale lobby cassette project (Partially Paid)',
        lines: [{ productId: prodId, quantity: 2 }],
      },
      salesId,
    );
    const unitIds = await findInStockUnitIds(prodId, 2);
    const start = new Date().toISOString().slice(0, 10);
    const end = new Date(Date.now() + 365 * 2 * 86400_000).toISOString().slice(0, 10);
    const confirmed = await salesService.confirmSale(
      draft.saleId,
      {
        employeeResponsibleId: salesId,
        serialSelections:
          unitIds.length === 2
            ? [
                {
                  saleDetailId: draft.lines[0]!.saleDetailId,
                  productUnitIds: unitIds,
                  warrantyStartDate: start,
                  warrantyEndDate: end,
                },
              ]
            : [],
      },
      salesId,
    );
    await salesService.recordSalePayment(
      confirmed.saleId,
      {
        amount: Math.round(confirmed.totalAmount * 0.5),
        paymentMethod: 'BankTransfer',
        referenceNumber: 'ADV-SALE-002',
        employeeResponsibleId: salesId,
      },
      salesId,
    );
  }

  // Sale C: Confirmed + Unpaid Wholesale Sale (Gulf Electromechanical - Carrier 3.5T Ducted)
  if (!seededSalesTags.has('SEED-SALE-03')) {
    const prodId = pid('42QTD042DS-T3');
    const custId = customerByPhone.get('+971-50-611-8899')!;
    const draft = await salesService.createDraftSale(
      {
        customerId: custId,
        warehouseId: 2,
        employeeId: salesId,
        saleType: 'Wholesale',
        discountAmount: 0,
        taxAmount: 0,
        remarks: 'SEED-SALE-03: Commercial ducted unit dispatch (Unpaid credit)',
        lines: [{ productId: prodId, quantity: 1 }],
      },
      salesId,
    );
    const unitIds = await findInStockUnitIds(prodId, 1);
    const start = new Date().toISOString().slice(0, 10);
    const end = new Date(Date.now() + 365 * 2 * 86400_000).toISOString().slice(0, 10);
    await salesService.confirmSale(
      draft.saleId,
      {
        employeeResponsibleId: salesId,
        serialSelections:
          unitIds.length === 1
            ? [
                {
                  saleDetailId: draft.lines[0]!.saleDetailId,
                  productUnitIds: unitIds,
                  warrantyStartDate: start,
                  warrantyEndDate: end,
                },
              ]
            : [],
      },
      salesId,
    );
  }

  // Sale D: Draft Retail Sale (Tariq Mehmood - Westpoint 1.5T Portable AC)
  if (!seededSalesTags.has('SEED-SALE-04')) {
    const prodId = pid('WPC-1812E');
    const custId = customerByPhone.get('+971-56-882-1940')!;
    await salesService.createDraftSale(
      {
        customerId: custId,
        warehouseId: 1,
        employeeId: salesId,
        saleType: 'Retail',
        discountAmount: 0,
        taxAmount: 0,
        remarks: 'SEED-SALE-04: Draft showroom portable AC quote ready to confirm',
        lines: [{ productId: prodId, quantity: 1 }],
      },
      salesId,
    );
  }
  console.log('6. Seeded Retail & Wholesale Sales (Paid, Partially Paid, Unpaid, Draft).');

  // 7. Seed Service Orders (Completed + Paid, InProgress on ProductUnit, Assigned, Pending)
  const existingServiceDesc = await query<{ ProblemDescription: string | null }>(
    `SELECT ProblemDescription FROM dbo.ServiceOrder WHERE ProblemDescription LIKE N'SEED-SRV-%'`,
  );
  const seededSrvTags = new Set(
    existingServiceDesc.recordset.map((r) => r.ProblemDescription?.split(':')[0] ?? ''),
  );

  // Pick a Sold unit to link to a real ServiceOrder
  const soldUnitRes = await query<{ ProductUnitId: number }>(
    `SELECT TOP 1 ProductUnitId FROM dbo.ProductUnit WHERE UnitStatus = N'Sold' ORDER BY ProductUnitId ASC`,
  );
  const soldUnitId = soldUnitRes.recordset[0]?.ProductUnitId ?? null;

  // ServiceOrder 1: Completed + Paid Installation
  if (!seededSrvTags.has('SEED-SRV-01')) {
    const custId = customerByPhone.get('+971-4-409-2211')!;
    const ord = await servicesService.createServiceOrder(
      {
        customerId: custId,
        serviceTypeId: 1, // Installation
        createdByEmployeeId: salesId,
        serviceAddress: 'Marina Promenade Tower 4, Lobby Ceiling Zone, Dubai Marina',
        serviceCharges: 18500,
        problemDescription:
          'SEED-SRV-01: Install and commission two 3.0 Ton LG 4-Way Cassette units',
      },
      salesId,
    );
    const assigned = await servicesService.assignTechnicians(ord.serviceOrderId, {
      technicianIds: [tech1],
      remarks: 'Lead cassette commissioning assignment',
    });
    const assignmentId = assigned.assignments[0]!.serviceAssignmentId;
    await servicesService.updateAssignmentStatus(assignmentId, {
      status: 'InProgress',
      remarks: 'Copper flare brazing & nitrogen pressure test underway',
    });
    await servicesService.updateAssignmentStatus(assignmentId, {
      status: 'Completed',
      completionNotes: 'Pressure tested 420 PSI, pulled 300-micron vacuum, commissioned cleanly.',
      finalServiceCharges: 18500,
    });
    await servicesService.recordServicePayment(
      ord.serviceOrderId,
      {
        amount: 18500,
        paymentMethod: 'BankTransfer',
        referenceNumber: 'SRV-PAY-001',
        employeeResponsibleId: salesId,
      },
      salesId,
    );
  }

  // ServiceOrder 2: InProgress Maintenance linked to Sold ProductUnit
  if (!seededSrvTags.has('SEED-SRV-02')) {
    const custId = customerByPhone.get('+971-52-334-7711')!;
    const ord = await servicesService.createServiceOrder(
      {
        customerId: custId,
        serviceTypeId: 3, // Maintenance
        productUnitId: soldUnitId,
        createdByEmployeeId: salesId,
        serviceAddress: 'Villa 42, Saheel, Arabian Ranches, Dubai',
        serviceCharges: 5000,
        problemDescription:
          'SEED-SRV-02: Post-installation airflow check & coil protective treatment',
      },
      salesId,
    );
    const assigned = await servicesService.assignTechnicians(ord.serviceOrderId, {
      technicianIds: [tech2],
      remarks: 'Scheduled villa preventive visit',
    });
    await servicesService.updateAssignmentStatus(assigned.assignments[0]!.serviceAssignmentId, {
      status: 'InProgress',
      remarks: 'Inspecting outdoor condenser airflow & superheat calibration',
    });
  }

  // ServiceOrder 3: Assigned Repairing
  if (!seededSrvTags.has('SEED-SRV-03')) {
    const custId = customerByPhone.get('+971-50-611-8899')!;
    const ord = await servicesService.createServiceOrder(
      {
        customerId: custId,
        serviceTypeId: 2, // Repairing
        createdByEmployeeId: salesId,
        serviceAddress: 'Warehouse 21 Office Block, Al Quoz 2, Dubai',
        serviceCharges: 9500,
        problemDescription:
          'SEED-SRV-03: Replace faulty high-pressure switch & recharge R410A refrigerant',
      },
      salesId,
    );
    await servicesService.assignTechnicians(ord.serviceOrderId, {
      technicianIds: Array.from(new Set([tech1, tech2])),
      remarks: 'Two-technician commercial rooftop repair team',
    });
  }

  // ServiceOrder 4: Pending Inspection (Unassigned)
  if (!seededSrvTags.has('SEED-SRV-04')) {
    const custId = customerByPhone.get('+971-56-882-1940')!;
    await servicesService.createServiceOrder(
      {
        customerId: custId,
        serviceTypeId: 4, // Inspection
        createdByEmployeeId: salesId,
        serviceAddress: 'Al Majaz 2, Corniche Street, Sharjah',
        serviceCharges: 1500,
        problemDescription:
          'SEED-SRV-04: Pre-summer cooling load inspection for 2 bedrooms and lounge',
      },
      salesId,
    );
  }
  console.log('7. Seeded Service Orders across Pending, Assigned, InProgress, Completed.');

  // 8. Seed Finance Expenses (All handled by Administrator ID = 5)
  const existingExpRefs = await query<{ ReferenceNumber: string | null }>(
    `SELECT ReferenceNumber FROM dbo.Expense WHERE ReferenceNumber LIKE N'EXP-SEED-%'`,
  );
  const expRefSet = new Set(existingExpRefs.recordset.map((e) => e.ReferenceNumber!));

  const expensesSeed = [
    {
      referenceNumber: 'EXP-SEED-01',
      expenseCategory: 'Rent' as const,
      amount: 180000,
      paymentMethod: 'BankTransfer' as const,
      description: 'Main Showroom & Workshop Monthly Lease',
    },
    {
      referenceNumber: 'EXP-SEED-02',
      expenseCategory: 'Utilities' as const,
      amount: 42500,
      paymentMethod: 'Card' as const,
      description: 'DEWA & Three-Phase Workshop Testing Bay Electricity',
    },
    {
      referenceNumber: 'EXP-SEED-03',
      expenseCategory: 'Transport' as const,
      amount: 18500,
      paymentMethod: 'Cash' as const,
      description: 'Delivery Pickup Fuel & Inter-Emirate Dispatch Tolls',
    },
    {
      referenceNumber: 'EXP-SEED-04',
      expenseCategory: 'Salaries' as const,
      amount: 125000,
      paymentMethod: 'BankTransfer' as const,
      description: 'Field Technicians & Operations Staff Monthly Allowances',
    },
    {
      referenceNumber: 'EXP-SEED-05',
      expenseCategory: 'Maintenance' as const,
      amount: 14200,
      paymentMethod: 'Cash' as const,
      description: 'Vacuum Pump Oil, Digital Manifold Calibration & Tool Kit Refresh',
    },
  ];

  for (const exp of expensesSeed) {
    if (expRefSet.has(exp.referenceNumber)) continue;
    await financeService.createExpense(
      {
        expenseCategory: exp.expenseCategory,
        amount: exp.amount,
        paymentMethod: exp.paymentMethod,
        referenceNumber: exp.referenceNumber,
        description: exp.description,
        employeeId: adminId,
      },
      adminId,
    );
  }
  console.log('8. Seeded Finance Expenses under Administrator.');

  console.log('--- Seeding complete! ---');
  await closePool();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await closePool();
  process.exit(1);
});
