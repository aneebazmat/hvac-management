export interface ShopConfig {
  name: string;
  address: string;
  phone: string;
  email: string;
  mapEmbedUrl: string;
  defaultTaxRate: number;
  logoUrl: string;
  shopImageUrl: string;
  heroImageUrl: string;
}

function parseTaxRate(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1) return 0;
  return n;
}

export const shopConfig: ShopConfig = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME?.trim() || 'CoolAir HVAC & Appliances (Demo)',
  address: process.env.NEXT_PUBLIC_SHOP_ADDRESS?.trim() || 'Shop Address Not Configured',
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE?.trim() || 'Phone Not Configured',
  email: process.env.NEXT_PUBLIC_SHOP_EMAIL?.trim() || 'Email Not Configured',
  mapEmbedUrl: process.env.NEXT_PUBLIC_SHOP_MAP_EMBED_URL?.trim() || '',
  defaultTaxRate: parseTaxRate(process.env.NEXT_PUBLIC_DEFAULT_TAX_RATE),
  logoUrl: '',
  shopImageUrl: '/images/shop-showroom.jpg',
  heroImageUrl: '/images/hero-hvac.jpg',
};
