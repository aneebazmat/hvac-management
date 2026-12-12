import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { closePool, query } from '../src/db/pool';
import { saveUploadedImage, setProductImage } from '../src/modules/media/media.service';
import { updateShopProfile } from '../src/modules/settings/shopProfile.service';

const ARTIFACT_DIR = String.raw`C:\Users\hp\.gemini\antigravity\brain\4f2c5e4c-80fc-4270-abcf-fe6bb009e6eb`;
const SCRATCH_IMG_DIR = path.join(ARTIFACT_DIR, 'scratch', 'gen_images');
const PUBLIC_IMG_DIR = path.resolve(process.cwd(), '../frontend/public/images');

async function uploadImageFile(
  filePath: string,
  fileName: string,
  adminId: number,
): Promise<{ mediaAssetId: number; url: string }> {
  const buf = await fs.readFile(filePath);
  const ext = path.extname(fileName).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
  const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
  return saveUploadedImage(fileName, dataUrl, adminId);
}

async function main() {
  console.log('--- Uploading Unique AC Product Photos & Multi-Slide Images to SQL Server ---');

  const empRes = await query<{ EmployeeId: number; RoleName: string }>(
    `SELECT e.EmployeeId, r.RoleName
     FROM dbo.Employee e
     JOIN dbo.Role r ON r.RoleId = e.RoleId
     WHERE e.IsActive = 1`,
  );
  const adminId = empRes.recordset.find((e) => e.RoleName === 'Administrator')?.EmployeeId ?? 5;

  // 1. Upload unique product image per AC model (ProductId 2..17; ProductId 1 keeps /api/v1/media/assets/1)
  const modelToImage: Array<{ model: string; filePath: string; fileName: string }> = [
    {
      model: 'SGS-429',
      filePath: path.join(ARTIFACT_DIR, 'p2_sg_floor_standing_1796989464342.jpg'),
      fileName: 'super-general-2t-floor-standing.jpg',
    },
    {
      model: 'ASGG24CPTA-V',
      filePath: path.join(ARTIFACT_DIR, 'p3_ogen_split_2t_1796989491941.jpg'),
      fileName: 'o-general-2t-inverter-split.jpg',
    },
    {
      model: 'MSAGBU-12HRFN8',
      filePath: path.join(SCRATCH_IMG_DIR, 'p4_midea_split_1t.png'),
      fileName: 'midea-1t-inverter-split.png',
    },
    {
      model: 'AXGA18FHTB-T3',
      filePath: path.join(ARTIFACT_DIR, 'p5_ogen_window_15t_1796989467636.jpg'),
      fileName: 'o-general-15t-window-ac.jpg',
    },
    {
      model: 'AFW-24800T3',
      filePath: path.join(ARTIFACT_DIR, 'p6_aftron_window_2t_1796989478865.jpg'),
      fileName: 'aftron-2t-window-ac.jpg',
    },
    {
      model: 'ZTNQ36GMLA0',
      filePath: path.join(ARTIFACT_DIR, 'p7_lg_cassette_3t_1796989471241.jpg'),
      fileName: 'lg-3t-cassette-inverter.jpg',
    },
    {
      model: 'MCD1-48HRFN8',
      filePath: path.join(ARTIFACT_DIR, 'p8_midea_cassette_4t_1796989493158.jpg'),
      fileName: 'midea-4t-ceiling-cassette.jpg',
    },
    {
      model: '42QTD042DS-T3',
      filePath: path.join(SCRATCH_IMG_DIR, 'p9_carrier_ducted_35t.png'),
      fileName: 'carrier-35t-ducted-split.png',
    },
    {
      model: 'AC052RNMDKG-SG',
      filePath: path.join(SCRATCH_IMG_DIR, 'p10_samsung_ducted_5t.png'),
      fileName: 'samsung-5t-ducted-split.png',
    },
    {
      model: '50TC-06A2A0',
      filePath: path.join(ARTIFACT_DIR, 'p11_carrier_central_5t_1796989472978.jpg'),
      fileName: 'carrier-5t-rooftop-central.jpg',
    },
    {
      model: 'PEAD-RP140JAQ',
      filePath: path.join(ARTIFACT_DIR, 'p12_mitsubishi_central_6t_1796989492784.jpg'),
      fileName: 'mitsubishi-6t-central-ahu.jpg',
    },
    {
      model: 'ARUN080LTE5',
      filePath: path.join(SCRATCH_IMG_DIR, 'p13_lg_vrf_8t.png'),
      fileName: 'lg-8t-vrf-system.png',
    },
    {
      model: 'PUHY-P300YNW-A1',
      filePath: path.join(SCRATCH_IMG_DIR, 'p14_mitsubishi_vrf_10t.png'),
      fileName: 'mitsubishi-10t-vrf-modular.png',
    },
    {
      model: 'GVH48AL-M3NNC7A',
      filePath: path.join(SCRATCH_IMG_DIR, 'p15_gree_floor_4t.png'),
      fileName: 'gree-4t-floor-standing.png',
    },
    {
      model: 'AP-10CR1SEPS',
      filePath: path.join(ARTIFACT_DIR, 'p16_hisense_portable_1t_1796989491277.jpg'),
      fileName: 'hisense-1t-portable-ac.jpg',
    },
    {
      model: 'WPC-1812E',
      filePath: path.join(SCRATCH_IMG_DIR, 'p17_westpoint_portable_15t.png'),
      fileName: 'westpoint-15t-portable-ac.png',
    },
  ];

  const prodRows = await query<{ ProductId: number; Model: string }>(
    `SELECT ProductId, Model FROM dbo.Product`,
  );
  const productByModel = new Map(prodRows.recordset.map((p) => [p.Model, p.ProductId]));

  let linkedProducts = 0;
  for (const item of modelToImage) {
    const productId = productByModel.get(item.model);
    if (!productId) {
      throw new Error(`Product model "${item.model}" not found in dbo.Product`);
    }
    const uploaded = await uploadImageFile(item.filePath, item.fileName, adminId);
    await setProductImage(productId, uploaded.url);
    linkedProducts++;
  }
  console.log(`1. Linked ${linkedProducts} unique AC product images directly in dbo.ProductMedia -> dbo.MediaAsset.`);

  // 2. Upload all 7 editorial HVAC slider images directly into dbo.MediaAsset
  const slideHero = await uploadImageFile(
    path.join(PUBLIC_IMG_DIR, 'hero-hvac.jpg'),
    'slider-hero-hvac.jpg',
    adminId,
  );
  const slideInstall = await uploadImageFile(
    path.join(PUBLIC_IMG_DIR, 'hvac-installation.jpg'),
    'slider-hvac-installation.jpg',
    adminId,
  );
  const slideSkyline = await uploadImageFile(
    path.join(ARTIFACT_DIR, 'slide_dubai_skyline_hvac_1796989474618.jpg'),
    'slider-dubai-skyline-hvac.jpg',
    adminId,
  );
  const slideCommercial = await uploadImageFile(
    path.join(PUBLIC_IMG_DIR, 'hvac-commercial.jpg'),
    'slider-hvac-commercial.jpg',
    adminId,
  );
  const slideManifold = await uploadImageFile(
    path.join(ARTIFACT_DIR, 'slide_tech_copper_brazing_1796989493337.jpg'),
    'slider-tech-copper-brazing.jpg',
    adminId,
  );
  const slideAppliances = await uploadImageFile(
    path.join(PUBLIC_IMG_DIR, 'hvac-appliances.jpg'),
    'slider-hvac-appliances.jpg',
    adminId,
  );
  const slideShowroom = await uploadImageFile(
    path.join(PUBLIC_IMG_DIR, 'shop-showroom.jpg'),
    'slider-shop-showroom.jpg',
    adminId,
  );

  // Keep ShopProfileSetting hero & shop images pointing to DB MediaAsset URLs
  await updateShopProfile({
    heroImageUrl: slideHero.url,
    shopImageUrl: slideShowroom.url,
  });

  // 3. Upsert rich multi-slide sets per public page into dbo.SiteSlide
  const slides = [
    // HOME (6 unique slides)
    {
      pageKey: 'home',
      sortOrder: 1,
      media: slideHero,
      alt: 'CoolTech Services showroom and AC lineup',
      badge: 'T3 Tropicalized Cooling',
      title: 'Showroom & HVAC Engineering',
      subtitle: 'Certified AC sales, installation, and inverter diagnostics.',
    },
    {
      pageKey: 'home',
      sortOrder: 2,
      media: slideSkyline,
      alt: 'Dubai luxury villas and high-rise rooftops equipped with HVAC condensers',
      badge: '48°C Summer Ready',
      title: 'Residential Villas & High-Rise Cooling',
      subtitle: 'T3 tropicalized split, ducted, and VRF systems sized for Gulf peak heat.',
    },
    {
      pageKey: 'home',
      sortOrder: 3,
      media: slideInstall,
      alt: 'Certified technician inspecting wall-mounted inverter split AC',
      badge: 'Certified Dispatch',
      title: 'Precision Split & Ducted Commissioning',
      subtitle: 'Clean wall-mount installation, vacuum draw, and OEM warranty activation.',
    },
    {
      pageKey: 'home',
      sortOrder: 4,
      media: slideManifold,
      alt: 'HVAC engineer operating digital manifold gauge and vacuum pump',
      badge: 'Calibrated Diagnostics',
      title: 'Digital Manifold & Nitrogen Pressure Testing',
      subtitle: 'Subcooling calibration, leak detection, and factory-spec refrigerant charging.',
    },
    {
      pageKey: 'home',
      sortOrder: 5,
      media: slideCommercial,
      alt: 'Commercial rooftop VRF and central air-conditioning installation',
      badge: 'Commercial & VRF',
      title: 'Rooftop Central, Cassette & VRF Arrays',
      subtitle: 'Modular commercial capacity for clinics, offices, showrooms, and mosques.',
    },
    {
      pageKey: 'home',
      sortOrder: 6,
      media: slideShowroom,
      alt: 'Showroom workshop and spare parts counter',
      badge: 'Visit Our Showroom',
      title: 'Walk-In Sales & Wholesale Dispatch Counter',
      subtitle: 'Direct pickup across Main Shop & Sharjah Branch warehouses.',
    },

    // ABOUT (5 unique slides)
    {
      pageKey: 'about',
      sortOrder: 1,
      media: slideShowroom,
      alt: 'Showroom workshop and parts counter',
      badge: 'Est. 2011 · 15+ Years',
      title: 'Showroom, Workshop & Stock Display',
      subtitle: 'Serving homeowners, offices, and electromechanical contractors since 2011.',
    },
    {
      pageKey: 'about',
      sortOrder: 2,
      media: slideSkyline,
      alt: 'Luxury Dubai villas and towers with rooftop HVAC units',
      badge: 'Regional Climate Experts',
      title: 'Built for Extreme High-Ambient Heat',
      subtitle: 'T3 condensers, anti-corrosion coil fins, and DEWA-efficient inverter upgrades.',
    },
    {
      pageKey: 'about',
      sortOrder: 3,
      media: slideManifold,
      alt: 'Field technician using digital refrigeration manifold',
      badge: 'Field Diagnostics',
      title: 'Calibrated Tools & OEM Traceability',
      subtitle: 'Every unit serial number is tracked from warehouse receipt through aftercare.',
    },
    {
      pageKey: 'about',
      sortOrder: 4,
      media: slideCommercial,
      alt: 'High-capacity commercial rooftop HVAC installation',
      badge: 'Commercial Projects',
      title: 'Turnkey Ducted, Cassette & VRF Systems',
      subtitle: 'Load calculation, rigging coordination, and seasonal preventive AMCs.',
    },
    {
      pageKey: 'about',
      sortOrder: 5,
      media: slideAppliances,
      alt: 'Modern indoor cooling showroom display',
      badge: 'Retail & Wholesale',
      title: 'Multi-Brand Authorized Equipment Supply',
      subtitle: 'O General, Gree, Carrier, LG, Midea, Mitsubishi, Samsung & Super General.',
    },

    // SERVICES (4 unique slides)
    {
      pageKey: 'services',
      sortOrder: 1,
      media: slideManifold,
      alt: 'Technician testing inverter condenser pressure with digital gauges',
      badge: 'Live Diagnostics',
      title: 'Pressure Testing & Refrigerant Calibration',
      subtitle: 'Digital manifold diagnostics, R32/R410A recovery, and PCB troubleshooting.',
    },
    {
      pageKey: 'services',
      sortOrder: 2,
      media: slideInstall,
      alt: 'Technician commissioning indoor split air conditioner',
      badge: 'Residential Service',
      title: 'Split, Window & Portable AC Care',
      subtitle: 'Deep chemical coil flushing, drain clearing, and capacitor replacement.',
    },
    {
      pageKey: 'services',
      sortOrder: 3,
      media: slideCommercial,
      alt: 'Rooftop commercial condenser service',
      badge: 'Commercial AMC',
      title: 'Rooftop Central, Ducted & VRF Maintenance',
      subtitle: 'Quarterly preventive maintenance contracts to prevent peak summer shutdowns.',
    },
    {
      pageKey: 'services',
      sortOrder: 4,
      media: slideHero,
      alt: 'Installed HVAC cooling systems',
      badge: 'Warranty Handover',
      title: 'Upfront Quotes & Digital Job History',
      subtitle: 'Track technician assignments, completion notes, and warranty expiry cleanly.',
    },

    // CONTACT (4 unique slides)
    {
      pageKey: 'contact',
      sortOrder: 1,
      media: slideShowroom,
      alt: 'Showroom counter and HVAC team',
      badge: 'Showroom & Pickup',
      title: 'Direct Counter & Dispatch Desk',
      subtitle: 'Visit our showroom or message us for rapid callbacks and quotes.',
    },
    {
      pageKey: 'contact',
      sortOrder: 2,
      media: slideSkyline,
      alt: 'Dubai properties served by CoolTech HVAC dispatch',
      badge: 'Fast Coverage',
      title: 'Serving Homes, Villas & Commercial Sites',
      subtitle: 'Same-day technician scheduling and branch warehouse dispatch.',
    },
    {
      pageKey: 'contact',
      sortOrder: 3,
      media: slideManifold,
      alt: 'Certified technician calibrating outdoor AC system',
      badge: 'Technical Support',
      title: 'Site Surveys & AMC Proposals',
      subtitle: 'Engineering consultations for multi-zone cassette, ducted, and VRF projects.',
    },
    {
      pageKey: 'contact',
      sortOrder: 4,
      media: slideAppliances,
      alt: 'Showroom HVAC equipment lineup',
      badge: 'Retail & Wholesale',
      title: 'Bulk Contractor Pricing & Trade Accounts',
      subtitle: 'Consistent branch availability and serial-tracked warranty documentation.',
    },
  ];

  for (const s of slides) {
    await query(
      `IF EXISTS (SELECT 1 FROM dbo.SiteSlide WHERE PageKey = @PageKey AND SortOrder = @SortOrder)
       BEGIN
         UPDATE dbo.SiteSlide
         SET MediaAssetId = @MediaAssetId,
             ImageUrl = @ImageUrl,
             AltText = @AltText,
             Badge = @Badge,
             Title = @Title,
             Subtitle = @Subtitle,
             IsActive = 1,
             UpdatedAt = SYSUTCDATETIME()
         WHERE PageKey = @PageKey AND SortOrder = @SortOrder;
       END
       ELSE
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
  console.log(`2. Synced ${slides.length} SiteSlide rows directly into dbo.SiteSlide (all pointing to dbo.MediaAsset).`);

  // Verify SQL uniqueness
  const checkRes = await query<{
    TotalProducts: number;
    DistinctProductImageUrls: number;
    TotalSlides: number;
    TotalMediaAssets: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM dbo.Product) AS TotalProducts,
       (SELECT COUNT(DISTINCT ImageUrl) FROM dbo.ProductMedia WHERE ImageUrl LIKE N'/api/v1/media/assets/%') AS DistinctProductImageUrls,
       (SELECT COUNT(*) FROM dbo.SiteSlide WHERE IsActive = 1) AS TotalSlides,
       (SELECT COUNT(*) FROM dbo.MediaAsset) AS TotalMediaAssets`,
  );
  console.log('3. DB Media Integrity Summary:', checkRes.recordset[0]);

  await closePool();
}

main().catch(async (err) => {
  console.error('sync-unique-media failed:', err);
  await closePool();
  process.exit(1);
});
