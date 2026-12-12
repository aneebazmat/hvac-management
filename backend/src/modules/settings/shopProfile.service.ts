import { query } from '../../db/pool';
import { env } from '../../config/env';
import type { UpdateShopProfileInput } from './shopProfile.schema';

export interface ShopProfileData {
  name: string;
  address: string;
  phone: string;
  email: string;
  mapEmbedUrl: string;
  defaultTaxRate: number;
  logoUrl: string;
  shopImageUrl: string;
  heroImageUrl: string;
  updatedAt: string | null;
}

interface ShopProfileSettingRow {
  SettingId: number;
  ShopName: string;
  Address: string;
  Phone: string;
  Email: string;
  MapEmbedUrl: string;
  DefaultTaxRate: number;
  LogoUrl: string;
  ShopImageUrl: string;
  HeroImageUrl: string;
  UpdatedAt: Date | null;
}

function getDefaultProfile(): ShopProfileData {
  return {
    name: process.env.SHOP_NAME?.trim() || 'CoolAir HVAC & Appliances (Demo)',
    address: process.env.SHOP_ADDRESS?.trim() || 'Shop Address Not Configured',
    phone: process.env.SHOP_PHONE?.trim() || 'Phone Not Configured',
    email: process.env.SHOP_EMAIL?.trim() || 'Email Not Configured',
    mapEmbedUrl: process.env.SHOP_MAP_EMBED_URL?.trim() || '',
    defaultTaxRate: env.DEFAULT_TAX_RATE,
    logoUrl: '',
    shopImageUrl: '/images/shop-showroom.jpg',
    heroImageUrl: '/images/hero-hvac.jpg',
    updatedAt: null,
  };
}

export async function getShopProfile(): Promise<ShopProfileData> {
  const defaults = getDefaultProfile();
  const res = await query<ShopProfileSettingRow>(
    `SELECT
       SettingId,
       ShopName,
       Address,
       Phone,
       Email,
       MapEmbedUrl,
       DefaultTaxRate,
       LogoUrl,
       ShopImageUrl,
       HeroImageUrl,
       UpdatedAt
     FROM dbo.ShopProfileSetting
     WHERE SettingId = 1`,
  );

  const row = res.recordset[0];
  if (!row) {
    return defaults;
  }

  return {
    name: row.ShopName?.trim() || defaults.name,
    address: row.Address?.trim() || defaults.address,
    phone: row.Phone?.trim() || defaults.phone,
    email: typeof row.Email === 'string' ? row.Email : defaults.email,
    mapEmbedUrl: typeof row.MapEmbedUrl === 'string' ? row.MapEmbedUrl : defaults.mapEmbedUrl,
    defaultTaxRate:
      typeof Number(row.DefaultTaxRate) === 'number' &&
      Number.isFinite(Number(row.DefaultTaxRate)) &&
      Number(row.DefaultTaxRate) >= 0 &&
      Number(row.DefaultTaxRate) <= 1
        ? Number(row.DefaultTaxRate)
        : defaults.defaultTaxRate,
    logoUrl: typeof row.LogoUrl === 'string' ? row.LogoUrl : defaults.logoUrl,
    shopImageUrl: typeof row.ShopImageUrl === 'string' ? row.ShopImageUrl : defaults.shopImageUrl,
    heroImageUrl: typeof row.HeroImageUrl === 'string' ? row.HeroImageUrl : defaults.heroImageUrl,
    updatedAt: row.UpdatedAt ? new Date(row.UpdatedAt).toISOString() : null,
  };
}

export async function updateShopProfile(
  input: UpdateShopProfileInput,
): Promise<ShopProfileData> {
  const current = await getShopProfile();
  const next: ShopProfileData = {
    name: input.name !== undefined ? input.name : current.name,
    address: input.address !== undefined ? input.address : current.address,
    phone: input.phone !== undefined ? input.phone : current.phone,
    email: input.email !== undefined ? input.email : current.email,
    mapEmbedUrl: input.mapEmbedUrl !== undefined ? input.mapEmbedUrl : current.mapEmbedUrl,
    defaultTaxRate:
      input.defaultTaxRate !== undefined ? input.defaultTaxRate : current.defaultTaxRate,
    logoUrl: input.logoUrl !== undefined ? input.logoUrl : current.logoUrl,
    shopImageUrl: input.shopImageUrl !== undefined ? input.shopImageUrl : current.shopImageUrl,
    heroImageUrl: input.heroImageUrl !== undefined ? input.heroImageUrl : current.heroImageUrl,
    updatedAt: new Date().toISOString(),
  };

  await query(
    `IF EXISTS (SELECT 1 FROM dbo.ShopProfileSetting WHERE SettingId = 1)
     BEGIN
       UPDATE dbo.ShopProfileSetting
       SET ShopName = @ShopName,
           Address = @Address,
           Phone = @Phone,
           Email = @Email,
           MapEmbedUrl = @MapEmbedUrl,
           DefaultTaxRate = @DefaultTaxRate,
           LogoUrl = @LogoUrl,
           ShopImageUrl = @ShopImageUrl,
           HeroImageUrl = @HeroImageUrl,
           UpdatedAt = SYSUTCDATETIME()
       WHERE SettingId = 1;
     END
     ELSE
     BEGIN
       INSERT INTO dbo.ShopProfileSetting
         (SettingId, ShopName, Address, Phone, Email, MapEmbedUrl, DefaultTaxRate, LogoUrl, ShopImageUrl, HeroImageUrl, UpdatedAt)
       VALUES
         (1, @ShopName, @Address, @Phone, @Email, @MapEmbedUrl, @DefaultTaxRate, @LogoUrl, @ShopImageUrl, @HeroImageUrl, SYSUTCDATETIME());
     END`,
    {
      ShopName: next.name,
      Address: next.address,
      Phone: next.phone,
      Email: next.email,
      MapEmbedUrl: next.mapEmbedUrl,
      DefaultTaxRate: next.defaultTaxRate,
      LogoUrl: next.logoUrl,
      ShopImageUrl: next.shopImageUrl,
      HeroImageUrl: next.heroImageUrl,
    },
  );

  return next;
}
