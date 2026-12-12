'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ImageIcon, Mail, MapPin, Pencil, Percent, Phone, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { useShopProfile, useUpdateShopProfile } from '@/hooks/use-shop-profile';
import { resolveMediaUrl } from '@/lib/media';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { FormSheet } from '@/components/common/form-dialog';
import { ImageUploadField } from '@/components/common/image-upload-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function extractIframeSrc(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith('<iframe')) {
    const match = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(trimmed);
    if (match?.[1]) return match[1].trim();
  }
  return trimmed;
}

const shopProfileFormSchema = z.object({
  name: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(120),
  address: z.string().trim().min(3, 'Address must be at least 3 characters').max(300),
  phone: z.string().trim().min(3, 'Phone must be at least 3 characters').max(40),
  email: z.string().trim().email('Enter a valid email address').max(150).or(z.literal('')),
  taxPercent: z.coerce
    .number()
    .min(0, 'Tax rate cannot be negative')
    .max(100, 'Tax rate cannot exceed 100%'),
  mapEmbedUrl: z
    .string()
    .transform(extractIframeSrc)
    .refine(
      (val) => {
        if (val === '') return true;
        try {
          const u = new URL(val);
          return u.protocol === 'https:' || u.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'Must be empty or a valid http(s) URL (you can also paste the Google Maps <iframe> code)' },
    ),
  logoUrl: z.string().trim().max(500).optional().default(''),
  shopImageUrl: z.string().trim().max(500).optional().default(''),
  heroImageUrl: z.string().trim().max(500).optional().default(''),
});

type ShopProfileFormValues = z.infer<typeof shopProfileFormSchema>;

export default function SettingsShopProfilePage() {
  const { user } = useAuth();
  const canEdit = rbac.canEditShopProfile(user?.roleName);
  const profileQuery = useShopProfile();
  const updateMutation = useUpdateShopProfile();
  const [editOpen, setEditOpen] = React.useState(false);

  const profile = profileQuery.data;
  const hasMapUrl = profile.mapEmbedUrl.length > 0;

  const form = useForm<ShopProfileFormValues>({
    resolver: zodResolver(shopProfileFormSchema),
    defaultValues: {
      name: profile.name,
      address: profile.address,
      phone: profile.phone,
      email: profile.email,
      taxPercent: Math.round(profile.defaultTaxRate * 10000) / 100,
      mapEmbedUrl: profile.mapEmbedUrl,
      logoUrl: profile.logoUrl ?? '',
      shopImageUrl: profile.shopImageUrl ?? '/images/shop-showroom.jpg',
      heroImageUrl: profile.heroImageUrl ?? '/images/hero-hvac.jpg',
    },
  });

  React.useEffect(() => {
    if (!editOpen) return;
    form.reset({
      name: profile.name,
      address: profile.address,
      phone: profile.phone,
      email: profile.email,
      taxPercent: Math.round(profile.defaultTaxRate * 10000) / 100,
      mapEmbedUrl: profile.mapEmbedUrl,
      logoUrl: profile.logoUrl ?? '',
      shopImageUrl: profile.shopImageUrl ?? '/images/shop-showroom.jpg',
      heroImageUrl: profile.heroImageUrl ?? '/images/hero-hvac.jpg',
    });
  }, [
    editOpen,
    profile.name,
    profile.address,
    profile.phone,
    profile.email,
    profile.defaultTaxRate,
    profile.mapEmbedUrl,
    profile.logoUrl,
    profile.shopImageUrl,
    profile.heroImageUrl,
    form,
  ]);

  const onSubmit = async (values: ShopProfileFormValues) => {
    try {
      await updateMutation.mutateAsync({
        name: values.name,
        address: values.address,
        phone: values.phone,
        email: values.email,
        mapEmbedUrl: values.mapEmbedUrl,
        defaultTaxRate: Math.round((values.taxPercent / 100 + Number.EPSILON) * 10000) / 10000,
        logoUrl: values.logoUrl ?? '',
        shopImageUrl: values.shopImageUrl ?? '',
        heroImageUrl: values.heroImageUrl ?? '',
      });
      toast.success('Shop profile updated');
      setEditOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update shop profile');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shop Profile"
        description="Manage shop identity, contact details, default sales tax rate, and location map shown across the sidebar and printed invoices."
        badge={<StatusBadge status="Active" />}
        actions={
          canEdit ? (
            <Button onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit Profile
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="h-4 w-4 text-primary" />
              Shop Profile
            </CardTitle>
            <CardDescription>
              Displayed in navigation header and customer sales invoices.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-md border bg-muted/40 p-3">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Shop Name
              </p>
              <p className="mt-1 font-semibold text-foreground">{profile.name}</p>
            </div>

            <div className="rounded-md border bg-muted/40 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                Address
              </p>
              <p className="mt-1 text-foreground">{profile.address}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-md border bg-muted/40 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  Phone
                </p>
                <p className="mt-1 font-mono text-xs sm:text-sm">{profile.phone}</p>
              </div>

              <div className="rounded-md border bg-muted/40 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  Email
                </p>
                <p className="mt-1 break-all text-foreground">{profile.email || '—'}</p>
              </div>
            </div>

            <div className="rounded-md border bg-muted/40 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <Percent className="h-3.5 w-3.5 text-primary" />
                Default Sales Tax Rate
              </p>
              <p className="mt-1 font-mono text-sm font-medium text-foreground">
                {(profile.defaultTaxRate * 100).toFixed(2).replace(/\.00$/, '')}%
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              Shop Location Map
            </CardTitle>
            <CardDescription>
              Google Maps location embed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasMapUrl ? (
              <div className="aspect-video w-full overflow-hidden rounded-md border bg-muted">
                <iframe
                  title={`${profile.name} location map`}
                  src={profile.mapEmbedUrl}
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  sandbox="allow-scripts allow-same-origin allow-popups"
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center rounded-md border border-dashed bg-muted/30 p-6 text-center">
                <MapPin className="h-7 w-7 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  Map embed URL not configured
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Click <strong>Edit Profile</strong> to add a Google Maps embed URL or paste an{' '}
                  <code className="font-mono">&lt;iframe&gt;</code> snippet.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pictures: Hero, Shop Showroom & Logo */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-primary" />
            Shop &amp; Hero Pictures
          </CardTitle>
          <CardDescription>Displayed on the Home hero, About Us, Contact Us, and header.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Hero Section Picture</p>
            <div className="aspect-video overflow-hidden rounded-md border bg-muted/30">
              {profile.heroImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(profile.heroImageUrl)}
                  alt="Hero section"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No hero picture
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Shop Showroom Picture</p>
            <div className="aspect-video overflow-hidden rounded-md border bg-muted/30">
              {profile.shopImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(profile.shopImageUrl)}
                  alt="Shop showroom"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No shop picture
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Shop Logo</p>
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-md border bg-white p-2">
              {profile.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(profile.logoUrl)}
                  alt="Shop logo"
                  className="max-h-full max-w-full object-contain p-3"
                />
              ) : (
                <span className="text-xs text-muted-foreground">Default icon used</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <FormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Shop Profile"
        description="Update shop branding, contact details, tax rate, map, and pictures."
        className="w-full sm:max-w-xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sp-name">Shop Name *</Label>
            <Input id="sp-name" placeholder="Al-Madina HVAC & Appliances" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sp-address">Street Address *</Label>
            <Input
              id="sp-address"
              placeholder="Shop #12, Hall Road, Lahore"
              {...form.register('address')}
            />
            {form.formState.errors.address && (
              <p className="text-xs text-destructive">{form.formState.errors.address.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sp-phone">Phone *</Label>
              <Input id="sp-phone" placeholder="+92-300-1234567" {...form.register('phone')} />
              {form.formState.errors.phone && (
                <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sp-email">Email</Label>
              <Input id="sp-email" type="email" placeholder="info@shop.pk" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sp-tax">Default Sales Tax (%)</Label>
            <Input
              id="sp-tax"
              type="number"
              min={0}
              max={100}
              step="0.01"
              {...form.register('taxPercent')}
            />
            {form.formState.errors.taxPercent && (
              <p className="text-xs text-destructive">{form.formState.errors.taxPercent.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sp-map">Google Maps Embed URL</Label>
            <Input
              id="sp-map"
              placeholder="https://www.google.com/maps/embed?pb=..."
              {...form.register('mapEmbedUrl')}
            />
            <p className="text-[11px] text-muted-foreground">
              You can paste either the embed URL or the full Google Maps &lt;iframe&gt; snippet.
            </p>
            {form.formState.errors.mapEmbedUrl && (
              <p className="text-xs text-destructive">{form.formState.errors.mapEmbedUrl.message}</p>
            )}
          </div>

          <ImageUploadField
            id="sp-hero-img"
            label="Hero Section Picture"
            value={form.watch('heroImageUrl') ?? ''}
            onChange={(url) => form.setValue('heroImageUrl', url)}
            placeholder="/images/hero-hvac.jpg"
          />

          <ImageUploadField
            id="sp-shop-img"
            label="Shop Showroom Picture"
            value={form.watch('shopImageUrl') ?? ''}
            onChange={(url) => form.setValue('shopImageUrl', url)}
            placeholder="/images/shop-showroom.jpg"
          />

          <ImageUploadField
            id="sp-logo-img"
            label="Shop Logo (Optional)"
            value={form.watch('logoUrl') ?? ''}
            onChange={(url) => form.setValue('logoUrl', url)}
            placeholder="/api/v1/media/assets/... or https://..."
          />

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </FormSheet>
    </div>
  );
}
